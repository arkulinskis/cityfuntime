/* City Fun Time: BIG SCENES, the engine (2026-12-29). The user: "make it a bigger deal with the animation ... we need more elaborate
   cut scenes for some bigger missions ... with more movement and content."
   The scenes themselves (who, where, what they do, what they say, every camera move) are in the plug-in file cft-show-scenes.js;
   how to add one: docs/dev/big-scenes.md. cft-cine.js plays them in place of a mission's ordinary outro or intro: it owns the black bars,
   the voices, the subtitles and Skip; this file builds the set, moves the people and the camera.
     const S = G.show = CFTShow.attach(G)      by cft-game.js, before cft-cine.js
     S.open(o)   -> a show for this mission (o = Cn.play's), or null: no big scene, no room here, no people. Then the ordinary scene plays
     show.lines, show.ready(), show.before(i, wait), show.line(i, secs), show.frame(dt, id, open), show.fig(id), show.close()
   A set needs a flat, empty circle (def.r metres) within 70 m; you are taken there for the scene and brought back after it.
   Tests: --cine (every scene runs), pictures: --showshots. */
(function () {
'use strict';
function attach(G) {
  const W = G.W, D = G.D, THREE = W.THREE, V3 = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, K0 = () => W.CHAR_K || 1;
  const STILL = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const plug = window.CFTShows && W.crowd ? window.CFTShows({ G, D, W, THREE, TAU, ease, B: W.crowd.body }) : { scenes: {}, poses: {}, props: {} };
  if (W.crowd && W.crowd.addPoses) W.crowd.addPoses(plug.poses);
  const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });   // lamps: as bright at night as by day
  const Q = { scenes: plug.scenes, now: null, why: '' };

  // ------------------------------------------------------------------ a place for it
  function fits(x, z, r) {
    if (W.heightAt(x, z) || W.onStreet(x, z) || W.propNear(x, z, r)) return false;
    const y = W.standAt(x, z);
    for (const q of [0.55, 1]) for (let k = 0; k < 12; k++) { const a = k * TAU / 12, u = x + Math.cos(a) * r * q, v = z + Math.sin(a) * r * q; if (W.heightAt(u, v) || W.onStreet(u, v) || Math.abs(W.standAt(u, v) - y) > 0.12 + r * q * 0.07) return false; }
    return true;
  }
  const tree = (x, z) => W.propNear(x, z, 1.8, { kind: 'tree' });
  function place(def) {
    const P = W.player.pos;
    for (const [r, clear] of [[def.r, 1], [def.r, 0], [def.r * 0.8, 0]]) for (let R = 0; R <= 70; R += 3.5) for (let k = 0, n = R ? Math.ceil(R * 0.9) + 4 : 1; k < n; k++) {
      const a = k * TAU / n + R, x = P.x + Math.cos(a) * R, z = P.z + Math.sin(a) * R; if ((clear && W.bushNear(x, z, r + 0.8)) || !fits(x, z, r)) continue;
      let best = null, bs = -1;   // the camera's side is the open one
      for (let j = 0; j < 12; j++) { const yaw = j * TAU / 12; let s = 0; for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) for (let d = r; d < r + 9; d += 1.5) { const u = x + Math.sin(yaw + t) * d, v = z + Math.cos(yaw + t) * d; if (W.heightAt(u, v) || tree(u, v)) break; s++; } if (s > bs) { bs = s; best = yaw; } }
      return { x, z, yaw: best, room: bs };
    }
    return null;
  }

  // ------------------------------------------------------------------ people and things
  function make(c, id) {
    let g;
    if (id === 'me' || c.who === 'me') { const l = G.playerLook(); g = W.realPerson(Object.assign({}, l, { ride: null }), 'player'); }
    else if (c.animal) g = W.animal(c.animal, c.color);
    else if (c.wear) { const who = c.who || id, l = G.castLook(who); if (!l.model) W.crowdFor(l, null, { match: true, own: D.OWN_LOOK[who] }); l.outfit = c.wear === 'wedding' ? (G.save.pref === 'bf' ? 'groom' : 'bride') : c.wear; g = W.person(l); }
    else if (c.extra != null) { const l = W.randomLook(c.extra); W.crowdFor(l, c.kid ? 'kid' : 'walk'); if (c.outfit) W.outfitFor(l, 'walk', c.outfit); g = W.person(l); }
    else g = G.makeCastObj(c.who || id);
    return g;
  }
  Q.open = function (o) {
    const id = o.m && o.m.id + ':' + o.kind; let def = id && Q.scenes[id]; Q.why = '';
    if (!def) return null;
    if (!W.crowd || Q.now || (def.ok && !def.ok(G.save))) { Q.why = 'not now'; return null; }
    if (def.plan) def = Object.assign({}, def, def.plan(G, o.m.mode));   // words and shots that depend on your life
    const P = W.player.pos, sp = def.sky ? { x: P.x, z: P.z, yaw: def.yaw || 0, y: W.standAt(P.x, P.z) + def.sky } : place(def);   // sky: metres above the ground where you are, needs no room if (!sp) { Q.why = 'no room'; return null; }
    const s = Q.now = { id, def, lines: def.lines, t: 0, bt: 0, dur: 1, beat: null, at: 0, A: {}, T: {}, bits: [], hid: new Set(), talk: null, hour: def.hour };
    const cs = Math.cos(sp.yaw), sn = Math.sin(sp.yaw), was = P.clone(), y0 = W.standAt(sp.x, sp.z), floor = sp.y != null ? sp.y : y0;
    // the set's own directions: x to the right, z towards the camera, 0 0 the middle
    const wx = (x, z) => sp.x + x * cs + z * sn, wz = (x, z) => sp.z - x * sn + z * cs, gy = (x, z) => sp.y != null ? sp.y : W.standAt(wx(x, z), wz(x, z)), world = (x, y, z) => V3(wx(x, z), gy(x, z) + y, wz(x, z));
    P.set(sp.x, y0, sp.z); W.player.vel.set(0, 0, 0);

    const S = s.S = { save: G.save, W, G, D, world, rand: (a, b) => a + Math.random() * (b - a), T: s.T, A: s.A };
    S.add = (id, c) => {
      const g = make(c, id), a = s.A[id] = { id, g, x: c.at[0], z: c.at[1], y: 0, pose: c.pose || null, face: c.face || [0, 6], yaw: null, go: null, spin: 0, tilt: 0, sp: 0, person: !c.animal, k: c.k || 1 };
      if (c.k) g.scale.multiplyScalar(c.k); W.scene.add(g); if (c.hold) S.hold(id, c.hold, c.tint); if (c.hide) g.visible = false; put(a, 0, true); return a;
    };
    S.thing = (name, kind, at, o2) => { o2 = o2 || {}; const m = plug.props[kind] ? W.crowd.build(plug.props[kind], o2.tint) : W.crowd.make(kind, o2.tint); m.userData.set = { x: at[0], z: at[1], y: at[2] || 0, ry: o2.turn || 0 }; if (o2.k) m.scale.setScalar(o2.k); if (plug.glow && plug.glow.has(kind)) m.material = GLOW; if (o2.hide) m.visible = false; s.T[name] = m; W.scene.add(m); lay(m); return m; };
    const lay = m => { const q = m.userData.set; m.position.set(wx(q.x, q.z), gy(q.x, q.z) + q.y, wz(q.x, q.z)); m.rotation.y = sp.yaw + q.ry; };
    S.mesh = (name, m, at) => { m.userData.set = { x: at[0], z: at[1], y: at[2] || 0, ry: 0 }; s.T[name] = m; W.scene.add(m); lay(m); return m; };   // something ready-made: a label, a thing of W.bits
    S.move = (name, x, y, z, ry) => { const m = s.T[name], q = m.userData.set; q.x = x; q.z = z; q.y = y; if (ry != null) q.ry = ry; lay(m); };
    S.hour = h => { s.hour = h; };   // the light of this scene (your own clock doesn't move)
    S.show = (name, on) => { const m = s.T[name] || (s.A[name] && s.A[name].g); if (m) m.visible = on !== false; };
    S.pose = (ids, pose) => { for (const id of [].concat(ids)) { const a = s.A[id]; if (a && a.pose !== pose) { a.pose = pose; a.g.userData.ct = 0; } } };
    S.face = (ids, to) => { for (const id of [].concat(ids)) if (s.A[id]) s.A[id].face = to; };          // a point [x, z], or somebody's name
    S.at = (id, x, z) => { const a = s.A[id]; a.x = x; a.z = z; a.go = null; };
    S.go = (id, x, z, secs, then) => { const a = s.A[id]; if (a) a.go = { x0: a.x, z0: a.z, x, z, t: 0, secs, then }; };   // walks there, then this pose
    S.up = (id, y) => { s.A[id].y = y; };
    S.tilt = (id, r) => { s.A[id].tilt = r; };
    S.crowd = (not) => Object.keys(s.A).filter(k => s.A[k].person && !(not || []).includes(k));
    S.hold = (id, kind, tint) => { const u = s.A[id].g.userData; if (u.held) { u.handR.remove(u.held); u.held = null; } if (kind && u.handR) { u.held = plug.props[kind] ? W.crowd.build(plug.props[kind], tint) : W.crowd.make(kind, tint); u.handR.add(u.held); } };
    S.on = (id, kind, tint) => { const u = s.A[id].g.userData, b = u.model && u.model.bones.Head; if (!b) return; const m = W.crowd.build(plug.props[kind], tint); m.scale.setScalar(u.model.k); m.position.y = (u.model.top || 0.17) * u.model.k; b.add(m); return m; };   // on the head
    S.mood = (ids, m) => { if (W.mood) for (const id of [].concat(ids)) if (s.A[id]) W.mood(s.A[id].g, m, 20); };
    S.gild = id => { const g = s.A[id].g; g.traverse(o => { if (o.isMesh && !o.userData.gold) { o.userData.gold = 1; const m = o.material.clone(); m.map = null; m.vertexColors = false; m.color.set(0xf2b632); if (m.emissive) m.emissive.set(0x4a2c00); m.needsUpdate = true; o.material = m; } }); };
    S.fx = (e, x, y, z, n, o2) => { const q = world(x, y, z); W.burst(q.x, q.y, q.z, e, n || 1, o2); };
    S.every = (key, secs, f) => { const m = s.ev || (s.ev = {}); if (m[key] == null || s.t - m[key] >= secs) { m[key] = s.t; f(); } };
    S.once = (key, f) => { const m = s.on || (s.on = {}); const k = s.at + key; if (!m[k]) { m[k] = 1; f(); } };
    S.tune = (n, o2) => G.cine && G.cine.tune && G.cine.tune(n, o2);
    S.sfx = n => G.cine && G.cine.sfx && G.cine.sfx(n);
    S.headOf = id => { const a = s.A[id], u = a.g.userData, b = (u.model && u.model.bones.Head) || u.head, p = V3(0, 0, 0); if (b) { a.g.updateWorldMatrix(true, true); b.getWorldPosition(p); p.y += 0.08; } else { p.copy(a.g.position); p.y += 0.35; } return p; };
    // paper, all over the place: small tumbling pieces that stay in the air for seconds and then lie on the ground
    const COL = [0xff5c8a, 0xffc21f, 0x2b9fd9, 0x2f9e6e, 0xb18cff, 0xfff6e0, 0xff8a1a];
    S.paper = (x, y, z, n, o2) => {
      o2 = o2 || {}; const g = s.paperG || (s.paperG = new THREE.PlaneGeometry(0.075, 0.05)), q = world(x, y, z);
      for (let i = 0; i < n && s.bits.length < 420; i++) { const c = o2.col ? o2.col[i % o2.col.length] : COL[i % 7], M = s.paperM || (s.paperM = {}), m = new THREE.Mesh(o2.petal ? s.petalG || (s.petalG = new THREE.CircleGeometry(0.045, 7)) : g, M[c] || (M[c] = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }))), a = Math.random() * TAU, v = (o2.spread == null ? 2.4 : o2.spread) * Math.sqrt(Math.random()); m.position.copy(q); m.position.x += (Math.random() - 0.5) * (o2.wide || 0); m.position.z += (Math.random() - 0.5) * (o2.wide || 0); W.scene.add(m); s.bits.push({ m, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o2.up == null ? 4 : o2.up) * (0.5 + Math.random() * 0.7), r: Math.random() * 9, w: 3 + Math.random() * 6, fl: floor + 0.02 }); }
    };
    // a firework: a spark goes up, a ball of light opens
    S.firework = (x, z, h, c) => { const m = new THREE.Mesh(s.sparkG || (s.sparkG = new THREE.SphereGeometry(0.07, 6, 5)), new THREE.MeshBasicMaterial({ color: c || COL[Math.random() * 5 | 0] })); m.position.copy(world(x, 0.5, z)); W.scene.add(m); s.bits.push({ m, rocket: h || 11, y0: m.position.y, t: 0 }); };
    function bitsTick(dt) {
      for (let i = s.bits.length - 1; i >= 0; i--) {
        const b = s.bits[i], p = b.m.position;
        if (b.rocket) { b.t += dt; p.y = b.y0 + b.rocket * Math.sin(Math.min(1, b.t / 0.9) * Math.PI / 2); if (b.t > 0.9) { s.bits.splice(i, 1); W.scene.remove(b.m); if (G.cine && G.cine.sfx) G.cine.sfx('pop'); const mat = b.m.material; for (let k = 0; k < 60; k++) { const q = new THREE.Mesh(s.sparkG, mat), a = Math.random() * TAU, e = Math.acos(2 * Math.random() - 1), v = 5.5 * (0.85 + Math.random() * 0.15); q.position.copy(p); W.scene.add(q); s.bits.push({ m: q, star: 1, t: 0, vx: Math.sin(e) * Math.cos(a) * v, vy: Math.cos(e) * v, vz: Math.sin(e) * Math.sin(a) * v }); } } continue; }
        if (b.star) { b.t += dt; const f = Math.exp(-b.t * 1.7); p.x += b.vx * f * dt; p.y += (b.vy * f - 1.1 * b.t) * dt; p.z += b.vz * f * dt; b.m.scale.setScalar(Math.max(0.01, 1.5 * (1 - b.t / 1.9))); if (b.t > 1.9) { W.scene.remove(b.m); s.bits.splice(i, 1); } continue; }
        if (p.y <= b.fl) { p.y = b.fl; b.m.rotation.set(-TAU / 4, 0, b.r); continue; }
        b.vy = Math.max(-1.1, b.vy - 7 * dt); const f = Math.exp(-dt * 1.3); b.vx *= f; b.vz *= f; b.r += b.w * dt; p.x += (b.vx + Math.sin(b.r) * 0.35) * dt; p.y += b.vy * dt; p.z += (b.vz + Math.cos(b.r * 0.8) * 0.35) * dt; b.m.rotation.set(b.r, b.r * 0.7, b.r * 0.3);
      }
    }

    // ------------------------------------------------------------------ moving
    const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
    function put(a, dt, snap) {
      let pose = a.pose, v = 0, tx = null, tz = null;
      if (a.go) { const w = a.go; w.t += dt; const k = Math.min(1, w.t / w.secs), nx = w.x0 + (w.x - w.x0) * k, nz = w.z0 + (w.z - w.z0) * k; v = Math.hypot(w.x - w.x0, w.z - w.z0) / w.secs; tx = w.x; tz = w.z; a.x = nx; a.z = nz; pose = null; if (Math.hypot(tx - nx, tz - nz) < 0.02) tx = null; if (k >= 1) { a.go = null; if (w.then) { a.pose = w.then; a.g.userData.ct = 0; } } }
      else if (a.sp) { v = a.sp; pose = a.stepPose || null; }
      const X = wx(a.x, a.z), Z = wz(a.x, a.z); let yaw = a.yaw;
      if (yaw == null) { if (tx == null) { const f = typeof a.face === 'string' ? s.A[a.face] && [s.A[a.face].x, s.A[a.face].z] : a.face; if (f) { tx = f[0]; tz = f[1]; } } yaw = tx == null ? a.g.rotation.y : Math.atan2(-(wx(tx, tz) - X), -(wz(tx, tz) - Z)); } else yaw += sp.yaw;
      a.g.position.set(X, gy(a.x, a.z) + a.y, Z); a.g.rotation.order = 'YXZ'; a.g.rotation.x = a.tilt; a.g.rotation.y = snap || a.yaw != null ? yaw : a.g.rotation.y + turn(a.g.rotation.y, yaw) * Math.min(1, dt * 7);
      const sb = s.talk === a.id; if (a.person) a.g.userData.talk = sb ? s.open : 0;
      if (!a.still) W.animate(a.g, v / a.k, dt, pose); if (a.person && W.mouth) W.mouth(a.g, sb ? s.open : 0);
    }

    // whoever really stands here waits behind the scenes
    const real = () => { if (def.sky && !s.lit) { s.lit = 1; for (const o of W.scene.children) o.traverse(m => { if (!m.visible || !m.isMesh || !m.material || m.material.blending !== THREE.AdditiveBlending || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); if (m.geometry.boundingBox.max.y > 20) { m.visible = false; s.hid.add(m); } }); }   // no goal lights (tall beams) through a set in the sky
      const own = new Set(Object.values(s.A).map(a => a.g)), R = def.r + 7, no = q => { if (q && !def.sky && q.visible && !own.has(q) && Math.hypot(q.position.x - sp.x, q.position.z - sp.z) < R) { q.visible = false; s.hid.add(q); } };
      for (const p of W.peds()) { no(p.obj); if (p.dog) no(p.dog); } for (const a of G.rt.actors.values()) no(a.obj); for (const f of G.rt.followers || []) no(f.obj); for (const f of (G.fun && G.fun.monsters) || []) no(f.obj); for (const f of (G.fun && G.fun.folk) || []) no(f.obj); };

    // ------------------------------------------------------------------ the camera: from a to b, looking from la to lb (points of the set, or somebody's name)
    const spot = (q, t, k) => { if (typeof q === 'function') q = q(t, k, S); return typeof q === 'string' ? S.headOf(q) : world(q[0], q[1], q[2]); };
    let lookNow = null;
    function camera(dt) {
      const c = ((s.beat || def.beats[0]).cam), k = STILL ? 1 : ease(0, 1, s.bt / Math.max(0.1, s.dur)) * 0.6 + Math.min(1, s.bt / Math.max(0.1, s.dur)) * 0.4;
      const p = spot(c.a, s.bt, k).lerp(spot(c.b || c.a, s.bt, k), typeof c.a === 'function' ? 0 : k), l = spot(c.la, s.bt, k).lerp(spot(c.lb || c.la, s.bt, k), k);
      if (typeof c.la === 'string') l.y -= c.low || 0.06; if (s.cut || !lookNow) { lookNow = l.clone(); s.cut = false; } else lookNow.lerp(l, Math.min(1, dt * 6));
      const asp = innerWidth / Math.max(1, innerHeight), d = p.clone().sub(lookNow); if (asp < 1.25 && !c.close) d.multiplyScalar(Math.min(1.9, 1.25 / asp));   // a tall phone: further back
      const L = d.length(); if (W.rayCast && !def.sky) { const n = d.clone().divideScalar(L), h = W.rayCast(lookNow.x, lookNow.y, lookNow.z, n.x, n.y, n.z, L, 0.3); if (h && h.d < L) d.setLength(Math.max(1, h.d - 0.35)); }
      if (!def.sky) for (let q = 3; q < d.length(); q += 0.5) if (tree(lookNow.x + d.x / L * q, lookNow.z + d.z / L * q)) { d.setLength(q - 0.4); break; }   // not inside a tree
      const pos = lookNow.clone().add(d); pos.y = Math.max(pos.y, W.standAt(pos.x, pos.z) + 0.25);
      W.cine = { pos, look: lookNow.clone(), fov: (c.fa || 44) + ((c.fb || c.fa || 44) - (c.fa || 44)) * k, face: 0, still: true, solo: true };
    }
    const next = (b, secs) => { s.beat = b; s.bt = 0; s.dur = secs; s.at++; s.cut = true; if (b.start) try { b.start(S); } catch (e) { console.error('[cft] show ' + id, e); } };

    s.ready = async () => { real(); for (const t0 = performance.now(); performance.now() - t0 < 4000;) { if (Object.values(s.A).every(a => !a.person || !a.g.userData.modelId || a.g.userData.model)) break; await new Promise(r => setTimeout(r, 60)); } if (def.setup) def.setup(S); };
    s.fig = id => (s.A[id] && s.A[id].g) || (id === 'kid' && s.A.baby ? s.A.baby.g : null);
    // plays the silent beats up to line i (i = -1: the ones after the last line)
    let bi = 0;
    s.before = async (i, wait, stop) => { while (bi < def.beats.length && !stop()) { const b = def.beats[bi]; if (b.line != null) { if (b.line === i) { s.hold = b; bi++; return; } if (i >= 0 && b.line > i) return; bi++; continue; } bi++; s.talk = null; next(b, b.secs); await wait(b.secs * 1000); } };
    s.line = (i, secs) => { next(s.hold && s.hold.line === i ? s.hold : s.beat || def.beats[0], secs); };
    s.frame = (dt, who, open) => {
      s.t += dt; s.bt += dt; s.talk = who; s.open = open; real(); W.player.pos.set(sp.x, y0, sp.z);
      if (def.tick) def.tick(S, s.t, dt); if (s.beat && s.beat.tick) s.beat.tick(S, s.bt, Math.min(1, s.bt / s.dur), dt);
      for (const id in s.A) put(s.A[id], dt); bitsTick(dt); camera(dt);
    };
    s.close = () => {
      for (const a of Object.values(s.A)) W.scene.remove(a.g); for (const m of Object.values(s.T)) { W.scene.remove(m); if (m.userData.own && m.geometry) m.geometry.dispose(); if (m.userData.own && m.material.map) m.material.dispose(); } for (const b of s.bits) W.scene.remove(b.m);
      for (const q of s.hid) q.visible = true; P.copy(was); W.player.vel.set(0, 0, 0); if (Q.now === s) Q.now = null;
    };
    try {
      for (const id in def.cast) { const c = def.cast[id]; if (c.if && !c.if(G.save)) continue; S.add(id, c); }
      for (const t of def.things || []) if (!t[3] || !t[3].if || t[3].if(G.save)) S.thing(t[0], t[1], t[2], t[3]);
    } catch (e) { console.error('[cft] show ' + id, e); s.close(); Q.why = 'broken'; return null; }   // the ordinary scene plays then
    return s;
  };
  return Q;
}
window.CFTShow = { attach };
})();
