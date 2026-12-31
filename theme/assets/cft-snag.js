/* City Fun Time: things worth collecting put up a fight (2026-12-28, the user: "missions to collect stuff, where you run to a
   location, then it auto-collects and you have to run to the next point... not interactive enough... more dopamine through a
   challenge at those points"). When you reach a mission's thing it starts one of sixteen short games on the spot, never one
   of the last nine (TUNE.recent). Everything is walking, jumping and E, so a phone can do all of it:
     run      it grows legs and bolts, in bursts; grab it while it catches its breath
     dial     a needle races round a ring over it: E when it is on the gold, three times
     cups     it hides under one of three cups, they shuffle: E at the right one
     tiles    four pads play a tune: step on them in the same order
     rain     it bursts into copies that drop from the sky: be under them
     balloons it hangs from three balloons: jump into each one
   and ten more in cft-snag-more.js (2026-12-30): mole, rope, warm, gate, sneak, odd, header, pairs, tug, floor.
   Nobody gets stuck: every miss makes it easier, the third one (TUNE.give) hands it over. No misses and quick = PERFECT; every
   game won without a miss adds to a streak that pays more. In a long list only some of the things do this (chosen()).
   const S = CFTSnag.attach(G, api)   by cft-game.js (G.snag = S). api: {bump, collect(k)}
   S.guards(k) the thing doesn't just come to you · S.moving(k) this file draws it now · S.reached(k) you are there ·
   S.interaction(p) · S.goal(missionId) · S.tick(dt, paused) · S.g the game going on or null · S.destroy()
   Data: D.TUNE.snag, D.SNAG (cft-content.js). State: save.snag {n, perfect, streak, best, told, last: the games you had lately}. Counters: snags, snagperfect.
   The suites play without it unless CFT_TEST.snag (snagtest.js). */
