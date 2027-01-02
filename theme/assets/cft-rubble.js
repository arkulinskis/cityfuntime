/* cft-rubble.js (2027-01-01): ten more bosses you call by wrecking things, and what each one gives you for good. The user: "make some more
   destruction based monsters. i trust you with the decisions on bonuses that they give ... 10 more monster bosses".

     G.rubble = CFTRubble.attach(G, api)   its row: cft-parts.js     words and numbers: D.RUBBLE (cft-rubble-data.js)     test: --rubble
   The fight itself is cft-payback.js (order of attacks, covered until it is over, a third of the health per phase); arms, faces, lanes, rains
   and rows come from cft-grudge.js (G.grudge.kit). Each boss is one entry in BOSS. How each one is opened (R.end):
     belle   houses           her ball flies at you: hit it back          spoke   bike racks       he rides rings round you: hit him as he passes
     chair   sandwich boards  stand on 1, 2, 3 in order                   editor  newspaper boxes  he hides behind his paper: from behind
     post    mailboxes        bring the parcel back to him                couch   couches          stand in front of his television
     judge   benches          he naps: walk up, never run                 friar   café tables      ring his bell three times
     duke    cones, barriers  smash every barrier round him               ogre    power cabinets   collect all the tokens in time
   The presents, all without a key: S.onWreck (cft-wreck) · S.onHit: motion, verdict, sauce (cft-fun hitMonster) · parcels · decoy cones (W.onDodge) ·
   freewheel (F.boost) · S.tireless (cft-wild W.stam, cft-chaos jetpack) · S.coins (cft-fun smashProp) · S.cushion and S.life (cft-fun F.hurt).
   In the save: counters rb_<id> (what you smashed since this update), save.payback[id] = 'due' | 'on' | 'done', save.rubble = {life: when}. */
