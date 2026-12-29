/* City Fun Time: small surprises (2026-12-29). The user: "There are a lot of random things i remember noticing last time, now I don't see
   them as much. Add more surprising stuff ... Add more random events and happenings."

   Now and then something small just happens near you (cft-fun F.whim: one clock with the street events, about every 15 minutes): no banner, no clock, no goal. You can watch it, or do something with it.
   (The big street events with a banner are cft-fun.js / cft-chaos.js / cft-wacky.js.) Fourteen of them:
   piano · cheese (stop it) · manhole (E) · cloud (it follows you; stand still with it) · phone (E: answer) · ducks · trolley · hat (catch it)
   door (walk through: you are on a roof) · statue (E) · letter · couch · can (a free super power, cft-super.js) · mirror (somebody copies you)

   const Q = CFTSurprise.attach(G, api)   by cft-game.js (G.surprise = Q). api: {bump, spawnPickup}
   Q.start(id) · Q.now (what is happening) · Q.stop() · Q.interaction(p) (E) · Q.tick(dt, paused) · Q.ids
   Words and numbers: D.SURPRISE (cft-rogues-data.js). Counter: surprises. Tests: tools/live/roguestest.js (--rogues). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, SP = D.SURPRISE, L = SP.LINES, GEO = W.GEO, keep = W.keepGeo || (g => g);
  const LOW = !W.renderer.shadowMap.enabled;
  const P = () => W.player.pos, save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gy = (x, z) => W.standAt(x, z), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm);
  const synth = () => (G.chaos && G.chaos.synth) || { chirp() {}, noise() {} };
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const Q = { now: null };
  let alive = true, bag = [];
  const GEOS = {}; let VC = null;
  function shape(name, fn) { if (!GEOS[name]) { const m = new W.Merge(); fn(m); const o = m.mesh(); GEOS[name] = keep(o.geometry); VC = VC || o.material; } const o = new THREE.Mesh(GEOS[name], VC); o.castShadow = !LOW; return o; }
  const put = (e, o, x, z, y) => { o.position.set(x, y == null ? gy(x, z) : y, z); W.scene.add(o); e.objs.push(o); return o; };
  const person = (id, look) => { const l = Object.assign(W.randomLook(id.charCodeAt(1) * 131 + (id.charCodeAt(2) || 0)), look || {}), M = W.crowdModels ? W.crowdModels() : {}; if (M[id] && W.modelsOn && W.modelsOn()) { l.model = id; l.mk = 1 / (l.h || 1); } return W.person(l); };
  const spot = (a, b, r) => W.randomWalkSpot(P().x, P().z, a, b, (x, z) => W.clearAt(x, z, r || 0.7));
  const pay = (e, n, x, z) => { for (let i = 0; i < n; i++) api.spawnPickup(Math.random() < 0.12 ? 'cash' : 'coin', x + rnd(-1.6, 1.6), z + rnd(-1.6, 1.6)); };
  const runner = (x, z) => W.agentOn(x, z, false);
  const go = (a, o, sp, dt) => { W.agentAdvance(a, sp * dt, false); const q = W.agentPoint(a); o.x = q.x; o.z = q.z; o.ux = q.ux; o.uz = q.uz; o.y = q.y; return q; };
  const chord = (l, w) => l.forEach((f, i) => setTimeout(() => synth().chirp(f, f, 0.6, w || 'triangle', 0.07), i * 25));
  // a line of people (or ducks) that follow the first one along the pavement
  function parade(e, n, make, gap) { const q = spot(14, 30); if (!q) return false; e.a = runner(q.x, q.z); if (!e.a) return false; e.tr = []; e.l = []; for (let i = 0; i < n; i++) e.l.push({ obj: put(e, make(i), q.x, q.z), ph: i }); e.gap = gap; e.head = {}; go(e.a, e.head, 0, 0); return true; }
  function march(e, sp, dt, anim) { const q = go(e.a, e.head, sp, dt); if (!e.tr.length || Math.hypot(e.tr[0].x - q.x, e.tr[0].z - q.z) > 0.12) e.tr.unshift({ x: q.x, z: q.z, yaw: Math.atan2(-q.ux, -q.uz) }); if (e.tr.length > 400) e.tr.length = 400; e.l.forEach((o, i) => { const t = e.tr[Math.min(e.tr.length - 1, Math.floor(i * e.gap / 0.12))]; if (t) { o.x = t.x; o.z = t.z; o.obj.position.set(t.x, gy(t.x, t.z), t.z); o.obj.rotation.y = t.yaw; anim(o, i, sp, dt); } }); }

  const EV = {
    piano: {   // it was in tune when it left
      secs: 26, start(e) { const q = spot(9, 18, 1.6); if (!q || W.heightAt(q.x, q.z)) return false; e.x = q.x; e.z = q.z; e.y0 = gy(q.x, q.z); e.obj = put(e, W.decorMesh('piano'), q.x, q.z, e.y0 + 46); e.sh = put(e, new THREE.Mesh(keep(new THREE.CircleGeometry(1.5, 22).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })), q.x, q.z, e.y0 + 0.05); synth().chirp(1200, 300, 1.7, 'sine', 0.07); return true; },
      tick(e, dt) {
        if (!e.hit) { e.v = (e.v || 4) + 26 * dt; e.obj.position.y -= e.v * dt; e.obj.rotation.z = Math.sin(e.t * 5) * 0.3; e.sh.material.opacity = clamp(0.5 - (e.obj.position.y - e.y0) * 0.01, 0.05, 0.5);
          if (e.obj.position.y <= e.y0) { e.hit = 1; e.obj.position.y = e.y0; e.obj.rotation.z = 0.08; const p = P(), d = dist(e, p); chord([131, 139, 165, 196, 233, 311, 370, 523]); W.burst(e.x, e.y0 + 0.6, e.z, '🎵', 14, { spread: 6, up: 8 }); W.burst(e.x, e.y0 + 0.3, e.z, '💨', 10, { spread: 6, up: 2 }); W.pop(e.x, e.y0 + 3.4, e.z, 'PLONK!', '#ffc21f', 2); W.shakeAt(e.x, e.z, 0.4, 20); pay(e, 6, e.x, e.z); const by = W.nearestPed(e.x, e.z, 26); if (by) W.say(by.obj, pick(L.piano), 2.8); if (d < 2 && F.active()) F.hurt(F.maxHp() * 0.08); W.removeObj(e.sh); } }
        else if (dist(e, P()) < 1.9 && !(e.p > e.t)) { e.p = e.t + 0.35; const f = pick([262, 294, 330, 392, 440]); synth().chirp(f, f, 0.4, 'triangle', 0.08); W.burst(e.x, e.y0 + 1.5, e.z, '🎶', 1, { spread: 1, up: 2 }); }
      },
    },
    cheese: {   // a wheel of cheese, and everybody who loves it
      secs: 30, start(e) { if (!parade(e, 4, i => person(['m3', 'w7', 'm5', 'w12'][i]), 1.7)) return false; e.w = put(e, shape('gouda', m => { m.add(GEO.CYL, 0xf4b62c, 0, 0, 0, 0, 0, Math.PI / 2, 1.3, 0.42, 1.3); m.add(GEO.CYL, 0xe04a2f, 0, 0, 0, 0, 0, Math.PI / 2, 0.7, 0.45, 0.7); for (let i = 0; i < 7; i++) { const a = i * 0.9; m.add(GEO.SPHERE, 0xd99415, 0.2, Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0, 0, 0.08, 0.17, 0.17); m.add(GEO.SPHERE, 0xd99415, -0.2, Math.cos(a + 0.4) * 0.5, Math.sin(a + 0.4) * 0.5, 0, 0, 0, 0.08, 0.17, 0.17); } }), 0, 0); e.w.rotation.order = 'YXZ'; e.b = runner(e.head.x, e.head.z); e.c = {}; go(e.b, e.c, 6, 1); return !!e.b; },
      tick(e, dt) {
        if (!e.stop) { go(e.b, e.c, 6.4, dt); e.w.position.set(e.c.x, e.c.y + 0.65 + Math.abs(Math.sin(e.t * 6)) * 0.12, e.c.z); e.w.rotation.y = Math.atan2(-e.c.ux, -e.c.uz); e.w.rotation.x -= 9.8 * dt; if (dist(e.c, P()) < 1.8) { e.stop = e.t; G.sfx.bonk(); W.pop(e.c.x, e.c.y + 2.5, e.c.z, 'GOUDA CATCH!', '#ffc21f', 1.6); pay(e, 8, e.c.x, e.c.z); word('CHEESE STOPPED!', 'gold', 'they would like to thank you with cheese'); G.addHappy(3); } }
        march(e, e.stop ? (dist(e.head, e.c) > 3 ? 5 : 0) : 5.9, dt, (o, i, sp) => W.animate(o.obj, sp, dt, e.stop && !sp ? 'cheer' : 'air')); e.say = (e.say || 1) - dt; if (e.say < 0) { e.say = 2.6; W.say(pick(e.l).obj, e.stop ? 'Our hero! Of dairy!' : pick(L.cheese), 2); }
      },
    },
    manhole: {   // a hand with a question
      secs: 24, start(e) { const q = spot(5, 18, 0.8); if (!q) return false; e.x = q.x; e.z = q.z; e.y0 = gy(q.x, q.z); const hole = shape('mhole', m => { m.add(GEO.CYL, 0x14121c, 0, 0.02, 0, 0, 0, 0, 1.1, 0.03, 1.1); m.add(GEO.TORUS || GEO.CYL, 0x6b6b75, 0, 0.03, 0, Math.PI / 2, 0, 0, 1.15, 1.15, 0.5); m.add(GEO.CYL, 0x565660, 0.95, 0.05, 0.2, 0.05, 0, 0.1, 1.05, 0.07, 1.05); }); put(e, hole, q.x, q.z, e.y0); e.arm = put(e, shape('mhand', m => { m.add(GEO.CYL, 0x3f7a4a, 0, 0.35, 0, 0, 0, 0, 0.2, 0.7, 0.2); m.add(GEO.SPHERE, 0xf1c9a5, 0, 0.82, 0, 0, 0, 0, 0.26, 0.28, 0.16); for (let i = 0; i < 4; i++) m.add(GEO.SPHERE, 0xf1c9a5, -0.1 + i * 0.066, 1.02 - Math.abs(i - 1.5) * 0.02, 0, 0, 0, 0, 0.07, 0.24, 0.08); m.add(GEO.SPHERE, 0xf1c9a5, 0.16, 0.84, 0, 0, 0, -0.7, 0.08, 0.2, 0.09); }), q.x, q.z, e.y0 - 1.2); e.q = pick(L.manhole); return true; },
      tick(e, dt) { const up = e.away ? -1.3 : e.t > 0.6 ? 0 : -1.2; e.arm.position.y += (e.y0 + up - e.arm.position.y) * Math.min(1, dt * 6); e.arm.rotation.z = Math.sin(e.t * 5) * 0.25; const p = P(); e.arm.rotation.y = Math.atan2(e.x - p.x, e.z - p.z); if (!e.hi && e.t > 1) { e.hi = 1; W.say(e.arm, 'Psst!', 2.5); } if (e.away && e.t > e.away + 1.2) return true; },
      use(e) { return !e.away && dist(e, P()) < 2.8 && { t: '🫳 Talk to the hand', fn: () => { W.say(e.arm, e.q[0], 2.4); setTimeout(() => { if (Q.now === e && alive) W.say(e.arm, e.q[1], 2.6); }, 2300); e.away = e.t + 5; pay(e, 5, e.x + 1.2, e.z); G.sfx.pick(); } }; },
    },
    cloud: {   // it has picked you
      secs: 38, start(e) { e.obj = put(e, shape('sadcloud', m => { for (const [x, y, z, s] of [[0, 0, 0, 1.1], [0.55, -0.05, 0.1, 0.8], [-0.55, -0.05, 0, 0.85], [0.2, 0.25, 0.05, 0.75], [-0.25, 0.2, -0.1, 0.7]]) m.add(GEO.SPHERE, 0xb8c2d8, x, y, z, 0, 0, 0, s, s * 0.72, s * 0.8); for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0x1f1a3d, s * 0.2, 0.02, -0.46, 0, 0, 0, 0.09, 0.13, 0.05); m.add(GEO.SPHERE, 0x6fb7ff, s * 0.24, -0.14, -0.45, 0, 0, 0, 0.07, 0.12, 0.05); } m.box(0.16, 0.03, 0.03, 0x1f1a3d, 0, -0.17, -0.45); }), P().x + 6, P().z, P().y + 4.5); e.w = 0; W.say(e.obj, '...', 2); U.toast('🌧️ ' + pick(L.cloud)); return true; },
      tick(e, dt) { const p = P(), o = e.obj.position, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); const v = Math.min(5.6, d * 2) * dt; if (d > 0.05) { o.x += dx / d * v; o.z += dz / d * v; } o.y += (p.y + 3.3 + Math.sin(e.t * 2) * 0.12 - o.y) * Math.min(1, dt * 3); e.obj.rotation.y = W.player.face;
        if (e.ok) { e.obj.scale.setScalar(1 + e.ok * 0.1); e.ok += dt; o.y += dt * e.ok * 4; if (Math.random() < dt * 14) W.burst(o.x, o.y, o.z, pick(['🌈', '✨']), 1, { spread: 2, up: 1 }); return e.ok > 2.4; }
        e.r = (e.r || 0) - dt; if (e.r < 0) { e.r = 0.09; W.burst(o.x + rnd(-0.5, 0.5), o.y - 0.4, o.z + rnd(-0.4, 0.4), '💧', 1, { spread: 0.2, up: -2, size: 0.4, life: 0.8 }); }
        e.w = d < 1.6 && Math.abs(W.player.speed || 0) < 0.6 ? e.w + dt : 0; if (e.w > 3.5) { e.ok = 0.01; G.addHappy(6); G.sfx.done(); word('IT FEELS BETTER!', 'mint', pick(L.cloudOk)); pay(e, 5, p.x, p.z); } },
    },
    phone: {   // somebody is calling the nearest phone box
      secs: 32, start(e) { const q = spot(7, 17, 1); if (!q) return false; const s = W.standSpot ? W.standSpot(q.x, q.z, 0) : q; e.x = s.x; e.z = s.z; e.obj = put(e, W.decorMesh('booth'), s.x, s.z); e.obj.rotation.y = s.yaw || 0; e.y0 = gy(e.x, e.z); return true; },
      tick(e, dt) { if (e.done) return e.t > e.done + 5; e.r = (e.r || 0) - dt; if (e.r < 0) { e.r = 1.9; const v = 0.075 * clamp(1 - dist(e, P()) / 45, 0, 1); for (let i = 0; i < 8; i++) setTimeout(() => synth().chirp(i % 2 ? 880 : 740, i % 2 ? 880 : 740, 0.05, 'square', v), i * 55); W.pop(e.x, e.y0 + 3.4, e.z, 'RING RING!', '#ff5c8a', 1.1); e.k = 0.5; } e.k = Math.max(0, (e.k || 0) - dt); e.obj.rotation.z = Math.sin(e.t * 60) * 0.025 * (e.k > 0 ? 1 : 0); },
      use(e) { return !e.done && dist(e, P()) < 2.8 && { t: '☎️ Answer it', fn: () => { const q = pick(L.phone); e.done = e.t; e.obj.rotation.z = 0; W.say(e.obj, q[0], 5); U.feed('☎️', q[0]); pay(e, 4, e.x + 1, e.z); G.addHappy(2); G.sfx.pick(); void q[1]; } }; },
    },
    ducks: {   // the lights turn red for them
      secs: 32, start(e) { return parade(e, 9, i => { const d = W.animal('duck'); d.scale.multiplyScalar(i ? 0.8 : 1.7); return d; }, 0.95); },
      tick(e, dt) { march(e, 1.5, dt, (o, i) => { o.obj.position.y += Math.abs(Math.sin(e.t * 9 + i)) * 0.06; o.obj.rotation.z = Math.sin(e.t * 9 + i) * 0.1; }); e.say = (e.say || 1) - dt; if (e.say < 0) { e.say = rnd(3, 5); G.sfx.quack(rnd(0.9, 1.3)); const by = W.nearestPed(e.head.x, e.head.z, 14); if (by) { W.holdPed(by, 2.5, 'wave'); W.say(by.obj, pick(L.ducks), 2.4); } } if (!e.near && dist(e.head, P()) < 5) { e.near = 1; G.addHappy(3); U.feed('🦆', 'The front duck nodded at you. That does not happen to everybody.'); } },
    },
    trolley: {   // the bingo starts at four
      secs: 22, start(e) { return parade(e, 3, i => { const g = person(['w12', 'w9', 'w6'][i]); const c = shape('trolley', m => { m.box(0.62, 0.05, 0.95, 0xb8bec8, 0, 0.42, -0.85); for (const s of [-1, 1]) { m.box(0.03, 0.42, 0.95, 0xc9ced8, s * 0.31, 0.66, -0.85); m.box(0.03, 0.55, 0.03, 0x8a8f9a, s * 0.28, 0.24, -0.5); m.box(0.03, 0.55, 0.03, 0x8a8f9a, s * 0.28, 0.24, -1.2); m.add(GEO.SPHERE, 0x2b2b33, s * 0.28, 0.07, -0.5, 0, 0, 0, 0.13, 0.13, 0.13); m.add(GEO.SPHERE, 0x2b2b33, s * 0.28, 0.07, -1.2, 0, 0, 0, 0.13, 0.13, 0.13); } m.box(0.62, 0.42, 0.03, 0xc9ced8, 0, 0.66, -1.32); m.box(0.7, 0.05, 0.05, 0xe8453c, 0, 0.98, -0.36); m.add(GEO.SPHERE, 0x7fbf3f, -0.12, 0.62, -0.8, 0, 0, 0, 0.34, 0.3, 0.34); m.box(0.2, 0.42, 0.14, 0xffc21f, 0.16, 0.7, -1.05); }); c.scale.setScalar(1 / (g.scale.y || 1)); g.add(c); return g; }, 4.2); },
      tick(e, dt) { march(e, 9.6, dt, (o, i, sp) => { W.animate(o.obj, sp, dt); o.obj.rotation.z = Math.sin(e.t * 7 + i) * 0.06; }); e.say = (e.say || 0.5) - dt; if (e.say < 0) { e.say = rnd(1.8, 3); W.say(pick(e.l).obj, pick(L.trolley), 2); synth().chirp(2300, 1700, 0.25, 'sawtooth', 0.02); W.burst(e.head.x, gy(e.head.x, e.head.z) + 0.6, e.head.z, pick(['🥔', '🍋', '🥫', '🧻']), 3, { spread: 4, up: 5 }); } if (Math.random() < dt * 0.4) api.spawnPickup('coin', e.head.x, e.head.z); },
    },
    hat: {   // it always does this
      secs: 32, start(e) { const q = spot(9, 18); if (!q) return false; e.a = runner(q.x, q.z); if (!e.a) return false; e.c = {}; go(e.a, e.c, 0, 0); e.man = put(e, person('m12'), q.x, q.z); e.m = { x: q.x, z: q.z }; e.hat = put(e, shape('runhat', m => { m.add(GEO.CYL, 0x3a2b4c, 0, 0.05, 0, 0, 0, 0, 0.62, 0.05, 0.62); m.add(GEO.CYL, 0x3a2b4c, 0, 0.24, 0, 0, 0, 0, 0.4, 0.36, 0.4); m.add(GEO.CYL, 0xe8453c, 0, 0.11, 0, 0, 0, 0, 0.42, 0.08, 0.42); }), q.x, q.z); go(e.a, e.c, 4, 1); return true; },
      tick(e, dt) {
        const p = P(); if (e.got) { e.hat.position.set(e.m.x, gy(e.m.x, e.m.z) + W.charH(1.78), e.m.z); W.animate(e.man, 0, dt, 'cheer'); e.man.rotation.y = Math.atan2(e.m.x - p.x, e.m.z - p.z); return e.t > e.got + 5; }
        const d = dist(e.c, p); go(e.a, e.c, d < 7 ? 6.6 : 4.4, dt); e.hat.position.set(e.c.x, e.c.y + 0.5 + Math.abs(Math.sin(e.t * 3.4)) * 0.9, e.c.z); e.hat.rotation.set(Math.sin(e.t * 5) * 0.6, e.t * 7, 0);
        const dx = e.c.x - e.m.x, dz = e.c.z - e.m.z, l = Math.hypot(dx, dz) || 1; if (l > 2) { e.m.x += dx / l * 4.6 * dt; e.m.z += dz / l * 4.6 * dt; } e.man.position.set(e.m.x, gy(e.m.x, e.m.z), e.m.z); e.man.rotation.y = Math.atan2(-dx, -dz); W.animate(e.man, 4.6, dt, 'air'); e.say = (e.say || 1) - dt; if (e.say < 0) { e.say = 4; W.say(e.man, pick(L.hat), 2.4); }
        if (d < 1.9) { e.got = e.t; G.sfx.pick(); word('HAT!', 'gold', 'back on the head it belongs to'); W.say(e.man, 'You caught it! It likes you. It has never liked me.', 4); pay(e, 7, p.x, p.z); G.addHappy(3); api.bump('helped'); }
      },
    },
    door: {   // slightly open
      secs: 40, start(e) { const q = spot(7, 15, 1.1); if (!q) return false; const p = P(); let to = null; for (let i = 0; i < 120 && !to; i++) { const a = rnd(0, 6.283), d = rnd(25, 120), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = W.roofAt(x, z); if (y != null && y - W.groundAt(x, z) > 8 && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(o => { const r = W.roofAt(x + o[0], z + o[1]); return r != null && Math.abs(r - y) < 0.4; })) to = { x, z, y }; } if (!to) return false; e.to = to; e.x = q.x; e.z = q.z; const o = G.story && G.story.WAYS ? shape('surdoor', m => { m.box(0.14, 2.5, 0.2, 0xf4efe2, -0.72, 1.25, 0); m.box(0.14, 2.5, 0.2, 0xf4efe2, 0.72, 1.25, 0); m.box(1.58, 0.14, 0.2, 0xf4efe2, 0, 2.5, 0); m.box(1.3, 2.36, 0.07, 0xe8453c, -0.18, 1.2, -0.5, 0, 0.9, 0); m.add(GEO.SPHERE, 0xffc21f, 0.12, 1.15, -0.98, 0, 0, 0, 0.12, 0.12, 0.12); }) : null; if (!o) return false; const sky = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.3, 2.36)), new THREE.MeshBasicMaterial({ color: 0x9fdcff, side: THREE.DoubleSide })); sky.position.set(0, 1.2, 0.02); o.add(sky); put(e, o, q.x, q.z); o.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); U.toast(L.door); return true; },
      tick(e) { const p = P(); if (dist(e, p) < 1.4 && Math.abs(p.y - gy(e.x, e.z)) < 1.4 && W.ride().mode === 'foot') { const t = e.to; W.teleport(t.x, t.z, W.player.face); W.player.pos.y = t.y + 0.1; W.burst(t.x, t.y + 1.2, t.z, '✨', 10, { spread: 3, up: 4 }); G.sfx.slide(); word('OH. A ROOF.', 'violet', 'nice view, though'); pay(e, 8, t.x, t.z); return true; } },
    },
    statue: {   // it's his lunch break
      secs: 30, start(e) { const q = spot(6, 14, 0.8); if (!q) return false; const s = W.standSpot ? W.standSpot(q.x, q.z, 0) : q; e.x = s.x; e.z = s.z; put(e, shape('plinth', m => { m.box(1.3, 0.2, 1.3, 0x9a9488, 0, 0.1, 0); m.box(1.0, 0.6, 1.0, 0xb5ae9f, 0, 0.5, 0); m.box(1.15, 0.1, 1.15, 0x9a9488, 0, 0.84, 0); }), s.x, s.z); const o = person('m3'), K = G.story && G.story.kit; if (K) K.wash(o, [0.86, 0.84, 0.78, 0.95]); e.obj = put(e, o, s.x, s.z, gy(s.x, s.z) + 0.89); o.rotation.y = s.yaw || 0; return true; },
      tick(e, dt) { const p = P(), d = dist(e, p); W.animate(e.obj, 0, e.hi ? dt : 0, e.hi ? 'wave' : 'air'); if (d < 4 && !e.hi) { e.hi = e.t; e.obj.rotation.y = Math.atan2(e.x - p.x, e.z - p.z); W.say(e.obj, pick(L.statue), 4); G.sfx.boing(); G.addHappy(2); pay(e, 4, p.x, p.z); } },
    },
    letter: {   // a paper plane, for you
      secs: 14, start(e) { const p = P(), a = rnd(0, 6.283); e.obj = put(e, shape('paperplane', m => { for (const s of [-1, 1]) m.box(0.34, 0.015, 0.75, 0xffffff, s * 0.17, 0, 0, 0, s * 0.35, s * 0.25); m.box(0.02, 0.14, 0.7, 0xe6ecf5, 0, -0.07, 0); }), p.x + Math.cos(a) * 18, p.z + Math.sin(a) * 18, p.y + 8); return true; },
      tick(e, dt) { const p = P(), o = e.obj.position, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1; if (e.done) return e.t > e.done + 4; const v = 8 * dt; o.x += dx / d * v + Math.cos(e.t * 2) * dt * 2; o.z += dz / d * v; o.y += (p.y + 0.4 + d * 0.4 - o.y) * Math.min(1, dt * 2) + Math.sin(e.t * 4) * dt; e.obj.rotation.set(0.15, Math.atan2(-dx, -dz), Math.sin(e.t * 3) * 0.35); if (d < 1.3) { e.done = e.t; o.y = gy(o.x, o.z) + 0.06; e.obj.rotation.set(0, 1, 0); const t = pick(L.letter); U.banner('✉️ A paper plane', t.replace('A paper plane lands at your feet. ', ''), 'friend'); G.sfx.pick(); G.addHappy(2); G.log(t, '✉️'); } },
    },
    couch: {   // since March
      secs: 30, start(e) { const q = spot(12, 26, 1.2); if (!q) return false; e.a = runner(q.x, q.z); if (!e.a) return false; e.c = {}; e.p = ['m2', 'w3'].map(b => put(e, person(b), q.x, q.z)); e.s = put(e, W.decorMesh('couch', 0xe8453c), q.x, q.z); return true; },
      tick(e, dt) { const q = go(e.a, e.c, 1.5, dt), f = Math.atan2(-q.ux, -q.uz) + Math.sin(e.t * 0.8) * 0.9, sx = -Math.sin(f), sz = -Math.cos(f), y = gy(q.x, q.z); e.s.position.set(q.x, y + 0.75 + Math.sin(e.t * 5) * 0.05, q.z); e.s.rotation.set(0, f + Math.PI / 2, Math.sin(e.t * 3) * 0.08); e.p.forEach((o, i) => { const k = i ? -1.35 : 1.35; o.position.set(q.x + sx * k, gy(q.x + sx * k, q.z + sz * k), q.z + sz * k); o.rotation.y = f + (i ? 0 : Math.PI); W.animate(o, 1.5, dt, 'air'); }); e.say = (e.say || 1) - dt; if (e.say < 0) { e.say = rnd(3, 5); W.say(pick(e.p), pick(['Pivot!', 'PIVOT!', 'My side is heavier!', 'We could have bought one that FITS!', 'Left! Your other left!']), 2.4); } },
    },
    can: {   // somebody dropped one: a free super power
      secs: 34, ok: () => !!G.super && G.level() >= 2 && !G.super.on, start(e) { const q = spot(8, 20); if (!q) return false; e.x = q.x; e.z = q.z; e.obj = put(e, shape('oddcan', m => { m.add(GEO.CYL, 0x2f9f97, 0, 0.35, 0, 0, 0, 0, 0.42, 0.62, 0.42); m.add(GEO.CYL, 0xf4f1ea, 0, 0.36, 0, 0, 0, 0, 0.43, 0.24, 0.43); m.add(GEO.CYL, 0xc9ced8, 0, 0.67, 0, 0, 0, 0, 0.36, 0.05, 0.36); m.box(0.05, 0.2, 0.02, 0xe8453c, 0, 0.36, -0.215); m.add(GEO.SPHERE, 0xe8453c, 0, 0.22, -0.215, 0, 0, 0, 0.05, 0.05, 0.02); }), q.x, q.z); e.obj.scale.setScalar(1.5); return true; },
      tick(e, dt) { const p = P(); e.obj.position.y = gy(e.x, e.z) + 0.35 + Math.sin(e.t * 3) * 0.12; e.obj.rotation.y += dt * 2.4; if (Math.random() < dt * 5) W.burst(e.x, e.obj.position.y + 0.8, e.z, '✨', 1, { spread: 0.6, up: 2, size: 0.6 }); if (dist(e, p) < 1.6 && Math.abs(p.y - gy(e.x, e.z)) < 2) { if (G.super.use(D.SUPER.CAN)) { U.feed('🥫', 'Somebody dropped an odd can. It was full!'); return true; } } },
    },
    mirror: {   // somebody across the street does everything you do
      secs: 28, start(e) { const q = spot(7, 13, 0.8); if (!q) return false; e.x = q.x; e.z = q.z; e.obj = put(e, person('w8'), q.x, q.z); e.dx = e.x - P().x; e.dz = e.z - P().z; e.said = 0; return true; },
      tick(e, dt) { const p = P(), pl = W.player; let x = p.x + e.dx, z = p.z + e.dz; const q = { x, z }; W.collide(q, 0.4); e.obj.position.set(q.x, gy(q.x, q.z) + Math.max(0, p.y - gy(p.x, p.z)), q.z); e.obj.rotation.y = pl.face; W.animate(e.obj, Math.abs(pl.speed || 0), dt, pl.dodge ? 'cheer' : null); e.say = (e.say || 3) - dt; if (e.say < 0 && e.said < 3) { e.say = 7; W.say(e.obj, ['...', 'I\'m not copying you. You\'re copying me.', 'Okay, I\'m copying you. It looks fun being you.'][e.said++], 3); } },
      end(e) { W.burst(e.obj.position.x, e.obj.position.y + 1, e.obj.position.z, '💨', 4, { spread: 1.5, up: 2 }); G.addHappy(2); },
    },
  };
  Q.ids = Object.keys(EV); Q.EV = EV;

  Q.start = function (id) {
    if (Q.now) return false;
    const d = EV[id]; if (!d || (d.ok && !d.ok())) return false;
    const e = { id, t: 0, objs: [] };
    let ok = false; try { ok = d.start(e); } finally { if (!ok) for (const o of e.objs) W.removeObj(o); }
    if (!ok) return false;
    Q.now = e; api.bump('surprises');
    return true;
  };
  function stop() { const e = Q.now; if (!e) return; Q.now = null; if (EV[e.id].end) EV[e.id].end(e); for (const o of e.objs) if (o.parent) W.removeObj(o); F.whim.done(); }
  Q.stop = stop;
  Q.interaction = p => { const e = Q.now; return e && EV[e.id].use ? EV[e.id].use(e, p) || null : null; };
  const quiet = () => G.rt.race || G.rt.chase || F.event || F.dying || G.dreaming() || W.cine || W.ride().mode === 'drive' || (G.life && G.life.hush && G.life.hush()) || !(save().m['c1-couch'] && save().m['c1-couch'].s === 'done') || (G.camp && G.camp.megas.length > 0) || (G.build && G.build.on && G.build.on());
  Q.tick = function (dt, paused) {
    if (!alive || paused) return;
    const e = Q.now;
    if (e) { e.t += dt; let done = false; try { done = EV[e.id].tick(e, dt); } catch (err) { console.error('[cft] surprise ' + e.id, err); done = true; } if (done || e.t > EV[e.id].secs || W.cine || G.dreaming()) stop(); return; }
  };
  // one of them, if this is a good moment (cft-fun.js asks when it is time for something silly)
  Q.any = function () {
    if (!alive || Q.now || calm() || quiet()) return false;
    const l = Q.ids.filter(id => !bag.includes(id)), id = pick(l.length ? l : Q.ids);   // every one of them once before any comes back
    if (Q.start(id)) { bag.push(id); if (bag.length >= Q.ids.length - 2) bag.splice(0, 5); return true; }
    return false;
  };
  Q.destroy = function () { alive = false; stop(); };
  return Q;
}

window.CFTSurprise = { attach };
})();
