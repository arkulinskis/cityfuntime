/* City Fun Time: small surprises (2026-12-29). The user: "There are a lot of random things i remember noticing last time, now I don't see
   them as much. Add more surprising stuff ... Add more random events and happenings."

   Now and then something small just happens near you (cft-fun F.whim: one clock with the street events): no banner, no clock, no goal. You can watch it, or do something with it.
   (The big street events with a banner are cft-fun.js / cft-chaos.js / cft-wacky.js.) Fourteen of them:
   piano · cheese (stop it) · manhole (E) · cloud (it follows you; stand still with it) · phone (E: answer) · ducks · trolley · hat (catch it)
   door (walk through: you are on a roof) · statue (E) · letter · couch · can (a free super power, cft-super.js) · mirror (somebody copies you)

   const Q = CFTSurprise.attach(G, api)   by cft-game.js (G.surprise = Q). api: {bump, spawnPickup}
   Q.start(id) · Q.now (what is happening) · Q.stop() · Q.interaction(p) (E) · Q.tick(dt, paused) · Q.ids
   The moments and their words: cft-street-moments.js. Counter: surprises. Tests: tools/live/roguestest.js (--rogues). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, GEO = W.GEO, keep = W.keepGeo || (g => g);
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
  const seenFrom = (x, z) => { const c = W.camera.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(W.cam.yaw) * dx - Math.cos(W.cam.yaw) * dz) / d > 0.7 && ![0.4, 0.7].some(k => W.heightAt(c.x + dx * k, c.z + dz * k) > 5); };
  const spot = (a, b, r) => W.randomWalkSpot(P().x, P().z, a, b, (x, z) => seenFrom(x, z) && W.clearAt(x, z, r || 0.7)) || W.randomWalkSpot(P().x, P().z, a, b, (x, z) => W.clearAt(x, z, r || 0.7));   // where you are looking first (2026-12-31: most of them happened behind your back)
  const pay = (e, n, x, z) => { for (let i = 0; i < n; i++) api.spawnPickup(Math.random() < 0.12 ? 'cash' : 'coin', x + rnd(-1.6, 1.6), z + rnd(-1.6, 1.6)); };
  const runner = (x, z) => W.agentOn(x, z, false);
  const go = (a, o, sp, dt) => { W.agentAdvance(a, sp * dt, false); const q = W.agentPoint(a); o.x = q.x; o.z = q.z; o.ux = q.ux; o.uz = q.uz; o.y = q.y; return q; };
  const chord = (l, w) => l.forEach((f, i) => setTimeout(() => synth().chirp(f, f, 0.6, w || 'triangle', 0.07), i * 25));
  // one clear note (hz), louder the closer you are to o
  const note = (hz, len, o, vol) => synth().chirp(hz, hz, len || 0.35, 'triangle', (vol || 0.09) * (o ? clamp(1 - dist(o, P()) / 30, 0, 1) : 1));
  const launch = vy => { const p = W.player; p.vy = vy; p.grounded = false; p.pos.y += 0.05; p.jumps = 1; p.fell = 0; };   // up you go
  // true while (x, z) is on your screen (roughly: in front of the camera and close enough)
  const drawn = (x, z, far) => { const c = W.camera.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1; return d < (far || 40) && (-Math.sin(W.cam.yaw) * dx - Math.cos(W.cam.yaw) * dz) / d > 0.55; };
  const ball = keep(new THREE.SphereGeometry(0.5, 20, 14).toNonIndexed()), cyl = keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 28).toNonIndexed());   // smoother than W.GEO: these are big and near
  // n places in a row along a pavement, gap metres apart, the first one a-b metres away: [{x, z, y, ux, uz}] or null
  function trail(n, gap, a, b) {
    for (let t = 0; t < 10; t++) {
      const q = spot(a, b, 0.8), r = q && runner(q.x, q.z); if (!r) continue; const l = [], o = {}; go(r, o, 0, 0);
      for (let i = 0; i < n; i++) { l.push(Object.assign({}, o)); go(r, o, gap, 1); }
      if (l.every((p, i) => !W.heightAt(p.x, p.z) && !W.onStreet(p.x, p.z) && (!i || Math.abs(Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z) - gap) < gap * 0.4))) return l;
    }
    return null;
  }
  // a line of people (or ducks) that follow the first one along the pavement
  function parade(e, n, make, gap) { const q = spot(14, 30); if (!q) return false; e.a = runner(q.x, q.z); if (!e.a) return false; e.tr = []; e.l = []; for (let i = 0; i < n; i++) e.l.push({ obj: put(e, make(i), q.x, q.z), ph: i }); e.gap = gap; e.head = {}; go(e.a, e.head, 0, 0); return true; }
  function march(e, sp, dt, anim) { const q = go(e.a, e.head, sp, dt); if (!e.tr.length || Math.hypot(e.tr[0].x - q.x, e.tr[0].z - q.z) > 0.12) e.tr.unshift({ x: q.x, z: q.z, yaw: Math.atan2(-q.ux, -q.uz) }); if (e.tr.length > 400) e.tr.length = 400; e.l.forEach((o, i) => { const t = e.tr[Math.min(e.tr.length - 1, Math.floor(i * e.gap / 0.12))]; if (t) { o.x = t.x; o.z = t.z; o.obj.position.set(t.x, gy(t.x, t.z), t.z); o.obj.rotation.y = t.yaw; anim(o, i, sp, dt); } }); }

  // every moment comes from the plug-in file cft-street-moments.js
  const EV = window.CFTStreetMoments({ G, D, W, U, F, THREE, GEO, api, keep, P, pick, rnd, clamp, gy, dist, synth, word, shape, put, person, spot, pay, runner, go, chord, parade, march, note, launch, drawn, trail, ball, cyl, on: e => alive && Q.now === e });
  Q.ids = Object.keys(EV); Q.EV = EV;

  Q.start = function (id) {
    if (Q.now) return false;
    const d = EV[id]; if (!d || (d.ok && !d.ok())) return false;
    const e = { id, t: 0, objs: [] };
    let ok = false; try { ok = d.start(e); } finally { if (!ok) for (const o of e.objs) W.removeObj(o); }
    if (!ok) return false;
    Q.now = e; api.bump('surprises');
    const at = Q.at(); if (at) { W.pop(at.x, gy(at.x, at.z) + 3, at.z, '?!', '#ffd54a', 1.5); W.burst(at.x, gy(at.x, at.z) + 2, at.z, '✨', 5, { spread: 2, up: 3, size: 0.5 }); }
    return true;
  };
  function stop() { const e = Q.now; if (!e) return; Q.now = null; if (EV[e.id].end) EV[e.id].end(e); for (const o of e.objs) if (o.parent) W.removeObj(o); F.whim.done(D.TUNE.whimsy.short); }
  Q.stop = stop;
  Q.at = () => { const e = Q.now; if (!e) return null; if (e.x != null && e.z != null) return e; const o = e.objs[0]; return o ? o.position : null; };   // where: its pin on the map
  Q.interaction = p => { const e = Q.now; return e && EV[e.id].use ? EV[e.id].use(e, p) || null : null; };
  const quiet = () => F.event || W.ride().mode === 'drive' || !!F.whimBlock();   // the rest: cft-fun.js inTheWay (a MEGA anywhere in town used to stop them all)
  Q.tick = function (dt, paused) {
    if (!alive || paused) return;
    const e = Q.now;
    if (e) { e.t += dt; let done = false; try { done = EV[e.id].tick(e, dt); } catch (err) { console.error('[cft] surprise ' + e.id, err); done = true; } if (done || e.t > EV[e.id].secs || W.cine || G.dreaming()) stop(); return; }
  };
  // one of them, if this is a good moment (cft-fun.js nextWeird asks)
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
