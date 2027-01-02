/* City Fun Time: what people in the street are doing (2026-12-27). The user: "give more life and body movements to
   pedestrians. they need to be doing things around the city."
   Passers-by used to walk, stop and look ahead. Now:
     habits    what a walker does while walking: scrolls a phone, takes a call, sips a coffee, nods to music, swings a bag,
               looks around, glances at you; umbrellas or a hand over the head in the rain
     errands   short stops: sits on a bench, looks into a shop window, selfie, map, lace, watch, stretch, yawn, laugh...
     meetings  two people who pass each other stop: a wave, a handshake, a hug or a high five, a chat, goodbye
     friends   pairs (or a grown-up with a child) who walk side by side
     scenes    small groups that stay in one place: busker, juggler, painter, sweeper, photo, gossip, chalk on the pavement;
               in parks tai chi, yoga, a picnic, a game of catch, kids with a ball, a reader, someone watering flowers
   Nobody here ever notices a figment or a broken building (the healing story).
   const C = CFTCrowd.create(ctx)   made by cft-world.js (createWorld), ctx = the few world functions it needs
   C.before(p, dt)  true = this person is busy, the normal walk is skipped   C.after(p, dt)  arms and head while walking
   C.spawned(p)     a new walker gets a habit, maybe a friend                C.tick(dt)      meetings and scenes
   C.poses          name -> function(u, t, J)  (W.animate calls them; joints are at rest when they start)
   Numbers: D.TUNE.crowd. */
