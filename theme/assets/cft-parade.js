/* cft-parade.js (2027-01-01): Parades. Ten million dollars, and Coco's designers build a real version of a villain you have beaten: a float as high
   as a house, his small ones on sticks, three figments as balloons, a band, dancers, paper everywhere. It comes down your street and everybody
   sees, for the first time, what only you could see.

     G.parade = CFTParade.attach(G, api)   its row: cft-parts.js     words and numbers: D.PARADE (cft-parade-data.js)     test: --parade (tools/live/paradetest.js)
     .list()   [{id, d: its show, n, got: beaten, paid}]      .hire(id)  pay and start, or start again for nothing      .start(id)  only the march
     .now      the march that goes by: {id, t, s: how far its head is, L: the row of things, path}      .stop()
     .view(esc), .act(v)  the phone page (cft-ui.js VIEWS.parade)
     .float(id) {obj, tick(dt, v)}, .bit(name, paint), .balloon(kind) {obj, tick}    the things themselves (the big scene c7-parade:outro uses them too)
   The street: two agents walk it both ways from you, as straight on as they can; the parade follows that line. The traffic waits (W.trafficBlock).
   In the save: save.parade = {done: {id: times}, last: id, paid}. */
(function () {
'use strict';
const TAU = Math.PI * 2;
window.CFTParade = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, V = D.PARADE, L = V.T, THREE = window.THREE, LOW = !W.renderer.shadowMap.enabled, GEO = W.GEO, { P, pick, rnd, clamp, gy, dist, busy, synth } = CFTParts.tools(G), S = { now: null }, { sin, cos, max, min, abs, hypot, atan2 } = Math;
  const st = () => { const s = G.save.parade || (G.save.parade = {}); if (!s.done) s.done = {}; return s; }, say = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k]), mine = [];
  const keep = g => { mine.push(g); return W.keepGeo(g); };
  const all = Object.assign({}, V.SHOW, V.STORY);

  // ------------------------------------------------------------------ who can have one
  const beaten = id => { if (V.STORY[id]) { const e = G.story && G.story.state().end; return !!(e && e[id]); } if (id === 'taxman') return !!(G.save.taxman && G.save.taxman.won > 0); return G.payback.has(id); };
  const nameOf = id => { if (V.STORY[id]) return D.CAST[V.STORY[id].who].n; const t = G.payback.words(id); return t ? t.short || t.n : 'The Tax Man'; };
  S.list = () => Object.keys(all).map(id => ({ id, d: all[id], n: nameOf(id), got: beaten(id), paid: st().done[id] || 0 }));
  S.count = () => Object.keys(st().done).length;
  S.open = () => S.count() > 0 || !!(G.save.m['c7-parade'] && G.save.m['c7-parade'].s);

  // ------------------------------------------------------------------ things
  const box1 = keep(new THREE.BoxGeometry(0.5, 0.5, 0.5).toNonIndexed()), VC = W.MAT.vc, geos = {};
  const shape = (k, fn) => { if (!geos[k]) { const m = new W.Merge(); fn(m); geos[k] = keep(m.build()); } const o = new THREE.Mesh(geos[k], VC); o.castShadow = !LOW; return o; };
  const sized = (o, h) => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return b.isEmpty() ? 1 : h / max(0.2, b.max.y - b.min.y); };
  // one of his small ones (a modelled piece), made h metres tall as soon as it is here
  S.bit = function (name, h) {
    const g = new THREE.Group(), o = shape('gift', m => { m.box(0.7, 0.7, 0.7, 0xff5c8a, 0, 0.35, 0); m.box(0.74, 0.72, 0.16, 0xffe14d, 0, 0.36, 0); m.box(0.16, 0.72, 0.74, 0xffe14d, 0, 0.36, 0); m.add(GEO.SPHERE, 0xffe14d, 0, 0.8, 0, 0, 0, 0, 0.3, 0.2, 0.2); }); g.add(o); g.userData.o = o;
    const fit = () => { const q = o.geometry; q.computeBoundingBox(); const b = q.boundingBox, k = h / max(b.max.y - b.min.y, (b.max.x - b.min.x) * 0.7, (b.max.z - b.min.z) * 0.6); o.scale.setScalar(k); o.position.set(-(b.max.x + b.min.x) / 2 * k, -b.min.y * k, -(b.max.z + b.min.z) / 2 * k); };
    W.usePiece(o, 's_' + name); W.onPiece('s_' + name, fit); fit(); return g;
  };
  // a figment full of air, on a string
  S.balloon = function (kind, h) {
    const g = new THREE.Group(), o = W.monster(kind); g.add(o); const k = sized(o, h || 2.4); g.userData.k = k; o.scale.multiplyScalar(k); const line = shape('string', m => m.box(0.03, 3, 0.03, 0xfff6e0, 0, -1.5, 0)); g.add(line);
    return { obj: g, kind, tick(dt, t, ph) { W.animateMonster(o, dt, 1.2); g.rotation.z = sin(t * 1.3 + ph) * 0.12; g.rotation.x = cos(t * 1.1 + ph) * 0.07; } };
  };
  const clothOf = d => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'), h = n => '#' + n.toString(16).padStart(6, '0'), dark = (d.col[0] >> 16) * 0.3 + (d.col[0] >> 8 & 255) * 0.59 + (d.col[0] & 255) * 0.11 < 150; g.fillStyle = h(d.col[0]); g.fillRect(0, 0, 1024, 160); g.fillStyle = h(d.col[1]); for (let i = 0; i < 32; i++) { g.beginPath(); g.arc(i * 33, 0, 14, 0, TAU); g.arc(i * 33, 160, 14, 0, TAU); g.fill(); }
    let f = 84; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = '800 ' + f-- + 'px Fredoka, system-ui, sans-serif'; while (f > 30 && g.measureText(d.t).width > 940); g.fillStyle = dark ? '#fff6e0' : '#1f1a3d'; g.fillText(d.t, 512, 84); const t = new THREE.CanvasTexture(c); t.anisotropy = LOW ? 1 : 8; return t; };
  function cloth(d, w, h) { const t = clothOf(d), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 12, 1), new THREE.MeshBasicMaterial({ map: t, color: 0xe6e6e6 })); const o = new THREE.Group(), b = m.clone(); m.rotation.y = Math.PI; b.position.z = 0.02; o.add(m, b); o.userData.free = () => { t.dispose(); m.material.dispose(); m.geometry.dispose(); }; return o; }
  // the float: a stage on wheels with skirts and lamps, and on it the villain himself, as high as a house
  S.float = function (id) {
    const d = all[id], g = new THREE.Group(), [A, B] = d.col, wd = 3.7, ln = 5.2, m = new W.Merge(), glow = new W.Merge();
    m.box(wd, 0.22, ln, 0xfff6e0, 0, 1.18, 0); m.box(wd + 0.12, 0.12, ln + 0.12, 0xffc21f, 0, 1.08, 0); m.box(wd - 0.5, 0.5, ln - 0.5, 0x3a3550, 0, 0.75, 0);
    for (const q of [-1, 1]) { for (let i = 0; i < 9; i++) { const z = -ln / 2 + 0.29 + i * 0.578, c = i % 2 ? A : B; m.box(0.08, 0.62, 0.58, c, q * wd / 2, 0.74, z); m.add(GEO.CYL, c, q * wd / 2, 0.43, z, 0, 0, Math.PI / 2, 0.58, 0.08, 0.58); glow.add(GEO.SPHERE, [0xffe14d, 0xff5c8a, 0x38bdf8][i % 3], q * (wd / 2 + 0.06), 1.1, z, 0, 0, 0, 0.17, 0.17, 0.17); } }
    for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const x = -wd / 2 + 0.31 + i * 0.617, c = i % 2 ? B : A; m.box(0.61, 0.62, 0.08, c, x, 0.74, q * ln / 2); m.add(GEO.CYL, c, x, 0.43, q * ln / 2, Math.PI / 2, 0, 0, 0.61, 0.08, 0.61); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { m.add(GEO.CYL, 0xffc21f, x * (wd / 2 - 0.16), 1.75, z * (ln / 2 - 0.16), 0, 0, 0, 0.1, 1.1, 0.1); m.add(GEO.CONE, z * x > 0 ? A : B, x * (wd / 2 - 0.16) + 0.34, 2.14, z * (ln / 2 - 0.16), 0, 0, -Math.PI / 2, 0.42, 0.66, 0.06); glow.add(GEO.SPHERE, 0xffe9b0, x * (wd / 2 - 0.16), 2.38, z * (ln / 2 - 0.16), 0, 0, 0, 0.24, 0.24, 0.24); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; m.add(GEO.SPHERE, [0xff5c8a, 0xffe14d, 0x35c06a, 0x38bdf8][i % 4], cos(a) * 1.62, 1.36, sin(a) * 2.3, 0, 0, 0, 0.3, 0.26, 0.3); }
    const body = m.mesh(), lamps = new THREE.Mesh(glow.build(), W.MAT.glow); body.receiveShadow = !LOW; g.add(body, lamps);
    const wheels = []; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = shape('wheel', k => { k.add(GEO.CYL, 0x23252c, 0, 0, 0, 0, 0, Math.PI / 2, 0.7, 0.26, 0.7); k.add(GEO.CYL, 0xffc21f, 0, 0, 0, 0, 0, Math.PI / 2, 0.4, 0.3, 0.4); for (let i = 0; i < 3; i++) k.box(0.32, 0.07, 0.56, 0xfff6e0, 0, 0, 0, i * 1.05); }); w.position.set(x * (wd / 2 - 0.2), 0.35, z * 1.75); g.add(w); wheels.push(w); }
    const names = [-1, 1].map(q => { const c = cloth(d, ln - 0.3, 0.72); c.position.set(q * (wd / 2 + 0.1), 0.78, 0); c.rotation.y = Math.PI / 2; g.add(c); return c; });
    let who, h; if (d.who) { const o = G.makeCastObj(d.who); who = { obj: o, tick: (dt, t) => W.animate(o, 0, dt, 'cheer') }; h = 1.75; } else { who = G.payback.puppet(id) || { obj: S.bit(d.bits[0], 3), tick() {} }; h = who.h || 3; }
    const k = clamp(5.2 / h, 0.75, 2.6), man = new THREE.Group(); man.add(who.obj); man.scale.setScalar(k); man.position.y = 1.3; g.add(man);
    return { obj: g, h: 1.3 + h * k, tick(dt, t, v) { who.tick(dt, t); man.position.y = 1.3 + abs(sin(t * 3.3)) * 0.1; man.rotation.z = sin(t * 1.65) * 0.045; man.rotation.y = sin(t * 0.5) * 0.35; for (const w of wheels) w.rotation.x -= (v || 0) * dt / 0.35; },
      free() { for (const c of names) c.userData.free(); body.geometry.dispose(); lamps.geometry.dispose(); if (d.who) { man.remove(who.obj); W.removeObj(who.obj); } } };
  };
  const townie = n => { const l = W.randomLook(n); W.crowdFor(l, n % 5 === 0 ? 'kid' : 'walk'); return W.person(l); };
  const give = (o, t, left) => { const u = o.userData, h = left ? u.handL : u.handR; if (h && t) h.add(t); return o; }, tool = n => { const o = shape('tiny', m => m.box(0.05, 0.05, 0.05, 0xffc21f, 0, 0, 0)); return W.usePiece(o, 's_en_' + n); };
  S.player = function (i) {   // one of the band: trumpet, tuba, drum, triangle
    const o = townie(7100 + i * 13); o.userData.ownVoice = true;
    if (i % 4 === 0) give(o, tool('trumpet')); else if (i % 4 === 1) give(o, tool('tuba'), true); else if (i % 4 === 2) { const d = tool('drum'); d.position.set(0, 1.0, -0.38); (o.userData.body || o).add(d); give(o, tool('drumstick')); give(o, tool('drumstick'), true); } else { give(o, tool('beater')); give(o, tool('triangle'), true); }
    const hat = shape('bandhat', m => { m.add(GEO.CYL, 0xd62828, 0, 0.13, 0, 0, 0, 0, 0.23, 0.26, 0.24); m.add(GEO.CYL, 0xffc21f, 0, 0.03, 0, 0, 0, 0, 0.25, 0.05, 0.26); m.box(0.2, 0.02, 0.12, 0x1f1a3d, 0, 0.02, -0.15, 0.15); m.add(GEO.CONE, 0xffffff, 0, 0.36, -0.06, 0, 0, 0, 0.09, 0.26, 0.09); });
    const u = o.userData, b = u.model && u.model.bones && u.model.bones.Head; if (b) { hat.scale.setScalar(u.model.k); hat.position.y = (u.model.top || 0.17) * u.model.k; b.add(hat); } return { obj: o, pose: ['eTrumpet', 'eTuba', 'eDrum', 'eTing'][i % 4] };
  };

  // ------------------------------------------------------------------ the line it follows
  function way(from, dir, len) {
    const a = W.agentOn(from.x, from.z, true); if (!a) return []; if (dir < 0) { a.dir = -a.dir; a.t = a.sg.L - a.t; } a.off = 0; const out = []; let q = W.agentPoint(a), ux = q.ux, uz = q.uz; out.push({ x: q.x, z: q.z });
    const on = (opts, ex, ez) => opts.slice().sort((p, r) => turn(r) - turn(p))[0], turn = ([sg, d]) => ((sg.x2 - sg.x1) * ux + (sg.z2 - sg.z1) * uz) / sg.L * d;
    for (let s = 0; s < len; s += 1.5) { W.agentAdvance(a, 1.5, true, on); q = W.agentPoint(a); if (q.ux * ux + q.uz * uz < -0.5) break; ux = q.ux; uz = q.uz; out.push({ x: q.x, z: q.z }); } return out;
  }
  function road() {
    const p = P(), back = way(p, -1, 48), fwd = way(p, 1, 120), pts = back.slice(1).reverse().concat(fwd); if (pts.length < 40) return null;
    for (let k = 0; k < 4; k++) for (let i = 1; i < pts.length - 1; i++) { pts[i].x = (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4; pts[i].z = (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4; }   // round the corners
    let s = 0; pts[0].s = 0; for (let i = 1; i < pts.length; i++) pts[i].s = s += hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return { pts, len: s, me: pts[Math.max(0, back.length - 1)].s };
  }
  function onRoad(R, s, off) { const l = R.pts; let i = clamp(Math.floor(s / R.len * (l.length - 1)), 0, l.length - 2); while (i > 0 && l[i].s > s) i--; while (i < l.length - 2 && l[i + 1].s < s) i++; const a = l[i], b = l[i + 1], f = clamp((s - a.s) / max(0.01, b.s - a.s), 0, 1), d = hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, x = a.x + (b.x - a.x) * f - uz * (off || 0), z = a.z + (b.z - a.z) * f + ux * (off || 0); return { x, z, y: gy(x, z), yaw: atan2(-ux, -uz), ux, uz }; }

  // ------------------------------------------------------------------ marching
  const TUNE = [0, 0, 7, 7, 9, 9, 7, null, 5, 5, 4, 4, 2, 2, 0, null, 7, 7, 5, 5, 4, 4, 2, null, 7, 9, 11, 12, 7, 4, 0, null];
  S.start = function (id) {
    if (S.now) { U.toast('🎺 ' + L.busy); return false; } const R = road(), d = all[id]; if (!R || !d) { U.toast('🎺 ' + L.no); return false; }
    for (const k of d.figs) if (W.needMonster) W.needMonster(k); if (W.latePacks) W.latePacks(); W.askPiece('s_rb_ball');
    const n = S.now = { id, d, R, t: 0, s: 0, L: [], wait: 2.6, beat: 0, bi: 0, said: 0, folk: [], cars: W.life.maxCars, passed: false }; U.toast(L.soon); synth().chirp(660, 660, 0.15, 'square', 0.05); setTimeout(() => { if (S.now === n) synth().chirp(880, 880, 0.3, 'square', 0.05); }, 220); return n;
  };
  function line(n) {   // the row, from the front: {o, at: metres behind the head, off: to the side, kind}
    const d = n.d, add = (o, at, off, r) => { const q = Object.assign({ o, at, off, ph: n.L.length * 0.7, t: 0 }, r); o.visible = false; W.scene.add(o); n.L.push(q); return q; };
    add(give(G.makeCastObj('coco'), W.crowd ? W.crowd.make('baton') : null), 0, 0, { pose: 'cConduct', who: 'coco', person: 1 });
    const c = cloth(d, 4.2, 0.72); add(c, 2.8, 0, { y: 1.15, free: c.userData.free }); for (const q of [-1, 1]) add(townie(7000 + q), 2.8, q * 2.25, { person: 1, pose: 'cWave' });
    for (let i = 0; i < (LOW ? 4 : 8); i++) { const b = S.player(i); add(b.obj, 5.6 + (i >> 1) * 1.7, i % 2 ? 1 : -1, { person: 1, pose: b.pose }); }
    for (let i = 0; i < 6; i++) { const b = S.bit(d.bits[i % d.bits.length], i % 2 ? 1.25 : 1.6), at = 14 + (i >> 1) * 2.5, off = (i % 2 ? 1 : -1) * 1.25; add(b, at, off, { hopY: 1.9 }); const s = shape('stick', m => { m.add(GEO.CYL, 0xfff6e0, 0, 0.95, 0, 0, 0, 0, 0.07, 1.9, 0.07); for (let k = 0; k < 4; k++) m.add(GEO.CYL, 0xff5c8a, 0, 0.3 + k * 0.45, 0, 0, 0, 0, 0.075, 0.2, 0.075); }); add(s, at, off, {}); add(townie(7200 + i * 7), at + 0.35, off + 0.2, { person: 1, pose: 'cheer' }); }
    d.figs.forEach((k, i) => { const b = S.balloon(k, 2.5), at = 23 + i * 3.4, off = i % 2 ? 0.8 : -0.8; add(b.obj, at, off, { y: 3.9, bal: b }); add(townie(7300 + i * 11), at, off, { person: 1, pose: 'cheer' }); });
    n.float = S.float(n.id); n.FL = add(n.float.obj, 37, 0, { float: n.float, free: n.float.free });
    for (let i = 0; i < (LOW ? 2 : 4); i++) add(townie(7405 + i * 5), 42 + (i >> 1) * 1.6, i % 2 ? 1 : -1, { person: 1, pose: 'sJump' });
    n.tail = 46;
    // people along the pavement, and whoever you love next to you
    const w = 4.6; for (let i = 0; i < (LOW ? 6 : 16); i++) { const q = onRoad(n.R, n.R.me - 16 + (i >> 1) * 4.2 + rnd(-0.8, 0.8), 0), side = i % 2 ? 1 : -1; for (let o = w; o < 9; o += 0.7) { const x = q.x - q.uz * o * side, z = q.z + q.ux * o * side; if (!W.clearAt(x, z, 0.5) || W.heightAt(x, z) || W.onStreet(x, z) && o < 8 || hypot(x - P().x, z - P().z) < 1.6) continue; const m = townie(7500 + i * 3); m.position.set(x, gy(x, z), z); W.scene.add(m); n.folk.push({ o: m, x, z, pose: ['cClap', 'cheer', 'cWave', 'sGasp', 'sJump'][i % 5] }); break; } }
    const who = G.save.partner || 'max', p = P(), near = (G.actorOf && G.actorOf(who, 12)) || (G.rt.followers || []).some(f => f.who === who && dist(f.obj.position) < 12); n.by = who;
    if (!near) { const spot = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ x: p.x + cos(i * 0.785) * 1.5, z: p.z + sin(i * 0.785) * 1.5 })).find(q => W.clearAt(q.x, q.z, 0.45) && !W.heightAt(q.x, q.z)); if (spot) { const o = G.makeCastObj(who); o.position.set(spot.x, gy(spot.x, spot.z), spot.z); W.scene.add(o); n.folk.push((n.love = { o, x: spot.x, z: spot.z, pose: 'sGasp', love: 1 })); W.burst(spot.x, o.position.y + 1.6, spot.z, '💗', 4, { spread: 1, up: 2 }); } }
    W.life.maxCars = 0; for (const c of W.life.cars.slice()) { const q = c.obj.position; if (n.R.pts.some(k => abs(k.x - q.x) < 5 && abs(k.z - q.z) < 5)) { W.removeObj(c.obj); W.life.cars.splice(W.life.cars.indexOf(c), 1); } }
  }
  S.stop = function () { const n = S.now; if (!n) return; S.now = null; W.life.maxCars = n.cars; for (const q of n.L) { if (q.free) q.free(); W.removeObj(q.o); } for (const q of n.folk) W.removeObj(q.o); };
  function speak(n) { const first = (G.save.m['c7-parade'] || {}).s === 'active', k = n.said++, t = first ? V.SAY[3 + k % (V.SAY.length - 3)] : V.SAY[(k + S.count() * 2) % V.SAY.length], who = n.by, o = n.love ? n.love.o : G.actorOf && G.actorOf(who, 14); if (n.love) n.love.pose = k % 2 ? 'cClap' : 'sSwoon'; if (o) { const was = o.userData.ownVoice; o.userData.ownVoice = true; W.say(o, t, 4.5, true); o.userData.ownVoice = was; } else U.words.ticker(t, D.CAST[who].n, '💗'); if (G.cine && G.cine.tell) G.cine.tell(who, t, { pri: 3, keep: 20 }); }
  function march(n, dt) {
    n.t += dt; if (!n.L.length) { const ready = n.d.figs.every(k => !W.monsterReady || W.monsterReady(k)); if ((n.wait -= dt) > 0 || (!ready && n.wait > -6)) return; line(n); }
    const p = P(), v = V.speed; n.s += v * dt; let live = 0;
    for (const q of n.L) {
      const s = n.s - q.at; if (s < 0) { live++; continue; } if (s > n.R.len - 1) { if (!q.gone) { q.gone = 1; q.o.visible = false; if (q.float || q.person) W.burst(q.o.position.x, q.o.position.y + 1.5, q.o.position.z, '🎉', q.float ? 20 : 3, { spread: 5, up: 6 }); } continue; } live++;
      const r = onRoad(n.R, s, q.off), o = q.o; if (!o.visible) o.visible = true; q.t += dt; const hop = q.hopY ? q.hopY + abs(sin(n.t * 5.2 + q.ph)) * 0.35 : 0; o.position.set(r.x, r.y + (q.y || 0) + hop + (q.bal ? sin(n.t * 1.4 + q.ph) * 0.3 : 0), r.z);
      if (!q.bal) o.rotation.y = r.yaw + (q.hopY ? sin(n.t * 2.6 + q.ph) * 0.4 : 0); else o.rotation.y = r.yaw; if (q.hopY) o.rotation.z = sin(n.t * 5.2 + q.ph) * 0.14;
      if (q.person) W.animate(o, v, dt, q.pose); if (q.bal) q.bal.tick(dt, n.t, q.ph); if (q.float) { q.float.tick(dt, n.t, v); n.fp = r; }
    }
    for (const q of n.folk) { const c = n.fp && hypot(n.fp.x - q.x, n.fp.z - q.z) < 30 ? n.fp : onRoad(n.R, clamp(n.s - 6, 0, n.R.len - 1), 0), a = atan2(q.x - c.x, q.z - c.z); let e = a - q.o.rotation.y; e = atan2(sin(e), cos(e)); q.o.rotation.y += e * min(1, dt * 4); W.animate(q.o, 0, dt, n.s < 8 && !q.love ? 'cListen' : q.pose); }
    const near = clamp(1 - min(...[0, 10, 20, 37].map(k => { const r = onRoad(n.R, clamp(n.s - k, 0, n.R.len - 1), 0); return hypot(r.x - p.x, r.z - p.z); })) / 60, 0, 1);
    if ((n.beat -= dt) < 0) { n.beat += 0.27; if (n.beat < -0.3) n.beat = 0; const i = n.bi++, k = TUNE[i % 32], vol = near * 0.045, f = 392 * 2 ** (((i / 32 | 0) % 2 ? 5 : 0) / 12); if (k != null) { synth().chirp(f * 2 ** (k / 12), f * 2 ** (k / 12), 0.22, 'sawtooth', vol * 0.55); synth().chirp(f * 2 ** ((k + 4) / 12), f * 2 ** ((k + 4) / 12), 0.2, 'triangle', vol); } if (i % 2 === 0) synth().chirp(i % 4 ? 147 : 98, i % 4 ? 147 : 98, 0.18, 'square', vol * 0.7); synth().noise(0.05, vol * (i % 4 === 0 ? 1.8 : 0.7), i % 4 === 0 ? 300 : 2600); }
    if ((n.conf = (n.conf || 0) - dt) < 0) { n.conf = LOW ? 0.5 : 0.2; const r = onRoad(n.R, clamp(n.s - rnd(0, 40), 0, n.R.len - 1), rnd(-4, 4)); if (hypot(r.x - p.x, r.z - p.z) < 60) W.burst(r.x, r.y + rnd(3, 6), r.z, pick(n.d.fx.concat('🎉', '🎊')), 2, { spread: 4, up: 3, size: 0.55 }); }
    if (n.FL && n.fp) { const d = hypot(n.fp.x - p.x, n.fp.z - p.z); if (!n.said && d < 30) speak(n); else if (n.said === 1 && d < 9) { speak(n); n.close = n.t; W.burst(n.fp.x, n.fp.y + 6, n.fp.z, n.d.fx[0], 20, { spread: 9, up: 7, size: 1 }); U.banner(D.CAST.coco.e + ' ' + n.d.t, nameOf(n.id) + ', the way you see them', 'gold'); } else if (n.said === 2 && n.close && n.t - n.close > 6) speak(n); if (n.close && n.t - n.close > 9) n.passed = true; }
    if (!n.coco && n.s > 30 && n.s < n.R.len) { n.coco = 1; const t = pick(V.COCO), o = n.L[0].o; if (dist(o.position) < 45) { W.say(o, t, 3.5, true); if (G.cine && G.cine.tell) G.cine.tell('coco', t, { pri: 2, keep: 8 }); } }
    if (!live) { G.addHappy(8); U.toast('🎊 ' + L.over); S.stop(); S.seen = true; } else if (n.passed) S.seen = true;
    if (n.s > 20 && n.R.pts.every(k => hypot(k.x - p.x, k.z - p.z) > 190)) { S.stop(); S.seen = true; }   // you walked off
  }
  const prevB = W.trafficBlock; W.trafficBlock = function (x, z, c, dt) { const n = S.now; if (n && n.L.length) for (const q of n.L) if (!q.gone && q.o.visible && abs(q.o.position.x - x) < 5 && abs(q.o.position.z - z) < 5) return true; return prevB ? prevB(x, z, c, dt) : false; };

  // ------------------------------------------------------------------ paying
  S.hire = function (id) {
    const s = st(), q = S.list().find(k => k.id === id), again = !!(q && q.paid); if (!q || !q.got) { U.toast('🎊 ' + L.none); return false; } if (S.now) { U.toast('🎺 ' + L.busy); return false; } if (!road()) { U.toast('🎺 ' + L.no); return false; }
    if (!again && !G.tower.pay(V.cost)) { U.toast('💸 ' + say(L.poor, { c: G.fmt$(V.cost), h: G.fmt$(G.tower.funds()) })); G.sfx.fail(); return false; }
    s.done[id] = (s.done[id] || 0) + 1; s.last = id; if (!again) { s.paid = (s.paid || 0) + V.cost; api.bumpTo('parades', S.count()); G.addXp(V.xp); G.addHappy(V.happy); if (G.chaos) G.chaos.aura(V.aura, true); G.log('Coco built ' + q.n + ' for real: ' + q.d.t, '🎊'); } G.dirty(true); S.seen = false; S.start(id); return true;
  };
  S.tick = function (dt, still) { if (S.now && !(still && !W.cine)) march(S.now, min(dt, 0.05)); };

  // ------------------------------------------------------------------ the phone page
  S.view = function (esc) {
    const F = G.fmt$, l = S.list(), got = l.filter(q => q.got), have = G.tower.funds(), b = (v, t, k) => '<button type="button" class="cft-btn sm ' + (k || '') + '" data-act="parade" data-v="' + v + '">' + t + '</button>'; if (!S.open()) return '<div class="cft-empty">🎊<p>Somebody with a lot of glitter has been watching you fight. She will come and talk to you.</p></div>';
    const m = G.curStep('c7-parade'), may = S.count() > 0 || (m && m.act === 'hireparade') || (G.save.m['c7-parade'] || {}).s === 'done', pic = q => (V.STORY[q.id] ? '<i class="cft-pa-e">' + D.CAST[q.d.who].e + '</i>' : G.villains && G.villains.face ? G.villains.face(q.id === 'taxman' ? 'tax' : q.id) : '');
    let h = '<div class="cft-pcard"><b>🎊 ' + S.count() + ' of ' + l.length + ' parades</b><span>Coco\'s people build a real one of everybody you have beaten. ' + F(V.cost) + ' each, and then you can see it again whenever you like.</span><span>You have ' + F(have) + ' (pocket and bank)</span></div>'; if (S.now) h += '<div class="cft-row">' + b('stop', '✋ Send everybody home') + '</div>'; if (!may) h += '<p class="muted small">Talk to Coco first.</p>';
    const row = (q, r) => '<div class="cft-pa-row">' + pic(q) + '<div><b>' + esc(q.d.t) + '</b><small>' + esc(q.n) + '</small></div>' + r + '</div>';
    h += got.map(q => row(q, !may ? '' : q.paid ? b('go:' + q.id, '▶ Again, free') : b('go:' + q.id, F(V.cost), V.cost <= have ? 'go' : 'no'))).join(''); if (!got.length) h += '<p class="muted small">' + L.none + '</p>';
    const rest = l.length - got.length; if (rest) h += '<p class="muted small">' + rest + ' more to beat. The Villain Dex knows how to call them.</p>'; return h;
  };
  S.act = function (v) { if (v === 'stop') { S.stop(); return false; } if (v.startsWith('go:')) { const m = G.curStep('c7-parade'); if (!(S.count() > 0 || (m && m.act === 'hireparade') || (G.save.m['c7-parade'] || {}).s === 'done')) return false; return S.hire(v.slice(3)); } return false; };

  // ------------------------------------------------------------------ the two steps of Coco's mission
  if (G.story && G.story.ACTS) {
    G.story.ACTS.hireparade = { begin(id, step, ms) { ms.k = 0; ms.p = 0; (G.save.apps = G.save.apps || {}).parade = 1; }, left: () => '', goal: () => null,
      step(id, step, ms, dt) { if (S.now || S.count() > 0) return true; if (!ms.p && !busy() && (ms.w = (ms.w || 0) + dt) > 1.5) { ms.p = 1; U.phone('parade'); } return false; } };
    G.story.ACTS.watchparade = { begin(id, step, ms) { ms.k = 0; }, left: () => '', goal: () => (S.now && S.now.fp ? { x: S.now.fp.x, z: S.now.fp.z, label: 'the parade', e: '🎺' } : null),
      step(id, step, ms, dt) { if (S.seen) return true; if (!S.now && !busy() && (ms.w = (ms.w || 0) + dt) > 4) { ms.w = -12; S.start(st().last || S.list().find(q => q.got).id); } return false; } };   // the game was closed halfway: it comes again
  }
  S.test = { road, line, all };
  S.destroy = function () { S.stop(); for (const g of mine) g.dispose(); };
  return S;
} };
})();
