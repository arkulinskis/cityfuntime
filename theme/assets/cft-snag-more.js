/* City Fun Time: ten more small games round the things you collect (2026-12-30, the user: "i like the mini games you made like catching the
   object, jumping on balloons, and small cup selection.. to keep it fresh let's add 10 more random mini games like that"). cft-snag.js
   runs them with its own six and explains make / begin / tick / act, hit / slip / win. Words: D.SNAG.kinds, numbers: D.TUNE.snag. All of
   them are walking, jumping and E:
     mole    it pops up from four holes: E beside it, four times         rope    a bar sweeps round low: jump over it four times
     warm    it is buried near by: the beeps say warmer, colder, E digs   gate    two turning walls of light: walk in through the gaps
     sneak   it looks round now and then: stand still, then creep on      odd     six of them, one behaves differently: E at that one
     header  keep it in the air with your head, five times                pairs   six cards, three pairs, turn them with E
     tug     it holds on to the ground: hammer E                          floor   the floor gets hot: only the green tile is safe
   Another one: add it here, its words in D.SNAG.kinds and its robot in tools/live/snagtest.js. */
(function () {
'use strict';
const TAU = Math.PI * 2;
window.CFTSnagMore = function (K) {
  const { G, W, U, THREE, GEO, T, TX, P, put, solid, model, lit, twin, keepG, hit, slip, win, chirp, note, turn, clamp, pick, DISC, RIM } = K;
  const FLAT = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, TILE = keepG(new THREE.PlaneGeometry(1.46, 1.46).rotateX(-Math.PI / 2)), walls = {};
  const ring = (g, r, c) => { const m = put(g, RIM, lit(Object.assign({ color: c || 0xffc21f }, FLAT)), 0, 0.06, 0); m.scale.setScalar(r); return m; };
  const off = (g, x, z) => Math.hypot(P().x - g.x - x, P().z - g.z - z);   // how far you are from a point of the game
  const up = (g, x, z) => W.surfaceAt(g.x + x, g.z + z) - g.y;              // the ground there
  const nearest = (l, max) => { let b = null, bd = max; for (const q of l) if (q.d < bd) { bd = q.d; b = q; } return b; };
  const mark = (g, q, s) => { g.mark.visible = !!q; if (q) { g.mark.position.set(q.x, q.y + 0.05, q.z); g.mark.scale.setScalar(s + Math.sin(g.t * 8) * 0.04); } };
  return {
    mole: { r: 2.4, fast: 10, leave: 11,
      make(g) { g.need = 4; g.gone = 0; g.holes = [0, 1, 2, 3].map(i => { const a = i / 4 * TAU + 0.6, x = Math.cos(a) * 1.7, z = Math.sin(a) * 1.7, y = up(g, x, z);
        put(g, DISC, lit(Object.assign({ color: 0x120e1f }, FLAT)), x, y + 0.05, z).scale.setScalar(0.62); solid(g, model('mound', m => { for (let j = 0; j < 14; j++) { const b = j / 14 * TAU, s = 0.24 + (j * 7 % 5) * 0.03; m.add(GEO.SPHERE, j % 3 ? 0x6b4a33 : 0x7d5a40, Math.cos(b) * 0.7, 0.03, Math.sin(b) * 0.7, 0, 0, 0, s, s * 0.7, s); } }), x, y, z); return { x, y, z }; }); g.mark = ring(g, 1); },
      begin(g) { g.mode = 'down'; g.mt = 0.5; g.gone = 0; },
      tick(g, dt) {
        g.mt -= dt; const h = g.h;
        if (g.mode === 'down' && g.mt <= 0) { const l = g.holes.filter(q => q !== h); g.h = pick(l); g.mode = 'up'; g.full = g.mt = T.moleUp + 0.4 * g.ease - 0.12 * g.lvl; chirp(260, 760, 0.12, 'square', 0.06); W.burst(g.x + g.h.x, g.y + g.h.y + 0.2, g.z + g.h.z, '💨', 2, { spread: 1, up: 1.5, size: 0.35 }); }
        else if (g.mode === 'up' && g.mt <= 0) { g.mode = 'down'; g.mt = 0.35; if (++g.gone >= 3) { slip(g); return; } }
        const q = g.h, on = g.mode === 'up'; g.k.mesh.visible = on; g.near = on && off(g, q.x, q.z) < 1.75; mark(g, g.near ? q : null, 0.95);
        if (q) g.at = [g.x + q.x, g.y + q.y - 0.2 + 0.85 * (on ? Math.min(1, (g.full - g.mt) * 6, g.mt * 6) : 0), g.z + q.z, g.t * 5]; },
      act: g => ({ t: TX.e.mole, fn() { if (g.near) { W.pop(g.x + g.h.x, g.y + 1.5, g.z + g.h.z, pick(TX.bonk), '#ffc21f', 0.9); g.gone = 0; g.near = false; g.mode = 'down'; g.mt = 0.4; hit(g); } else chirp(180, 120, 0.1, 'triangle', 0.09); } }) },

    rope: { r: 2.7, fast: 10, leave: 8,
      make(g) { g.need = 4; ring(g, 2.8); ring(g, 0.75, 0xffffff); solid(g, model('post', m => { m.add(GEO.CYL, 0x1f1a3d, 0, 0.08, 0, 0, 0, 0, 0.7, 0.16, 0.7); m.add(GEO.CYL, 0x6b4eff, 0, 0.5, 0, 0, 0, 0, 0.16, 0.9, 0.16); }), 0, 0, 0);
        g.bar = solid(g, model('sweep', m => { for (let i = 0; i < 7; i++) m.box(0.385, 0.16, 0.16, i % 2 ? 0xffffff : 0xff3b5c, 0.2 + i * 0.385, 0, 0); m.add(GEO.SPHERE, 0xffc21f, 2.72, 0, 0, 0, 0, 0, 0.3, 0.3, 0.3); }), 0, 0.32, 0); g.at = [g.x, g.y + 1.25, g.z, 0]; },
      begin(g) { const p = P(); g.a = Math.atan2(p.z - g.z, p.x - g.x) + Math.PI; g.was = null; },   // it starts on the other side
      tick(g, dt, p) {
        g.a += dt * (T.ropeV + 0.28 * g.got + 0.15 * g.lvl) * (g.ease ? 0.8 : 1); g.bar.rotation.y = -g.a; g.at = [g.x, g.y + 1.25 + Math.sin(g.t * 3) * 0.06, g.z, g.t * 2.6];
        const d = off(g, 0, 0), inside = d > 0.7 && d < 2.85, q = turn(g.a - Math.atan2(p.z - g.z, p.x - g.x)); g.say = inside ? null : TX.rope.stand;
        if (inside && g.was != null && g.was < 0 && q >= 0 && q - g.was < 1) { if (p.y - g.y > 0.4) { if (hit(g)) return; } else { W.burst(p.x, p.y + 0.3, p.z, '💫', 4, { spread: 2, up: 2.5, size: 0.4 }); slip(g); return; } }
        g.was = inside ? q : null; } },

    warm: { r: 1.5, fast: 11, leave: 15, reach: 13,
      make(g) { g.need = 0; g.halo = put(g, DISC, lit(Object.assign({ color: 0x38a8f8, opacity: 0.5 }, FLAT))); g.beep = 0; },
      begin(g) { if (g.spot) return; const p = P(); let b = null; for (let i = 0; i < 120 && !b; i++) { const a = Math.random() * TAU, r = 3 + Math.random() * 4, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; if (W.clearAt(x, z, 0.6) && W.roofAt(x, z) == null && !W.carAt(x, z, 0.8) && Math.abs(W.surfaceAt(x, z) - g.y) < 0.8 && Math.hypot(x - p.x, z - p.z) > (i < 90 ? 5.5 : 4) && (i > 60 || !W.onStreet(x, z))) b = { x, z }; } g.spot = b || { x: g.x, z: g.z }; },
      tick(g, dt, p) {
        const s = g.spot, d = Math.hypot(p.x - s.x, p.z - s.z), h = clamp(1 - (d - 1) / 7, 0, 1), i = d < T.warmR ? 4 : h > 0.72 ? 3 : h > 0.45 ? 2 : h > 0.2 ? 1 : 0; g.d = d; g.k.mesh.visible = g.t < 0.5; g.at = g.t < 0.5 ? [g.x, g.y + 0.6 - g.t * 2, g.z, g.t * 20] : [s.x, W.surfaceAt(s.x, s.z) + 0.3, s.z, 0]; g.say = TX.warm[i];
        g.halo.position.set(p.x - g.x, p.y - g.y + 0.06, p.z - g.z); g.halo.material.color.setHex([0x38a8f8, 0x7fd4ff, 0xffc21f, 0xff8a1f, 0xff2d3f][i]); g.halo.scale.setScalar(0.6 + 0.5 * h + 0.1 * Math.max(0, g.beep * 3));
        if ((g.beep -= dt) <= 0) { g.beep = 0.95 - 0.8 * h; chirp(300 + 900 * h, 300 + 900 * h, 0.07, 'triangle', 0.08); } },
      act: g => ({ t: TX.e.warm, fn() { const p = P(); W.burst(p.x, p.y + 0.2, p.z, '🟤', 5, { spread: 1.6, up: 3, size: 0.3 }); if (Math.hypot(p.x - g.spot.x, p.z - g.spot.z) < T.warmR + 0.5 * g.ease) win(g); else slip(g); } }) },

    gate: { r: 3.7, fast: 9, leave: 11,
      make(g) { g.need = 2; g.rs = [[2.9, 0.85, 0x5ce1ff], [1.6, -1.15, 0xff5cc8]].map(([r, v, c], i) => ({ r, v, a: i * 2, c, m: null })); g.at = [g.x, g.y + 0.8, g.z, 0]; },
      begin(g) {   // the gaps get wider with every miss; you start outside
        const w = T.gateW + 0.3 * g.ease - 0.08 * g.lvl; g.w = w; g.bumps = 0; g.got = 0; for (const q of g.rs) { const id = q.r + ':' + w.toFixed(2); walls[id] = walls[id] || keepG(new THREE.CylinderGeometry(q.r, q.r, 1.7, 56, 1, true, w / 2, TAU - w)); if (q.m) q.m.geometry = walls[id]; else q.m = put(g, walls[id], lit({ color: q.c, opacity: 0.55 }), 0, 0.85, 0); }
        const p = P(), dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 1; if (d < 3.2) { const e = { x: g.x + dx / d * 3.35, y: p.y, z: g.z + dz / d * 3.35 }; W.collide(e, 0.35, g.y); p.x = e.x; p.z = e.z; } g.pd = null; },
      tick(g, dt, p) {
        const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz) || 0.01, th = Math.atan2(dx, dz); g.cool = Math.max(0, (g.cool || 0) - dt); g.at = [g.x, g.y + 0.8 + Math.sin(g.t * 3) * 0.08, g.z, g.t * 2.6]; let now = d;
        g.rs.forEach((q, i) => { q.a += q.v * dt * (g.ease ? 0.8 : 1); q.m.rotation.y = q.a; q.m.material.opacity = 0.5 + 0.12 * Math.sin(g.t * 6 + i);
          if (g.over || (g.pd == null ? d : g.pd) < q.r || now >= q.r) return;
          if (Math.abs(turn(th - q.a)) < g.w / 2 - 0.08) { if (g.got === i) hit(g); return; }
          now = q.r + 0.12; p.x = g.x + dx / d * now; p.z = g.z + dz / d * now; if (!g.cool) { g.cool = 0.7; g.bump = true; W.burst(p.x, p.y + 1.1, p.z, '⚡', 3, { spread: 1.5, up: 2, size: 0.4 }); chirp(900, 200, 0.12, 'sawtooth', 0.05); } });
        if (g.over) return; g.pd = now; if (g.bump) { g.bump = false; if (++g.bumps >= 3) slip(g); } } },   // three bumps are one miss

    sneak: { r: 0, fast: 9, leave: 19,
      // open ground in a straight line, ten or twelve metres of it, from where you stand
      place() { const p = P(), y0 = W.surfaceAt(p.x, p.z), a0 = Math.random() * TAU; for (const len of [12, 9.5]) for (let i = 0; i < 24; i++) { const a = a0 + i / 24 * TAU, c = Math.cos(a), s = Math.sin(a); let y = y0, ok = true; for (let d = 0.8; ok && d <= len + 0.6; d += 0.8) { const x = p.x + c * d, z = p.z + s * d, yy = W.surfaceAt(x, z); ok = W.clearAt(x, z, 0.5) && W.roofAt(x, z) == null && !W.carAt(x, z, 0.5) && Math.abs(yy - y) < 0.4 && !W.onStreet(x, z); y = yy; } if (ok) return { x: p.x + c * len, z: p.z + s * len }; } return null; },
      make(g) { g.need = 0; g.eyes = solid(g, model('stare', m => { for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0xffffff, s * 0.17, 0, 0, 0, 0, 0, 0.3, 0.36, 0.2); m.add(GEO.SPHERE, 0x15131f, s * 0.17, 0, -0.08, 0, 0, 0, 0.13, 0.17, 0.09); } }), 0, 1.35, 0); g.cone = ring(g, 1.35); g.back = 0; },
      begin(g) { g.mode = 'away'; g.mt = 0.65; g.px = null; g.wait = Math.min(g.wait, 0.35); },
      tick(g, dt, p) {
        const dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), v = g.px == null ? 0 : Math.hypot(p.x - g.px, p.z - g.pz) / Math.max(dt, 1e-3); g.px = p.x; g.pz = p.z; g.v = v; g.mt -= dt;
        if (g.mode === 'away' && (g.mt <= 0 || v > Math.max(T.sneakRun, W.ride().walk * G.speedMul() * 1.25))) { g.mode = 'turn'; g.mt = T.sneakTurn + 0.15 * g.ease; chirp(500, 900, 0.1, 'square', 0.06); }   // it hears you run
        else if (g.mode === 'turn' && g.mt <= 0) { g.mode = 'look'; g.mt = 0.9 + 0.2 * g.lvl; }
        else if (g.mode === 'look') { if (v > 0.7) { W.pop(g.x, g.y + 2.1, g.z, pick(TX.seen), '#ff5c8a', 1); slip(g); g.mode = 'away'; g.mt = 0.9; return; } if (g.mt <= 0) { g.mode = 'away'; g.mt = 0.7 + Math.random() * 0.8 + 0.3 * g.ease; } }
        const look = g.mode === 'look', to = Math.atan2(-dx, -dz) + (g.mode === 'away' ? Math.PI : g.mode === 'turn' ? 1.2 : 0); g.back += turn(to - g.back) * Math.min(1, dt * 14); g.eyes.rotation.y = g.back; g.eyes.scale.setScalar(look ? 1.25 : 1); g.cone.material.color.setHex(look ? 0xff2d3f : g.mode === 'turn' ? 0xffc21f : 0x7dffb0); g.say = TX.sneak[look || g.mode === 'turn' ? 1 : 0];
        g.at = [g.x, g.y + 0.62, g.z, g.back]; if (d < 1.4) win(g); } },

    odd: { r: 2.8, fast: 9, leave: 11,
      make(g) { g.need = 2; g.c = [0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * TAU, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2; return { x, z, y: up(g, x, z), m: twin(g), s: g.k.sz || 1, d: 9 }; }); g.mark = ring(g, 0.7); },
      begin(g) { let i; do i = Math.floor(Math.random() * 6); while (i === g.i); g.i = i; let h; do h = Math.floor(Math.random() * 3); while (h === g.how); g.how = h; g.show = 0; },   // 0 the others hop, it stays put · 1 it hops against the beat · 2 it is smaller
      tick(g, dt) {
        g.show += dt; g.k.mesh.visible = false; const soft = 1 + 0.25 * g.ease - 0.12 * g.lvl;
        g.c.forEach((q, i) => { const me = i === g.i, b = Math.abs(Math.sin(g.t * 4 + (me && g.how === 1 ? Math.PI / 2 : 0))) * (me && g.how === 0 ? 0 : 0.42); q.m.position.set(q.x, q.y + 0.55 + b, q.z); q.m.rotation.y = g.t * 2; q.m.scale.setScalar(q.s * Math.min(1, g.show * 5) * (me && g.how === 2 ? 1 - 0.22 * soft : 1)); q.d = off(g, q.x, q.z); });
        g.near = g.show > 0.3 ? nearest(g.c, 1.5) : null; mark(g, g.near, 0.7); const c = g.c[g.i]; g.at = [g.x + c.x, g.y + c.y + 0.6, g.z + c.z, 0]; },
      act: g => (g.near ? { t: TX.e.odd, fn() { const ok = g.near === g.c[g.i]; W.burst(g.x + g.near.x, g.y + g.near.y + 1, g.z + g.near.z, ok ? '✨' : '💨', 4, { spread: 1.8, up: 2.5, size: 0.4 }); if (ok) { if (!hit(g)) again('odd', g); } else slip(g); } } : null) },

    header: { r: 2.7, fast: 11, leave: 11,
      make(g) { g.need = 5; g.sh = put(g, DISC, lit(Object.assign({ color: 0x1f1a3d, opacity: 0.35 }, FLAT))); g.rm = ring(g, 1); g.b = { x: 0, z: 0 }; },
      begin(g) { g.got = 0; g.b = { x: g.b.x, z: g.b.z }; aim(g, true); },
      tick(g, dt, p) {
        const b = g.b; b.t += dt / b.T; const q = b.t, x = b.x0 + (b.x - b.x0) * Math.min(1, q), z = b.z0 + (b.z - b.z0) * Math.min(1, q), h = q < 1 ? 1.95 + 4 * 2.3 * q * (1 - q) : 1.95 - (q - 1) * b.T * 7, near = off(g, b.x, b.z) < T.headR + 0.15 * g.ease;
        g.sh.position.set(b.x, b.y + 0.06, b.z); g.sh.scale.setScalar(0.3 + 0.35 * Math.min(1, q)); g.rm.position.set(b.x, b.y + 0.07, b.z); g.rm.scale.setScalar(T.headR * 0.8 + 1.2 * Math.max(0, 1 - q)); g.rm.material.color.setHex(near ? 0x7dffb0 : 0xffc21f); g.at = [g.x + x, g.y + b.y + Math.max(0.2, h), g.z + z, g.t * 5];
        if (q >= 1 && near && h > 1.2) { W.burst(g.x + x, g.y + h, g.z + z, '✨', 3, { spread: 1.5, up: 2, size: 0.4 }); if (!hit(g)) aim(g); return; }
        if (h <= 0.25) { W.burst(g.x + x, g.y + b.y + 0.2, g.z + z, '💨', 3, { spread: 1.3, up: 1, size: 0.5 }); slip(g); } } },

    pairs: { r: 3, fast: 17, leave: 11,
      make(g) { g.need = 3; const l = [0, 0, 1, 1, 2, 2]; for (let i = 5; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
        g.c = l.map((v, i) => { const x = (i % 3 - 1) * 1.75, z = (i < 3 ? -1 : 1) * 1.1, m = solid(g, model('card' + v, b => { b.box(1.05, 0.05, 1.35, 0x6b4eff, 0, 0.03, 0); b.box(0.6, 0.02, 0.9, 0xffc21f, 0, 0.06, 0); b.box(1.05, 0.05, 1.35, [0xff5c8a, 0x35c46a, 0x38a8f8][v], 0, -0.02, 0); for (let n = 0; n <= v; n++) b.add(GEO.CYL, 0xffffff, 0, -0.05, (n - v / 2) * 0.36, 0, 0, 0, 0.27, 0.03, 0.27); }), x, up(g, x, z) + 0.12, z); return { x, z, y: up(g, x, z), v, m, f: 0, open: false, won: false, d: 9 }; }); g.mark = ring(g, 0.8); g.turned = []; },
      begin(g) { g.look = 1.4 + 0.7 * g.ease; g.bad = 0; g.turned = []; for (const q of g.c) q.open = q.won; },   // all of them face up for a moment
      tick(g, dt) {
        g.look -= dt; if (g.shut && (g.shut -= dt) <= 0) { g.shut = 0; for (const q of g.turned) q.open = false; g.turned = []; if (++g.bad >= T.pairsBad) { slip(g); return; } }
        for (const q of g.c) { const to = q.open || q.won || g.look > 0 ? 1 : 0; q.f += clamp(to - q.f, -dt * 5, dt * 5); q.m.rotation.x = q.f * Math.PI; q.m.position.y = q.y + 0.12 + Math.sin(q.f * Math.PI) * 0.6; q.d = q.open || q.won ? 9 : off(g, q.x, q.z); }
        g.near = g.look > 0 || g.shut ? null : nearest(g.c, 1.4); mark(g, g.near, 0.8); g.say = g.look > 0 ? TX.pairs.watch : TX.pairs.pick; g.at = [g.x, g.y + 1.7 + Math.sin(g.t * 3) * 0.1, g.z, g.t * 2.6]; },
      act: g => (g.near ? { t: TX.e.pairs, fn() { const q = g.near; q.open = true; g.near = null; g.turned.push(q); note(q.v, 0.12); if (g.turned.length < 2) return; const [a, b] = g.turned; if (a.v === b.v) { a.won = b.won = true; g.turned = []; hit(g); } else g.shut = 0.9; } } : null) },

    tug: { r: 0, fast: 6, leave: 7,
      make(g) { g.need = 5; g.v = 0; g.pile = solid(g, model('dirt', m => { for (let j = 0; j < 12; j++) { const b = j / 12 * TAU, s = 0.26 + (j * 5 % 4) * 0.05; m.add(GEO.SPHERE, j % 2 ? 0x6b4a33 : 0x7d5a40, Math.cos(b) * 0.36, 0.04, Math.sin(b) * 0.36, 0, 0, 0, s, s * 0.8, s); } }), 0, 0, 0); },
      begin() { /* nothing to lose: it only pulls back */ },
      tick(g, dt) {
        g.v = Math.max(0, g.v - dt * (T.tugBack + 0.04 * g.lvl) * (g.t > 9 ? 0.4 : 1)); g.kick = Math.max(0, (g.kick || 0) - dt * 6); g.got = Math.min(4, Math.floor(g.v * 5)); g.at = [g.x + Math.sin(g.t * 31) * 0.05 * g.kick, g.y - 0.05 + g.v * 0.75 + g.kick * 0.1, g.z, Math.sin(g.t * 9) * 0.35]; g.pile.scale.setScalar(1 + g.kick * 0.08); },
      act: g => ({ t: TX.e.tug, fn() { g.v += T.tug; g.kick = 1; chirp(200 + 500 * g.v, 260 + 640 * g.v, 0.07, 'triangle', 0.1); if (Math.random() < 0.5) W.burst(g.x, g.y + 0.2, g.z, '🟤', 1, { spread: 1.5, up: 2.5, size: 0.25 }); if (g.v >= 1) { W.pop(g.x, g.y + 1.8, g.z, pick(TX.plop), '#ffc21f', 1.1); chirp(300, 1200, 0.2, 'sine', 0.12); win(g); } } }) },

    floor: { r: 3, fast: 12, leave: 9,
      make(g) { g.need = 4; g.c = []; for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * 1.55, z = (Math.floor(i / 3) - 1) * 1.55; g.c.push({ x, z, m: put(g, TILE, lit(Object.assign({ color: 0xffc21f, opacity: 0.6 }, FLAT)), x, up(g, x, z) + 0.06, z) }); } g.safe = 4; },
      begin(g) { const l = g.c.map((q, i) => i).filter(i => i !== g.safe && off(g, g.c[i].x, g.c[i].z) > 1.3 && off(g, g.c[i].x, g.c[i].z) < 3.6); g.safe = l.length ? pick(l) : 4; g.full = g.mt = T.floorT + 0.4 * g.ease - 0.1 * g.lvl - 0.05 * g.got; g.tock = 0; },
      tick(g, dt, p) {
        g.mt -= dt; const q = 1 - g.mt / g.full, on = g.c.findIndex(c => Math.abs(p.x - g.x - c.x) < 0.8 && Math.abs(p.z - g.z - c.z) < 0.8), blink = 0.45 + 0.3 * Math.abs(Math.sin(g.t * (5 + 9 * q)));
        g.c.forEach((c, i) => { const s = i === g.safe; c.m.material.color.setHex(s ? 0x35e07a : q > 0.6 ? 0xff2d3f : 0xffc21f); c.m.material.opacity = s ? 0.85 : blink; }); if ((g.tock -= dt) <= 0) { g.tock = 0.42 - 0.24 * q; chirp(420, 420, 0.04, 'square', 0.04); }
        g.at = [g.x, g.y + 2.5 + Math.sin(g.t * 3) * 0.1, g.z, g.t * 2.6]; if (g.mt > 0) return;
        for (const c of g.c) if (c !== g.c[g.safe]) W.burst(g.x + c.x, g.y + 0.3, g.z + c.z, '🔥', 1, { spread: 0.8, up: 3, size: 0.5 });
        if (on === g.safe || (on >= 0 && off(g, g.c[g.safe].x, g.c[g.safe].z) < 1.05)) { if (!hit(g)) again('floor', g); } else slip(g); } },
  };
  // the next round of a game that goes on after a hit
  function again(kind, g) { K.KINDS()[kind].begin(g); }
  // the ball's next arc: from here to a new spot a step or two from you
  function aim(g, first) { const b = g.b, p = P(); let x = 0, z = 0; for (let i = 0; i < 12; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 2.4; x = Math.cos(a) * r; z = Math.sin(a) * r; const d = Math.hypot(p.x - g.x - x, p.z - g.z - z); if (d > 1.2 && d < 3) break; } g.b = { x0: b.x, z0: b.z, x, z, y: up(g, x, z), t: 0, T: (first ? 2 : T.headT) + 0.25 * g.ease - 0.08 * g.lvl }; }
};
})();