(function () {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const NOTES = [523, 659, 784, 988], PADS = [0xff5c8a, 0xffc21f, 0x35c46a, 0x38a8f8];

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, T = D.TUNE.snag, TX = D.SNAG, GEO = W.GEO;
  const P = () => W.player.pos, S = { g: null }, shell = U.canvas.parentElement;
  let alive = true, rideTold = 0;
  const geos = [], mats = [], keepG = g => (geos.push(g), g), keepM = m => (mats.push(m), m);
  function st() { const s = G.save; if (!s.snag || typeof s.snag !== 'object') s.snag = {}; const q = s.snag; for (const k of ['n', 'perfect', 'streak', 'best']) if (!(q[k] >= 0)) q[k] = 0; if (!q.told || typeof q.told !== 'object') q.told = {}; if (!Array.isArray(q.last)) q.last = []; return q; }
  const chirp = (...a) => { if (G.chaos) G.chaos.synth.chirp(...a); }, note = (i, v) => chirp(NOTES[i] || 440, NOTES[i] || 440, 0.3, 'triangle', v || 0.1);
  const step = id => G.curStep(id);
  const later = (ms, fn) => setTimeout(() => { if (alive) fn(); }, ms);

  // ------------------------------------------------------------------ which things, and which game
  const on = () => alive && !(window.CFT_TEST && !window.CFT_TEST.snag);
  // up to four: every one. A longer list: about four of them, always the last; the rest you grab as you run past
  function chosen(n, i) { return n <= T.all || i === n - 1 || i % Math.max(2, Math.ceil(n / T.all)) === 0; }
  S.guards = k => on() && !!k.mission && !k.free && (st1 => !!st1 && st1.do === 'collect' && !st1.trail && chosen(st1.n, k.idx))(step(k.mission));
  S.moving = k => !!S.g && S.g.k === k;
  // the games you didn't have lately in any order, then the others, the longest ago first
  function order() { const last = st().last.filter(q => KINDS[q]), l = Object.keys(KINDS).filter(q => !last.includes(q)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.concat(last); }
  function flat(x, z, r) { const y = W.surfaceAt(x, z); if (W.roofAt(x, z) != null || !W.clearAt(x, z, 0.5)) return false; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (!W.clearAt(px, pz, 0.4) || W.roofAt(px, pz) != null || W.carAt(px, pz, 0.6) || Math.abs(W.surfaceAt(px, pz) - y) > 0.5) return false; } return true; }
  // open ground for a game that needs some: here, or a hop away (off the lane where cars drive, if there is a choice)
  function ground(x, z, r) { let road = null; for (let d = 0; d <= 9; d += 1.5) for (let i = 0; i < (d ? 10 : 1); i++) { const a = i / 10 * TAU + d, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!flat(px, pz, r)) continue; if (!W.onStreet(px, pz)) return { x: px, z: pz }; road = road || { x: px, z: pz }; } return road; }
  S.kindOf = () => order()[0];

  // ------------------------------------------------------------------ the card: what to do, how far you are
  const card = document.createElement('div'); card.className = 'cft-snag'; card.hidden = true; card.setAttribute('role', 'status');
  card.innerHTML = '<b data-t></b><span data-h></span><i data-p></i>'; (shell.querySelector('.cft-hud') || shell).appendChild(card);
  const cT = card.querySelector('[data-t]'), cH = card.querySelector('[data-h]'), cP = card.querySelector('[data-p]'); let shown = '';
  function show(g) { const pips = g.need ? '●'.repeat(Math.min(g.got, g.need)) + '○'.repeat(Math.max(0, g.need - g.got)) : '', q = TX.kinds[g.kind], how = g.say || q.how, key = q.t + how + pips; if (key === shown) return; shown = key; cT.textContent = q.e + ' ' + q.t; cH.textContent = U.touchWords ? U.touchWords(how) : how; cP.textContent = pips; card.hidden = false; }
  function pulse(ok) { card.classList.remove('good', 'bad'); void card.offsetWidth; card.classList.add(ok ? 'good' : 'bad'); }

  // ------------------------------------------------------------------ the props
  const lit = o => keepM(new THREE.MeshBasicMaterial(Object.assign({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }, o)));
  const built = {}; const model = (n, fn) => built[n] || (built[n] = keepG((() => { const m = new W.Merge(); fn(m); const b = m.build(); b.name = 'n_' + n; return W.keepGeo(b); })()));
  const put = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.grp.add(m); return m; };
  const solid = (g, geo, x, y, z) => { const m = put(g, geo, W.MAT.vc, x, y, z); m.castShadow = true; return geo.name ? W.usePiece(m, geo.name) : m; };   // the modelled one once it is here (tools/models_sets.py)
  const DISC = keepG(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2)), RIM = keepG(new THREE.RingGeometry(0.93, 1, 44).rotateX(-Math.PI / 2)), TOP = { depthTest: false };
  const twin = g => { const m = new THREE.Mesh(g.k.mesh.geometry, g.k.mesh.material); m.scale.setScalar(g.k.sz); m.castShadow = g.k.mesh.castShadow; g.grp.add(m); return m; };

  // ------------------------------------------------------------------ the first six games. begin(g) sets one try up (again after a miss),
  // tick(g, dt, p) plays it, act(g, p) is E. hit(g) = one step nearer, slip(g) = a miss, win(g) = yours. g.ease = misses so far
  const KINDS = {
    run: { r: 0, fast: 11, leave: 60,
      make(g) { g.need = g.lvl > 1 ? 3 : 2; g.wait = 0.25; g.legs = [-1, 1].map(s => { const l = solid(g, model('leg', m => { m.box(0.07, 0.3, 0.07, 0x2a2440, 0, -0.15, 0); m.box(0.11, 0.08, 0.2, 0xffffff, 0, -0.31, -0.04); m.box(0.115, 0.03, 0.205, 0xff5c8a, 0, -0.345, -0.04); }), s * 0.11, 0.36, 0); l.userData.s = s; return l; });
        g.eyes = solid(g, model('eyes', m => { for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, s * 0.1, 0, 0, 0, 0, 0, 0.17, 0.2, 0.12); m.add(GEO.SPHERE, 0x15131f, s * 0.1, 0.01, -0.05, 0, 0, 0, 0.08, 0.1, 0.05); } }), 0, 0.78, -0.24); g.v = T.runV; },
      begin(g) { g.mode = 'dash'; g.mt = T.runDash; g.dir = null; },
      tick(g, dt, p) {
        const dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz) || 1, high = Math.abs(p.y - g.y) > 2.2; g.mt -= dt;
        if (g.mode === 'dash') {
          if (g.turn == null || (g.turn -= dt) <= 0) { g.turn = 0.35;   // away from you, round corners, never through a wall, never too far from home
            const hx = g.x0 - g.x, hz = g.z0 - g.z, hd = Math.hypot(hx, hz), a0 = hd > 24 ? Math.atan2(hz, hx) : Math.atan2(dz, dx) + Math.sin(g.t * 2.3) * 0.7; let best = a0, bs = -9;
            for (let i = 0; i < 12; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, cx = Math.cos(a), cz = Math.sin(a); if (!W.clearAt(g.x + cx * 1.2, g.z + cz * 1.2, 0.4) || W.roofAt(g.x + cx * 2.4, g.z + cz * 2.4) != null || W.carAt(g.x + cx * 1.4, g.z + cz * 1.4, 0.3)) continue; const s = 2 - Math.abs(i) * 0.12 + (cx * dx + cz * dz) / d * 0.8 + (W.clearAt(g.x + cx * 4, g.z + cz * 4, 0.4) ? 0.5 : 0); if (s > bs) { bs = s; best = a; } } g.dir = best; }
          const v = g.v * (g.ease ? 0.8 : 1), e = { x: g.x + Math.cos(g.dir) * v * dt, y: g.y, z: g.z + Math.sin(g.dir) * v * dt }; W.collide(e, 0.35, g.y); g.x = e.x; g.z = e.z; g.yaw = Math.atan2(-Math.cos(g.dir), -Math.sin(g.dir));
          if (g.mt <= 0 && !g.air) { g.mode = 'pant'; g.mt = T.runRest + g.tired * 0.35; g.tired++; W.pop(g.x, g.y + 1.5, g.z, pick(TX.pant), '#7fd4ff', 0.8); }
        } else { g.yaw = Math.atan2(dx, dz); if ((g.sw = (g.sw || 0) - dt) <= 0) { g.sw = 0.3; W.burst(g.x, g.y + 0.9, g.z, '💦', 1, { spread: 0.8, up: 2, size: 0.3 }); }
          if (g.mt <= 0 && d < 22) { g.mode = 'dash'; g.v = Math.max(5, g.v * 0.86); g.mt = Math.max(0.7, T.runDash - g.tired * 0.25); g.turn = null; chirp(300, 900, 0.16, 'square', 0.05); } }
        let up = 0; if (g.air) { g.air += dt / 0.5; const q = Math.min(1, g.air); g.x = g.ax + (g.bx - g.ax) * q; g.z = g.az + (g.bz - g.az) * q; up = Math.sin(q * Math.PI) * 2.6; if (q >= 1) { g.air = 0; g.turn = null; } }
        g.y = W.surfaceAt(g.x, g.z); const run = g.mode === 'dash', b = run ? Math.abs(Math.sin(g.t * 16)) * 0.1 : Math.sin(g.t * 9) * 0.03;
        g.grp.position.set(g.x, g.y + up, g.z); g.grp.rotation.set(0, g.yaw || 0, 0); for (const l of g.legs) l.rotation.x = run ? Math.sin(g.t * 16 + (l.userData.s > 0 ? 0 : Math.PI)) * 0.95 : 0; g.eyes.position.y = 0.78 + b;
        g.at = [g.x, g.y + up + 0.62 + b, g.z, g.yaw || 0];
        if (g.mode === 'pant' && d < T.grab && !g.air && !high && !hit(g)) {   // the first grab: it wriggles out and hops over your head
          g.mode = 'dash'; g.mt = T.runDash; g.turn = null; g.air = 0.0001; g.ax = g.x; g.az = g.z; const e2 = { x: p.x - dx / d * 3.2, y: g.y, z: p.z - dz / d * 3.2 }; W.collide(e2, 0.4, g.y); g.bx = e2.x; g.bz = e2.z; W.pop(g.x, g.y + 1.6, g.z, pick(TX.leap), '#ff5c8a', 0.9); chirp(500, 1400, 0.25, 'square', 0.05); }
      } },

    dial: { r: 0, fast: 8, leave: 11,
      make(g) { g.need = 3; g.face = new THREE.Group(); g.grp.add(g.face); const f = (geo, o, z) => { const m = new THREE.Mesh(geo, lit(Object.assign({}, TOP, o))); m.renderOrder = 30 + z; g.face.add(m); return m; };
        f(RIMG.back, { color: 0x1f1a3d, opacity: 0.72 }, 0); f(RIMG.track, { color: 0xffffff, opacity: 0.3 }, 1); g.wedge = f(RIMG.track, { color: 0xffc21f }, 2); g.hand = f(RIMG.hand, { color: 0xffffff }, 3); g.a = 0; g.sp = 1; },
      begin(g) { g.w = Math.max(T.dialMin, T.dialW - 0.17 * g.got - 0.1 * g.lvl + 0.28 * g.ease); let c; do c = Math.random() * TAU; while (Math.abs(turn(c - g.a)) < 1.5); g.c = c; if (g.wg) g.wg.dispose(); g.wg = g.wedge.geometry = new THREE.RingGeometry(0.62, 0.86, 24, 1, c - g.w / 2, g.w); },
      tick(g, dt, p) { g.a += g.sp * dt * (T.dialV + 0.5 * g.got + 0.6 * g.lvl) * (g.ease ? 0.8 : 1); g.hand.rotation.z = g.a; g.face.position.y = 1.75 + Math.sin(g.t * 2) * 0.04; g.face.quaternion.copy(W.camera.quaternion); g.flash = Math.max(0, (g.flash || 0) - dt * 3); g.face.scale.setScalar(1 + g.flash * 0.2); g.wedge.material.color.setHex(Math.abs(turn(g.a - g.c)) < g.w / 2 ? 0xfff3a0 : 0xffc21f);
        const y = g.y + 1.75; g.at = [g.x, y - 0.02, g.z, g.t * 2.6]; },
      act: g => ({ t: TX.e.dial, fn() { if (Math.abs(turn(g.a - g.c)) < g.w / 2 + 0.07) { g.sp = -g.sp; g.flash = 1; hit(g); if (!g.over) KINDS.dial.begin(g); } else slip(g); } }) },

    cups: { r: 1.9, fast: 12, leave: 11,
      make(g) { g.need = 0; const p = P(), a = Math.atan2(p.x - g.x, p.z - g.z); g.ang = a; g.cups = [0, 1, 2].map(i => { const c = solid(g, model('cup', m => { const c1 = 0xe8453c, c2 = 0xffffff; for (const [y, h, r, c] of [[0.14, 0.28, 0.72, c1], [0.36, 0.16, 0.65, c2], [0.58, 0.28, 0.58, c1]]) m.add(GEO.CYL, c, 0, y, 0, 0, 0, 0, r, h, r); m.add(GEO.CYL, 0xffc21f, 0, 0.03, 0, 0, 0, 0, 0.8, 0.06, 0.8); m.add(GEO.CYL, 0xb8302a, 0, 0.735, 0, 0, 0, 0, 0.5, 0.03, 0.5); })); c.userData.slot = i; return c; });
        g.mark = put(g, RIM, lit({ color: 0xffc21f, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); g.mark.scale.setScalar(0.6); },
      begin(g) { g.home = Math.floor(Math.random() * 3); g.mode = 'show'; g.mt = 1.15; g.left = Math.max(2, 4 + g.lvl - g.ease * 2); g.swap = null; g.say = TX.cups.watch; g.cups.forEach((c, i) => { c.userData.slot = i; }); g.lift = null; },
      tick(g, dt, p) {
        const X = s => (s - 1) * 1.45, slot = c => { const s = c.userData.slot, w = g.swap; if (!w || (w.a !== c && w.b !== c)) return [X(s), 0]; const q = w.t * w.t * (3 - 2 * w.t), from = X(s), to = X(w.a === c ? w.b.userData.slot : w.a.userData.slot); return [from + (to - from) * q, Math.sin(w.t * Math.PI) * (w.a === c ? 0.75 : -0.75)]; };
        g.mt -= dt; const cc = Math.cos(g.ang), sn = Math.sin(g.ang), cup = g.cups[g.home];
        if (g.mode === 'show' && g.mt <= 0) { g.mode = 'mix'; g.mt = 0.25; }
        else if (g.mode === 'mix' && g.mt <= 0) {
          if (g.swap) { g.swap.t += dt / Math.max(0.24, T.cupT - 0.05 * g.lvl + 0.16 * g.ease); if (g.swap.t >= 1) { const { a, b } = g.swap, s = a.userData.slot; a.userData.slot = b.userData.slot; b.userData.slot = s; g.swap = null; g.left--; if (!g.left) { g.mode = 'pick'; g.say = TX.cups.pick; chirp(700, 1100, 0.15, 'square', 0.05); } } }
          else { const i = Math.floor(Math.random() * 3); g.swap = { a: g.cups[i], b: g.cups[(i + 1 + Math.floor(Math.random() * 2)) % 3], t: 0 }; chirp(260 + Math.random() * 90, 180, 0.09, 'triangle', 0.09); }
        } else if (g.mode === 'open' && g.mt <= 0) { if (g.lift === cup) win(g); else slip(g); if (!g.over && g.mode === 'open') KINDS.cups.begin(g); return; }
        let near = null, nd = 1.9;
        for (const c of g.cups) { const [x, z] = slot(c), wx = x * cc + z * sn, wz = -x * sn + z * cc, up = (g.mode === 'show' && c === cup) ? clamp(g.mt / 0.35, 0, 1) : g.mode === 'open' && (c === g.lift || (g.lift !== cup && c === cup && g.mt < 0.55)) ? clamp((g.mode === 'open' ? 1.1 - g.mt : 0) * 6, 0, 1) : 0;
          c.position.set(wx, up * 0.85, wz); c.rotation.set(0, g.ang, up * 0.35); if (c === cup) g.at = [g.x + wx, g.y + 0.36, g.z + wz, g.t * 2.6]; const d = Math.hypot(p.x - g.x - wx, p.z - g.z - wz); if (d < nd) { nd = d; near = c; } }
        g.k.mesh.visible = g.mode === 'show' || g.mode === 'open'; g.near = g.mode === 'pick' ? near : null; g.mark.visible = !!g.near; if (g.near) { g.mark.position.set(g.near.position.x, 0.05, g.near.position.z); g.mark.scale.setScalar(0.58 + Math.sin(g.t * 8) * 0.04); }
      },
      act: g => g.mode === 'pick' && g.near ? { t: TX.e.cups, fn() { g.lift = g.near; g.mode = 'open'; g.mt = 1.1; chirp(300, 700, 0.15, 'triangle', 0.1); } } : null },

    tiles: { r: 2.7, fast: 13, leave: 12,
      make(g) { g.pads = PADS.map((c, i) => { const a = i / 4 * TAU + Math.PI / 4, x = Math.cos(a) * 2, z = Math.sin(a) * 2, y = W.surfaceAt(g.x + x, g.z + z) - g.y + 0.06, o = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, m = put(g, DISC, lit(Object.assign({ color: c, opacity: 0.55 }, o)), x, y, z), r = put(g, RIM, lit(Object.assign({ color: 0xffffff }, o)), x, y + 0.01, z); m.scale.setScalar(0.92); r.scale.setScalar(0.95); return { x: g.x + x, z: g.z + z, m, r, k: 0 }; }); },
      begin(g) { if (!g.seq || !g.ease) { g.seq = []; const n = clamp(3 + g.lvl - g.ease, 3, 6); while (g.seq.length < n) { const i = Math.floor(Math.random() * 4); if (i !== g.seq[g.seq.length - 1]) g.seq.push(i); } } g.need = g.seq.length; g.got = 0; g.mode = 'show'; g.i = 0; g.mt = 0.7; g.say = TX.tiles.watch; },
      tick(g, dt, p) {
        g.mt -= dt; let at = -1; g.pads.forEach((q, i) => { if (Math.hypot(p.x - q.x, p.z - q.z) < 0.95 && p.y - g.y < 1.4) at = i; q.k = Math.max(0, q.k - dt * 2.4); q.m.material.opacity = 0.4 + 0.6 * q.k; q.r.scale.setScalar(0.95 + q.k * 0.16); });
        if (g.mode === 'show') { if (g.mt <= 0) { if (g.i < g.seq.length) { const i = g.seq[g.i++]; g.pads[i].k = 1; note(i); g.mt = Math.max(0.36, 0.6 - 0.05 * g.lvl + 0.1 * g.ease); } else { g.mode = 'play'; g.last = at; g.say = TX.tiles.play; } } }
        else { if (at >= 0 && at !== g.last) { g.pads[at].k = 1; note(at, 0.13); if (at === g.seq[g.got]) hit(g, true); else { slip(g); g.last = at; return; } } g.last = at; }
        g.at = [g.x, g.y + 1.25 + Math.sin(g.t * 3) * 0.1, g.z, g.t * 2.6]; } },

    rain: { r: 3, fast: 11, leave: 14,
      make(g) { g.need = T.rainNeed; g.drops = []; g.at = [g.x, g.y + 0.9, g.z, 0]; },
      begin(g) { for (const q of g.drops) q.end = 1; g.left = T.rainN; g.mt = 0.9; g.missed = 0; g.got = 0; },
      tick(g, dt, p) {
        g.mt -= dt; g.at = [g.x, g.y + 0.9 + Math.min(30, g.t * g.t * 26), g.z, g.t * 14]; g.k.mesh.visible = g.t < 0.8;
        if (g.mt <= 0 && g.left > 0) { g.left--; g.mt = T.rainGap - 0.06 * g.lvl + 0.12 * g.ease; const l = g.lastDrop || p; let x = g.x, z = g.z; for (let i = 0; i < 8; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 3; x = g.x + Math.cos(a) * r; z = g.z + Math.sin(a) * r; if (Math.hypot(x - l.x, z - l.z) > 1.7) break; } g.lastDrop = { x, z };
          const y = W.surfaceAt(x, z), sh = put(g, DISC, lit({ color: 0x1f1a3d, opacity: 0.35, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), x - g.x, y - g.y + 0.06, z - g.z), rm = put(g, RIM, lit({ color: 0xffc21f, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), x - g.x, y - g.y + 0.07, z - g.z); g.drops.push({ x, y, z, t: 0, m: twin(g), sh, rm }); chirp(1300, 700, 0.3, 'sine', 0.03); }
        const TF = T.rainFall + 0.2 * g.ease - 0.08 * g.lvl; let end = false;
        for (const q of g.drops.slice()) { q.t += dt / TF; const h = 9 * (1 - q.t * q.t), near = Math.hypot(p.x - q.x, p.z - q.z) < T.rainR; q.m.position.set(q.x - g.x, q.y - g.y + h + 0.3, q.z - g.z); q.m.rotation.y += dt * 9; q.sh.scale.setScalar(0.3 + 0.45 * q.t); q.rm.scale.setScalar(Math.max(0.01, 0.75 + 1.6 * (1 - q.t))); q.rm.material.color.setHex(near ? 0x7dffb0 : 0xffc21f);
          if (!q.end && !end && near && h < 1.7 + Math.max(0, p.y - q.y)) { q.end = 1; if (hit(g)) end = true; else W.burst(q.x, q.y + 1.8, q.z, '✨', 3, { spread: 1.5, up: 2.5, size: 0.4 }); }
          if (q.end || q.t >= 1) { if (!q.end) { g.missed++; W.burst(q.x, q.y + 0.2, q.z, '💨', 2, { spread: 1.2, up: 1, size: 0.5 }); chirp(200, 90, 0.12, 'sine', 0.1); } g.grp.remove(q.m, q.sh, q.rm); q.sh.material.dispose(); q.rm.material.dispose(); g.drops.splice(g.drops.indexOf(q), 1); } }
        if (g.over) return;
        if (g.missed > T.rainN - g.need || (!g.left && !g.drops.length)) slip(g); } },

    balloons: { r: 2, fast: 10, leave: 12,
      make(g) { g.need = 3; g.bs = [0, 1, 2].map(i => { const b = solid(g, model('balloon' + i, m => { m.add(GEO.SPHERE, [0xff5c8a, 0xffc21f, 0x38a8f8][i], 0, 0, 0, 0, 0, 0, 0.78, 0.95, 0.78); m.add(GEO.CONE, [0xe0457a, 0xe0a510, 0x2a8ad8][i], 0, -0.5, 0, 0, 0, 0, 0.16, 0.12, 0.16); m.add(GEO.CYL8, 0xffffff, 0, -0.95, 0, 0, 0, 0, 0.015, 0.8, 0.015); })); b.userData.a = i / 3 * TAU; return b; }); },
      begin() { /* nothing to lose here: it only takes time */ },
      tick(g, dt, p) {
        g.fly = Math.max(0, (g.fly || 0) - dt * 1.1); const n = g.bs.length - g.got, low = Math.max(0, g.t - 14) * 0.05;   // after a while they sink
        for (const b of g.bs) { if (!b.visible) continue; b.userData.a += dt * (0.5 + 0.35 * g.got + 0.15 * g.lvl) * (g.sp || 1); const a = b.userData.a, x = Math.cos(a) * 1.35, z = Math.sin(a) * 1.35, y = Math.max(1.8, T.balloonY + Math.sin(g.t * 1.7 + a) * 0.18 - low) + g.fly; b.position.set(x, y, z);
          const d = Math.hypot(p.x - g.x - x, p.z - g.z - z), head = p.y - g.y + 1.75; if (d < 0.95 && head > y - 0.4 && p.y - g.y < y + 0.6) { b.visible = false; W.burst(g.x + x, g.y + y, g.z + z, '✨', 5, { spread: 3, up: 3, size: 0.45 }); if (G.chaos) G.chaos.sfx.pop(); g.sp = -(g.sp || 1); g.fly = 1.5; if (hit(g)) return;   // the others shoot up out of reach, and sink back
            } }
        g.at = [g.x, g.y + 1.1 + n * 0.42 + Math.sin(g.t * 2) * 0.08, g.z, g.t * 1.4]; } },
  };
  const RIMG = { back: keepG(new THREE.CircleGeometry(0.95, 48)), track: keepG(new THREE.RingGeometry(0.62, 0.86, 48)), hand: keepG(new THREE.PlaneGeometry(0.42, 0.07).translate(0.71, 0, 0)) };
  const turn = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };

  if (window.CFTSnagMore) Object.assign(KINDS, window.CFTSnagMore({ G, W, U, THREE, GEO, T, TX, P, put, solid, model, lit, twin, keepG, hit, slip, win, chirp, note, turn, clamp, pick, DISC, RIM, KINDS: () => KINDS }));

  // ------------------------------------------------------------------ one game from start to end
  function start(k) {
    const s = step(k.mission), n = s.n; let kind = S.kindOf(k), at = { x: k.x, z: k.z }, perched = (k.lift || 0) > 0.3 || W.roofAt(k.x, k.z) != null;
    const o = [kind].concat(order()); for (const q of o) { kind = q; if (KINDS[q].place) { const g1 = KINDS[q].place(); if (!g1) continue; at = g1; break; } if (!KINDS[q].r) { if (q === 'run' && perched) { const w = W.nearestWalk(k.x, k.z, 30); if (!w || !W.clearAt(w.x, w.z, 0.5)) continue; at = { x: w.x, z: w.z }; } break; } const g0 = ground(k.x, k.z, KINDS[q].r); if (g0) { at = g0; break; } }
    st().last = st().last.filter(q => q !== kind).concat(kind).slice(-T.recent);
    const kd = KINDS[kind], done = st().n, g = S.g = { k, kind, id: k.mission, x0: at.x, z0: at.z, x: at.x, z: at.z, t: 0, wait: 0.75, got: 0, need: 0, ease: 0, miss: 0, tired: 0, lvl: done < 3 ? 0 : clamp((k.idx === n - 1 ? 1 : 0) + (done > 12 ? 1 : 0) + (st().streak > 4 ? 1 : 0), 0, 3), grp: new THREE.Group() };
    g.y = kind === 'dial' ? k.gy : W.surfaceAt(at.x, at.z); g.from = [k.mesh.position.x, k.mesh.position.y, k.mesh.position.z]; g.grp.position.set(g.x, g.y, g.z); W.scene.add(g.grp); if (k.beam) k.beam.visible = false;
    kd.make(g); kd.begin(g); show(g); W.pop(g.x, g.y + 2.7, g.z, TX.kinds[kind].word, '#ffc21f', 1.2); chirp(420, 840, 0.14, 'square', 0.06); later(110, () => chirp(840, 1260, 0.16, 'square', 0.06));
    return g;
  }
  function hit(g, quiet) { g.got++; pulse(true); if (!quiet) chirp(520 * Math.pow(1.19, g.got), 700 * Math.pow(1.19, g.got), 0.16, 'triangle', 0.13); if (g.got >= g.need) { win(g); return true; } return false; }
  function slip(g) {
    g.miss++; g.ease = g.miss; st().streak = 0; pulse(false); chirp(240, 110, 0.28, 'sawtooth', 0.05);
    if (g.miss >= T.give) { W.pop(P().x, P().y + 2.6, P().z, pick(TX.give), '#ffffff', 0.9); win(g, true); return; }
    W.pop(P().x, P().y + 2.6, P().z, pick(TX.miss), '#ff9a7a', 0.9); g.wait = 0.55; KINDS[g.kind].begin(g);
  }
  function win(g, given) {
    if (g.over) return; g.over = true; if (KINDS[g.kind].act) S.eT = G.rt.t + 0.7; const s = st(), stars = given ? 0 : g.miss ? 1 : g.t < KINDS[g.kind].fast ? 3 : 2, k = g.k, p = P(), x = g.at ? g.at[0] : g.x, y = g.at ? Math.min(g.at[1], g.y + 3) : g.y + 1, z = g.at ? g.at[2] : g.z;
    s.n++; api.bump('snags');
    if (stars) {
      s.streak = g.miss ? 0 : s.streak + 1; s.best = Math.max(s.best, s.streak); if (stars === 3) { s.perfect++; api.bump('snagperfect'); }
      const worth = (F && F.worth ? F.worth('snag') : 1) * (1 + 0.25 * Math.min(4, Math.max(0, s.streak - 1))), pay = Math.max(1, Math.round((T.pay + G.level() * T.payLvl) * stars * worth));
      G.addMoney(pay, 'nice catch'); G.addXp(Math.round(T.xp * stars * worth), 'explore');
      const word = (stars === 3 ? pick(TX.perfect) : stars === 2 ? pick(TX.good) : pick(TX.ok)) + (s.streak > 1 ? ' ×' + s.streak : '');
      W.pop(p.x, p.y + 2.9, p.z, word, stars === 3 ? '#ffd23f' : '#7dffb0', stars === 3 ? 1.5 : 1.15);
      W.burst(x, y, z, '⭐', 3 + stars * 3, { spread: 3.5, up: 5 }); W.burst(x, y, z, '🪙', 2 + stars, { spread: 2.5, up: 5.5, size: 0.4 }); if (stars === 3) W.burst(x, y + 0.5, z, '🎉', 8, { spread: 4, up: 6 });
      [0, 1, 2, 3].slice(0, 1 + stars).forEach((i, j) => { later(j * 85, () => note(i, 0.12)); }); W.pose = 'cheer'; setTimeout(() => { if (alive && W.pose === 'cheer') W.pose = null; }, 700); if (W.mood) W.mood(null, 'joy', 2);
    }
    k.x = x; k.z = z; k.gy = y - k.hi; k.free = true; G.dirty(); close(g); api.collect(k);
  }
  function close(g) {   // the props go, the thing is an ordinary one again
    if (S.g !== g) return; S.g = null; W.scene.remove(g.grp); g.grp.traverse(o => { if (o.isMesh && mats.includes(o.material)) { mats.splice(mats.indexOf(o.material), 1); o.material.dispose(); } }); if (g.wg) g.wg.dispose();
    const k = g.k; k.mesh.visible = true; k.mesh.position.set(k.x, k.gy + k.hi, k.z); if (k.beam) k.beam.visible = true; card.hidden = true; shown = ''; card.classList.remove('good', 'bad');
  }
  // you are within reach of a thing that puts up a fight (cft-game.js managePickups)
  S.reached = function (k) {
    if (S.g || F && F.dying || G.cine && G.cine.playing) return;
    if (W.ride().mode === 'drive') { if (G.rt.t > rideTold) { rideTold = G.rt.t + 12; U.toast(TX.ride); } return; }
    if (F && F.monsters.some(m => !m.dead && m.mad > G.rt.t && Math.hypot(m.x - P().x, m.z - P().z) < 10)) return;   // first things first
    start(k);
  };
  S.interaction = p => { const g = S.g; if (!g || g.over || g.wait > 0 || !KINDS[g.kind].act || Math.hypot(p.x - g.x, p.z - g.z) > (KINDS[g.kind].reach || 5.5)) return null; return KINDS[g.kind].act(g, p); };
  // E belongs to a game that is played with E: between its rounds too, and for a moment after it (2026-12-31: with more people about, the next press talked to a stranger)
  S.ownsE = p => { const g = S.g; return g ? !g.over && !!KINDS[g.kind].act && Math.hypot(p.x - g.x, p.z - g.z) <= (KINDS[g.kind].reach || 5.5) + 0.5 : G.rt.t < (S.eT || 0); };
  S.goal = id => { const g = S.g; return g && g.id === id ? { x: g.x, z: g.z } : null; };
  S.tick = function (dt, paused) {
    const g = S.g; if (!g) return; const p = P(), k = g.k;
    if (k.dead || !G.rt.pickups.includes(k) || !step(g.id)) { close(g); return; }
    if (W.ride().mode === 'drive' || F && F.dying || Math.hypot(p.x - g.x, p.z - g.z) > KINDS[g.kind].leave) { close(g); return; }   // you walked off: it waits where it was
    if (paused) return;
    if (g.t < 0.6 && W.ride().mode === 'foot') { const d = turn(Math.atan2(-(g.x - p.x), -(g.z - p.z)) - W.cam.yaw); if (Math.abs(d) > 0.35) W.cam.yaw += d * Math.min(1, dt * 5); }   // look at it once, then the camera is yours again
    if (g.wait > 0) { g.wait -= dt; if (g.t) return; } else { g.t += dt; KINDS[g.kind].tick(g, dt, p); if (g.over) return; show(g); }
    if (g.at) { const m = k.mesh, q = Math.min(1, g.t * 4), f = g.from; m.position.set(f[0] + (g.at[0] - f[0]) * q, f[1] + (g.at[1] - f[1]) * q, f[2] + (g.at[2] - f[2]) * q); m.rotation.y = g.at[3]; }
  };
  S.model = kind => { const g = { k: { mesh: new THREE.Object3D(), sz: 1 }, grp: new THREE.Group(), x: 0, y: 0, z: 0, t: 0, got: 0, lvl: 0, ease: 0 }; KINDS[kind].make(g); return g; };   // for the showroom
  S.test = { KINDS, start: (k, kind) => { const f = S.kindOf; S.kindOf = () => kind; try { return start(k); } finally { S.kindOf = f; } }, chosen, ground, order, close };
  S.destroy = function () { alive = false; if (S.g) close(S.g); card.remove(); for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); };
  st();
  return S;
}
window.CFTSnag = { attach };
})();