(function () {
'use strict';
window.CFTRubble = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, F = G.fun, THREE = W.THREE, T = D.RUBBLE, Y = G.payback, k = Y.kit, { K, M, GEO, ACT, LOW, TAU, pick, rnd, clamp, dist, gy, P, pop, sfx, synth, thing, tele, lane, lead, land, follow, quick } = k;
  const { glove, boot, face, rig, toYou, along, fly, fan, rows, rain, leap, closing } = G.grudge.kit, S = {};
  const cnt = n => (G.save.counters || {})[n] || 0, has = id => Y.has(id), CYL = GEO.CYL, BALL = GEO.SPHERE, CONE = GEO.CONE, HP = Math.PI / 2;
  const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 14).toNonIndexed(), ring = (r, t) => new THREE.TorusGeometry(r, t, 8, 22).toNonIndexed();
  const limb = (n, c, len, w, hand) => K.shape('rb_' + n, m => { m.add(CYL, c, 0, -len / 2, 0, 0, 0, 0, w, len, w); m.add(BALL, c, 0, 0, 0, 0, 0, 0, w * 1.25, w * 1.25, w * 1.25); hand(m, -len); });
  const SCREEN = new THREE.MeshBasicMaterial({ color: 0x7dffb0, fog: false }), LIT = new THREE.MeshBasicMaterial({ color: 0xffc21f, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false }), DULL = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false, fog: false }), BEAM = new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const keep = W.keepGeo || (g => g), DISC = keep(new THREE.CircleGeometry(1, 36).rotateX(-HP)), PLANE = keep(new THREE.PlaneGeometry(1, 1)), FLAT = keep(new THREE.PlaneGeometry(1, 1).rotateX(-HP).translate(0, 0, -0.5));
  let alive = true;

  // ------------------------------------------------------------------ how they move: a head that looks at you, lids, a mouth that follows the recorded voice, a pose for every kind of attack
  // head (or, at [0, 0, 0], a face on the body): three pieces rb_<id>head, rb_<id>lids, rb_<id>mouth with the neck as origin. eye: [height, front, size] in the body's own metres
  function top(id, at, eye, skin, make) {
    const g = new THREE.Group(), off = m => ({ add: (q, c, a, y, z, ...r) => m.add(q, c, a - at[0], y - at[1], (z || 0) - at[2], ...r), box: (w, h, d, c, a, y, z, ...r) => m.box(w, h, d, c, a - at[0], y - at[1], (z || 0) - at[2], ...r) }), [y, z, s] = eye; g.position.set(at[0], at[1], at[2]);
    if (make) g.add(K.shape('rb_' + id + 'head', m => make(off(m))));
    const lids = K.shape('rb_' + id + 'lids', m => { const o = off(m); for (const q of [-1, 1]) o.add(BALL, skin, q * 0.24 * s, y, z - 0.03, 0, 0, 0, 0.36 * s, 0.42 * s, 0.26 * s); }), mouth = K.shape('rb_' + id + 'mouth', m => { const o = off(m); o.add(BALL, 0x3a0d12, 0, y - 0.46 * s, z - 0.06, 0, 0, 0, 0.5 * s, 0.4 * s, 0.14 * s); o.add(BALL, 0xff8f78, 0, y - 0.56 * s, z - 0.1, 0, 0, 0, 0.28 * s, 0.14 * s, 0.1 * s); });
    lids.visible = mouth.visible = false; g.add(lids, mouth); g.userData = { lids, mouth, neck: !!make }; return g;
  }
  const POSE = {}; for (const [k, l] of Object.entries({ hurl: 'bricks boards letters books signs wheels planes cushions fries', slam: 'ball stamp gavel headline flop jump', push: 'walls march bags jury roller peloton press buns blocks', call: 'minutes parcels cones fence ink popcorn oil pixels', halt: 'order pause', spin: 'swing sweep', stomp: 'bells sauce', ride: 'ride' })) for (const id of l.split(' ')) POSE[id] = k;
  // [left arm x, z, right arm x, z, lean (minus = towards you), twist, crouch, head up (minus = down)]: c = how far the attack is, t = seconds; after = it has just gone off
  const DO = {
    hurl: (c, t, after) => after ? [0.2, 0.4, 0.7, 0.05, -0.32, -0.6, 0.05, -0.1] : [0.9 + c * 0.5, 0.25, 1 + Math.min(1, c * 1.5) * 2.3, 0.45, 0.2 * c, 0.65 * c, 0.03, 0.1],
    slam: (c, t, after) => after ? [0.75, 0.15, 0.75, 0.15, -0.42, 0, 0.2, -0.25] : [3 * Math.min(1, c * 1.6), 0.25, 3 * Math.min(1, c * 1.6), 0.25, 0.22 * c, 0, c < 0.35 ? 0.14 * c / 0.35 : 0, 0.35 * c],
    push: (c, t, after) => after ? [1.55, 0.05, 1.55, 0.05, -0.38, 0, 0.1, 0.1] : [-0.7 * c, 0.55, -0.7 * c, 0.55, 0.2 * c, Math.sin(t * 20) * 0.03 * c, 0.1 * c, 0],
    call: (c, t, after) => after ? [1.1, 0.9, 1.1, 0.9, -0.15, 0, 0.08, -0.2] : [2.5 + Math.sin(t * 15) * 0.2, 0.6, 2.5 + Math.cos(t * 15) * 0.2, 0.6, 0.16, 0, 0, 0.45],
    halt: (c, t, after) => after ? [0.2, 0.8, 0.9, 0.3, 0.1, 0, 0, 0.1] : [0.35, 1.0, 1.6 + Math.sin(t * 3) * 0.04, 0.05, -0.2, -0.25, 0, -0.1],
    spin: (c, t, after) => after ? [1, 1.3, 1, 1.3, 0, 0.8, 0.06, 0] : [0.5, 0.6 + c * 0.8, 0.5, 0.6 + c * 0.8, -0.1, -0.8 * c, 0.1 * c, 0],
    stomp: (c, t) => { const k2 = Math.abs(Math.sin(t * 4.2)); return [1.2 + k2 * 1.6, 0.5, 1.2 + k2 * 1.6, 0.5, -0.1, Math.sin(t * 4.2) * 0.15, 0.16 * (1 - k2), 0.2]; },
    ride: () => [1.25, 0.12, 1.25, 0.12, -0.42, 0, 0.05, 0.3],
  };
  // what each of them does while there is that one chance
  const CHANCE = {
    belle: (t) => [1.1, 0.5, 1.6 + Math.sin(t * 5) * 0.9, 0.3, 0.05, Math.sin(t * 5) * 0.35, 0, 0.35], chair: t => [0.3, 0.9, 1.5 + Math.abs(Math.sin(t * 6)) * 0.5, 0.15, -0.1, 0, 0, 0], post: t => [0.3, 0.9, 1.6, 0.5 + Math.sin(t * 6) * 0.15, -0.08, 0, 0, 0], judge: t => [0.35, 0.05, 0.35, 0.05, 0.1 + Math.sin(t * 1.5) * 0.05, 0, 0.06, -0.55 + Math.sin(t * 1.5) * 0.08],
    duke: t => [0.35, 1, 0.35, 1, 0.08, Math.sin(t * 2) * 0.3, 0, 0.25], spoke: t => [1.2, 0.1, 1.9, 0.3, -0.2, 0, 0, 0.1 + Math.sin(t * 9) * 0.05], editor: t => [1.35, 0.2, 1.35, 0.2, 0.04, 0, 0, -0.15 + Math.sin(t * 1.2) * 0.1], couch: t => [0.5, 0.2, 1.3, 0.1 + Math.sin(t * 2) * 0.05, 0.06, 0, 0.05, 0.02],
    friar: t => [1.1, -0.35 + Math.sin(t * 11) * 0.12, 1.1, -0.35 - Math.sin(t * 11) * 0.12, -0.1, 0, 0, -0.3], ogre: t => [1.2 + Math.sin(t * 24) * 0.06, -0.1, 1.2 + Math.cos(t * 21) * 0.06, -0.1, -0.16, Math.sin(t * 3) * 0.2, 0.04, -0.2],
  };
  const chirp = (...a) => synth().chirp(...a), hiss = (...a) => synth().noise(...a), tune = (l, w, v, gap) => l.forEach((f, i) => setTimeout(() => { if (alive) chirp(f, f, 0.16, w, v); }, i * (gap || 110)));
  // each one's own noises: here they are, a step, ow, off balance, ha ha
  const SND = {
    belle: { hello: () => tune([523, 659, 784, 1046, 1318], 'sine', 0.06, 130), step: () => hiss(0.16, 0.08, 110, 0.5), ow: () => chirp(1300, 700, 0.3, 'sine', 0.07), reel: () => chirp(1500, 260, 0.9, 'sine', 0.07), ha: () => tune([880, 1046, 880, 1174], 'sine', 0.05, 90) },
    chair: { hello: () => { for (let i = 0; i < 3; i++) setTimeout(() => { if (alive) { chirp(240, 110, 0.1, 'square', 0.08); } }, i * 190); }, step: () => chirp(190, 130, 0.05, 'square', 0.045), ow: () => { chirp(320, 120, 0.12, 'square', 0.07); hiss(0.1, 0.06, 1400, 0.5); }, reel: () => tune([392, 330, 262, 196], 'triangle', 0.06), ha: () => tune([262, 262, 330], 'triangle', 0.05, 90) },
    post: { hello: () => tune([392, 523, 659, 523, 659, 784], 'triangle', 0.07, 120), step: () => chirp(420, 300, 0.05, 'triangle', 0.045), ow: () => { chirp(900, 420, 0.25, 'triangle', 0.08); }, reel: () => { hiss(0.5, 0.06, 2600, 0.5); tune([784, 659, 523, 392], 'triangle', 0.05); }, ha: () => tune([523, 659, 523], 'triangle', 0.05, 80) },
    judge: { hello: () => { for (let i = 0; i < 2; i++) setTimeout(() => { if (alive) chirp(170, 80, 0.16, 'square', 0.1); }, i * 300); }, step: () => chirp(130, 95, 0.09, 'sawtooth', 0.025), ow: () => { chirp(240, 130, 0.14, 'sawtooth', 0.05); hiss(0.12, 0.06, 700, 0.6); }, reel: () => chirp(420, 90, 0.8, 'sawtooth', 0.035), ha: () => tune([147, 131, 147], 'sawtooth', 0.035, 130) },
    duke: { hello: () => tune([440, 554, 659, 554, 880], 'sawtooth', 0.03, 130), step: () => hiss(0.07, 0.05, 420, 0.7), ow: () => chirp(520, 180, 0.2, 'sawtooth', 0.05), reel: () => { for (let i = 0; i < 4; i++) setTimeout(() => { if (alive) chirp(1100, 1100, 0.1, 'square', 0.03); }, i * 210); }, ha: () => tune([659, 554, 659], 'sawtooth', 0.025, 100) },
    spoke: { hello: () => tune([2100, 2100, 1700, 2100], 'sine', 0.06, 100), step: () => chirp(1500, 1500, 0.018, 'square', 0.02), ow: () => { chirp(2100, 1900, 0.25, 'sine', 0.07); hiss(0.25, 0.05, 3000, 0.5); }, reel: () => { hiss(0.8, 0.07, 3400, 0.6); chirp(900, 200, 0.7, 'triangle', 0.05); }, ha: () => tune([2100, 2400], 'sine', 0.05, 90) },
    editor: { hello: () => { for (let i = 0; i < 9; i++) setTimeout(() => { if (alive) hiss(0.03, 0.08, 1800 + (i % 3) * 300, 0.7); }, i * 70); setTimeout(() => { if (alive) chirp(2300, 2300, 0.4, 'sine', 0.05); }, 700); }, step: () => hiss(0.06, 0.045, 2000, 0.5), ow: () => { hiss(0.16, 0.09, 2500, 0.5); chirp(480, 300, 0.25, 'triangle', 0.05); }, reel: () => tune([440, 415, 392, 370, 349], 'triangle', 0.05, 150), ha: () => tune([330, 311, 294], 'triangle', 0.04, 150) },
    couch: { hello: () => { chirp(90, 60, 0.5, 'sawtooth', 0.05); setTimeout(() => { if (alive) chirp(200, 520, 0.35, 'triangle', 0.06); }, 450); }, step: () => hiss(0.16, 0.07, 190, 0.6), ow: () => chirp(260, 620, 0.22, 'triangle', 0.07), reel: () => { for (let i = 0; i < 4; i++) setTimeout(() => { if (alive) chirp(240 + i * 30, 560 - i * 60, 0.16, 'triangle', 0.06); }, i * 170); }, ha: () => tune([165, 147, 165, 147], 'triangle', 0.06, 110) },
    friar: { hello: () => { tune([196, 220, 262, 220], 'triangle', 0.06, 260); hiss(1.1, 0.045, 3600, 0.4); }, step: () => hiss(0.09, 0.05, 260, 0.6), ow: () => { hiss(0.3, 0.08, 4200, 0.4); chirp(300, 200, 0.16, 'triangle', 0.06); }, reel: () => tune([2400, 2400, 2400, 1800], 'sine', 0.05, 130), ha: () => tune([196, 220, 196], 'triangle', 0.06, 140) },
    ogre: { hello: () => tune([131, 165, 196, 262, 330, 392], 'square', 0.045, 90), step: () => { hiss(0.1, 0.07, 150, 0.6); chirp(110, 80, 0.06, 'square', 0.03); }, ow: () => chirp(700, 90, 0.22, 'square', 0.05), reel: () => tune([392, 370, 349, 330, 165], 'square', 0.045, 140), ha: () => tune([523, 659, 784], 'square', 0.035, 70) },
  };
  // once a frame (R.anim)
  function play(B, dt, v, dizzy) {
    const u = B.obj.userData, t = G.rt.t, a = B.act, N = SND[B.id], s = u.play || (u.play = { blink: 1, hp: B.hp, flinch: 0, laugh: 0, hurt: cnt('hurt'), after: 0, pose: null, foot: 1, x: [0.12, 0.2, 0.12, 0.2, 0, 0, 0, 0], yaw: 0 }); if (!u.hi) { u.hi = 1; N.hello(); }
    // what happened since the last frame
    if (a) { s.pose = POSE[a.id] || 'call'; s.after = 0.42; } else s.after -= dt;
    if (B.hp < s.hp) { s.flinch = 0.28; if (t > (s.owT || 0)) { s.owT = t + 0.5; N.ow(); } } s.hp = B.hp; s.flinch -= dt;
    const hu = cnt('hurt'); if (hu > s.hurt && !dizzy) { s.laugh = 1.1; if (!B.win) N.ha(); } s.hurt = hu; s.laugh -= dt;
    if (dizzy && !s.was) N.reel(); s.was = dizzy;
    if (v && !dizzy) { const f = Math.sin(t * 9) > 0 ? 1 : 0; if (f !== s.foot) { s.foot = f; if (dist(B, P()) < 24) N.step(); } }
    // the pose he goes for, and how fast
    let q, quickly = 11; const done = B.leaving && Y.save()[B.id] === 'done';
    if (B.point) { const j = Math.sin(Math.min(1, B.intro.t % 0.75 / 0.3) * Math.PI); q = [0.1, 0.45, 1.3 + j * 0.3, -0.02, -0.14 - j * 0.1, -0.12, 0, -0.3]; quickly = 18; }   // I see you
    else if (done) q = [0.25, 0.3, 0.9, -0.45, -0.62 * Math.min(1, Math.max(0, 9.5 - B.leaving)), 0, 0.05, -0.35];   // beaten: a bow
    else if (dizzy) q = [0.4 + Math.sin(t * 7) * 0.5, 0.9, 0.4 - Math.sin(t * 7) * 0.5, 0.9, Math.sin(t * 4.3) * 0.12, Math.sin(t * 2.2) * 0.3, 0.05 + Math.abs(Math.sin(t * 6)) * 0.05, Math.sin(t * 5) * 0.25];
    else if (a) { q = DO[s.pose](Math.min(1, a.t / a.T), t, false); quickly = s.pose === 'hurl' || s.pose === 'push' ? 9 : 13; }
    else if (s.after > 0 && s.pose) { q = DO[s.pose](1, t, true); quickly = 24; }
    else if (B.win) q = CHANCE[B.id](t);
    else if (s.laugh > 0) q = [0.5, 0.75, 0.5, 0.75, 0.2 + Math.sin(t * 22) * 0.05, 0, Math.abs(Math.sin(t * 11)) * 0.05, 0.4];
    else q = v ? [-Math.sin(t * 9) * -0.55, 0.22, -Math.sin(t * 9) * 0.55, 0.22, -0.1, Math.sin(t * 9) * 0.09, 0, 0] : [0.12 + Math.sin(t * 2) * 0.08, 0.22, 0.2 + Math.sin(t * 2 + 1) * 0.08, 0.22, 0, Math.sin(t * 0.9) * 0.08, 0.012 + Math.sin(t * 2.4) * 0.012, 0];
    const e = Math.min(1, dt * quickly), x = s.x; for (let i = 0; i < 8; i++) x[i] += (q[i] - x[i]) * e; const fl = Math.max(0, s.flinch) / 0.28;
    u.arms.forEach((l, i) => { l.rotation.x = x[i * 2] + fl * 0.5; l.rotation.z = (i ? 1 : -1) * (x[i * 2 + 1] + fl * 0.5); });
    u.legs.forEach((l, i) => { const k2 = s.pose === 'stomp' && a ? Math.max(0, Math.sin(t * 4.2 + i * Math.PI)) * 0.8 : v ? Math.sin(t * 9) * 0.7 * (i ? 1 : -1) : 0; l.rotation.x += (k2 - l.rotation.x) * Math.min(1, dt * 14); });
    u.g.rotation.set(x[4] + fl * 0.28, x[5], dizzy ? Math.sin(t * 6) * 0.13 : v ? Math.sin(t * 9) * 0.05 : Math.sin(t * 1.4) * 0.015); u.g.scale.set(1 + x[6] * 0.5, 1 - x[6], 1 + x[6] * 0.5); u.g.position.y = v ? Math.abs(Math.sin(t * 9)) * 0.14 : 0;
    // the face: looks at you, blinks, talks with the recorded voice
    const h = u.head, f = h.userData, p = P(), env = G.cine && G.cine.voiceOf ? G.cine.voiceOf(B.id) : 0, nap = B.id === 'judge' && B.win;
    if (f.neck) { const w = Math.atan2(B.x - p.x, B.z - p.z) - B.obj.rotation.y - x[5], d = dizzy || nap || done ? 0 : clamp(Math.atan2(Math.sin(w), Math.cos(w)), -0.75, 0.75); s.yaw += (d - s.yaw) * Math.min(1, dt * 7); h.rotation.set(x[7] - x[4] * 0.5 + env * 0.12 - fl * 0.3, s.yaw, dizzy ? Math.sin(t * 5) * 0.3 : Math.sin(t * 1.1) * 0.05 + env * Math.sin(t * 7) * 0.06); }
    if ((s.blink -= dt) < -0.13) s.blink = rnd(1.6, 4.5); f.lids.visible = nap || fl > 0.2 || done || (dizzy ? Math.sin(t * 11) > 0.2 : s.blink < 0); f.mouth.visible = env > 0.18 || fl > 0.35 || (s.laugh > 0 && !a && Math.sin(t * 16) > -0.2);
    if (B.R.move) B.R.move(B, dt, v, dizzy);
  }

  // ------------------------------------------------------------------ what they throw and what stands about (modelled: tools/models_boss5..7.py)
  const BRICK = () => K.shape('rb_brick', m => { m.box(0.7, 0.42, 1.2, 0xb5523a, 0, 0, 0); m.box(0.72, 0.1, 1.22, 0xd9cdb8, 0, 0.18, 0); });
  const WBALL = () => K.shape('rb_ball', m => { m.add(BALL, 0x3a3f4a, 0, 0, 0, 0, 0, 0, 1.9, 1.9, 1.9); m.add(CYL, 0x6f7b8f, 0, 1.0, 0, 0, 0, 0, 0.4, 0.3, 0.4); });
  const WALL = () => K.shape('rb_wall', m => { m.box(2.1, 2.3, 0.45, 0xb5523a, 0, 1.15, 0); for (let i = 0; i < 5; i++) m.box(2.14, 0.05, 0.48, 0xd9cdb8, 0, 0.3 + i * 0.42, 0); m.box(0.6, 0.7, 0.5, 0x8fdcff, 0, 1.3, 0); });
  const BOARD = () => K.shape('rb_board', m => { for (const q of [-1, 1]) m.box(0.95, 1.4, 0.07, 0x7a4a24, 0, 0.7, q * 0.25, q * -0.34); m.box(0.75, 1.05, 0.03, 0x25302a, 0, 0.72, -0.31, 0.34); });
  const PAPERS = () => K.shape('rb_papers', m => { for (let i = 0; i < 6; i++) m.box(1.0, 0.1, 1.35, i % 2 ? 0xffffff : 0xefe9da, (i % 3) * 0.05, 0.05 + i * 0.11, 0, 0, i * 0.12, 0); m.box(0.5, 0.1, 0.12, 0xe8453c, 0, 0.7, -0.5); });
  const LETTER = () => K.shape('rb_letter', m => { m.box(1.1, 0.07, 0.75, 0xfff6e0, 0, 0, 0); m.box(0.22, 0.08, 0.22, 0xe8453c, 0, 0.01, 0); });
  const PARCEL = () => K.shape('rb_parcel', m => { m.box(1.1, 0.85, 1.1, 0xc79a5b, 0, 0.43, 0); m.box(0.16, 0.87, 1.12, 0xe8453c, 0, 0.43, 0); m.box(1.12, 0.87, 0.16, 0xe8453c, 0, 0.43, 0); });
  const STAMP = () => K.shape('rb_stamp', m => { m.box(3.8, 0.5, 3.8, 0xc8102e, 0, 0.25, 0); m.add(CYL, 0x7a4a24, 0, 1.3, 0, 0, 0, 0, 1.0, 1.7, 1.0); m.add(BALL, 0x7a4a24, 0, 2.3, 0, 0, 0, 0, 1.5, 1.1, 1.5); });
  const MAILBAG = () => K.shape('rb_mailbag', m => { m.add(BALL, 0xb58a55, 0, 0.6, 0, 0, 0, 0, 1.4, 1.2, 1.3); m.add(CYL, 0x8a6236, 0, 1.15, 0, 0, 0, 0, 0.7, 0.3, 0.7); });
  const GAVEL = () => K.shape('rb_gavel', m => { m.add(CYL, 0x7a4a24, 0, 1.0, 0, 0, 0, HP, 2.0, 3.0, 2.0); for (const q of [-1, 1]) m.add(CYL, 0xe0b040, q * 1.2, 1.0, 0, 0, 0, HP, 2.1, 0.25, 2.1); m.add(CYL, 0x5a3418, 0, 1.2, 2.4, HP, 0, 0, 0.35, 3.6, 0.35); });
  const BOOK = () => K.shape('rb_book', m => { m.box(0.95, 0.3, 1.25, 0xfff6e0, 0.03, 0, 0); for (const y of [-0.17, 0.17]) m.box(1.05, 0.06, 1.35, 0x7a1f2b, 0, y, 0); m.box(0.08, 0.4, 1.35, 0x7a1f2b, -0.5, 0, 0); });
  const BENCH = () => K.shape('rb_bench', m => { m.box(1.9, 0.12, 0.6, 0xa8774a, 0, 0.55, 0); m.box(1.9, 0.5, 0.1, 0x9a6a3c, 0, 0.95, 0.28, -0.15); for (const q of [-1, 1]) m.box(0.1, 0.55, 0.6, 0x33373f, q * 0.8, 0.27, 0); });
  const TCONE = () => K.shape('rb_tcone', m => { m.box(1.1, 0.12, 1.1, 0xe8590c, 0, 0.06, 0); m.add(CONE, 0xff6a13, 0, 0.8, 0, 0, 0, 0, 0.85, 1.5, 0.85); m.add(CYL, 0xffffff, 0, 0.75, 0, 0, 0, 0, 0.5, 0.25, 0.5); });
  const SIGN = () => K.shape('rb_sign', m => { m.add(cyl(0.75, 0.75, 0.12, 8), 0xd8262f, 0, 0, 0); m.add(cyl(0.62, 0.62, 0.14, 8), 0xffffff, 0, 0, 0); m.box(0.9, 0.15, 0.2, 0xd8262f, 0, 0.01, 0); });
  const ROLLER = () => K.shape('rb_roller', m => { m.add(CYL, 0x6f7b8f, 0, 0.75, 0, 0, 0, HP, 1.5, 2.1, 1.5); for (const q of [-1, 1]) m.box(0.12, 0.35, 1.6, 0xffc21f, q * 1.12, 0.8, 0.5); m.box(2.3, 0.4, 0.3, 0xffc21f, 0, 0.9, 1.2); });
  const FENCE = () => K.shape('rb_fence', m => { for (const y of [0.55, 1.05]) for (let i = 0; i < 6; i++) m.box(0.34, 0.3, 0.1, i % 2 ? 0xffffff : 0xe8590c, (i - 2.5) * 0.34, y, 0); for (const q of [-1, 1]) { m.box(0.1, 1.3, 0.1, 0x3a3f4a, q * 0.9, 0.65, 0); m.add(BALL, 0xffc21f, q * 0.9, 1.4, 0, 0, 0, 0, 0.26, 0.26, 0.2); } });
  const WHEEL = () => K.shape('rb_wheel', m => { m.add(ring(0.72, 0.09), 0x23252c, 0, 0.8, 0, 0, HP, 0); for (let i = 0; i < 6; i++) m.box(0.03, 1.4, 0.03, 0xd7dbe2, 0, 0.8, 0, i / 6 * Math.PI, 0, 0); m.add(BALL, 0xe8453c, 0, 0.8, 0, 0, 0, 0, 0.22, 0.22, 0.22); });
  const PLANE_ = () => K.shape('rb_plane', m => { for (const q of [-1, 1]) m.box(0.5, 0.04, 1.4, 0xf4efe2, q * 0.25, 0.05, 0, 0, q * 0.3, q * 0.25); m.box(0.05, 0.28, 1.3, 0xdcd6ca, 0, -0.08, 0); });
  const HEADLINE = () => K.shape('rb_headline', m => { m.box(4.2, 0.5, 3.0, 0xf4efe2, 0, 0.25, 0); for (let i = 0; i < 4; i++) m.box(3.4, 0.52, 0.3, 0x1f1a3d, 0, 0.26, -1.0 + i * 0.6); });
  const BUNDLE = () => K.shape('rb_bundle', m => { for (let i = 0; i < 6; i++) m.box(1.3, 0.15, 0.95, i % 2 ? 0xf4efe2 : 0xdcd6ca, (i % 2) * 0.04, 0.1 + i * 0.16, 0); m.box(0.08, 1.0, 1.0, 0x3a2412, 0.3, 0.5, 0); });
  const INK = () => K.shape('rb_ink', m => { m.add(cyl(0.35, 0.5, 0.7, 10), 0x28305a, 0, 0.4, 0); m.add(CYL, 0x12162c, 0, 0.85, 0, 0, 0, 0, 0.4, 0.25, 0.4); m.box(0.5, 0.3, 0.05, 0xffffff, 0, 0.4, -0.45); });
  const PAPER = () => K.shape('rb_paper', m => { for (const q of [-1, 1]) { m.box(1.15, 1.7, 0.05, 0xf4efe2, q * 0.57, 0, 0, 0, q * 0.25, 0); m.box(0.9, 0.22, 0.06, 0x1f1a3d, q * 0.57, 0.55, -0.02, 0, q * 0.25, 0); for (let i = 0; i < 5; i++) m.box(0.9, 0.05, 0.06, 0x8a8698, q * 0.57, 0.2 - i * 0.2, -0.02, 0, q * 0.25, 0); } });
  const CUSHION = c => K.shape('rb_cushion' + c, m => { m.add(BALL, [0xd98fb0, 0x5f9ea0, 0xffc21f][c], 0, 0, 0, 0, 0, 0, 1.2, 0.5, 1.2); m.add(BALL, 0xffffff, 0, 0.24, 0, 0, 0, 0, 0.16, 0.08, 0.16); });
  const POPCORN = () => K.shape('rb_popcorn', m => { for (let i = 0; i < 6; i++) m.add(BALL, i % 3 ? 0xfff3c8 : 0xffd23f, Math.cos(i * 1.1) * 0.35, 0.5 + (i % 2) * 0.3, Math.sin(i * 1.1) * 0.35, 0, 0, 0, 0.6, 0.55, 0.6); });
  const TV = () => K.shape('rb_tv', m => { m.box(2.0, 1.45, 0.9, 0x7a4a24, 0, 1.25, 0.1); m.box(1.5, 1.1, 0.06, 0x23252c, -0.15, 1.3, -0.37); for (const q of [-1, 1]) { m.box(0.12, 0.6, 0.12, 0x5a3418, q * 0.8, 0.3, 0.1); m.add(CYL, 0xd7dbe2, q * 0.35, 2.4, 0.1, 0, 0, q * -0.5, 0.05, 1.0, 0.05); m.add(CYL, 0xffc21f, 0.8, 1.3 + q * 0.25, -0.38, HP, 0, 0, 0.2, 0.1, 0.2); } });
  const FRY = () => K.shape('rb_fry', m => { m.box(0.34, 0.34, 2.1, 0xffc83d, 0, 0, 0); m.box(0.36, 0.1, 2.12, 0xe09a1f, 0, 0.14, 0); });
  const POT = () => K.shape('rb_pot', m => { m.add(CYL, 0x3a3f4a, 0, 0.4, 0, 0, 0, 0, 1.4, 0.8, 1.4); m.add(CYL, 0xffb52e, 0, 0.8, 0, 0, 0, 0, 1.25, 0.06, 1.25); for (const q of [-1, 1]) m.box(0.4, 0.1, 0.2, 0x23252c, q * 0.85, 0.6, 0); });
  const BUN = () => K.shape('rb_bun', m => { m.add(BALL, 0xd98b3a, 0, 0.85, 0, 0, 0, 0, 1.5, 1.0, 1.5); m.add(CYL, 0x6b3a1c, 0, 0.55, 0, 0, 0, 0, 1.5, 0.25, 1.5); m.add(CYL, 0x5fa546, 0, 0.7, 0, 0, 0, 0, 1.6, 0.08, 1.6); m.add(CYL, 0xd98b3a, 0, 0.25, 0, 0, 0, 0, 1.45, 0.35, 1.45); });
  const BELL = () => K.shape('rb_bell', m => { m.add(CYL, 0x3a2412, 0, 0.1, 0, 0, 0, 0, 1.5, 0.2, 1.5); m.add(BALL, 0xffc21f, 0, 0.3, 0, 0, 0, 0, 1.3, 1.1, 1.3); m.add(CYL, 0xe0a010, 0, 0.95, 0, 0, 0, 0, 0.14, 0.25, 0.14); m.add(BALL, 0xe0a010, 0, 1.08, 0, 0, 0, 0, 0.28, 0.2, 0.28); });
  const BITS = [[[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 0], [2, 0]]], HUE = [0x38bdf8, 0xffc21f, 0x9b5cf6, 0xff8a3d];
  const BLOCK = i => K.shape('rb_block' + i, m => { for (const [x, y] of BITS[i]) { m.box(0.66, 0.66, 0.66, HUE[i], (x - (i === 0 ? 1.5 : i === 1 ? 0.5 : 1)) * 0.68, 0.36 + y * 0.68, 0); m.box(0.4, 0.4, 0.7, 0xffffff, (x - (i === 0 ? 1.5 : i === 1 ? 0.5 : 1)) * 0.68, 0.36 + y * 0.68, 0); } });
  const TOKEN = () => K.shape('rb_token', m => { m.add(CYL, 0xffc21f, 0, 0, 0, HP, 0, 0, 0.95, 0.16, 0.95); m.add(CYL, 0xffe27a, 0, 0, 0, HP, 0, 0, 0.66, 0.2, 0.66); m.box(0.12, 0.4, 0.22, 0xe0a010, 0, 0, 0); });

  // ------------------------------------------------------------------ attacks the others don't have
  function drop(B, r, R, make, word, chip) {   // one huge thing from above: out of the circle, then over the wave
    const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r }), o = make(); o.visible = false; thing(o, 99); const e = B.things[B.things.length - 1];
    return { T: 1.2 * quick(), upd(c) { if (c < 0.65) { const l = lead(); follow(q, l.x, l.z); } const s = clamp((c - 0.35) / 0.65, 0, 1); o.visible = s > 0; o.position.set(q.x, gy(q.x, q.z) + (1 - s * s) * 15, q.z); o.rotation.y = B.obj.rotation.y; }, fire() { land({ hue: 'hit', mul: 1.1, push: 6 }); M.wave(B, { mul: 0.8, v: 9.5, R }, q.x, q.z); e.t = 0; e.secs = 0.7; e.tick = (b, c) => b.o.scale.setScalar(c > 0.7 ? Math.max(0.05, (1 - c) * 3.3) : 1); W.shakeAt(q.x, q.z, 0.5, 26); sfx('boom'); pop(q.x, gy(q.x, q.z) + 3, q.z, word, '#ffc21f', 1.5); W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, chip, 8, { spread: 5, up: 5 }); } };
  }
  function still(B, word, bad_, make) {   // stand still while it lasts
    const p = P(), q = tele({ shape: 'circle', hue: 'still', x: p.x, z: p.z, r: 5.5 }), T0 = 0.95; let at = null, bad = false; const g = make(); thing(g, 2.4, e => { const p2 = P(); e.o.position.set(p2.x, p2.y + 3.1, p2.z); e.o.rotation.y = Math.atan2(B.x - p2.x, B.z - p2.z); });
    return { T: 2.3, hold: 1, upd() { const s = this.t, p2 = P(); if (s < T0) { follow(q, p2.x, p2.z); q.k = s / T0 * 0.75; return; } if (!at) { at = { x: p2.x, z: p2.z }; pop(p2.x, p2.y + 2.6, p2.z, word, '#ffd21f', 1.4); sfx('tick'); } q.k = 1; if (s > T0 + 0.25 && dist(at, p2) > 0.5) bad = true; },
      fire() { if (bad) { follow(q, P().x, P().z); land({ hue: 'hit', push: 3 }); pop(P().x, P().y + 2.7, P().z, bad_, '#ff3b30', 1.2); } else { M.dodged('still', B, B.w0); B.dodges = (B.dodges || 0) + 1; } } };
  }
  const waves = (B, n, chip, gap) => ({ T: 0.9 + n * (gap || 0.75), hold: 1, n: 0, upd() { const at = 0.55 + this.n * (gap || 0.75); if (this.t > at && this.n < n) { this.n++; M.wave(B, { mul: 0.8, v: 9.5, R: 17 }, B.x, B.z); B.sq = 1; W.burst(B.x, gy(B.x, B.z) + 0.6, B.z, chip, 8, { spread: 5, up: 4 }); synth().noise(0.4, 0.09, 600, 0.4); } }, fire() {} });
  function orbit(B) {   // the ball on its chain, once or twice round her: jump it
    const q = tele({ shape: 'circle', hue: 'jump', x: B.x, z: B.z, r: 9 }), o = new THREE.Group(), b = WBALL(), T0 = 1.3 * quick(), turns = 1 + (B.ph > 1 ? 1 : 0); b.position.set(0, 0.95, -7.5); o.add(b); for (let i = 1; i < 15; i++) { const c = K.shape('rb_link', m => { m.add(ring(0.2, 0.07), 0x6f7b8f, 0, 0, 0, HP, 0, 0); }); c.position.set(0, 0.95, -i * 0.45); c.rotation.z = i % 2 ? HP : 0; o.add(c); }
    thing(o, 99); const e = B.things[B.things.length - 1]; let nn = 0;
    return { T: T0 * turns, hold: 1, upd() { const s = (this.t % T0) / T0; q.k = s; o.position.set(B.x, gy(B.x, B.z), B.z); o.rotation.y = B.obj.rotation.y - s * s * TAU; if (turns > 1 && this.t >= T0 && !nn) { nn = 1; land({ hue: 'jump', push: 8 }); sfx('whoosh'); } }, fire() { land({ hue: 'jump', push: 8 }); sfx('whoosh'); e.t = 0; e.secs = 0.35; e.tick = (c, s) => { c.o.rotation.y -= 0.3; c.o.scale.setScalar(Math.max(0.05, 1 - s)); }; } };
  }
  function ride(B) {   // straight through you on two wheels, and out the other side
    const q = lane(B.x, B.z, toYou(B, P()), 20, 2.2); let x0 = B.x, z0 = B.z, on = false;
    return { T: 1.15 * quick(), upd(c) { if (c < 0.6) { const l = lead(); q.x = B.x; q.z = B.z; q.yaw = toYou(B, l); q.len = clamp(dist(B, l) + 7, 10, 20); let n = q.len; while (n > 4 && W.heightAt(q.x - Math.sin(q.yaw) * n, q.z - Math.cos(q.yaw) * n)) n -= 1; q.len = n; M.lay(q, true); B.obj.rotation.y = q.yaw; x0 = B.x; z0 = B.z; } else if (!on) { on = true; synth().chirp(1800, 1800, 0.08, 'sine', 0.06); } }, fire() { land({ hue: 'hit', push: 8 }); const a = along(q, q.len - 1); B.x = a.x; B.z = a.z; sfx('whoosh'); for (let i = 1; i < 8; i++) { const s = along(q, i / 8 * q.len); W.burst(s.x, gy(s.x, s.z) + 0.4, s.z, '💨', 1, { spread: 1, up: 1 }); } void x0; void z0; } };
  }

  // ------------------------------------------------------------------ the one thing that opens each of them
  // things of this moment stand in B.bits until it is over
  const own = (B, o, x, z, h) => { o.position.set(x, gy(x, z) + (h || 0), z); W.scene.add(o); (B.bits = B.bits || []).push(o); return o; };
  const clearOwn = B => { for (const o of B.bits || []) { W.burst(o.position.x, o.position.y + 0.6, o.position.z, '💨', 2, { spread: 1, up: 1.5 }); W.removeObj(o); } B.bits = []; };
  const moment = (B, secs, hint, word, line, o) => { clearOwn(B); const miss = o.miss; G.grudge.kit.window_(B, secs, hint, word, Object.assign(o, { miss() { clearOwn(B); k.wipe(); if (miss) miss(); } })); k.say(line, 3); };
  const opened = (B, word, x, z) => { pop(x == null ? B.x : x, gy(B.x, B.z) + B.h + 1.6, z == null ? B.z : z, word, '#ffc21f', 1.9); sfx('boom'); W.shake(0.2); B.sq = 1; k.openUp(); };
  // a free place between a and b metres from q, and not behind a wall from here
  function spot(q, a, b, far) { for (let i = 0; i < 50; i++) { const an = rnd(0, TAU), r = rnd(a, b), x = q.x + Math.cos(an) * r, z = q.z + Math.sin(an) * r; if (W.clearAt(x, z, 0.8) && !F.walled({ x, z }) && !(far || []).some(e => dist(e, { x, z }) < 2.6)) return { x, z }; } return { x: q.x + rnd(-2, 2), z: q.z + rnd(-2, 2) }; }

  const BOSS = {
    // ---------------------------------------------------------------- the Wrecking Belle
    belle: { r: 1.2, h: 4, word: '🎭',
      make() {
        const red = 0xb5523a, skin = 0xf2c9a0, gold = 0xe0b040;
        const body = K.shape('rb_belle', m => {
          m.add(cyl(0.5, 1.35, 1.9, 18), red, 0, 0.95, 0); for (let i = 0; i < 4; i++) m.add(CYL, 0xd9cdb8, 0, 0.25 + i * 0.45, 0, 0, 0, 0, 2.55 - i * 0.42, 0.06, 2.55 - i * 0.42); m.add(CYL, gold, 0, 1.92, 0, 0, 0, 0, 1.1, 0.14, 1.1);
          m.add(cyl(0.72, 0.5, 0.85, 16), 0x9c2f3f, 0, 2.35, 0); m.add(BALL, 0x9c2f3f, 0, 2.62, -0.25, 0, 0, 0, 1.25, 0.6, 0.8); m.add(CYL, skin, 0, 2.95, 0, 0, 0, 0, 0.34, 0.35, 0.34); for (let i = 0; i < 9; i++) m.add(BALL, 0xfff6e0, Math.sin(i * 0.3 - 1.2) * 0.34, 2.86 - Math.cos(i * 0.3 - 1.2) * 0.1, -0.15 - Math.cos(i * 0.3 - 1.2) * 0.25, 0, 0, 0, 0.1, 0.1, 0.1);
          }), head = top('belle', [0, 2.9, 0], [3.45, -0.36, 0.66], 0xf2c9a0, m => { m.add(BALL, skin, 0, 3.4, 0, 0, 0, 0, 0.86, 0.9, 0.82); face(m, 3.45, -0.36, 0.66, { brow: 0x8a2a1c }); m.add(BALL, 0xe8453c, 0, 3.16, -0.4, 0, 0, 0, 0.3, 0.2, 0.12); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; m.add(BALL, i % 2 ? 0xd8602c : 0xb8431c, Math.sin(a) * 0.5, 3.72 + Math.cos(i) * 0.1, Math.cos(a) * 0.42 + 0.12, 0, 0, 0, 0.5, 0.5, 0.5); } m.add(BALL, 0xb8431c, 0, 4.1, 0.12, 0, 0, 0, 0.7, 0.6, 0.7); m.box(0.7, 0.3, 0.06, gold, 0, 3.95, -0.32);
        }), ball = WBALL(); ball.scale.setScalar(0.62); ball.position.set(1.55, 0.62, -0.35);
        return rig(4.4, { body: [body, head, ball], sh: [0.72, 2.6], arm: q => limb('bellearm' + (q > 0 ? 'c' : ''), skin, 1.0, 0.24, (m, y) => { glove(0xffffff, 0.32)(m, y); if (q > 0) m.add(CYL, 0x6f7b8f, 0, y - 0.35, 0, 0, 0, 0, 0.08, 0.7, 0.08); }), u: { ball, head } });
      },
      move(B) { const u = B.obj.userData; u.ball.visible = !(B.win || (B.act && (B.act.id === 'ball' || B.act.id === 'swing'))); u.g.position.y += Math.sin(G.rt.t * 2.2) * 0.04; },
      end(B) {   // the ball comes at you: hit it back. Three of them
        let n = 0, t = 0, o = null, tg = null, x0 = 0, z0 = 0, back = 0, q = null;
        const serve = () => { n++; t = 0; back = 0; x0 = B.x; z0 = B.z; o = own(B, WBALL(), x0, z0, 2); o.scale.setScalar(0.8); k.wipe(); q = tele({ shape: 'circle', hue: 'hit', x: P().x, z: P().z, r: 1.9 }); tg = { x: x0, z: z0, r: 1.1, hit() { if (back || t < 0.45) return; back = 0.01; x0 = o.position.x; z0 = o.position.z; B.tg.length = 0; k.wipe(); G.sfx.bonk(); W.shake(0.2); G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.1); pop(x0, gy(x0, z0) + 3, z0, 'RETURN!', '#ffc21f', 1.6); } }; B.tg.length = 0; B.tg.push(tg); synth().chirp(300, 700, 0.3, 'sine', 0.06); };
        moment(B, 9, 'Hit the ball back at her!', 'HIT THE BALL BACK!', 'serve', { upd(dt) {
          if (!o) { serve(); return; } t += dt;
          if (back) { back += dt; const c = Math.min(1, back / 0.4); o.position.set(x0 + (B.x - x0) * c, gy(B.x, B.z) + 1.4 + Math.sin(c * Math.PI) * 1.6, z0 + (B.z - z0) * c); o.rotation.x -= dt * 14; if (c >= 1) opened(B, 'HIGH NOTE!'); return; }
          const T0 = 1.5 * quick(), c = Math.min(1, t / T0); if (c < 0.7) { const l = P(); follow(q, l.x, l.z); } q.k = c; o.position.set(x0 + (q.x - x0) * c, gy(q.x, q.z) + 1 + Math.sin(c * Math.PI) * 3.2, z0 + (q.z - z0) * c); o.rotation.x += dt * 8; tg.x = o.position.x; tg.z = o.position.z;
          if (c >= 1) { land({ hue: 'hit', push: 7 }); W.shakeAt(q.x, q.z, 0.4, 20); sfx('thump'); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '🧱', 5, { spread: 3, up: 3 }); clearOwn(B); B.tg.length = 0; k.wipe(); o = null; if (n >= 3 && B.win) B.win.t = 0; } } });
      },
      acts: {
        bricks: B => fan(B, 3 + B.ph, 0.36, 21, 1.6, { shoot(q) { const o = BRICK(); o.rotation.y = q.yaw; o.rotation.order = 'YXZ'; fly(q, o, 0.45, 1.1, ['x', 11]); sfx('whoosh'); } }),
        ball: B => drop(B, 2.9, 15, () => { const g = new THREE.Group(), b = WBALL(); b.scale.setScalar(1.5); b.position.y = 1.4; g.add(b); return g; }, 'FORTISSIMO!', '🧱'),
        swing: B => orbit(B),
        walls: B => rows(B, 5, 2.7, { make(q, i, j, a) { if (j > 2) return; const o = WALL(); o.rotation.y = a; fly(q, o, 0.95, 0, null, j * 0.18); }, sound() { synth().noise(0.6, 0.1, 200, 0.4); sfx('thump'); } }),
      } },

    // ---------------------------------------------------------------- the Chairman of the Boards
    chair: { r: 1, h: 3.5,
      make() {
        const wood = 0x8a5a2b, dark = 0x25302a, gold = 0xffc21f, body = K.shape('rb_chair', m => {
          for (const q of [-1, 1]) { m.box(1.5, 2.3, 0.1, wood, 0, 1.9, q * 0.42, q * -0.3); m.box(1.25, 1.9, 0.04, dark, 0, 1.88, q * 0.5, q * -0.3); } for (const q of [-1, 1]) m.box(0.16, 0.5, 0.16, 0xe0b040, q * 0.6, 3.0, 0);
          face(m, 2.35, -0.44, 0.85, { tache: 0xf4efe2, brow: 0xf4efe2 }); m.add(CONE, 0xc8362a, 0, 1.45, -0.72, Math.PI, 0, 0, 0.3, 0.7, 0.1); m.box(0.24, 0.16, 0.1, 0xc8362a, 0, 1.8, -0.68);
          m.add(CYL, 0x1f1a3d, 0, 3.15, 0, 0, 0, 0, 1.4, 0.1, 1.4); m.add(CYL, 0x1f1a3d, 0, 3.55, 0, 0, 0, 0, 0.9, 0.8, 0.9); m.add(CYL, gold, 0, 3.26, 0, 0, 0, 0, 0.94, 0.14, 0.94);
        });
        const head = top('chair', [0, 0, 0], [2.35, -0.44, 0.85], 0x8a5a2b); return rig(4, { body: [body, head], u: { head }, hip: [0.36, 0.85], leg: () => limb('chairleg', 0x3a3f5a, 0.7, 0.26, boot(0x1f1a3d, 0.34)), sh: [0.85, 2.3], arm: q => limb('chairarm' + (q > 0 ? 'g' : ''), 0x3a3f5a, 0.95, 0.22, (m, y) => { glove(0xf0c49a, 0.32)(m, y); if (q > 0) { m.add(CYL, 0x5a3418, 0, y, -0.45, HP, 0, 0, 0.1, 1.0, 0.1); m.add(CYL, wood, 0, y, -0.95, 0, 0, HP, 0.4, 0.7, 0.4); } }) });
      },
      end(B) {   // the agenda: one, two, three in order
        const n = 3 + (B.ph > 1 ? 1 : 0), l = []; let i = 0, cool = 0; const pads = [];
        for (let j = 0; j < n; j++) { const q = spot(P(), 3.2, 7, l); l.push(q); }
        moment(B, 11 - B.ph, 'Stand on his agenda in order: 1, 2, 3!', 'THE AGENDA!', 'agenda', { upd(dt) {
          cool -= dt; const p = P(); pads.forEach((e, j) => { e.d.material = j === i ? LIT : DULL; const s = j < i ? 0.01 : 1.15 + (j === i ? Math.sin(G.rt.t * 8) * 0.08 : 0); e.d.scale.setScalar(s); e.n.visible = j >= i; });
          const on = l.findIndex((q, j) => j >= i && dist(q, p) < 1.25); if (on < 0) return;
          if (on === i) { i++; sfx('tick'); synth().chirp(500 + i * 180, 700 + i * 220, 0.15, 'sine', 0.07); pop(l[on].x, gy(l[on].x, l[on].z) + 2.4, l[on].z, i === n ? 'ALL DONE!' : 'ITEM ' + i + ': DONE!', '#7dff6a', 1.2); if (i === n) { clearOwn(B); opened(B, 'MEETING OVER!'); } } else if (cool <= 0) { cool = 2; k.say('wrong', 2); pop(l[on].x, gy(l[on].x, l[on].z) + 2.4, l[on].z, 'OUT OF ORDER!', '#ffffff', 1); }
        } });
        l.forEach((q, j) => { const d = own(B, new THREE.Mesh(DISC, DULL), q.x, q.z, 0.2), t = own(B, W.label(String(j + 1), { bg: '#1f1a3d', fg: '#ffffff', size: 60, height: 0.9, sign: true }), q.x, q.z, 1.5); pads.push({ d, n: t }); }); B.padsAt = l; B.padI = () => i;
      },
      acts: {
        boards: B => fan(B, 3 + B.ph, 0.38, 21, 1.7, { shoot(q) { const o = BOARD(); o.rotation.y = q.yaw; fly(q, o, 0.5, 0.5, ['z', 12]); sfx('whoosh'); } }),
        minutes: B => rain(B, 5 + B.ph * 2, 2.1, { make: PAPERS, hit() { M.slow(1.2); }, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '📄', 3, { spread: 4, up: 4 }); } }),
        march: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = BOARD(); o.scale.setScalar(1.35); o.rotation.y = a; fly(q, o, 0.9, 0, ['z', 0.3], j * 0.13); }, sound() { for (let i = 0; i < 5; i++) setTimeout(() => { if (alive) synth().chirp(i % 2 ? 260 : 220, 120, 0.06, 'square', 0.05); }, i * 110); } }),
      } },

    // ---------------------------------------------------------------- General Delivery
    post: { r: 1, h: 3.5,
      make() {
        const red = 0xd8262f, blue = 0x24407a, gold = 0xffc21f, body = K.shape('rb_post', m => {
          m.box(1.5, 1.7, 1.2, red, 0, 1.75, 0); m.add(CYL, red, 0, 2.6, 0, 0, 0, HP, 1.2, 1.5, 1.2); m.box(1.1, 0.14, 0.1, 0x3a0d12, 0, 2.05, -0.62); m.box(1.2, 0.08, 0.2, 0x9c1820, 0, 2.17, -0.66); face(m, 2.66, -0.55, 0.78, { mouth: false, tache: 0xffffff, brow: 0xffffff }); m.box(0.9, 0.5, 0.05, 0xffffff, 0, 1.45, -0.61); for (let i = 0; i < 3; i++) m.add(CYL, gold, -0.5 + i * 0.2, 1.1, -0.63, HP, 0, 0, 0.17, 0.06, 0.17);
          for (const q of [-1, 1]) { m.box(0.45, 0.12, 0.7, gold, q * 0.85, 2.5, 0); for (let i = 0; i < 4; i++) m.box(0.06, 0.2, 0.06, 0xe0a010, q * 1.02, 2.38, -0.25 + i * 0.17); }
          m.add(CYL, blue, 0, 3.28, 0.02, 0, 0, 0, 1.15, 0.35, 1.05); m.add(CYL, blue, 0, 3.5, 0.02, 0, 0, 0, 1.5, 0.14, 1.35); m.box(0.95, 0.06, 0.45, 0x1f1a3d, 0, 3.14, -0.6, 0.2); m.box(0.34, 0.24, 0.05, gold, 0, 3.32, -0.54);
        }), flag = K.shape('rb_flag', m => { m.box(0.07, 0.8, 0.07, 0xd7dbe2, 0, 0.4, 0); m.box(0.08, 0.3, 0.5, gold, 0, 0.65, -0.2); }); flag.position.set(0.8, 2.0, 0.2);
        const head = top('post', [0, 0, 0], [2.66, -0.55, 0.78], 0xd8262f); return rig(3.9, { body: [body, flag, head], hip: [0.38, 0.95], leg: () => limb('postleg', blue, 0.78, 0.28, boot(0x1f1a3d, 0.36)), sh: [0.92, 2.25], arm: () => limb('postarm', blue, 0.95, 0.24, glove(0xffffff, 0.34)), u: { flag, head } });
      },
      move(B, dt, v, dizzy) { const u = B.obj.userData; u.flag.rotation.x += ((B.win ? 0 : dizzy ? 2.4 : 1.5) - u.flag.rotation.x) * Math.min(1, dt * 9); },
      end(B) {   // your parcel: fetch it, bring it back
        const q = spot(B, 7, 11); let got = false, o = null; B.fetch = q;
        moment(B, 11, 'Fetch the parcel and bring it back to him!', 'RETURN TO SENDER!', 'label', { upd() {
          const p = P(); if (!got) { o.position.y = gy(q.x, q.z) + 0.25 + Math.abs(Math.sin(G.rt.t * 4)) * 0.35; o.rotation.y += 0.03; if (dist(q, p) < 1.7) { got = true; B.fetch = null; pop(p.x, p.y + 3, p.z, 'GOT IT! NOW BACK!', '#ffc21f', 1.3); G.sfx.pick(); B.win.hint = 'Now bring it back to him!'; } return; }
          o.position.set(p.x, p.y + 1.75, p.z); o.rotation.y = W.player.face || 0; if (dist(B, p) < 2.8) { clearOwn(B); W.burst(B.x, gy(B.x, B.z) + 2, B.z, '✉️', 14, { spread: 5, up: 5 }); opened(B, 'DELIVERED!'); }
        } }); o = own(B, PARCEL(), q.x, q.z, 0.2); const t = W.label('📦 YOURS!', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.6, sign: true }); t.position.y = 1.7; o.add(t);
      },
      acts: {
        letters: B => fan(B, 4 + B.ph, 0.3, 21, 1.35, { shoot(q) { for (let j = 0; j < 3; j++) { const o = LETTER(); o.rotation.y = q.yaw; fly(q, o, 0.45, 1.1, ['z', 10], j * 0.08); } synth().noise(0.15, 0.05, 2200, 0.5); } }),
        parcels: B => rain(B, 5 + B.ph * 2, 2.1, { make: PARCEL, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, pick(['🧸', '🧦', '📦', '🫙']), 2, { spread: 3, up: 4 }); } }),
        stamp: B => drop(B, 2.7, 14, STAMP, 'FIRST CLASS!', '✉️'),
        bags: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = MAILBAG(); o.rotation.y = a; fly(q, o, 0.9, 0.1, ['x', 9], j * 0.13); }, sound() { synth().noise(0.5, 0.09, 260, 0.4); } }),
      } },

    // ---------------------------------------------------------------- Judge Bench
    judge: { r: 1, h: 3.5,
      make() {
        const robe = 0x2a2438, white = 0xf4efe2, wood = 0xa8774a, body = K.shape('rb_judge', m => {
          m.add(cyl(0.55, 1.05, 2.0, 18), robe, 0, 1.15, 0); m.add(BALL, robe, 0, 2.15, 0, 0, 0, 0, 1.5, 0.8, 1.0); for (const q of [-1, 1]) m.box(0.16, 0.6, 0.06, white, q * 0.12, 1.95, -0.52, 0.1, 0, q * 0.15); m.box(0.14, 1.6, 0.06, 0xb3122e, 0, 1.0, -0.86, 0.25);
          for (let i = 0; i < 3; i++) m.box(2.6, 0.13, 0.08, i % 2 ? wood : 0x9a6a3c, 0, 1.9 + i * 0.2, 0.62); for (const q of [-1, 1]) { m.box(0.1, 1.1, 0.1, 0x33373f, q * 1.05, 1.9, 0.68); m.add(BALL, 0xe0b040, q * 1.05, 2.5, 0.68, 0, 0, 0, 0.2, 0.2, 0.2); }
          }), head = top('judge', [0, 2.6, 0], [3.0, -0.4, 0.72], 0xe8b48c, m => { m.add(BALL, 0xe8b48c, 0, 2.95, 0, 0, 0, 0, 0.92, 0.98, 0.9); face(m, 3.0, -0.4, 0.72, { brow: white }); m.add(BALL, 0xd99a78, 0, 2.85, -0.46, 0, 0, 0, 0.26, 0.3, 0.24); m.add(BALL, white, 0, 3.35, 0.1, 0, 0, 0, 1.1, 0.6, 1.0); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) m.add(CYL, white, q * (0.5 + i * 0.03), 3.15 - i * 0.25, 0.02, HP, 0, 0, 0.28, 0.5, 0.28);
        });
        return rig(3.8, { body: [body, head], u: { head }, sh: [0.8, 2.25], arm: q => limb('judgearm' + (q > 0 ? 'g' : ''), robe, 0.95, 0.34, (m, y) => { m.add(CYL, white, 0, y + 0.1, 0, 0, 0, 0, 0.4, 0.14, 0.4); glove(0xe8b48c, 0.3)(m, y); if (q > 0) { m.add(CYL, 0x7a4a24, 0, y, -0.5, HP, 0, 0, 0.1, 1.1, 0.1); m.add(CYL, 0x7a4a24, 0, y, -1.05, 0, 0, HP, 0.45, 0.8, 0.45); } }) });
      },
      move(B, dt) { if (B.win && Math.random() < dt * 2.2) pop(B.x + rnd(-0.5, 0.5), gy(B.x, B.z) + 4, B.z, 'Zzz', '#bfe8ff', 0.8); },
      end(B) {   // a nap: walk, don't run
        let loud = 0; moment(B, 8, 'He naps: WALK up to him, never run!', 'SHHH! WALK!', 'nap', { still: true, hit() { opened(B, 'WAKEY WAKEY!'); }, miss() { k.say('woke', 3); pop(B.x, gy(B.x, B.z) + 4.4, B.z, B.woke ? 'WHO RAN?' : 'I AM AWAKE!', '#ffffff', 1.3); B.woke = false; M.wave(B, { mul: 0.8, v: 9.5, R: 16 }, B.x, B.z); },
          upd(dt) { const v = W.player.vel, s = Math.hypot(v.x, v.z); loud = Math.max(0, loud + (s > D.WALK.walk * 1.25 ? dt : -dt * 0.5)); if (loud > 0.3 && dist(B, P()) < 16) { B.woke = true; B.win.t = 0; } } });
      },
      acts: {
        gavel: B => drop(B, 2.9, 15, () => { const o = GAVEL(); o.scale.setScalar(0.95); return o; }, 'ORDER!', '🪵'),
        books: B => fan(B, 3 + B.ph, 0.38, 20, 1.6, { shoot(q) { const o = BOOK(); o.rotation.y = q.yaw; fly(q, o, 0.48, 1.1, ['z', 9]); sfx('whoosh'); } }),
        order: B => still(B, 'SILENCE!', 'WHO MOVED?', () => { const o = GAVEL(); o.scale.setScalar(0.3); return o; }),
        jury: B => rows(B, 5, 2.7, { make(q, i, j, a) { const o = BENCH(); o.rotation.y = a; o.scale.setScalar(1.15); fly(q, o, 0.9, 0, ['z', 0.2], j * 0.13); }, sound() { for (let i = 0; i < 5; i++) setTimeout(() => { if (alive) synth().chirp(160, 90, 0.08, 'square', 0.05); }, i * 110); } }),
      } },

    // ---------------------------------------------------------------- Duke Detour
    duke: { r: 1, h: 3.6,
      make() {
        const org = 0xff6a13, white = 0xffffff, body = K.shape('rb_duke', m => {
          m.box(1.9, 0.2, 1.9, 0xe8590c, 0, 0.75, 0); m.add(cyl(0.38, 0.85, 2.6, 20), org, 0, 2.15, 0); for (const [y, r] of [[1.35, 1.6], [2.75, 1.0]]) m.add(CYL, white, 0, y, 0, 0, 0, 0, r, 0.34, r); face(m, 2.3, -0.58, 0.8, { tache: 0x3a2412 });
          m.add(ring(0.72, 0.16), 0xfff3e0, 0, 1.72, 0, HP, 0, 0); for (let i = 0; i < 8; i++) m.add(CONE, 0x1f1a3d, Math.sin(i / 8 * TAU) * 0.8, 1.68, Math.cos(i / 8 * TAU) * 0.8, 0, 0, 0, 0.07, 0.16, 0.07); m.box(1.5, 1.5, 0.1, 0xc8362a, 0, 1.45, 0.9, 0.16); m.add(CYL, 0xe0b040, 0, 3.45, 0, 0, 0, 0, 0.86, 0.22, 0.86); for (let i = 0; i < 6; i++) m.add(CONE, 0xffc21f, Math.sin(i / 6 * TAU) * 0.38, 3.68, Math.cos(i / 6 * TAU) * 0.38, 0, 0, 0, 0.18, 0.34, 0.18);
        }), lamp = new THREE.Mesh(keep(new THREE.SphereGeometry(0.16, 12, 8)), new THREE.MeshBasicMaterial({ color: 0xffa51f, fog: false })); lamp.position.y = 3.72;
        const head = top('duke', [0, 0, 0], [2.3, -0.58, 0.8], 0xff6a13); return rig(4.1, { body: [body, lamp, head], hip: [0.4, 0.75], leg: () => limb('dukeleg', 0xf4efe2, 0.6, 0.26, boot(0x3a2412, 0.36)), sh: [0.78, 2.0], arm: q => limb('dukearm' + (q > 0 ? 's' : ''), org, 0.95, 0.24, (m, y) => { glove(0xfff3e0, 0.34)(m, y); if (q > 0) { m.add(CYL, 0xd7dbe2, 0, y + 0.4, -0.3, 0, 0, 0, 0.08, 2.2, 0.08); m.add(cyl(0.5, 0.5, 0.08, 8), 0xd8262f, 0, y + 1.6, -0.3, HP, 0, 0); m.box(0.6, 0.14, 0.1, white, 0, y + 1.6, -0.34); } }), u: { lamp, head } });
      },
      move(B) { B.obj.userData.lamp.material.color.setHex(Math.sin(G.rt.t * 9) > 0 ? 0xffe27a : 0xc9660a); },
      end(B) {   // he shuts himself in: smash every barrier
        const n = 4 + B.ph; let left = n; moment(B, 10 + B.ph, 'Smash every barrier round him!', 'SMASH THEM ALL!', 'wall', { upd() {}, hit() { const q = P(), e = B.tg.slice().sort((a, b) => dist(a, q) - dist(b, q))[0]; if (e) e.hit(); } });   // a swing at him breaks the barrier before him
        for (let i = 0; i < n; i++) { const a = i / n * TAU, x = B.x + Math.sin(a) * 2.3, z = B.z + Math.cos(a) * 2.3, o = own(B, FENCE(), x, z); o.rotation.y = a; o.scale.setScalar(1.15); const tg = { x, z, r: 0.9, hit() { const j = B.tg.indexOf(tg); if (j < 0) return; B.tg.splice(j, 1); o.visible = false; left--; W.burst(x, gy(x, z) + 1, z, '🔶', 7, { spread: 4, up: 5 }); pop(x, gy(x, z) + 2.6, z, left ? left + ' LEFT!' : 'ALL CLEAR!', '#ffc21f', 1.2); sfx('thump'); G.sfx.bonk(); W.shake(0.14); if (!left) { clearOwn(B); opened(B, 'ROAD OPEN!'); } } }; B.tg.push(tg); W.burst(x, gy(x, z) + 0.5, z, '💨', 2, { spread: 1, up: 1 }); }
      },
      acts: {
        cones: B => rain(B, 6 + B.ph * 2, 1.95, { make: TCONE, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '🔶', 2, { spread: 3, up: 3 }); } }),
        signs: B => fan(B, 3 + B.ph, 0.4, 21, 1.7, { shoot(q) { const o = SIGN(); o.rotation.y = q.yaw; fly(q, o, 0.45, 1.1, ['y', 18]); sfx('whoosh'); } }),
        roller: B => rows(B, 5, 2.7, { make(q, i, j, a) { if (j > 1) return; const o = ROLLER(); o.rotation.y = a; fly(q, o, 1, 0, null, j * 0.3); }, sound() { synth().noise(0.9, 0.11, 130, 0.5); } }),
        fence: B => closing(B, 'ROAD CLOSED!', FENCE),
      } },

    // ---------------------------------------------------------------- the Spokesman
    spoke: { r: 0.9, h: 3.5,
      make() {
        const lycra = 0x2f9e6e, skin = 0xd9a06b, body = K.shape('rb_spoke', m => {
          m.add(cyl(0.42, 0.34, 1.05, 14), lycra, 0, 2.35, 0, -0.15); m.box(0.5, 0.45, 0.06, 0xffffff, 0, 2.45, -0.44, -0.15); m.box(0.9, 0.16, 0.2, 0x1f1a3d, 0, 1.78, 0.05); for (const q of [-1, 1]) m.box(0.08, 1.0, 0.1, 0xd7dbe2, q * 0.2, 1.35, 0); m.add(CYL, 0x1f1a3d, 0, 1.68, 0.1, 0, 0, 0, 0.6, 0.12, 0.8); }), head = top('spoke', [0, 2.9, -0.05], [3.32, -0.42, 0.6], 0xd9a06b, m => { m.add(CYL, skin, 0, 2.95, -0.05, 0, 0, 0, 0.24, 0.25, 0.24); m.add(BALL, skin, 0, 3.3, -0.08, 0, 0, 0, 0.72, 0.8, 0.72); face(m, 3.32, -0.42, 0.6, { tache: 0x3a2412 });
          m.add(BALL, 0xe8453c, 0, 3.58, 0.02, 0, 0, 0, 0.9, 0.55, 1.05); for (const x of [-0.2, 0, 0.2]) m.box(0.08, 0.1, 0.9, 0xffffff, x, 3.82 - Math.abs(x) * 0.3, 0.02);
        }), wheel = new THREE.Group(), rim = K.shape('rb_bigwheel', m => { m.add(ring(0.82, 0.1), 0x23252c, 0, 0, 0, 0, HP, 0); m.add(ring(0.72, 0.04), 0xd7dbe2, 0, 0, 0, 0, HP, 0); for (let i = 0; i < 8; i++) m.box(0.03, 1.5, 0.03, 0xd7dbe2, 0, 0, 0, i / 8 * Math.PI, 0, 0); m.add(CYL, 0xffc21f, 0, 0, 0, 0, 0, HP, 0.3, 0.3, 0.3); for (const q of [-1, 1]) m.box(0.3, 0.06, 0.2, 0xe8453c, q * 0.35, q * 0.35, 0); }); wheel.add(rim); wheel.position.y = 0.92;
        return rig(3.9, { body: [body, head, wheel], sh: [0.52, 2.7], arm: q => limb('spokearm' + (q > 0 ? 'm' : ''), lycra, 0.9, 0.2, (m, y) => { glove(0x1f1a3d, 0.28)(m, y); if (q > 0) m.add(CONE, 0xffc21f, 0, y, -0.5, HP, 0, 0, 0.6, 0.9, 0.6); }), u: { wheel, head } });
      },
      move(B, dt, v, dizzy) { const u = B.obj.userData; u.wheel.rotation.x -= dt * (dizzy ? 2 : v || B.win || (B.act && B.act.id === 'ride') ? 14 : 2.5); if (B.win) u.g.rotation.z = -0.22; },
      end(B) {   // rings round you: now near, now far
        const p = P(); let a = Math.atan2(B.z - p.z, B.x - p.x), t = 0, rang = 0; moment(B, 8, 'He rides round you: hit him as he comes close!', 'HIT HIM AS HE PASSES!', 'circle', { still: true, hit() { if (t < 0.9) return; G.sfx.bonk(); opened(B, 'WIPEOUT!'); }, miss() { B.obj.rotation.z = 0; },
          upd(dt) { t += dt; const p2 = P(), r = 4 - Math.sin(t * 2.1) * 2.1, w = (9.5 + B.ph) / Math.max(2.4, r); a += w * dt; const e = { x: p2.x + Math.cos(a) * r, z: p2.z + Math.sin(a) * r }, dx = e.x - B.x, dz = e.z - B.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, 15 * dt), q = { x: B.x + dx / d * s, z: B.z + dz / d * s }; W.collide(q, 0.6); B.x = q.x; B.z = q.z; B.v = 9; B.obj.rotation.y = Math.atan2(-dx, -dz); if (dist(B, p2) < 2.9 && G.rt.t > rang) { rang = G.rt.t + 1; synth().chirp(2100, 2100, 0.07, 'sine', 0.07); pop(B.x, gy(B.x, B.z) + 4, B.z, 'RING!', '#ffffff', 0.9); } } });
      },
      acts: {
        wheels: B => fan(B, 3 + B.ph, 0.36, 22, 1.5, { shoot(q) { const g = new THREE.Group(), o = WHEEL(); g.add(o); g.rotation.y = q.yaw; thing(g, 0.6, (e, c) => { const a = along(q, c * q.len); e.o.position.set(a.x, gy(a.x, a.z), a.z); }); synth().chirp(600, 300, 0.2, 'triangle', 0.05); } }),
        ride,
        bells: B => waves(B, 2 + B.ph, '🔔'),
        peloton: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = WHEEL(); o.scale.setScalar(1.3); o.rotation.y = a; fly(q, o, 0.85, 0, null, j * 0.12); }, sound() { for (let i = 0; i < 6; i++) setTimeout(() => { if (alive) synth().chirp(1700 + i * 60, 1700, 0.05, 'sine', 0.05); }, i * 90); } }),
      } },

    // ---------------------------------------------------------------- the Editor in Grief
    editor: { r: 0.9, h: 3.4,
      make() {
        const skin = 0xe3c3a0, body = K.shape('rb_editor', m => {
          m.add(cyl(0.46, 0.58, 1.4, 14), 0xf4efe2, 0, 1.75, 0); m.box(0.9, 1.2, 0.06, 0x3a3f5a, 0, 1.55, -0.56, 0.08); for (const [x, y, s] of [[0.2, 1.7, 0.3], [-0.25, 1.35, 0.22], [0.1, 1.15, 0.18]]) m.add(BALL, 0x12162c, x, y, -0.6, 0, 0, 0, s, s, 0.05); m.add(CONE, 0x6b4eff, 0, 2.2, -0.5, Math.PI, 0, 0, 0.2, 0.6, 0.08);
          }), head = top('editor', [0, 2.5, 0], [3.02, -0.34, 0.66], 0xe3c3a0, m => { m.add(CYL, skin, 0, 2.55, 0, 0, 0, 0, 0.28, 0.3, 0.28); m.add(BALL, skin, 0, 2.98, 0, 0, 0, 0, 0.8, 0.98, 0.78); face(m, 3.02, -0.34, 0.66, { brow: 0x6a6485 }); for (const q of [-1, 1]) { m.add(BALL, 0x28305a, q * 0.18, 2.72, -0.4, 0, 0, 0, 0.1, 0.24, 0.06); for (let i = 0; i < 3; i++) m.add(BALL, 0x8a8698, q * 0.42, 3.1 + i * 0.12, 0.05 + i * 0.05, 0, 0, 0, 0.24, 0.22, 0.3); } m.add(CYL, 0x35a05a, 0, 3.3, 0, 0, 0, 0, 0.9, 0.12, 0.9); m.box(0.8, 0.05, 0.5, 0x58d07f, 0, 3.26, -0.55, 0.15); m.add(CYL, 0xffc21f, 0.45, 3.1, -0.1, HP, 0, 0, 0.07, 0.6, 0.07);
        }), paper = PAPER(); paper.position.set(0, 2.1, -1.0); paper.scale.setScalar(1.15); paper.visible = false;
        return rig(3.7, { body: [body, head, paper], hip: [0.26, 1.05], leg: () => limb('edleg', 0x4a4560, 0.9, 0.24, boot(0x1f1a3d, 0.34)), sh: [0.62, 2.25], arm: q => limb('edarm' + (q > 0 ? 'p' : ''), 0xf4efe2, 0.95, 0.2, (m, y) => { glove(skin, 0.28)(m, y); m.add(CYL, 0x1f1a3d, 0, y + 0.45, 0, 0, 0, 0, 0.24, 0.08, 0.24); if (q > 0) m.add(CYL, 0x35a05a, 0, y, -0.35, HP, 0, 0, 0.09, 0.9, 0.09); }), u: { paper, head } });
      },
      move(B) { const u = B.obj.userData; u.paper.visible = !!B.win; },
      end(B) {   // behind his paper: run round it
        moment(B, 8, 'He hides behind his paper: hit him from behind!', 'GET BEHIND HIM!', 'paper', { still: true, hit() { const p = P(), y = B.obj.rotation.y, d = dist(B, p) || 1, f = ((p.x - B.x) * -Math.sin(y) + (p.z - B.z) * -Math.cos(y)) / d; if (f < 0.05) return opened(B, 'PAGE TURNED!'); G.sfx.bonk(); pop(B.x, gy(B.x, B.z) + 3.8, B.z, pick(['PAPER!', 'READING!', 'PAGE ONE!']), '#ffffff', 1); if (Math.random() < 0.4) k.say('front', 2); },
          upd(dt) { const p = P(), w = Math.atan2(B.x - p.x, B.z - p.z), d = Math.atan2(Math.sin(w - B.obj.rotation.y), Math.cos(w - B.obj.rotation.y)), m = (1.25 + B.ph * 0.2) * dt; B.obj.rotation.y += clamp(d, -m, m); } });
      },
      acts: {
        planes: B => fan(B, 4 + B.ph, 0.3, 22, 1.35, { shoot(q) { for (let j = 0; j < 2; j++) { const o = PLANE_(); o.rotation.y = q.yaw; fly(q, o, 0.5, 1.2 + j * 0.3, null, j * 0.12); } synth().noise(0.25, 0.05, 2400, 0.5); } }),
        headline: B => drop(B, 2.8, 15, HEADLINE, 'EXTRA! EXTRA!', '📰'),
        ink: B => rain(B, 4 + B.ph * 2, 2.1, { make: INK, hit() { M.slow(1.8); }, after(q) { M.puddle(q.x, q.z, 1.7, 5); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '💧', 3, { spread: 3, up: 3 }); sfx('splash'); } }),
        press: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = BUNDLE(); o.rotation.y = a; fly(q, o, 0.85, 0, null, j * 0.13); }, sound() { for (let i = 0; i < 6; i++) setTimeout(() => { if (alive) synth().noise(0.06, 0.08, 900, 0.5); }, i * 95); } }),
      } },

    // ---------------------------------------------------------------- the Couch Potentate
    couch: { r: 1.4, h: 3.3,
      make() {
        const plum = 0x8a4a86, dark = 0x6a3568, gold = 0xffc21f, body = K.shape('rb_couch', m => {
          m.box(2.9, 0.75, 1.3, plum, 0, 0.95, 0); m.box(2.7, 1.7, 0.5, plum, 0, 1.95, 0.55, -0.1); for (const q of [-1, 1]) { m.add(CYL, dark, q * 1.4, 1.45, -0.02, HP, 0, 0, 0.62, 1.45, 0.62); m.add(CYL, gold, q * 1.4, 1.45, -0.76, HP, 0, 0, 0.3, 0.06, 0.3); m.add(BALL, 0xd98fb0, q * 0.6, 1.4, -0.2, 0, 0, 0, 1.2, 0.5, 1.1); } for (let i = 0; i < 5; i++) m.add(BALL, gold, -1 + i * 0.5, 2.5, 0.22, 0, 0, 0, 0.1, 0.1, 0.08);
          m.add(BALL, 0x5f9ea0, 0, 1.75, -0.1, 0, 0, 0, 1.5, 1.3, 1.1); }), head = top('couch', [0, 2.3, 0], [2.75, -0.38, 0.7], 0xf0c49a, m => { m.add(BALL, 0xf0c49a, 0, 2.65, 0, 0, 0, 0, 0.95, 0.95, 0.85); m.add(BALL, 0xe8b48c, 0, 2.35, -0.18, 0, 0, 0, 0.9, 0.4, 0.7); face(m, 2.75, -0.38, 0.7, { brow: 0x6b4423, tache: 0x6b4423 }); m.add(CYL, gold, 0.12, 3.18, 0, 0, 0, -0.2, 0.7, 0.2, 0.7); for (let i = 0; i < 6; i++) m.add(CONE, 0xffd84a, 0.16 + Math.sin(i / 6 * TAU) * 0.3, 3.38, Math.cos(i / 6 * TAU) * 0.3, 0, 0, -0.2, 0.14, 0.28, 0.14);
        });
        return rig(3.8, { body: [body, head], u: { head }, hip: [0.95, 0.6], leg: () => limb('couchleg', 0x7a4a24, 0.5, 0.26, boot(0xff8fb8, 0.4)), sh: [0.85, 2.05], arm: q => limb('coucharm' + (q > 0 ? 'r' : ''), 0x5f9ea0, 0.8, 0.28, (m, y) => { glove(0xf0c49a, 0.32)(m, y); if (q > 0) { m.box(0.2, 0.14, 0.6, 0x23252c, 0, y, -0.35); for (let i = 0; i < 3; i++) m.add(BALL, [0xe8453c, 0x35e06a, 0xffc21f][i], 0, y + 0.08, -0.2 - i * 0.14, 0, 0, 0, 0.08, 0.05, 0.08); } }) });
      },
      end(B) {   // his programme: stand in front of the screen
        let q = null; for (let i = 0; i < 20 && !q; i++) { const a = B.obj.rotation.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.3, x = B.x - Math.sin(a) * 7.5, z = B.z - Math.cos(a) * 7.5; if (W.clearAt(x, z, 1) && !F.walled({ x, z })) q = { x, z }; } q = q || spot(B, 6, 8); const L = dist(B, q) || 1, ux = (q.x - B.x) / L, uz = (q.z - B.z) / L, yaw = Math.atan2(-ux, -uz); let c = 0, said = false, glow = null, beam = null; B.tv = q;
        moment(B, 9, 'Stand between him and his television!', 'BLOCK THE TV!', 'tv', { still: true, upd(dt) { B.obj.rotation.y = yaw; const p = P(), s = (p.x - B.x) * ux + (p.z - B.z) * uz, off = Math.abs((p.x - B.x) * -uz + (p.z - B.z) * ux), on = s > 1 && s < L - 0.3 && off < 1.15; c = clamp(c + (on ? dt : -dt * 0.4), 0, 1.3); glow.material.color.setHex([0x8fdcff, 0xff8fd0, 0x7dffb0, 0xffe27a][Math.floor(G.rt.t * 5) % 4]); beam.scale.z = on ? L - s : L - 0.6; if (on && !said && c > 0.2) { said = true; k.say('block', 3); pop(B.x, gy(B.x, B.z) + 4, B.z, 'MOVE!', '#ffffff', 1.3); } if (c >= 1.3) { clearOwn(B); opened(B, 'HE STOOD UP!'); } } });
        const t = own(B, TV(), q.x, q.z); t.rotation.y = yaw + Math.PI; glow = new THREE.Mesh(PLANE, SCREEN); glow.scale.set(1.35, 0.95, 1); glow.position.set(-0.15, 1.3, -0.42); glow.rotation.y = Math.PI; t.add(glow); beam = own(B, new THREE.Mesh(FLAT, BEAM), q.x, q.z, 0.22); beam.rotation.y = yaw + Math.PI; beam.scale.set(2.2, 1, L - 0.6);
      },
      acts: {
        cushions: B => fan(B, 3 + B.ph, 0.38, 20, 1.7, { land: { push: 7, mul: 0.9 }, shoot(q, i) { const o = CUSHION(i % 3); o.rotation.y = q.yaw; fly(q, o, 0.5, 1.1, ['z', 9]); sfx('whoosh'); } }),
        popcorn: B => rain(B, 6 + B.ph * 2, 2, { make: POPCORN, after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '🍿', 4, { spread: 4, up: 5 }); synth().chirp(900, 1500, 0.05, 'square', 0.03); } }),
        pause: B => still(B, 'PAUSE!', 'YOU MOVED!', () => K.shape('rb_pause', m => { for (const q of [-1, 1]) m.box(0.3, 1.0, 0.16, 0xffffff, q * 0.3, 0, 0); m.box(1.5, 1.4, 0.06, 0x1f1a3d, 0, 0, 0.1); })),
        flop: B => leap(B, 3.3, 16, '🪶'),
      } },

    // ---------------------------------------------------------------- the Deep Friar
    friar: { r: 1, h: 3.4,
      make() {
        const robe = 0x7a5230, rope = 0xf0dcae, fry = 0xffc83d, skin = 0xefb98a, body = K.shape('rb_friar', m => {
          m.add(cyl(0.62, 1.1, 1.9, 18), robe, 0, 1.05, 0); m.add(BALL, robe, 0, 1.75, -0.1, 0, 0, 0, 1.75, 1.4, 1.55); m.add(ring(0.85, 0.07), rope, 0, 1.5, 0, HP, 0, 0); m.box(0.08, 0.8, 0.08, rope, 0.3, 1.05, -0.98, 0.1); m.add(ring(0.5, 0.2), 0x634225, 0, 2.45, 0.05, HP + 0.2, 0, 0); m.box(0.7, 0.9, 0.05, 0xffffff, 0, 1.5, -0.92, 0.05); m.add(BALL, 0xe8453c, 0.15, 1.6, -0.95, 0, 0, 0, 0.2, 0.14, 0.04);
          }), head = top('friar', [0, 2.5, 0], [3.0, -0.44, 0.75], 0xefb98a, m => { m.add(BALL, skin, 0, 2.95, 0, 0, 0, 0, 1.05, 1.0, 0.98); face(m, 3.0, -0.44, 0.75, { brow: 0xb5772a }); for (const q of [-1, 1]) m.add(BALL, 0xff8f78, q * 0.32, 2.78, -0.4, 0, 0, 0, 0.24, 0.16, 0.1); for (let i = 0; i < 18; i++) { const a = 0.5 + i / 18 * (TAU - 1.0); m.box(0.13, 0.5 + (i % 3) * 0.12, 0.13, i % 2 ? fry : 0xf2b134, Math.sin(a + Math.PI) * 0.5, 3.35, Math.cos(a + Math.PI) * 0.5, Math.cos(a + Math.PI) * 0.35, 0, -Math.sin(a + Math.PI) * 0.35); }
        });
        return rig(3.8, { body: [body, head], u: { head }, hip: [0.35, 0.35], leg: () => limb('friarleg', skin, 0.2, 0.26, boot(0x5a3418, 0.34)), sh: [0.85, 2.15], arm: q => limb('friararm' + (q > 0 ? 'l' : ''), robe, 0.9, 0.36, (m, y) => { glove(skin, 0.32)(m, y); if (q > 0) { m.add(CYL, 0xd7dbe2, 0, y, -0.5, HP, 0, 0, 0.07, 1.2, 0.07); m.add(CYL, 0xaab2c0, 0, y, -1.2, 0, 0, 0, 0.5, 0.3, 0.5); } }) });
      },
      move(B, dt) { if (B.win && Math.random() < dt * 2) W.burst(B.x, gy(B.x, B.z) + 3.4, B.z, '🫧', 1, { spread: 0.8, up: 1 }); },
      end(B) {   // the service bell: three rings, and it hops away each time
        let n = 0, o = null; const tg = { x: 0, z: 0, r: 0.9, hit() { if (this.cool > G.rt.t) return; this.cool = G.rt.t + 0.25; n++; synth().chirp(2400, 2380, 0.5, 'sine', 0.09); G.sfx.bonk(); pop(tg.x, gy(tg.x, tg.z) + 2.3, tg.z, n < 3 ? 'DING! ' + n : 'DING DING DING!', '#ffc21f', 1.4); if (n >= 3) { clearOwn(B); opened(B, 'ORDER UP!'); return; } k.say('ring', 2); place(); } };
        const place = () => { const q = spot(P(), 3.5, 6, [{ x: tg.x, z: tg.z }]); W.burst(tg.x, gy(tg.x, tg.z) + 0.6, tg.z, '💨', 3, { spread: 1, up: 2 }); tg.x = q.x; tg.z = q.z; if (o) o.position.set(q.x, gy(q.x, q.z), q.z); };
        moment(B, 10, 'Hit his service bell three times!', 'RING THE BELL!', 'bell', { upd() { if (o) o.rotation.z = Math.sin(G.rt.t * 20) * 0.06; } }); tg.x = B.x; tg.z = B.z; const q = spot(P(), 3, 5.5); tg.x = q.x; tg.z = q.z; o = own(B, BELL(), q.x, q.z); o.scale.setScalar(1.2); B.tg.push(tg);
      },
      acts: {
        fries: B => fan(B, 4 + B.ph, 0.3, 21, 1.35, { shoot(q) { for (let j = 0; j < 3; j++) { const o = FRY(); o.rotation.y = q.yaw; fly(q, o, 0.45, 0.9 + j * 0.25, null, j * 0.07); } sfx('whoosh'); } }),
        oil: B => rain(B, 4 + B.ph * 2, 2.1, { make: POT, hiss: '🫧', after(q) { M.puddle(q.x, q.z, 1.7, 5); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '🔥', 3, { spread: 2.5, up: 3 }); synth().noise(0.4, 0.06, 3200, 0.4); } }),
        sauce: B => waves(B, 2 + B.ph, '🌶️', 0.8),
        buns: B => rows(B, 5, 2.6, { make(q, i, j, a) { const o = BUN(); o.rotation.order = 'YXZ'; o.rotation.y = a; fly(q, o, 0.9, 0.05, ['z', 0.35], j * 0.13); }, sound() { synth().noise(0.5, 0.09, 240, 0.4); } }),
      } },

    // ---------------------------------------------------------------- the Game Ogre
    ogre: { r: 1.2, h: 3.9,
      make() {
        const green = 0x6fae4a, hood = 0x5b3fc9, dark = 0x2a2438, body = K.shape('rb_ogre', m => {
          m.box(1.8, 1.75, 1.15, hood, 0, 1.9, 0); m.box(1.3, 1.0, 0.12, dark, 0, 2.05, -0.6); m.box(1.3, 0.16, 0.5, 0xffc21f, 0, 1.38, -0.75, 0.3); m.add(CYL, 0x23252c, -0.35, 1.55, -0.78, 0, 0, 0, 0.07, 0.3, 0.07); m.add(BALL, 0xe8453c, -0.35, 1.72, -0.78, 0, 0, 0, 0.2, 0.2, 0.2); for (let i = 0; i < 3; i++) m.add(CYL, [0xe8453c, 0x35e06a, 0x38bdf8][i], 0.1 + i * 0.2, 1.46, -0.85, 0.3, 0, 0, 0.15, 0.08, 0.15);
          }), head = top('ogre', [0, 2.75, 0], [3.25, -0.52, 0.9], 0x6fae4a, m => { m.add(BALL, green, 0, 3.15, -0.05, 0, 0, 0, 1.35, 1.1, 1.1); m.add(BALL, hood, 0, 3.3, 0.25, 0, 0, 0, 1.55, 1.3, 1.1); m.add(BALL, 0x5f9a3e, 0, 2.9, -0.35, 0, 0, 0, 1.0, 0.5, 0.6); face(m, 3.25, -0.52, 0.9, { brow: 0x3f6b2a }); for (const q of [-1, 1]) { m.add(CONE, 0xfff6e0, q * 0.22, 3.0, -0.62, 0, 0, 0, 0.13, 0.26, 0.1); m.add(CONE, 0xf4e6c0, q * 0.55, 3.9, 0, 0, 0, q * -0.35, 0.3, 0.7, 0.3); m.add(CYL, 0x23252c, q * 0.75, 3.15, 0, 0, 0, HP, 0.5, 0.2, 0.5); } m.add(ring(0.78, 0.07), 0x23252c, 0, 3.15, 0, 0, 0, 0);
        }), screen = new THREE.Mesh(PLANE, SCREEN); screen.scale.set(1.08, 0.78, 1); screen.position.set(0, 2.08, -0.672); screen.rotation.y = Math.PI;
        return rig(4.3, { body: [body, head, screen], hip: [0.45, 1.05], leg: () => limb('ogreleg', 0x3a3f5a, 0.85, 0.42, boot(0xe8453c, 0.46)), sh: [1.1, 2.5], arm: q => limb('ogrearm' + (q > 0 ? 'p' : ''), hood, 1.05, 0.38, (m, y) => { glove(green, 0.46)(m, y); if (q > 0) { m.box(0.75, 0.16, 0.45, 0xd7dbe2, 0, y, -0.4); m.box(0.24, 0.18, 0.08, 0x23252c, -0.2, y + 0.01, -0.42); m.box(0.08, 0.18, 0.24, 0x23252c, -0.2, y + 0.01, -0.42); } }), u: { screen, head } });
      },
      move(B, dt, v, dizzy) { B.obj.userData.screen.visible = !dizzy || Math.sin(G.rt.t * 20) > 0; },
      end(B) {   // the tokens: all of them, in time
        const n = 5 + B.ph, l = []; let left = n; const secs = 9; B.tokens = l; const a0 = rnd(0, TAU);
        moment(B, secs, 'Collect all the tokens!', 'INSERT COIN!', 'coin', { upd() { const p = P(); for (const e of l) { if (e.got) continue; e.o.rotation.y += 0.09; e.o.position.y = gy(e.x, e.z) + 1 + Math.sin(G.rt.t * 5 + e.i) * 0.12; if (dist(e, p) < 1.5) { e.got = true; left--; e.o.visible = false; W.burst(e.x, gy(e.x, e.z) + 1, e.z, '✨', 4, { spread: 2, up: 3 }); synth().chirp(900 + (n - left) * 130, 1400 + (n - left) * 130, 0.1, 'square', 0.05); pop(e.x, gy(e.x, e.z) + 2.3, e.z, left ? left + ' TO GO' : 'GAME OVER!', '#ffc21f', 1.1); } } if (!left) { clearOwn(B); opened(B, 'GAME OVER!'); } } });
        const c = { x: P().x, z: P().z }; for (let i = 0; i < n; i++) { let q = null; for (let r = 5.2; r > 2 && !q; r -= 0.7) { const x = c.x + Math.cos(a0 + i / n * TAU) * r, z = c.z + Math.sin(a0 + i / n * TAU) * r; if (W.clearAt(x, z, 0.5) && !F.walled({ x, z })) q = { x, z }; } q = q || spot(c, 2, 5); const o = own(B, TOKEN(), q.x, q.z, 1); l.push({ x: q.x, z: q.z, o, i }); }
      },
      acts: {
        blocks: B => rows(B, 5, 2.7, { make(q, i, j, a) { const o = BLOCK((i + j) % 4); o.rotation.y = a; o.scale.setScalar(0.95); fly(q, o, 0.95, 0, null, j * 0.15); }, sound() { [392, 330, 349, 392].forEach((f, i) => setTimeout(() => { if (alive) synth().chirp(f, f, 0.1, 'square', 0.04); }, i * 110)); } }),
        pixels: B => rain(B, 6 + B.ph * 2, 1.95, { make: () => BLOCK(Math.floor(rnd(0, 4))), after(q) { W.burst(q.x, gy(q.x, q.z) + 0.5, q.z, '👾', 1, { spread: 2, up: 4 }); } }),
        jump: B => leap(B, 3.1, 16, '👾'),
      } },
  };
  for (const id in BOSS) { const R = BOSS[id]; R.anim = play; const make = R.make; R.make = t => { const o = make(t); o.userData.sayX = -2.9; o.userData.sayY = R.h * 0.72; return o; };   /* his words beside him: the boss bar would cover them */ R.count = () => cnt('rb_' + id); R.bump = 'rubbledown'; R.phase = B => { W.burst(B.x, gy(B.x, B.z) + 2, B.z, B.t.chip, 18, { spread: 9, up: 5 }); }; R.opened = R.shut = R.leave = clearOwn; Y.add(id, R, T.BOSS[id]); }

  // ------------------------------------------------------------------ what calls them
  const OF = {}; for (const id in T.BOSS) for (const q of T.BOSS[id].OF) OF[q] = id;
  G.hook('onSmash', e => { if (!e || !F.mine()) return; if (OF[e.k]) { api.bump('rb_' + OF[e.k]); if (!has(OF[e.k])) W.askPiece('s_rb_' + OF[e.k]); }   /* his model is here before he is */ if (has('spoke')) freewheel(); }, 'rubble');

  // ------------------------------------------------------------------ their presents. None of them needs a key
  S.has = has; const small = m => !(m.def.boss || m.guard || m.captain || m.champ || m.def.rare || m.introFoe || m.starer), foes = (x, z, r, not) => F.monsters.filter(m => m !== not && !m.dead && !m.hidden && !m.introFoe && !m.own && Math.hypot(m.x - x, m.z - z) < r);
  const hitOn = (m, o) => F.hitMonster(m, Object.assign({ knock: 0, type: 'bonk', auto: true }, o), { x: 0, z: 1 });
  const st = () => G.save.rubble || (G.save.rubble = {});
  // a house goes down (cft-wreck.js): curtain
  S.onWreck = function (b) {
    api.bump('rb_belle'); if (!has('belle')) return void W.askPiece('s_rb_belle'); const r = T.curtain.r + Math.sqrt(b.area || 80) / 2, l = foes(b.cx, b.cz, r); if (!l.length) return;
    setTimeout(() => { if (!alive) return; for (const m of l) if (!m.dead && F.monsters.includes(m)) hitOn(m, { dmg: small(m) ? 1e7 : m.mhp * T.curtain.big, move: 'car', stun: 1.5, word: pick(T.WORDS.curtain) }); if (G.hero) G.hero.word('CURTAIN!', 'gold', l.length + (l.length === 1 ? ' figment' : ' figments') + ' under it', true); sfx('boom'); api.bump('curtains'); }, 700);
  };
  // your hits (cft-fun.js hitMonster, after it landed): every 4th one rings out, the nearly beaten go out, and they burn on
  let nth = 0, busy = false; const burns = new Map();
  S.onHit = function (m, w) {
    if (busy || !(w.dmg > 0)) return; busy = true;
    try {
      if (has('judge') && !m.dead && m.hp > 0 && small(m) && m.hp < m.mhp * T.verdict.at) { hitOn(m, { dmg: 1e7, move: 'car', word: pick(T.WORDS.verdict) }); api.bump('verdicts'); }
      if (has('friar') && !m.dead && w.type !== 'water') burns.set(m, { n: T.sauce.ticks, t: T.sauce.every });
      if (has('chair') && ++nth >= T.motion.every) { nth = 0; const l = foes(m.x, m.z, T.motion.r, m); if (l.length) { for (const o of l) { const d = dist(o, m) || 1; F.hitMonster(o, { dmg: w.dmg * T.motion.share, knock: 7, stun: T.motion.stun, type: 'bonk', auto: true, quiet: true }, { x: (o.x - m.x) / d, z: (o.z - m.z) / d }); } W.pop(m.x, gy(m.x, m.z) + 3.4, m.z, pick(T.WORDS.motion), '#ffc21f', 1.3); W.shakeAt(m.x, m.z, 0.25, 18); synth().chirp(200, 90, 0.15, 'square', 0.06); api.bump('motions'); } }
    } finally { busy = false; }
  };
  function burnTick(dt) { for (const [m, b] of burns) { if (m.dead || !F.monsters.includes(m)) { burns.delete(m); continue; } if ((b.t -= dt) > 0) continue; b.t = T.sauce.every; W.burst(m.x, m.obj.position.y + 1, m.z, '🔥', 2, { spread: 1, up: 2, size: 0.4 }); busy = true; try { F.hitMonster(m, { dmg: m.mhp * T.sauce.share * (small(m) ? 1 : 0.4), knock: 0, type: 'fire', auto: true, quiet: true, word: pick(T.WORDS.sauce) }, { x: 0, z: 1 }); } finally { busy = false; } if (--b.n <= 0) burns.delete(m); } }
  // smashing pays double, and sends you off at a run
  S.tireless = () => has('spoke');   // the Spokesman's present: climbing, gliding and the jetpack cost nothing
  S.coins = () => (has('editor') ? T.paper.mul : 1);
  function freewheel() { if (W.ride().mode === 'drive') return; const was = F.boost > 0.5; F.boost = Math.max(F.boost || 0, T.wheel.secs); F.boostMul = Math.max(was ? F.boostMul : 1, T.wheel.mul); if (!was) { const p = P(); pop(p.x, p.y + 2.8, p.z, pick(T.WORDS.wheel), '#7dff6a', 1); synth().chirp(700, 1200, 0.18, 'sine', 0.04); api.bump('freewheels'); } }
  // F.hurt (cft-fun.js): softer, and once in a while not the end
  S.cushion = () => (has('couch') ? 1 - T.cushion.less : 1);
  S.life = function () {
    const q = st(), t = G.rt.t; if (!has('ogre') || (S.lifeT || 0) > t || F.dying) return false; S.lifeT = t + T.life.cd; q.lives = (q.lives || 0) + 1; G.save.fun.hp = Math.round(F.maxHp() * T.life.hp);
    const p = P(); for (const m of foes(p.x, p.z, 9)) { const d = dist(m, p) || 1; F.hitMonster(m, { dmg: 0.01, knock: 12, stun: 2, type: 'bonk', auto: true, quiet: true }, { x: (m.x - p.x) / d, z: (m.z - p.z) / d }); } W.burst(p.x, p.y + 1, p.z, '💚', 14, { spread: 4, up: 6 }); if (G.hero) G.hero.word('1UP!', 'gold', 'One more life. The next one in ten minutes', true); [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => { if (alive) synth().chirp(f, f, 0.12, 'square', 0.06); }, i * 90)); api.bump('lives'); return true;
  };
  // a parcel drops next to you
  let parcel = null, parT = 20;
  function parcelTick(dt) {
    if (!has('post')) return; const p = P();
    if (!parcel) { const near = F.monsters.some(m => !m.dead && !m.hidden && dist(m, p) < 20); parT -= dt * (near ? T.parcel.calm / T.parcel.every : 1); if (parT > 0 || W.ride().mode === 'drive' || p.y - gy(p.x, p.z) > 3) return; const q = spot(p, 3, 6), o = PARCEL(), t = W.label('📦', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.6, sign: true }); t.position.y = 1.8; o.add(t); W.scene.add(o); parcel = { o, x: q.x, z: q.z, t: 0 }; synth().chirp(1400, 500, 0.5, 'sine', 0.05); return; }
    const e = parcel, y = gy(e.x, e.z), was = e.t; e.t += dt; const c = Math.min(1, e.t / 1.1); e.o.position.set(e.x, y + (1 - c * c) * 16, e.z); e.o.rotation.y += dt; if (was < 1.1 && e.t >= 1.1) { sfx('thump'); pop(e.x, y + 2.6, e.z, pick(T.WORDS.parcel), '#ffc21f', 1.2); W.burst(e.x, y + 0.3, e.z, '💨', 5, { spread: 2, up: 1.5 }); }
    if (c >= 1 && dist(e, p) < 1.7) { F.heal(F.maxHp() * T.parcel.heal); if (G.camp && G.camp.addAmmo) G.camp.addAmmo(T.parcel.ammo); for (let i = 0; i < T.parcel.coins; i++) G.spawnLoot('coin', e.x + Math.cos(i) * 1.2, e.z + Math.sin(i) * 1.2, { from: e }); U.feed('📦', 'Special delivery: half your health, ' + T.parcel.ammo + ' ammo and some coins'); G.sfx.pick(); W.burst(e.x, y + 0.8, e.z, '✉️', 8, { spread: 3, up: 5 }); api.bump('parcels'); endParcel(); } else if (e.t > T.parcel.life) endParcel();
  }
  const endParcel = () => { if (parcel) W.removeObj(parcel.o); parcel = null; parT = T.parcel.calm; };
  // the cone you leave behind
  const cones = [];
  G.hook('onDodge', kind => { if (!kind || !has('duke')) return; const p = P(); while (cones.length >= T.decoy.most) dropCone(0); const o = TCONE(); o.position.set(p.x, gy(p.x, p.z), p.z); W.scene.add(o); cones.push({ o, x: p.x, z: p.z, t: 0 }); }, 'rubble');
  const dropCone = i => { const c = cones[i]; W.burst(c.x, gy(c.x, c.z) + 0.5, c.z, '🔶', 2, { spread: 1, up: 2 }); W.removeObj(c.o); cones.splice(i, 1); };
  function coneTick(dt) { for (let i = cones.length - 1; i >= 0; i--) { const c = cones[i]; c.t += dt; c.o.scale.setScalar(Math.min(1, 0.2 + c.t * 5)); const m = c.t > 0.15 && foes(c.x, c.z, T.decoy.r + 0.6)[0]; if (m) { hitOn(m, { dmg: m.mhp * T.decoy.dmg * (small(m) ? 1 : 0.3), stun: T.decoy.stun, word: pick(T.WORDS.decoy) }); synth().chirp(300, 160, 0.12, 'square', 0.05); api.bump('detours'); dropCone(i); } else if (c.t > T.decoy.life) dropCone(i); } }

  S.tick = function (dt, still) { if (!alive || still || !dt) return; burnTick(dt); parcelTick(dt); coneTick(dt); };
  S.test = { BOSS, cones, burns, spot, get parcel() { return parcel; }, parcelNow: () => { parT = 0; }, life0: () => { S.lifeT = 0; }, hits0: () => { nth = 0; } };
  S.destroy = function () { alive = false; endParcel(); while (cones.length) dropCone(0); for (const m of [SCREEN, LIT, DULL, BEAM]) m.dispose(); };
  return S;
} };
})();