(function () {
'use strict';
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min, abs = Math.abs;
const rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.random() * l.length | 0];
const ease = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// 0 -> 1 -> 0 inside a cycle of `len` seconds: up between a and b, down between c and d
const beat = (t, len, a, b, c, d) => { const x = t % len; return ease(a, b, x) * (1 - ease(c, d, x)); };
const ON_FOOT = { walk: 1, elder: 1, kid: 1, jog: 1 };

function create(ctx) {
  const { THREE, W, life, player, scene, mk, MAT, G: G0, standAt, heightAt, onStreet, paveAt, roadAt, segPoint, angDiff, spawn, walkSpot, kindAt } = ctx;
  const ik = (u, x, y, fwd, w, step) => { u.ikA = [x, y, fwd, w, step]; };   // solved once the pose is complete (it needs the body's final lean)
  const T = Object.assign({ errand: 0.035, meet: 0.5, friends: 0.14, scenes: 5, sceneEvery: 2.2 }, ctx.tune || {});
  const ARM = 0.11;

  // ------------------------------------------------------------------ body language
  // J: the joint rotations {L, R (hips), KL, KR, AL, AR, EL, ER, B (body), H (head)}; right arm out = +z, left arm out = -z.
  // stand(): weight on one leg, breathing; the feet stay where they are (ik).
  function stand(u, t, J, o) {
    o = o || {};
    const sh = sin(t * 0.45 + u.seed) * 0.022, br = sin(t * 1.6 + u.seed);
    ik(u, sh, -(o.down || 0.012) - abs(sh) * 0.25, o.fwd || 0, o.w || 0.1, o.step || 0);
    J.B.z = -sh * 0.9; J.H.z += sh * 0.6; J.AL.z = -ARM - br * 0.008; J.AR.z = ARM + br * 0.008; J.EL.x = J.ER.x = 0.16;
  }
  // bend forward from the hips by a (radians), feet planted, knees a little soft
  function bow(u, a, J, o) { J.B.x = -a; ik(u, 0, -(o && o.down || 0.02) - a * 0.03, a * 0.12, (o && o.w) || 0.11, (o && o.step) || 0); }
  function level(u, extra) { if (u.held) u.held.rotation.set(-(u.armR.rotation.x + u.elbowR.rotation.x) - u.body.rotation.x + (extra || 0), 0, 0); }
  const sitLegs = (J, t, k) => { J.L.x = 1.6; J.R.x = 1.6; J.KL.x = -1.55 + sin(t * 0.7) * 0.05; J.KR.x = -1.5; J.L.z = -0.07; J.R.z = 0.07; if (k) { J.R.x = 1.78; J.R.z = -0.2; J.KR.x = -1.25 + sin(t * 1.7) * 0.1; } };
  const sit = (u, t, J, cross) => { u.body.position.y = -0.45; sitLegs(J, t, cross); J.AL.x = 0.4; J.EL.x = 0.55; J.AR.x = 0.4; J.ER.x = 0.55; J.B.x = 0.05; J.H.y = sin(t * 0.31 + u.seed) * 0.5; };


  function to(r, x, y, z, k) { r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; }
  const joints = u => u.cJ || (u.cJ = { L: u.legL.rotation, R: u.legR.rotation, KL: u.kneeL.rotation, KR: u.kneeR.rotation, AL: u.armL.rotation, AR: u.armR.rotation, EL: u.elbowL.rotation, ER: u.elbowR.rotation, B: u.body.rotation, H: u.head.rotation });
  function clock(u, dt) { if (u.seed == null) { u.seed = Math.random(); u.ct = Math.random() * 20; } return (u.ct += dt); }

  // ------------------------------------------------------------------ things people hold or stand next to
  const geos = {};
  // everything they can do comes from the plug-in file cft-street-acts.js
  const G = Object.assign({ RING: new THREE.TorusGeometry(0.42, 0.08, 8, 22).toNonIndexed() }, G0);   // the shapes a thing is made of
  const ACTS = window.CFTStreetActs({ THREE, TAU, sin, cos, max, min, abs, floor: Math.floor, rand, pick, ease, beat, ARM, ik, stand, bow, level, sitLegs, sit, to, G, burst: (...a) => W.burst(...a) });
  const P = ACTS.poses, LOOKS = ACTS.looks, MAKE = ACTS.props, SCENES = ACTS.scenes, LOWP = {}; for (const k of ACTS.low) LOWP[k] = true;
  const FAM = { stroller: 1, babyup: 1, babyzz: 1, crib: 1 };   // sculpted with each other (tools/models_family.py, its own pack)
  function thing(kind, col) {
    const key = kind + (col || ''); let g = geos[key];
    if (!g) { const m = mk(); MAKE[kind](m, col); g = geos[key] = W.keepGeo(m.build()); }
    const o = new THREE.Mesh(g, MAT.vc); o.castShadow = !ctx.LOW; return W.handPiece(o, (FAM[kind] ? 's_fam_' : 'h_c_') + kind, col);   // the modelled one (tools/models_hand.py) as soon as it is in
  }
  function hold(p, kind, col) {
    const u = p.fig.userData; if (u.heldK === (kind || null)) return;
    if (u.held) { u.held.parent && u.held.parent.remove(u.held); u.held = null; }
    u.heldK = kind || null;
    if (kind && u.handR) { u.held = thing(kind, col); u.handR.add(u.held); }
  }
  function wear(p, kind) { const u = p.fig.userData; if (u.worn) { u.body.remove(u.worn); u.worn = null; } if (kind) { u.worn = thing(kind); u.worn.position.set(0.02, 1.06, -0.2); u.body.add(u.worn); } }

  // ------------------------------------------------------------------ errands
  // the entries for this kind of person (none of their own: the ones for everybody)
  const of = (l, type) => { const own = l.filter(e => e.who === type); return own.length && type !== 'elder' ? own : l.filter(e => !e.who || e.who === type); };
  const draw = (l, w) => { let n = 0; for (const e of l) n += w(e); n *= Math.random(); for (const e of l) if ((n -= w(e)) <= 0) return e; return l[0]; };
  const pos = p => p.obj.position, dist = (a, b) => Math.hypot(pos(a).x - pos(b).x, pos(a).z - pos(b).z);
  const free = p => !p.ctl && !(p.hold > 0) && !p.act && !p.mate && !p.lead && ON_FOOT[p.type] && p.obj.parent;
  function drop(p) { if (!p.act) return; const a = p.act; p.act = null; hold(p, a.keep || null, a.keepCol); wear(p, null); }

  // x, z = where it happens, yaw = which way they look there
  function start(p, o) { hold(p, null); p.act = Object.assign({ st: 'go', t: 0, x: pos(p).x, z: pos(p).z, yaw: p.obj.rotation.y, secs: 6, keep: p.habitProp, keepCol: p.habitCol }, o); }
  function errand(p) {
    const o = pos(p), r = Math.random();
    if (p.type === 'jog' || p.type === 'kid') { const e = draw(of(ACTS.errands, p.type), q => q.w); return e && errandOf(p, e, p.obj.rotation.y); }
    if (p.dog && r < 0.5) { p.act = null; const d = p.dog.position; return start(p, { pose: 'cPet', secs: 6, yaw: Math.atan2(-(d.x - o.x), -(d.z - o.z)) }); }
    if (r < 0.45) {   // a bench close by with a free seat
      const b = W.nearestKind(o.x, o.z, 14, 'bench'), L = b && b.s.props && b.s.props.bench;
      if (L) {
        const yaw = L[b.i * 3 + 2], sd = [0.42, -0.42].find(k => !life.peds.some(q => q.act && q.act.seat === b.key + k));
        const next = sd && life.peds.find(q => q.act && q.act.seat === b.key + -sd);
        if (sd && !onStreet(o.x, o.z)) {
          const x = b.x + cos(yaw) * sd, z = b.z - sin(yaw) * sd, b2 = next && Math.random() < 0.5 ? { pose: 'cSitTalk' } : draw(ACTS.bench, q => q.w), pose = b2.pose, prop = b2.prop || null;
          return start(p, { pose, prop, x, z, yaw, seat: b.key + sd, up: 0.15, fx: x - sin(yaw) * 0.55, fz: z - cos(yaw) * 0.55, secs: rand(18, 45) });
        }
      }
    }
    if (r < 0.75) {   // a shop window or a wall within a few steps: look into it
      for (const d of [2, 3, 4]) for (const s of [1, -1]) {
        const y = p.obj.rotation.y, nx = cos(y) * s, nz = -sin(y) * s, x = o.x + nx * d, z = o.z + nz * d;
        if (!heightAt(x, z)) continue;
        const tx = o.x + nx * (d - 1.3), tz = o.z + nz * (d - 1.3);
        if (!heightAt(tx, tz) && !onStreet(tx, tz)) return start(p, { pose: Math.random() < 0.75 ? 'cShop' : 'cPoint', x: tx, z: tz, yaw: Math.atan2(-nx, -nz), secs: rand(7, 15) });
      }
    }
    const e = draw(of(ACTS.errands, p.type), q => q.w), away = Math.random() < 0.6 ? (Math.random() < 0.5 ? 1.2 : -1.2) : 0;
    errandOf(p, e, p.obj.rotation.y + away);
  }
  function errandOf(p, e, yaw) { start(p, { pose: e.pose, secs: e.secs * rand(0.8, 1.3), prop: e.prop || null, yaw, words: e.say }); }
  const turn = (p, yaw, dt, k) => { p.obj.rotation.y += angDiff(yaw, p.obj.rotation.y) * min(1, dt * (k || 6)); };
  // a few steps straight to (x, z); true when there
  function stepTo(p, x, z, dt) {
    const o = pos(p), dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), v = p.type === 'elder' ? 0.8 : 1.35;
    if (d < 0.06) return true;
    const s = min(d, v * dt); o.x += dx / d * s; o.z += dz / d * s; o.y += (standAt(o.x, o.z) - o.y) * min(1, dt * 12);
    turn(p, Math.atan2(-dx, -dz), dt, 9); W.animate(p.fig, v, dt); if (p.dog) W.animate(p.dog, 0, dt);
    return d <= s + 0.03;
  }
  function before(p, dt) {
    const a = p.act;
    if (p.lead) return follow(p, dt);
    if (!a) { if (p.type !== 'bike' && p.type !== 'skate' && !p.mate && Math.random() < dt * T.errand && free(p) && Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z) < 70) errand(p); return !!p.act; }
    a.t += dt;
    const o = pos(p);
    if (a.st === 'go') {
      const there = stepTo(p, a.fx == null ? a.x : a.fx, a.fz == null ? a.z : a.fz, dt);
      if (!there && a.t < 8) return true;
      if (!there) { a.st = 'back'; a.t = 0; return true; }
      a.st = 'do'; a.t = 0; p.fig.userData.ct = 0; hold(p, a.prop, a.col); if (a.wear) wear(p, a.wear);
    }
    if (a.st === 'do') {
      const k = min(1, dt * 7); turn(p, a.yaw, dt, 7);
      o.x += (a.x - o.x) * k; o.z += (a.z - o.z) * k; o.y += (standAt(a.fx == null ? o.x : a.fx, a.fz == null ? o.z : a.fz) + (a.up || 0) - o.y) * k;
      W.animate(p.fig, 0, dt, a.pose); if (p.dog) W.animate(p.dog, 0, dt);
      if (a.t < a.secs || a.post) return true;
      if (a.next) { const n = a.next.shift(); if (n) { if (n.talk && !conv) talk(...n.talk); Object.assign(a, { prop: null }, n, { t: 0 }); p.fig.userData.ct = 0; hold(p, a.prop, a.col); return true; } }
      a.st = 'back'; a.t = 0; hold(p, null); wear(p, null);
    }
    const q = segPoint(p.a);
    if (a.t < 9 && !heightAt(q.x, q.z) && !stepTo(p, q.x, q.z, dt)) return true;
    drop(p); return false;
  }
  // two abreast: the friend walks beside the one who leads
  function follow(p, dt) {
    const l = p.lead;
    if (l.ctl || !l.obj.parent || !life.peds.includes(l)) { p.lead = null; l.mate = null; const a = W.agentOn(pos(p).x, pos(p).z, false); if (a) { a.off = p.a.off; p.a = a; } return false; }
    const y = l.obj.rotation.y, s = p.beside, o = pos(p); let x = pos(l).x + cos(y) * s + sin(y) * 0.12, z = pos(l).z - sin(y) * s + cos(y) * 0.12;
    if (heightAt(x, z) || heightAt(x + cos(y) * s * 0.4, z - sin(y) * s * 0.4)) { x = pos(l).x + sin(y) * 1.05; z = pos(l).z + cos(y) * 1.05; }   // a house on that side: one behind the other
    const d = Math.hypot(x - o.x, z - o.z), still = l.pause > 0 || l.hold > 0;
    const k = d > 6 ? 1 : min(1, dt * 5); o.x += (x - o.x) * k; o.z += (z - o.z) * k; o.y = standAt(o.x, o.z);
    if (still && d < 0.5) { turn(p, y + (s > 0 ? 1.2 : -1.2), dt); W.animate(p.fig, 0, dt, p.type === 'kid' ? 'cHop' : 'cTalk'); } else { turn(p, y, dt); W.animate(p.fig, l.speed, dt); after(p, dt); }
    return true;
  }
  function after(p, dt) {
    const u = p.fig.userData; if (!u.head || u.kind !== 'person') return;
    const d = Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z); if (d > 55) return;
    const t = clock(u, dt), J = joints(u), wet = W.raining ? W.raining() : 0;
    let look = p.lead || p.mate ? 'friend' : p.habit;
    if (wet > 0.3 && (p.type === 'walk' || p.type === 'elder')) { look = p.brolly ? 'brolly' : 'duck'; if (u.heldK !== (p.brolly ? 'brolly' : null)) hold(p, p.brolly ? 'brolly' : null, p.brolly); }
    else if (u.heldK !== (p.habitProp || null)) hold(p, p.habitProp, p.habitCol);
    if (p.lookNow !== look) { p.lookNow = look; p.lookK = 0; }
    p.lookK = min(1, (p.lookK || 0) + dt * 2.5);
    if (look && LOOKS[look]) LOOKS[look](u, t, J, p.lookK, p);
    // everybody walks a little differently
    J.B.z += sin(u.phase || 0) * 0.02 * p.sway; J.H.z -= sin(u.phase || 0) * 0.012 * p.sway;
    // a glance at you when you pass (never at anything strange)
    let g = 0;
    if (d < 5 && look !== 'text') { const y = angDiff(Math.atan2(-(player.pos.x - pos(p).x), -(player.pos.z - pos(p).z)), p.obj.rotation.y); if (abs(y) < 1.5) g = max(-0.9, min(0.9, y)); }
    p.gl = (p.gl || 0) + (g - (p.gl || 0)) * min(1, dt * 4); if (abs(p.gl) > 0.02) J.H.y += (p.gl - J.H.y) * min(1, abs(p.gl) * 4);
  }
  const BROLLY = [0xe8453c, 0x2b6cb0, 0x2a2e37, 0xffc21f, 0x7b52c7, 0x2f9e6e];
  function spawned(p) {
    p.sway = rand(0.3, 2.2); p.brolly = Math.random() < 0.6 ? pick(BROLLY) : 0;
    if (p.type === 'walk' || p.type === 'elder') { const h = draw(of(ACTS.habits, 'walk'), q => q.w); p.habit = p.type === 'elder' ? 'stroll' : h.id; p.habitProp = p.type === 'elder' || (p.look.bag && h.prop === 'bags') ? null : h.prop || null; }
    else if (p.type === 'kid') { const h = draw(of(ACTS.habits, 'kid'), q => q.w); p.habit = h.id; p.habitProp = h.prop || null; }
    if (p.type === 'walk' && !p.dog && Math.random() < T.friends) {
      const kid = Math.random() < 0.35, m = spawn(0, { type: kid ? 'kid' : 'walk', x: pos(p).x, z: pos(p).z });
      if (!m) return;
      p.habit = p.habitProp = null; m.habit = m.habitProp = null; m.dog = m.dog || null; p.pause = 0;
      m.a = Object.assign({}, p.a); m.lead = p; p.mate = m; p.speed = min(p.speed, kid ? 1.15 : 1.4); m.beside = (Math.random() < 0.5 ? 1 : -1) * 0.62;
      p.turn = 0; m.turn = 1; p.look2 = -Math.sign(m.beside); m.look2 = Math.sign(m.beside);
    }
  }

  // ------------------------------------------------------------------ meetings: two who pass each other stop for a chat
  function meet() {
    const L = life.peds.filter(p => free(p) && p.type !== 'jog' && !(p.met > life.t) && Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z) < 60);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], d = dist(a, b); if (d > 3.4 || d < 0.4 || (a.type === 'kid') !== (b.type === 'kid') || Math.random() > T.meet) continue;
      const A = pos(a), B = pos(b), ux = (B.x - A.x) / d, uz = (B.z - A.z) / d, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      if (heightAt(mx, mz) || onStreet(mx, mz)) continue;
      const kid = a.type === 'kid', hi = kid ? ['cFive', 1.6, 0.42] : pick([['wave', 1.8, 0.55], ['cShake', 2.2, 0.36], ['cHug', 2.6, 0.24], ['cFive', 1.6, 0.42]]), far = hi[2], n = 1 + (Math.random() * 3 | 0);
      const say = [], hear = [], loud = !conv && life.t < loudT && near(a) < 15 && ST.talks.length ? fresh(kid ? ST.kidtalks : ST.talks) : null;
      if (loud) { loud.forEach((l, k) => { const q = secsOf(l) + 0.25; say.push({ pose: k % 2 ? 'cListen' : 'cTalk', secs: q }); hear.push({ pose: k % 2 ? 'cTalk' : 'cListen', secs: q }); }); if (Math.random() < 0.6) { say.push({ pose: 'cLaugh', secs: 2.2 }); hear.push({ pose: 'cLaugh', secs: 2.2 }); } say[0].talk = [a, b, loud]; }
      else for (let k = 0; k < n; k++) { const s = rand(3.5, 6.5), l = Math.random() < 0.3; say.push({ pose: k % 2 ? 'cListen' : 'cTalk', secs: s }); hear.push({ pose: k % 2 ? 'cTalk' : pick(['cListen', 'cFold']), secs: s }); if (l) { say.push({ pose: 'cLaugh', secs: 2.4 }); hear.push({ pose: 'cLaugh', secs: 2.4 }); } }
      say.push({ pose: 'wave', secs: 1.5 }); hear.push({ pose: 'wave', secs: 1.5 });
      start(a, { pose: hi[0], secs: hi[1], next: say, x: mx - ux * far, z: mz - uz * far, yaw: Math.atan2(-ux, -uz) }); start(b, { pose: hi[0], secs: hi[1], next: hear, x: mx + ux * far, z: mz + uz * far, yaw: Math.atan2(ux, uz) });
      a.met = b.met = life.t + 60; return;
    }
  }

  // ------------------------------------------------------------------ words (all of them: cft-street-lines.js; a scene's own: cft-street-acts.js)
  const ST = (window.CFT_DATA && window.CFT_DATA.STREET) || { pass: [], kids: [], six: [], when: {}, talks: [], kidtalks: [] };
  const said = []; let conv = null, loudT = 0, wasUp = 0;
  const fresh = l => { const q = l.filter(t => !said.includes(t)), t = pick(q.length ? q : l); said.push(t); if (said.length > 90) said.shift(); return t; };
  const near = p => Math.hypot(pos(p).x - player.pos.x, pos(p).z - player.pos.z), secsOf = t => max(2.2, 1 + t.length * 0.07), there = p => p && p.obj.parent && life.peds.includes(p) && !(p.hold > 0);
  const say = (p, t) => { W.say(p.obj, t, secsOf(t), false, t); };
  // two people talk: a says the first line, b the second...
  function talk(a, b, lines) { conv = { ps: [a, b], lines, i: 0, t: 0 }; }
  function runTalk(dt) {
    if (!conv) return; conv.t -= dt; if (conv.t > 0) return;
    const p = conv.ps[conv.i % 2]; if (conv.i >= conv.lines.length || !there(p) || near(p) > 22) { conv = null; return; }
    say(p, conv.lines[conv.i]); conv.t = secsOf(conv.lines[conv.i]) + 0.25; conv.i++;
  }
  // what somebody could say right now: words that fit what they do, the weather, the hour, or you
  function words(p) {
    const w = ST.when, kid = p.type === 'kid', h = p.habitProp ? p.lookNow || p.habit : null, a = p.act, wet = W.raining && W.raining() > 0.3, hour = W.hour == null ? 12 : W.hour, v = Math.abs(player.speed || 0), foot = !W.ride || W.ride().mode === 'foot', l = [];
    const put = (k, n) => { if (w[k]) l.push([w[k], n]); };
    if (a && a.words && a.st === 'do') l.push([a.words, 9]);
    if (kid) { l.push([ST.kids, 3]); return fresh(draw(l, q => q[1])[0]); }
    if (a && /^cSit/.test(a.pose || '')) put('bench', 2);
    if (h && !wet) put(h, 5); if (wet) put(p.brolly ? 'umbrella' : 'rain', 3); if (p.dog) put('dog', 5);
    if (p.type !== 'walk') put(p.type, 5);
    if (foot && v > 7) put('run', 4); if (!foot) put('wheels', 3); if (life.t - wasUp < 25) put('roof', 5);
    if (W.night > 0.6) put('night', 2); else if (hour >= 5 && hour < 10) put('morning', 2); else if (hour >= 17 && hour < 21) put('evening', 2);
    const k = kindAt(pos(p).x, pos(p).z); if (k === 'park' || k === 'grass') put('park', 3);
    l.push([ST.pass, 4]); return fresh(draw(l, q => q[1])[0]);
  }
  // it is time for somebody to say something (cft-chaos.js asks, with its own rules about when it is quiet): a scene, two friends,
  // an errand. true = somebody did (or a conversation is going on)
  function speak() {
    loudT = life.t + 12; if (conv) return true;
    const o = [], R = 17;
    for (const s of scenes) if ((s.def.say || (s.def.talk && s.ps.length > 1)) && !s.todo.length && s.ps.length && Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < R) o.push([4, () => { if (s.def.talk && s.ps.length > 1 && (!s.def.say || Math.random() < 0.6)) { talk(s.ps[0], s.ps[1], fresh(s.def.talk)); return; } const t = fresh(s.def.say), p = Array.isArray(t) ? s.ps[t[0]] : pick(s.ps); if (there(p)) say(p, Array.isArray(t) ? t[1] : t); }]);
    for (const p of life.peds) { if (!there(p) || near(p) > R) continue; if (p.lead && there(p.lead) && p.type !== 'kid') o.push([2.5, () => talk(p, p.lead, fresh(ST.talks))]); else if (p.act && p.act.words && p.act.st === 'do' && !p.act.spoke) o.push([5, () => { p.act.spoke = 1; say(p, fresh(p.act.words)); }]); }
    if (!o.length || Math.random() < 0.3) return false; draw(o, q => q[0])[1](); return true;
  }

  // ------------------------------------------------------------------ scenes
  // the list and what each field means: cft-street-acts.js
  const scenes = []; let sceneT = 1, meetT = 0; const bagS = [];
  const clear = (x, z, r, park) => { for (let k = 0; k < 8; k++) { const a = k * TAU / 8, u = x + cos(a) * r, v = z + sin(a) * r; if (heightAt(u, v) || onStreet(u, v) || (park && roadAt(u, v))) return false; } return !heightAt(x, z) && !W.propNear(x, z, r + 0.7); };
  function findSpot(def, o) {
    o = o || {};
    const px = player.pos.x, pz = player.pos.z, near = o.near || 24, far = o.far || 78, hidden = (x, z) => { const d = Math.hypot(x - px, z - pz); if (d < near || d > far || scenes.some(s => Math.hypot(s.x - x, s.z - z) < 14)) return false; return o.any || d > 42 || (x - px) * -sin(W.cam.yaw) + (z - pz) * -cos(W.cam.yaw) < 0; };
    if (def.where === 'park') {
      for (let t = 0; t < (o.any ? 300 : 30); t++) {
        const g = rand(0, TAU), R = rand(near, far), x = px + cos(g) * R, z = pz + sin(g) * R, k = kindAt(x, z);
        if ((k === 'park' || k === 'grass' || k === 'pitch') && hidden(x, z) && clear(x, z, def.r, true)) return { x, z, yaw: rand(0, TAU) };
      }
      return null;
    }
    for (let t = 0; t < 12; t++) {   // the back half of a pavement, looking at the street
      const q = walkSpot(px, pz, near, far, (x, z, sg) => sg.car && sg.w >= 6 && !sg.br); if (!q) return null;
      const g = W.agentOn(q.x, q.z, true); if (!g) continue;
      const sd = Math.random() < 0.5 ? 1 : -1; g.off = sd * (g.sg.w / 2 + 1.55); const s = segPoint(g), nx = -s.uz * sd, nz = s.ux * sd;
      if (paveAt(s.x, s.z) && !onStreet(s.x, s.z) && !heightAt(s.x + nx * 0.5, s.z + nz * 0.5) && !W.propNear(s.x, s.z, 1.5) && hidden(s.x, s.z)) return { x: s.x, z: s.z, yaw: Math.atan2(nx, nz), room: 1 };
    }
    return null;
  }
  function stage(id, spot) {
    const def = SCENES[id], s = { id, def, x: spot.x, z: spot.z, yaw: spot.yaw, ps: [], things: [], todo: def.who.slice(), seed: Math.random(), t: 0, off: spot.room ? 0.75 : 1 };
    scenes.push(s); return s;
  }
  // the scene's own directions -> the world. On a pavement the watchers stand along it, not out in the street.
  function at(s, side, fwd) {
    if (s.off < 1 && fwd > 0.9 && !s.def.keep) { side = side < 0 ? side * 0.6 - 1.7 : side * 0.6 + 1.7; fwd = 0.45; }
    const y = s.yaw; return { x: s.x + cos(y) * side - sin(y) * fwd, z: s.z - sin(y) * side - cos(y) * fwd };
  }
  function addOne(s) {
    if (!s.dressed) { s.dressed = true; for (const [k, side, fwd, turnBy, tint] of s.def.things || []) { const m = k === 'blanket' ? W.propMesh(k) : thing(k, k === 'mat' ? pick([0x7b52c7, 0x3aa6b9, 0xef6aa5]) : k === 'easel' ? 0xffc21f : tint), y = s.yaw, q = { x: s.x + cos(y) * side - sin(y) * fwd, z: s.z - sin(y) * side - cos(y) * fwd }; if (k === 'blanket') m.scale.set(2, 1, 1.5); m.position.set(q.x, standAt(q.x, q.z) + 0.01, q.z); m.rotation.y = y + (turnBy || 0); scene.add(m); s.things.push(m); }
      if (s.def.game) { s.ball = thing('ball'); scene.add(s.ball); } if (s.def.juggle) s.balls = [0xe8453c, 0xffc21f, 0x2b6cb0].map(c => { const b = thing('jball', c); scene.add(b); return b; }); }
    const w = s.todo.shift(); if (!w) return;
    const q = at(s, w[0], w[1]); if (heightAt(q.x, q.z) || onStreet(q.x, q.z)) return;
    const p = spawn(0, { type: w[4], x: q.x, z: q.z, outfit: w[7] }); if (!p) return;
    const first = s.ps[0] ? pos(s.ps[0]) : null, aim = w[5] === 'in' && first ? first : w[5] === 'mid' ? s : null;
    const yaw = aim ? Math.atan2(-(aim.x - q.x), -(aim.z - q.z)) : s.yaw + (typeof w[5] === 'number' ? w[5] : 0);
    if (p.dog) { W.removeObj(p.dog); p.dog = null; }
    p.pause = 0; p.obj.rotation.y = yaw; pos(p).set(q.x, standAt(q.x, q.z), q.z); hold(p, null); p.habit = 'stroll'; p.habitProp = null; p.post = s;
    p.act = { st: 'do', t: 0, x: q.x, z: q.z, yaw, pose: w[2], prop: w[3], secs: 1e9, post: s, up: !s.ps.length && s.def.lift || 0 }; hold(p, w[3]); if (w[6]) wear(p, w[6]);
    const u = p.fig.userData; clock(u, 0); if (s.def.sync) { u.seed = s.seed; u.ct = s.t; }
    s.ps.push(p);
  }
  function strike(s) { for (const m of s.things.concat(s.balls || [], s.ball || [])) scene.remove(m); for (const p of s.ps) { const i = life.peds.indexOf(p); if (i >= 0 && p.act && p.act.post === s) { life.peds.splice(i, 1); W.removeObj(p.obj); } } }
  // what a scene's own tick may use
  const _h = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), H = {
    spot: (s, side, fwd) => { const y = s.yaw, x = s.x + cos(y) * side - sin(y) * fwd, z = s.z - sin(y) * side - cos(y) * fwd; return { x, z, y: standAt(x, z) }; },
    hand: p => { const u = p && p.fig.userData; return u && u.handR ? u.handR.getWorldPosition(new THREE.Vector3()) : null; },
    tie: (m, a, b) => { _h.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = _h.length() || 1; m.position.set(a.x, a.y, a.z); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(_up, _h.divideScalar(l)); },
  };
  function runScene(s, dt) {
    const f = s.def.fx; if (f && s.ps.length && !s.todo.length && !(s.ps[0].hold > 0)) { s.fxT = (s.fxT == null ? f.every : s.fxT) - dt; if (s.fxT <= 0) { s.fxT = f.every * rand(0.7, 1.3); if (Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < 40) { const q = H.spot(s, f.side || 0, f.fwd || 0); W.burst(q.x, q.y + (f.y || 1.5) * (W.CHAR_K || 1), q.z, f.e, 1, { up: f.up, spread: f.spread, grav: f.grav, life: f.life, size: f.size || 0.32 }); } } }
    if (s.def.tick && s.dressed) s.def.tick(s, dt, H);
    s.t += dt; s.ps = s.ps.filter(p => p.act && p.act.post === s && life.peds.includes(p));
    if (s.balls && s.ps[0]) { const p = s.ps[0], y = p.obj.rotation.y, o = pos(p), busy = p.hold > 0; s.balls.forEach((b, i) => { const x = ((s.t * 0.76 + i / 3) % 1), side = (Math.floor(s.t * 0.76 + i / 3) % 2 ? 1 : -1) * (x - 0.5) * 0.36, h = 0.78 + 4 * x * (1 - x) * 0.85; b.visible = !busy; b.position.set(o.x + cos(y) * side - sin(y) * 0.3, o.y + h, o.z - sin(y) * side - cos(y) * 0.3); }); }
    if (s.ball) {
      if (s.ps.length < 2) { s.ball.visible = false; return; }
      const kick = s.def.game === 'cKick', lead = kick ? 0.32 : 0.5, fly = kick ? 0.9 : 1.05;
      if (!s.from || !s.ps.includes(s.from) || !s.ps.includes(s.to)) { s.from = s.ps[0]; s.to = s.ps[1]; s.bt = -1; }
      if (s.from.hold > 0 || s.to.hold > 0) return;   // someone talks to you: the ball waits
      const was = s.bt; s.bt += dt;
      if (was < -lead && s.bt >= -lead) { s.from.act.pose = s.def.game; s.from.act.yaw = Math.atan2(-(pos(s.to).x - pos(s.from).x), -(pos(s.to).z - pos(s.from).z)); s.from.fig.userData.ct = 0; }
      const A = pos(s.from), B = pos(s.to), L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, k = max(0, min(1, s.bt / fly)), g = 0.36 + (L - 0.72) * k, h0 = kick ? 0.1 : 0.85;
      s.ball.visible = true; s.ball.position.set(A.x + ux * g, A.y + (B.y - A.y) * k + h0 + (kick ? 0.5 : 1.1) * 4 * k * (1 - k), A.z + uz * g); s.ball.rotation.x += dt * (k > 0 && k < 1 ? 9 : 0);
      if (s.bt > fly) { s.from.act.pose = 'cCatch'; const o = s.ps.filter(q => q !== s.to); s.from = s.to; s.to = pick(o); s.bt = -rand(0.9, 2); }
    }
  }
  function tick(dt) {
    if (ctx.LOW && life.max < 1) return;
    for (let i = scenes.length - 1; i >= 0; i--) { const s = scenes[i]; if (Math.hypot(s.x - player.pos.x, s.z - player.pos.z) > 125 || (!s.todo.length && !s.ps.length)) { strike(s); scenes.splice(i, 1); } else runScene(s, dt); }
    if (player.pos.y - standAt(player.pos.x, player.pos.z) > 7) wasUp = life.t; runTalk(dt);
    meetT -= dt; if (meetT <= 0) { meetT = 0.8; meet(); }
    sceneT -= dt; if (sceneT > 0) return;
    sceneT = T.sceneEvery / 4;
    const open = scenes.find(s => s.todo.length); if (open) { addOne(open); return; }   // one person at a time: a model build each
    const quiet = W.lifeMul != null && W.lifeMul < 0.5, wet = W.raining && W.raining() > 0.3;
    sceneT = T.sceneEvery; if (quiet || T.off || scenes.length >= Math.round(T.scenes * (W.night > 0.6 ? 0.4 : 1)) || life.peds.length > life.max * 1.25) return;
    const dark = W.night > 0.6, ids = Object.keys(SCENES).filter(k => { const d = SCENES[k], n = d.night || (d.where === 'park' ? 'no' : null); return !scenes.some(s => s.id === k) && (d.wet === 'only') === !!wet && (n !== 'only' || dark) && (n !== 'no' || !dark); });
    if (!ids.length) return;
    const seen = ids.filter(k => !bagS.includes(k)), id = draw(seen.length ? seen : ids, k => SCENES[k].w), sp = findSpot(SCENES[id]); if (sp) { stage(id, sp); bagS.push(id); if (bagS.length > 12) bagS.shift(); }   // others first before one comes back
  }
  function reset() { for (const s of scenes) for (const m of s.things.concat(s.balls || [], s.ball || [])) scene.remove(m); scenes.length = 0; conv = null; }
  // for tests and pictures: this scene right here, everyone at once
  function show(id, x, z, yaw) { const sp = x == null ? findSpot(SCENES[id], { near: 5, far: 90, any: true }) : { x, z, yaw: yaw || 0, room: SCENES[id].where === 'pave' ? 1 : 0 }; if (!sp) return null; const s = stage(id, sp); while (s.todo.length) addOne(s); return s; }

  const poses = {}, addPoses = l => { for (const k in l) poses[k] = (u, dt) => { const t = clock(u, dt); u.ikA = null; const J = joints(u); for (const j of ['AL', 'AR', 'EL', 'ER', 'L', 'R', 'KL', 'KR']) J[j].x = 0; l[k](u, t, J); if (u.ikA) ctx.plant(u, ...u.ikA); else ctx.pin(u); }; }; addPoses(P);
  // for the big scenes (cft-show.js): their own things and poses, made with the same tools
  const build = (f, col) => { const m = mk(); f(m, col); const o = new THREE.Mesh(m.build(), MAT.vc); o.castShadow = !ctx.LOW; o.userData.own = 1; return o; }, body = { sin, cos, max, min, abs, ease, beat, rand, pick, ARM, ik, stand, bow, level, sitLegs, sit, G, TAU, P };
  return { poses, addPoses, addProps: l => Object.assign(MAKE, l), build, body, acts: ACTS, words, speak, talk, talking: () => conv, low: LOWP, make: thing, before, after, spawned, tick, reset, drop, scenes, show, errand, start, thing, ids: Object.keys(SCENES), stats: () => ({ busy: life.peds.filter(p => p.act).length, pairs: life.peds.filter(p => p.lead).length, scenes: scenes.map(s => s.id) }) };
}
window.CFTCrowd = { create };
})();
