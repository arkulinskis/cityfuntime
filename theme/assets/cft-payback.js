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
   THE ENTRANCE (2027-01-01, all bosses): start() puts him at stage() as a giant (D.REST.giant), intro() waits until you look (seen), he says I SEE YOU
   and points, shrinks and rushes at you, then enters() begins the fight. nextOne() sends one boss per sleep (cft-rest.js). winded(): after two missed
   chances he opens by himself, so nobody is unbeatable.
   Then it TALKS (2027-01-02, lecture()): what it thinks of you, no attack; hit it to cut it short. All the while the city is grey and a light shines up at it (cft-spot.js).
   Y.add(id, R, t): one more boss (cft-grudge.js has eight): R = {count(), make(t), r, h, acts, when, begin, tick, phase, end, anim, won, leave}, t = words
   and numbers like T.agent. Y.kit: what its attacks are made of.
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
  const COL = { agent: 'wrecks', king: 'smash_gnome', tree: 'trees_down' }, VOICE = { agent: 'percy', king: 'gnorbert', tree: 'barkimedes' };
  const REG = {}, IDS = ['agent', 'king', 'tree'], pk = id => REG[id] ? id + '_p' : id[0] + 'p', colOf = id => REG[id] ? REG[id].count() : cnt(COL[id]);
  let alive = true, B = null, outT = 0, restT = 0, wait = null, swarmL = [], cd = 0, said = {};

  // ------------------------------------------------------------------ what they look like
  function percy() {
    const g = K.body('m4', { wild: 16, dye: -1, glasses: true, skin: 0xe8c39e, hair: 0x5a4632, shirt: 0x2d3f6b, pants: 0x26304a });
    K.wash(g, [0.62, 0.74, 1.15, 0.45]); g.userData.ownVoice = true;
    const k = (g.scale.y || 1) * 1.22; g.scale.setScalar(k); g.userData.mk = k;
    const bag = K.shape('percybag', m => { m.box(0.62, 0.44, 0.17, 0x7a4a24, 0, 0, 0); m.box(0.64, 0.05, 0.19, 0xffc21f, 0, 0.08, 0); m.box(0.2, 0.05, 0.05, 0x3a2412, 0, 0.26, 0); m.box(0.07, 0.08, 0.02, 0xffe066, 0, 0.05, -0.1); });
    bag.position.set(0.42, 0.62, 0); g.userData.hold = () => hold(g); bag.rotation.y = Math.PI / 2; g.add(bag);
    const um = K.shape('percybrolly', m => {
      m.add(GEO.CYL, 0x3a2412, 0, 0.55, 0, 0, 0, 0, 0.035, 1.5, 0.035); m.add(new THREE.CylinderGeometry(0.03, 1.15, 0.5, 8, 1, false).toNonIndexed(), 0xffc21f, 0, 1.35, 0); m.add(new THREE.CylinderGeometry(0.02, 0.62, 0.3, 8, 1, false).toNonIndexed(), 0x2d5fd8, 0, 1.5, 0); m.add(GEO.CYL, 0xffffff, 0, 1.72, 0, 0, 0, 0, 0.04, 0.16, 0.04);
    });
    um.position.set(0, 1.0, -0.12); g.add(um); g.userData.brolly = um; g.userData.bag = bag;
    return g;
  }
  const HV = new THREE.Vector3();
  function hold(g) {   // the bag hangs from his right hand, the umbrella stands in his left: both stay upright while the arms swing
    const u = g.userData; if (!u.handL || !u.handR) return; g.updateWorldMatrix(true, true);
    g.worldToLocal(u.handR.getWorldPosition(HV)); u.bag.position.set(HV.x + 0.02, HV.y - 0.29, HV.z); g.worldToLocal(u.handL.getWorldPosition(HV)); u.brolly.position.set(HV.x, HV.y, HV.z); u.brolly.rotation.set(0.17, 0, -0.13);   // leaned back: his face is seen
  }
  // Barkimedes: a grown tree of the city with a face, two arms, root feet, and a crown for every season
  const SEASON = [0x4f9a3a, 0xe8791f, 0, 0xf7a8cf];
  function oak() {
    const root = new THREE.Group(), g = new THREE.Group(), crowns = [], bark = 0x6b4a30, dark = 0x4a3220; root.add(g);
    SEASON.forEach((c, i) => { if (!c) { crowns.push(new THREE.Group()); return; } const t = W.treeMesh(0, c), b = new THREE.Box3().setFromObject(t), k = 8.2 / Math.max(1, b.max.y - b.min.y); t.scale.set(k * 1.05, k, k * 1.05); W.onPiece('s_oakbody', () => t.position.set(0, 0.6, 0.3)); /* above the modelled brows */ if (i) t.children[0].visible = false; t.visible = !i; g.add(t); crowns.push(t.children[1]); t.children[1].userData.of = t; });
    g.add(K.shape('oakbody', m => {
      m.add(new THREE.CylinderGeometry(0.8, 1.15, 3.7, 12, 1).toNonIndexed(), bark, 0, 1.85, 0); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; m.box(0.1, 3.3 - (i % 3) * 0.5, 0.12, i % 2 ? dark : 0x7d5a3c, Math.cos(a) * 0.95, 1.8, Math.sin(a) * 0.95, Math.sin(a) * 0.09, -a, -Math.cos(a) * 0.09); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; m.add(GEO.CONE, i % 2 ? bark : dark, Math.cos(a) * 1.45, 0.3, Math.sin(a) * 1.45, Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25, 0.7, 1.9, 0.6); }
      for (const s of [-1, 1]) { m.add(GEO.SPHERE, 0x2c1d12, s * 0.38, 2.75, -0.82, 0, 0, 0, 0.52, 0.5, 0.26); m.add(GEO.SPHERE, 0xffe9a8, s * 0.38, 2.74, -0.9, 0, 0, 0, 0.36, 0.36, 0.2); m.add(GEO.SPHERE, 0x1f1a14, s * 0.35, 2.72, -0.99, 0, 0, 0, 0.16, 0.2, 0.08); m.box(0.62, 0.17, 0.24, 0x3f7a35, s * 0.4, 3.12, -0.9, 0, 0, s * -0.32); }
      m.add(GEO.CONE, 0x7d5a3c, 0, 2.35, -1.15, -1.75, 0, 0, 0.3, 0.75, 0.3); m.add(GEO.SPHERE, 0x2c1d12, 0, 1.72, -0.93, 0, 0, 0, 0.8, 0.36, 0.26); for (const x of [-0.2, 0.04, 0.24]) m.box(0.11, 0.13, 0.06, 0xf4e6c0, x, 1.83, -1.05);
      for (let i = 0; i < 9; i++) m.add(GEO.SPHERE, i % 2 ? 0x4c8a3f : 0x3f7a35, (i - 4) * 0.13, 1.98 - Math.abs(i - 4) * 0.05, -1.05, 0, 0, 0, 0.24, 0.3 + (i % 3) * 0.12, 0.2); for (const [x, y, z] of [[0.75, 1.1, -0.7], [-0.85, 1.4, -0.55], [0.9, 0.8, -0.5]]) m.add(GEO.SPHERE, 0xe8453c, x, y, z, 0, 0, 0, 0.34, 0.16, 0.34);
    }));
    const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.95, 3.1, -0.1); a.add(K.shape('oakarm', m => { m.add(new THREE.CylinderGeometry(0.2, 0.34, 2.1, 8).toNonIndexed(), bark, 0, -1, 0); m.add(new THREE.CylinderGeometry(0.13, 0.24, 1.7, 8).toNonIndexed(), 0x7d5a3c, 0, -2.6, -0.25, 0.3); for (let i = 0; i < 4; i++) m.add(GEO.CONE, dark, (i - 1.5) * 0.2, -3.6, -0.55, 2.9, 0, (i - 1.5) * -0.28, 0.13, 0.8, 0.13); m.add(GEO.CONE, dark, 0.3, -1.6, 0, 0, 0, -0.9, 0.12, 0.9, 0.12); })); const lf = K.shape('oakleaf', m => { for (let i = 0; i < 6; i++) m.add(GEO.SPHERE, i % 2 ? 0x5fa546 : 0x4f9a3a, 0.55 + Math.cos(i * 2.4) * 0.22, -1.25 + Math.sin(i * 2.4) * 0.22, 0.05 * i, i, i, 0, 0.36, 0.16, 0.3); }); a.add(lf); a.userData.leaf = lf; a.rotation.z = s * 0.45; a.scale.x = s; /* the twig points outward on both */ W.onPiece('s_oakleaf', () => tint(lf)); g.add(a); return a; });
    const twigs = K.shape('oaktwigs', m => { for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.35 + (i % 3) * 0.22, l = 2.6 + (i % 4) * 0.5; m.add(new THREE.CylinderGeometry(0.05, 0.17, l, 6).toNonIndexed(), i % 2 ? bark : dark, Math.cos(a) * Math.sin(t) * l * 0.5, 3.5 + Math.cos(t) * l * 0.5, Math.sin(a) * Math.sin(t) * l * 0.5, Math.sin(a) * t, 0, -Math.cos(a) * t); } for (let i = 0; i < 7; i++) m.add(GEO.SPHERE, 0xffffff, Math.cos(i * 2.4) * 0.8, 3.75 + (i % 3) * 0.12, Math.sin(i * 2.4) * 0.8, 0, 0, 0, 0.6, 0.2, 0.6); }); twigs.visible = false; g.add(twigs);
    root.userData = { h: 7, size: 1, sayY: 5.4, ownVoice: true, arms, crowns, twigs, g };
    return root;
  }
  // the modelled leaves of his arms are white: dyed to match the crown
  function tint(lf, i) { if (i != null) lf.userData.hue = SEASON[i]; const q = W.paintedPiece('s_oakleaf', lf.userData.hue || SEASON[0], 8); if (q) lf.geometry = q; }
  function season(i) { const u = B.obj.userData; u.crowns.forEach((c, k) => { if (c.userData.of) c.userData.of.visible = k === i || k === 0; c.visible = k === i; }); u.twigs.visible = i === 2; u.crowns[0].userData.of.children[0].visible = i !== 2; u.arms.forEach(a => { a.userData.leaf.visible = i !== 2; if (i !== 2) tint(a.userData.leaf, i); }); }
  const SUNM = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const HAT = [0xe8453c, 0x2b6cb0, 0x9b5cf6, 0xffc21f]; let proto = null;
  function gnome(i, h) {   // one of the garden's, as tall as h metres
    proto = proto || HAT.map(c => { const o = W.decorMesh('gnome', c), b = new THREE.Box3().setFromObject(o); o.userData.tall = Math.max(0.2, b.max.y - b.min.y); return o; });
    const p = proto[i % proto.length], o = p.clone(); o.scale.setScalar((h || 0.95) / p.userData.tall); o.userData = {}; return o;
  }
  function kingObj() {
    const root = new THREE.Group(), g = new THREE.Group(), plain = gnome(3, 2.5);   // the garden's gnome until his own model is here
    const me = K.shape('gnomeking', m => m.box(0.6, 1.2, 0.5, 0x1f7a48, 0, 0.6, 0)); me.visible = false; g.add(plain, me);
    const crown = K.shape('gnomecrown', m => { m.add(new THREE.CylinderGeometry(0.42, 0.38, 0.24, 14, 1, true).toNonIndexed(), 0xffc21f, 0, 0, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; m.add(GEO.CONE, 0xffd84a, Math.cos(a) * 0.4, 0.22, Math.sin(a) * 0.4, 0, 0, 0, 0.14, 0.26, 0.14); m.add(GEO.SPHERE, [0xff5c8a, 0x38bdf8, 0x35e06a][i % 3], Math.cos(a) * 0.4, 0.38, Math.sin(a) * 0.4, 0, 0, 0, 0.09, 0.09, 0.09); } });
    crown.position.set(0, 1.72, 0); W.onPiece('s_gnomeking', () => { plain.visible = false; me.visible = true; crown.position.set(0, 1.82, -0.03); }); const cape = K.shape('gnomecape', m => { m.box(1.15, 1.35, 0.07, 0xb3122e, 0, 0.72, 0.42, 0.18, 0, 0); m.box(1.2, 0.16, 0.12, 0xffffff, 0, 0.06, 0.55, 0.18, 0, 0); m.box(1.0, 0.14, 0.16, 0xffffff, 0, 1.38, 0.28); });
    const stick = K.shape('gnomestick', m => { m.add(GEO.CYL, 0x8a5a2b, 0, 0.95, 0, 0, 0, 0, 0.08, 1.9, 0.08); m.add(GEO.SPHERE, 0xe8453c, 0, 1.95, 0, 0, 0, 0, 0.52, 0.3, 0.52); for (let i = 0; i < 5; i++) { const a = i * 1.26; m.add(GEO.SPHERE, 0xffffff, Math.cos(a) * 0.18, 2.04, Math.sin(a) * 0.18, 0, 0, 0, 0.09, 0.05, 0.09); } });
    stick.position.set(0.95, 0, -0.1); g.add(crown, cape, stick); root.add(g);   /* he hops with everything on */ root.userData = { h: 2.7, size: 1, sayY: 3.1, ownVoice: true, stick };
    return root;
  }
  // a fairy's wings: two see-through ones on each side, coloured from the root to the rim, with a rim and veins; beside x = 0, on +x
  const WINGM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const VEINM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, fog: false }), WINGG = {};
  function wing(i) {
    if (WINGG[i]) return WINGG[i];
    const hue = [[0xff9ed6, 0xb48cff, 0x8fdcff], [0x8fe3ff, 0x7f9cff, 0xc59cff], [0xffe27a, 0xffa65c, 0xa8f08a]][i].map(c => new THREE.Color(c)), skin = [[], []], line = [[], []], c = new THREE.Color();
    const put = (to, x, y, z, k, dim) => { to[0].push(x, y, z); if (k < 0.55) c.copy(hue[0]).lerp(hue[1], k / 0.55); else c.copy(hue[1]).lerp(hue[2], (k - 0.55) / 0.45); c.multiplyScalar(dim); to[1].push(c.r, c.g, c.b); };
    // each wing in polar form round its root: length by angle, with little scallops between the veins
    for (const [x0, y0, a0, a1, L, V] of [[0.04, 0.47, -0.12, 1.35, 0.66, 5], [0.04, 0.42, -1.25, -0.1, 0.44, 4]]) {
      const N = V * 8, at = (u, r) => { const e = Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.03)), l = L * (0.42 + 0.58 * Math.pow(e, 0.7)) * (1 + 0.16 * Math.sin((u - 0.32) * 4)) * (1 - 0.07 * Math.pow(Math.abs(Math.cos(u * Math.PI * V)), 1.5)) * r, a = a0 + (a1 - a0) * (0.5 + (u - 0.5) * (0.45 + 0.55 * r)); return [x0 + Math.cos(a) * l, y0 + Math.sin(a) * l, 0.1 + 0.09 * r * r]; };
      const quad = (to, a, b, d, e, ka, kb, dim) => { for (const [p, k] of [[a, ka], [b, ka], [d, kb], [a, ka], [d, kb], [e, kb]]) put(to, p[0], p[1], p[2], k, dim); };
      for (let j = 0; j < N; j++) for (let r = 0; r < 3; r++) quad(skin, at(j / N, r / 3), at((j + 1) / N, r / 3), at((j + 1) / N, (r + 1) / 3), at(j / N, (r + 1) / 3), r / 3, (r + 1) / 3, 1);
      for (let j = 0; j < N; j++) quad(line, at(j / N, 0.965), at((j + 1) / N, 0.965), at((j + 1) / N, 1.005), at(j / N, 1.005), 0.9, 1, 0.95);
      const rib = (p, q, w0, w1, k0, k1) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; quad(line, [p[0] - nx * w0, p[1] - ny * w0, p[2]], [p[0] + nx * w0, p[1] + ny * w0, p[2]], [q[0] + nx * w1, q[1] + ny * w1, q[2]], [q[0] - nx * w1, q[1] - ny * w1, q[2]], k0, k1, 0.95); };
      for (let v = 0; v <= V; v++) { const u = v / V; for (let r = 0; r < 3; r++) rib(at(u, r / 3), at(u, (r + 1) / 3), 0.0075 * (1 - r / 4), 0.0075 * (1 - (r + 1) / 4), r / 3, (r + 1) / 3); if (v < V) { const m = (v + 0.5) / V; rib(at(u, 0.55), at(m, 0.76), 0.004, 0.004, 0.55, 0.76); rib(at((v + 1) / V, 0.55), at(m, 0.76), 0.004, 0.004, 0.55, 0.76); rib(at(m, 0.76), at(m, 0.98), 0.004, 0.003, 0.76, 1); } }
      for (let v = 0; v < V; v++) { const p = at((v + 0.5) / V, 0.87); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, b = (j + 1) / 8 * TAU, r = 0.015; put(line, p[0], p[1], p[2], 0.1, 1); put(line, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2], 0.1, 1); put(line, p[0] + Math.cos(b) * r, p[1] + Math.sin(b) * r, p[2], 0.1, 1); } }
    }
    return (WINGG[i] = [skin, line].map(q => (W.keepGeo || (g => g))(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(q[0], 3)).setAttribute('color', new THREE.Float32BufferAttribute(q[1], 3)))));
  }
  function fairy(i) {
    const c = [0xff8fd0, 0x8fe3ff, 0xfff08a][i], g = new THREE.Group();
    g.add(K.shape('fairy' + i, m => { m.add(GEO.SPHERE, 0xf2c9a0, 0, 0.62, 0, 0, 0, 0, 0.26, 0.27, 0.26); m.add(GEO.SPHERE, [0xffc21f, 0x7a3fb0, 0xe85a10][i], 0, 0.71, 0.04, 0, 0, 0, 0.3, 0.2, 0.3); m.add(GEO.CONE, c, 0, 0.32, 0, 0, 0, 0, 0.42, 0.5, 0.42); for (const s of [-1, 1]) { m.box(0.05, 0.22, 0.05, 0xf2c9a0, s * 0.08, 0.02, 0); m.box(0.24, 0.045, 0.045, 0xf2c9a0, s * 0.2, 0.44, 0, 0, 0, s * 0.5); m.add(GEO.SPHERE, 0x1f1a3d, s * 0.055, 0.63, -0.12, 0, 0, 0, 0.045, 0.06, 0.03); } m.add(GEO.CYL, 0xffffff, 0.34, 0.6, -0.05, 0, 0, 0, 0.02, 0.4, 0.02); m.add(GEO.SPHERE, 0xffe066, 0.34, 0.82, -0.05, 0, 0, 0, 0.12, 0.12, 0.12); }));
    g.userData.w = [-1, 1].map(s => { const q = new THREE.Group(), [skin, line] = wing(i); q.add(new THREE.Mesh(skin, WINGM), new THREE.Mesh(line, VEINM)); q.scale.x = s; g.add(q); return q; });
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
  const paced = () => !!G.rest && G.rest.paced();   // one of them per sleep (cft-rest.js)
  // giant: he stands somewhere near, as tall as a house, until you look at him (intro), and only then the fight begins (enters)
  function start(id, again, giant) {
    if (B || !alive) return null;
    const t = T[id], L = G.level(), s = st(), R = REG[id], talks = !!giant; s[id] = 'on';
    const obj = R ? R.make(t) : id === 'agent' ? percy() : id === 'tree' ? oak() : kingObj(), spot = giant ? stage() : null, at = spot || (id !== 'agent' ? arena() : front(6)); giant = !!spot;
    B = { id, t, R, obj, voice: R ? id : VOICE[id], x: at.x, z: at.z, r: R ? R.r : id === 'agent' ? 0.7 : id === 'tree' ? 1.6 : 1.1, h: R ? R.h : id === 'agent' ? 2.6 : id === 'tree' ? 4.4 : 3, mega: true, own: true, kind: id, lvl: L + 2, stun: 0, hp: 100, mhp: 100, def: { n: t.n, e: t.e }, ph: clamp(s[pk(id)] || 0, 0, 2), tg: [], win: null,
      i: 0, act: null, wait: again ? 1.6 : 3.4, open: 0, caught: 0, done: 0, tl: [], things: [], fairies: [], pads: [], t0: G.rt.t, hush: 0, far: 0, high: 0, w0: F.here() };
    B.talks = talks; B.hp = 100 - B.ph * 33.4; B.atk = 1; W.scene.add(obj); put(); shoo(); if (obj.userData.sayX == null && id !== 'agent') { obj.userData.sayX = -(B.r + 2.2); obj.userData.sayY = B.h * 0.72; }   // words beside him: the bar at the top would cover them
    B.tag = W.label(R ? t.tag : id === 'agent' ? '💥 LOOPHOLE! HIT HIM!' : '💥 HE IS STUCK! HIT HIM!', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.8, border: '#1f1a3d', depthTest: false, sign: true }); B.tag.visible = false; W.scene.add(B.tag);
    if (!giant) { enters(again); return B; }
    B.c = { x: B.x, z: B.z }; B.hid = true; B.intro = { p: 0, t: 0, seen: 0, stomp: 0.3, k: clamp(D.REST.giant.tall / B.h, 2.4, D.REST.giant.most) }; look(1e3, 1); grand(1, 0); sfx('boom');
    G.dirty(); return B;
  }
  function enters(again) {   // here he is: his things come out, he says hello, and it begins
    const { id, R, t } = B;
    if (id === 'king') grow(); if (id === 'tree') { B.c = { x: B.x, z: B.z }; season(B.ph); } if (R) { B.c = { x: B.x, z: B.z }; look(1e3, 1); if (R.begin) R.begin(B); }
    shoo(); W.burst(B.x, gy(B.x, B.z) + 1, B.z, R ? t.chip : id === 'agent' ? '📄' : id === 'tree' ? '🍃' : '🍄', 14, { spread: 4, up: 6 }); sfx('boom'); W.shakeAt(B.x, B.z, 0.5, 40);
    U.banner(t.e + ' ' + t.n + (again ? ' is back' : ''), R ? t.intro : id === 'agent' ? 'You cannot run from him. Dodge the whole routine, then hit him in the loophole.' : id === 'tree' ? 'You felled one tree too many. Dodge until his branches get stuck, then hit him. Never let him have the sunbeam.' : 'Dodge his fairies and hit them when they land. Then his throne folds.', 'fail');
    if (again) say('again', 4); else line(B, T[id].LINES.hello[0], 4); if (T[id].LINES.hello[1] && !again) B.next = [T[id].LINES.hello[1], 6];
    if (B.ph && !again) phaseSet();
    if (B.talks && !again) lecture(T[id].LINES.hello[0]);
    G.dirty(); return B;
  }
  // ------------------------------------------------------------------ before the fight it tells you what it thinks of you (2027-01-02, the user: "have them not
  // attack for a bit. Maybe they can criticise the character for a bit and act antagonistic before attacking"). Words: D.SPOT.SCOLD. intro p 3: it stands
  // there, turns this way and that, points at you, and does nothing else. A hit of yours cuts it short
  const TS = D.SPOT, lasts = t => { const c = G.cine && G.cine.clip && G.cine.clip(B.voice, t, ''); return Math.max(c ? c.dur + 0.5 : 0, clamp(1.4 + t.length * 0.055, 2.4, 7)); };
  function lecture(said) {
    const l = (TS.SCOLD[B.id] || []).slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    if (B.next) { l.unshift(B.next[0]); B.next = null; } l.length = Math.min(l.length, TS.lines);
    B.intro = { p: 3, t: 0, all: 0, l, left: said ? lasts(said) : 0.3 }; B.point = false;
  }
  function begins(rude) {   // enough talk
    B.intro = null; B.point = false; B.t0 = G.rt.t; B.wait = Math.max(0.4, TS.after); pop(B.x, gy(B.x, B.z) + (B.up || 0) + B.h + 1, B.z, rude ? pick(TS.RUDE) : TS.GO, '#ff5c5c', 1.7); synth().chirp(120, 380, 0.35, 'sawtooth', 0.05);
  }
  function lecturing(dt) {
    const I = B.intro, d = dist(B, P()); I.t += dt; I.all += dt; I.left -= dt; B.point = I.t > 0.25 && I.t < 1.75;
    if ((B.shooT = (B.shooT || 0) - dt) <= 0) { B.shooT = 1; shoo(); }
    if (d > TS.gone) return begins();
    if (I.left <= 0) { if (!I.l.length) return begins(); const t = I.l.shift(); I.t = 0; I.left = lasts(t); I.now = t; if (typeof B.obj.userData.talk === 'number') B.obj.userData.talk = I.left; line(B, t, 5); }
    const p = P(), w = Math.atan2(B.x - p.x, B.z - p.z) + (B.point ? 0 : Math.sin(I.all * 0.9) * 0.6), a = w - B.obj.rotation.y; B.obj.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 5);   // so that you see it from the side too
    if (d > TS.near + B.r + 1 && !B.up) go(dt, TS.near + B.r); anim(dt, B.v || 0); B.v = 0; put();
  }
  // ------------------------------------------------------------------ the giant entrance (2027-01-01, the user: "appear at a certain location as a giant.
  // then when the person looks at it, it says, i see you and points. then shrinks and rushes towards the person"). Numbers: D.REST.giant
  const _ev = new THREE.Vector3();
  const clear = (ax, ay, az, bx, by, bz, pad) => { _ev.set(bx - ax, by - ay, bz - az); const L = _ev.length() || 1; _ev.divideScalar(L); return !W.rayCast(ax, ay, az, _ev.x, _ev.y, _ev.z, Math.max(0.6, L - (pad || 0))); };
  function stage(ahead) {   // where he stands: open ground with nothing between you; a little beside where you look, so that you have to turn to him
    const T0 = D.REST.giant, p = P(), y0 = gy(p.x, p.z) + 1.7, yaw = W.cam.yaw; let best = null, bs = -1e9;
    for (const d of T0.at) for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, x = p.x - Math.sin(yaw + a) * d, z = p.z - Math.cos(yaw + a) * d, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (!W.clearAt(x, z, 1.5)) continue; let n = 0; for (let k = 0; k < 8; k++) if (W.heightAt(x + Math.cos(k * TAU / 8) * 3.6, z + Math.sin(k * TAU / 8) * 3.6)) n++;
      const s = -n * 1.5 - Math.abs(d - T0.at[0]) * 0.1 - Math.abs(off - (ahead ? 0 : 0.95)) * (ahead ? 6 : 1.4); if (s <= bs) continue;
      const y = gy(x, z); if (!clear(p.x, y0, p.z, x, y + T0.tall * 0.45, z, 2) || !clear(p.x, y0, p.z, x, y + T0.tall * 0.8, z, 2)) continue;
      bs = s; best = { x, z };
    }
    return best;
  }
  const seen = () => { const y = gy(B.x, B.z) + D.REST.giant.tall * 0.72, q = W.project(B.x, y, B.z), c = W.camera.position; return !q.behind && q.x > q.w * 0.06 && q.x < q.w * 0.94 && q.y > -q.h * 0.1 && q.y < q.h * 0.9 && clear(c.x, c.y, c.z, B.x, y, B.z, 2.5); };
  const grand = (k, pull) => { const s = B.obj.scale, w = k * (1 - pull * 0.2); s.x *= w; s.z *= w; s.y *= k * (1 + pull * 0.22); };   // on top of what anim() set; pull = stretched
  const eye = document.createElement('div'); eye.className = 'cft-blip mega'; eye.hidden = true; eye.setAttribute('aria-hidden', 'true'); eye.innerHTML = '<i class="cft-blip-arrow"></i><b>👀</b><small></small>';
  function pointer() {   // on the edge of the screen: somebody large is over there
    const on = !!B && !!B.intro && B.intro.p === 0 && B.intro.seen <= 0; if (!eye.isConnected) { const box = U.canvas.parentElement.querySelector('[data-blips]'); if (!box) return; box.appendChild(eye); } if (eye.hidden === on) eye.hidden = !on; if (!on) return;
    const q = W.project(B.x, gy(B.x, B.z) + 8, B.z), e = 44, cx = q.w / 2, cy = q.h / 2; let x = q.x, y = q.behind ? q.h + 200 : q.y; const out = q.behind || x < e || x > q.w - e || y < 110 || y > q.h - 165;
    if (out) { const dx = x - cx, dy = y - cy, k = Math.min((cx - e) / Math.max(1e-3, Math.abs(dx)), (dy < 0 ? cy - 110 : q.h - 165 - cy) / Math.max(1e-3, Math.abs(dy))); x = cx + dx * k; y = cy + dy * k; eye.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); }
    eye.classList.toggle('off', out); eye.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'; const m = Math.round(dist(B, P())) + ' m'; if (eye.children[2].textContent !== m) eye.children[2].textContent = m;
  }
  const jab = () => Math.sin(Math.min(1, (B.intro ? B.intro.t : 0) % 0.75 / 0.3) * Math.PI);   // you! you! you!
  function intro(dt) {
    if (B.intro.p === 3) return lecturing(dt);
    const I = B.intro, T0 = D.REST.giant, p = P(), y = gy(B.x, B.z); I.t += dt; B.point = I.p === 1;
    if (I.p < 2) { look(I.p ? 9 : 5, dt); anim(dt, 0); grand(I.k * Math.min(1, 0.3 + (I.grow = (I.grow || 0) + dt * 1.6)), 0); put(); }
    if (I.p === 0) {
      if ((I.stomp -= dt) <= 0) { I.stomp = 2.3; for (let i = 0; i < 6; i++) { const a = i * TAU / 6; W.burst(B.x + Math.cos(a) * 3, y + 0.4, B.z + Math.sin(a) * 3, '💨', 1, { spread: 1.5, up: 1.5, size: 1.3, life: 0.8 }); } const v = clamp(1.2 - dist(B, p) / 90, 0.3, 1); synth().noise(0.5, 0.16 * v, 85, 0.7); synth().chirp(62, 34, 0.5, 'sine', 0.16 * v); }
      const d = dist(B, p); if (d > T0.far || I.t > T0.lost) { const q = I.moved > 1 ? null : stage(true); if (q) { I.moved = (I.moved || 0) + 1; W.burst(B.x, y + 5, B.z, '💨', 8, { spread: 5, up: 3, size: 1.6 }); B.x = q.x; B.z = q.z; I.t = I.grow = 0; I.stomp = 0.2; look(1e3, 1); return; } I.seen = 1; }
      I.seen = d < 12 || seen() ? I.seen + dt : Math.max(0, I.seen - dt);
      if (I.seen > 0.35) { I.p = 1; I.t = 0; line(B, D.REST.see, 5); { const q = 0.45; pop(B.x + (p.x - B.x) * q, gy(p.x, p.z) + 4.6, B.z + (p.z - B.z) * q, 'I SEE YOU!', '#ff5c5c', 2.6); } synth().chirp(90, 320, 0.5, 'sawtooth', 0.05); }
    } else if (I.p === 1) {
      if (I.t > T0.point) { const q = B.id === 'agent' || (B.R && B.R.chase) ? front(6) : arena(); I.p = 2; I.t = 0; I.from = { x: B.x, z: B.z }; I.to = q; W.burst(B.x, y + 2, B.z, '💨', 14, { spread: 7, up: 4, size: 1.8 }); synth().chirp(160, 900, T0.rush, 'sawtooth', 0.045); synth().noise(T0.rush, 0.09, 700, 0.5); }
    } else {
      const k = Math.min(1, I.t / T0.rush), e = k * k * (3 - 2 * k); B.x = I.from.x + (I.to.x - I.from.x) * e; B.z = I.from.z + (I.to.z - I.from.z) * e; look(20, dt); anim(dt, 12); grand(I.k + (1 - I.k) * Math.min(1, e * 1.1), Math.sin(Math.PI * k)); put();
      if ((I.puff = (I.puff || 0) - dt) <= 0) { I.puff = 0.07; W.burst(B.x, gy(B.x, B.z) + 0.5, B.z, '💨', 2, { spread: 2, up: 2, size: 1.2, life: 0.6 }); }
      if (k >= 1) { B.intro = null; B.hid = B.point = false; B.x = I.to.x; B.z = I.to.z; B.t0 = G.rt.t; anim(dt, 0); put(); enters(false); }
    }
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
  function look(k, dt) { if (B.R && B.R.frozen && B.seen && !B.act) return; const p = P(), w = Math.atan2(B.x - p.x, B.z - p.z), d = Math.atan2(Math.sin(w - B.obj.rotation.y), Math.cos(w - B.obj.rotation.y)); B.obj.rotation.y += d * Math.min(1, dt * k); }
  // ordinary figments want nothing to do with it
  function shoo() { for (const m of F.monsters.slice()) if (!m.guard && !m.outpost && !m.introFoe && !m.event && !m.def.boss && dist(m, P()) < 45) F.shoo(m); }

  // ---- one attack: act = {T, tl: [shapes], upd(k, dt), fire()}; the shapes follow you, then lock
  const tele = o => { const q = M.tele(o); B.tl.push(q); return q; };
  const wipe = () => { for (const q of B.tl) M.drop(q); B.tl.length = 0; };
  const quick = () => 1 - B.ph * 0.09;
  function land(o) {   // the shapes go off: were you in one?
    const p = P(); let hit = false, near = false;
    for (const q of B.tl) { if (G.moves.inside(q, p.x, p.z, 0.1)) hit = true; near = near || q.near; }
    B.atk = B.R && B.R.atk ? B.R.atk(B) : F.maxHp() * T[B.id].atk; if (o.gap != null && !hit) near = true; const r = M.land(B, hit, Object.assign({ src: { x: p.x, z: p.z }, from: B, mul: 1, push: 5 }, o));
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
        fire() { land({ hue: 'hit', push: 7 }); for (const q of qs) { const o = K.shape('percytape', m => { m.box(1.5, 0.06, 24, 0xe11d2e, 0, 0.5, -12); for (let i = 0; i < 12; i++) m.box(1.0, 0.07, 0.35, 0xffffff, 0, 0.505, -1 - i * 2); }); o.position.set(q.x, gy(q.x, q.z), q.z); o.rotation.y = q.yaw; o.scale.z = 0.05; thing(o, 0.6, (e, k) => { e.o.scale.z = Math.min(1, k * 5); e.o.scale.x = k > 0.7 ? Math.max(0.05, (1 - k) * 3.3) : 1; }); } synth().noise(0.4, 0.07, 700, 0.5); } };
    },
    fine() {   // the fine print: do not move while he reads
      const p = P(), q = tele({ shape: 'circle', hue: 'still', x: p.x, z: p.z, r: 5.5 }), T0 = 0.95; let at = null, bad = false;
      const g = K.shape('percylens', m => { m.add(new THREE.TorusGeometry(0.8, 0.1, 10, 26).toNonIndexed(), 0xffc21f, 0, 0, 0); m.add(GEO.CYL, 0x7a4a24, 0, -1.25, 0, 0, 0, 0, 0.16, 0.95, 0.16); }); thing(g, 2.6, e => { const p2 = P(); e.o.position.set(p2.x, p2.y + 3.4, p2.z); e.o.rotation.y = Math.atan2(B.x - p2.x, B.z - p2.z); });
      return { T: 2.35, hold: 1, upd(k) { const s = k * 2.35, p2 = P(); if (s < T0) { follow(q, p2.x, p2.z); q.k = s / T0 * 0.75; return; } if (!at) { at = { x: p2.x, z: p2.z }; pop(p2.x, p2.y + 2.6, p2.z, 'FREEZE!', '#ffd21f', 1.3); sfx('tick'); } q.k = 1; if (!bad && s > T0 + 0.25 && dist(at, p2) > 0.5) { bad = true; } },
        fire() { if (bad) { B.tl.length && follow(q, P().x, P().z); land({ hue: 'hit', push: 3 }); pop(P().x, P().y + 2.7, P().z, 'YOU MOVED!', '#ff3b30', 1.2); } else { M.dodged('still', B, B.w0); B.dodges = (B.dodges || 0) + 1; } } };
    },
    sweep() {   // the briefcase, or the royal stick, at head height: roll under it
      const q = tele({ shape: 'cone', hue: 'roll', x: B.x, z: B.z, yaw: B.obj.rotation.y, r: B.id === 'tree' ? 9 : 8, arc: 220 });
      return { T: 1.15 * quick(), come: B.id === 'tree' ? 5 : 4, upd(k) { if (k < 0.7) { q.x = B.x; q.z = B.z; q.yaw = B.obj.rotation.y; M.lay(q); } else B.obj.rotation.y = q.yaw + (k - 0.7) * 2; }, fire() { land({ hue: 'roll', mul: 1.1, push: 9 }); B.spin = 0.45; sfx('whoosh'); W.burst(B.x, gy(B.x, B.z) + 1.5, B.z, B.id === 'agent' ? '💼' : B.id === 'tree' ? '🍂' : '✨', 6, { spread: 6, up: 1 }); } };
    },
    ring() {   // the file closes: run out through it
      const p = P(), q = tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: 6 }), at = { x: p.x, z: p.z };
      return { T: 1.35 * quick(), upd(k) { q.r = 6; if (k < 0.15) follow(q, P().x, P().z), at.x = P().x, at.z = P().z; }, fire() { land({ hue: 'hit', mul: 1.15 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = K.shape('percyfile', m => { m.box(1.5, 2.1, 0.12, 0xe9d8a6, 0, 1.05, 0); m.box(0.6, 0.2, 0.13, 0xc9b37a, -0.4, 2.15, 0); m.box(1.0, 0.06, 0.13, 0x8a7a50, 0, 1.5, -0.02); m.box(1.0, 0.06, 0.13, 0x8a7a50, 0, 1.2, -0.02); }); o.rotation.y = -a + Math.PI / 2; const y = gy(at.x, at.z); thing(o, 0.7, (e, k) => { const r = 6 * (1 - Math.min(1, k * 2.2)) + 0.5; e.o.position.set(at.x + Math.cos(a) * r, y + (k > 0.5 ? (k - 0.5) * -5 : 0), at.z + Math.sin(a) * r); }); } sfx('thump'); W.shakeAt(at.x, at.z, 0.35, 20); } };
    },
    // ---- Barkimedes
    slam() {   // an arm comes down along a lane; from autumn on both do, one after the other's side
      const two = B.ph > 0, s0 = B.i % 2 ? 1 : -1, p = P(), yaw = Math.atan2(B.x - p.x, B.z - p.z), qs = (two ? [-0.3, 0.3] : [0]).map(d => lane(B.x, B.z, yaw + d, 15, 2.7));
      return { T: 1.25 * quick(), arm: two ? 0 : s0, upd(k) { if (k < 0.62) { const l = lead(), y = Math.atan2(B.x - l.x, B.z - l.z); qs.forEach((q, i) => { q.x = B.x; q.z = B.z; q.yaw = y + (two ? (i ? 0.3 : -0.3) : 0); M.lay(q); }); B.obj.rotation.y = y; } B.lift = [two || s0 < 0 ? Math.min(1, k * 1.4) : 0, two || s0 > 0 ? Math.min(1, k * 1.4) : 0]; },
        fire() { land({ hue: 'hit', push: 7 }); B.lift = null; B.slam = 0.5; for (const q of qs) { const o = K.shape('oakslam', m => { m.add(new THREE.CylinderGeometry(0.16, 0.55, 14, 8).toNonIndexed(), 0x6b4a30, 0, 0.5, -7, -Math.PI / 2); for (let i = 0; i < 9; i++) { m.add(GEO.CONE, 0x4a3220, (i % 2 ? 1 : -1) * 0.55, 0.6, -2.5 - i * 1.25, 0, 0, (i % 2 ? -1 : 1) * 1.1, 0.2, 1.2, 0.2); m.add(GEO.SPHERE, i % 2 ? 0x5fa546 : 0x8a6a2a, (i % 2 ? 1 : -1) * 0.95, 0.85, -2.5 - i * 1.25, 0, i, 0, 0.7, 0.4, 0.6); } }); o.position.set(q.x, gy(q.x, q.z), q.z); o.rotation.y = q.yaw; o.rotation.x = 0; thing(o, 0.75, (e, k) => { e.o.scale.z = k > 0.6 ? Math.max(0.05, (1 - k) * 2.5) : 1; }); for (let j = 4; j < 15; j += 4) W.burst(q.x - Math.sin(q.yaw) * j, gy(q.x, q.z) + 0.4, q.z - Math.cos(q.yaw) * j, '🍂', 2, { spread: 2, up: 3 }); } W.shakeAt(P().x, P().z, 0.45, 26); sfx('boom'); } };
    },
    roots() {   // roots burst up where you stand and where you were going, one after the other in a line
      const p = P(), v = W.player.vel, m = Math.hypot(v.x, v.z), a = m > 1 ? Math.atan2(v.x, v.z) : rnd(0, TAU), n = 3 + B.ph, qs = []; for (let i = 0; i < n; i++) qs.push(tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 2 }));
      const set = l => qs.forEach((q, i) => { const s = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 3.5; follow(q, l.x + Math.sin(a) * s, l.z + Math.cos(a) * s); }); let c = 0;
      return { T: 1.2 * quick(), upd(k, dt) { if (k < 0.6) set(lead()); if ((c -= dt) <= 0) { c = 0.12; const q = pick(qs); W.burst(q.x, gy(q.x, q.z) + 0.1, q.z, '🪨', 1, { spread: 1.5, up: 2, size: 0.22, life: 0.5 }); } },
        fire() { land({ hue: 'hit', push: 5 }); for (const q of qs) spikes(q.x, q.z, 1.2, 5, 0.9); synth().noise(0.35, 0.12, 180, 0.6); W.shakeAt(p.x, p.z, 0.3, 20); } };
    },
    acorns() {   // acorns as big as you: one for where you are, the rest around
      const p = P(), n = 5 + B.ph * 2, qs = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0, 0.8), d = i ? rnd(3.8, 9) : 0; qs.push(tele({ shape: 'circle', hue: 'hit', x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r: i ? 1.8 : 2.2 })); }
      const os = qs.map(() => { const o = K.shape('oakacorn', m => { m.add(GEO.SPHERE, 0xb5793f, 0, 0.75, 0, 0, 0, 0, 1.1, 1.5, 1.1); m.add(GEO.CONE, 0x8a5a2b, 0, 0.08, 0, Math.PI, 0, 0, 0.3, 0.3, 0.3); m.add(GEO.SPHERE, 0x5a3f22, 0, 1.2, 0, 0, 0, 0, 1.3, 0.75, 1.3); m.add(GEO.CYL, 0x4a3220, 0, 1.7, 0, 0, 0, 0, 0.14, 0.4, 0.14); }); o.visible = false; thing(o, 99); return B.things[B.things.length - 1]; });
      return { T: 1.35 * quick(), upd(k) { if (k < 0.6) { const l = lead(); follow(qs[0], l.x, l.z); } os.forEach((e, i) => { const q = qs[i], s = clamp((k - 0.4) / 0.6, 0, 1); e.o.visible = s > 0; e.o.position.set(q.x, gy(q.x, q.z) + (1 - s * s) * 14, q.z); }); },
        fire() { land({ hue: 'hit', mul: 0.85, push: 3 }); os.forEach((e, i) => { const q = qs[i], y = gy(q.x, q.z), r = rnd(0, TAU); e.o.position.set(q.x, y, q.z); e.t = 0; e.secs = 0.7; e.tick = (b, k) => { b.o.position.set(q.x + Math.cos(r) * k * 2, y + Math.abs(Math.sin(k * 7)) * (1 - k) * 1.2, q.z + Math.sin(r) * k * 2); b.o.rotation.z = k * 3; b.o.scale.setScalar(k > 0.7 ? Math.max(0.05, (1 - k) * 3.3) : 1); }; W.burst(q.x, y + 0.4, q.z, '🌰', 2, { spread: 3, up: 3 }); }); sfx('thump'); [0, 90, 170].forEach(ms => setTimeout(() => { if (alive) synth().chirp(320, 180, 0.09, 'sine', 0.06); }, ms)); } };
    },
    cage() {   // a ring of roots closes: run out through it
      const p = P(), q = tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: 6 });
      return { T: 1.35 * quick(), upd(k) { q.r = 6; if (k < 0.15) follow(q, P().x, P().z); }, fire() { land({ hue: 'hit', mul: 1.15 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; spikes(q.x + Math.cos(a) * 4.6, q.z + Math.sin(a) * 4.6, 1.7, 1, 1, a); } spikes(q.x, q.z, 1.2, 4, 0.9); sfx('thump'); W.shakeAt(q.x, q.z, 0.4, 20); } };
    },
    squirrels() {   // rows of squirrels with one gap: stand in the gap
      const p = P(), a = rnd(0, TAU), L0 = 26, w = 2.7, n = 5, gap = Math.floor(rnd(0, n)), ux = -Math.sin(a), uz = -Math.cos(a), qs = [];
      for (let i = 0; i < n; i++) if (i !== gap) { const o = (i - (n - 1) / 2) * w; qs.push(lane(p.x - ux * L0 / 2 - uz * o, p.z - uz * L0 / 2 + ux * o, a, L0, w - 0.25)); }
      return { T: 1.75 * quick(), upd() {}, fire() { land({ hue: 'hit', push: 8, from: { x: p.x - ux * 9, z: p.z - uz * 9 } }); for (const q of qs) for (let j = 0; j < (LOW ? 2 : 4); j++) { const o = K.shape('oaksquirrel', m => { const c = 0xb5632a, l = 0xf0d2a4; m.add(GEO.SPHERE, c, 0, 0.42, 0.05, -0.5, 0, 0, 0.42, 0.46, 0.7); m.add(GEO.SPHERE, l, 0, 0.36, -0.16, 0, 0, 0, 0.28, 0.34, 0.3); m.add(GEO.SPHERE, c, 0, 0.78, -0.3, 0, 0, 0, 0.38, 0.36, 0.42); m.add(GEO.SPHERE, 0x1f1a14, 0, 0.74, -0.52, 0, 0, 0, 0.07, 0.06, 0.05); for (const s of [-1, 1]) { m.add(GEO.CONE, c, s * 0.12, 1.02, -0.26, 0, 0, 0, 0.12, 0.2, 0.09); m.add(GEO.SPHERE, 0x1f1a14, s * 0.12, 0.83, -0.46, 0, 0, 0, 0.08, 0.1, 0.06); m.box(0.09, 0.3, 0.1, c, s * 0.14, 0.12, -0.1); } m.add(GEO.SPHERE, 0xd98a4a, 0, 0.75, 0.55, 0.5, 0, 0, 0.36, 1.0, 0.42); m.add(GEO.SPHERE, 0xd98a4a, 0, 1.2, 0.72, 0, 0, 0, 0.34, 0.4, 0.36); m.add(GEO.CYL, 0x8b939f, 0, 0.98, -0.3, 0, 0, 0, 0.36, 0.12, 0.38); }); o.rotation.y = a; thing(o, 1.15, (e, k) => { const s = k * (L0 + 6) - j * 1.7; e.o.visible = s > 0 && s < L0; const x = q.x + ux * s, z = q.z + uz * s; e.o.position.set(x, gy(x, z) + Math.abs(Math.sin(k * 20 + j)) * 0.55, z); e.o.rotation.x = Math.cos(k * 20 + j) * 0.35; }); } synth().chirp(2200, 3000, 0.12, 'sine', 0.06); setTimeout(() => { if (alive) synth().chirp(2500, 3300, 0.12, 'sine', 0.06); }, 130); } };
    },
    sun() {   // a sunbeam: whoever stands in it when it closes gets it. He heals, or you do
      const p = P(); let at = null; for (let i = 0; i < 30 && !at; i++) { const a = rnd(0, TAU), r = rnd(6, 9), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (W.clearAt(x, z, 0.8) && !F.walled({ x, z }) && Math.hypot(x - B.x, z - B.z) > 3.5) at = { x, z }; } at = at || { x: p.x, z: p.z };
      const R = B.t.light, o = new THREE.Group(), beam = new THREE.Mesh(SUNG, SUNM), ring = new THREE.Mesh(RINGG, RINGM); beam.scale.set(R, 26, R); beam.position.y = 13; ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; o.add(beam, ring); o.position.set(at.x, gy(at.x, at.z), at.z); thing(o, 99); const rec = B.things[B.things.length - 1], IN = () => Math.hypot(P().x - at.x, P().z - at.z) < R + 0.2; let sp = 0;
      pop(at.x, o.position.y + 3, at.z, 'GET IN THE LIGHT!', '#ffd21f', 1.5); synth().chirp(700, 1500, 0.5, 'sine', 0.06); if (G.camp) B.beam = at;
      return { T: 2.8, hold: 1, at, upd(k, dt) { const s = R * (1.02 - k * 0.0); ring.scale.setScalar(s * (IN() ? 1.06 + Math.sin(k * 60) * 0.03 : 1)); RINGM.color.setHex(IN() ? 0x7dff6a : 0xffd21f); if ((sp -= dt) <= 0) { sp = 0.12; const a = rnd(0, TAU); W.burst(at.x + Math.cos(a) * R * 0.7, o.position.y + rnd(0.5, 4), at.z + Math.sin(a) * R * 0.7, '✨', 1, { spread: 0.3, up: 1.5, size: 0.3 }); } },
        fire() { B.beam = null; rec.t = 0; rec.secs = 0.4; if (IN()) { F.heal(F.maxHp() * 0.2); M.dodged('sun', B, B.w0); B.dodges = (B.dodges || 0) + 1; pop(P().x, P().y + 2.6, P().z, 'SUNLIGHT! +❤️', '#7dff6a', 1.4); W.burst(P().x, P().y + 1.4, P().z, '🌞', 6, { spread: 2.5, up: 4 }); } else { const top = 100 - B.ph * 33.4; B.hp = Math.min(top, B.hp + B.t.heal); B.caught++; pop(B.x, gy(B.x, B.z) + 6, B.z, 'HE DRANK IT!', '#ffd21f', 1.5); W.burst(B.x, gy(B.x, B.z) + 5, B.z, '🌞', 8, { spread: 3, up: 3 }); G.sfx.fail(); } } };
    },
    // ---- Gnorbert
    dust() {   // pixie dust: one patch where you are, the others where you might go
      const p = P(), n = 4 + B.ph * 2, qs = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + rnd(0, 0.8), d = i ? rnd(3.6, 8.5) : 0; qs.push(tele({ shape: 'circle', hue: 'hit', x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, r: i ? 2.1 : 2.5 })); } let sp = 0;
      return { T: 1.25 * quick(), upd(k, dt) { if (k < 0.6) { const l = lead(); follow(qs[0], l.x, l.z); } if ((sp -= dt) <= 0) { sp = 0.09; const q = pick(qs); W.burst(q.x, gy(q.x, q.z) + 4 * (1 - k) + 0.4, q.z, pick(['✨', '🌟', '💫']), 1, { spread: 1.5, up: -1, size: 0.45, life: 0.5 }); } },
        fire() { land({ hue: 'hit', mul: 0.8, push: 2 }); for (const q of qs) W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, pick(['✨', '🌸', '💖']), LOW ? 3 : 6, { spread: q.r * 1.6, up: 3.5, size: 0.5 }); synth().chirp(1400, 2600, 0.25, 'sine', 0.06); } };
    },
    dive() {   // a fairy dives along a lane and lands at its end, dizzy: that is when you hit her
      const f = B.fairies.filter(e => !e.out && !(e.down > 0))[0]; if (!f) return ACT.dust();
      const q = lane(f.o.position.x, f.o.position.z, 0, 15, 2.1), x0 = f.o.position.x, z0 = f.o.position.z, y0 = f.o.position.y; f.busy = true;
      const aim = () => { const l = lead(); q.x = f.o.position.x; q.z = f.o.position.z; q.yaw = Math.atan2(q.x - l.x, q.z - l.z); q.len = clamp(Math.hypot(q.x - l.x, q.z - l.z) + 3.5, 8, 22); M.lay(q, true); };
      aim(); return { T: 1.15 * quick(), upd(k) { if (k < 0.65) aim(); f.o.position.y = y0 + Math.sin(k * 6) * 0.3; f.o.rotation.y = q.yaw; f.o.rotation.x = -k * 0.8; if (Math.random() < 0.4) W.burst(f.o.position.x, f.o.position.y, f.o.position.z, '✨', 1, { spread: 0.8, up: 0.5, size: 0.35 }); },
        fire() { land({ hue: 'hit', push: 8, from: { x: x0, z: z0 } }); let l = q.len - 1.6; while (l > 3 && W.heightAt(q.x - Math.sin(q.yaw) * l, q.z - Math.cos(q.yaw) * l)) l -= 0.8; f.fly = { x0, y0, z0, x1: q.x - Math.sin(q.yaw) * l, z1: q.z - Math.cos(q.yaw) * l, t: 0 }; synth().chirp(2600, 700, 0.35, 'sine', 0.06); } };
    },
    march() {   // lanes of gnomes with one gap: stand in the gap (you are tiny: they are as tall as you)
      const p = P(), a = rnd(0, TAU), L0 = 26, w = 2.6, n = 5, gap = Math.floor(rnd(0, n)), ux = -Math.sin(a), uz = -Math.cos(a), qs = [], ls = [];
      for (let i = 0; i < n; i++) if (i !== gap) { const o = (i - (n - 1) / 2) * w; ls.push(o); qs.push(lane(p.x - ux * L0 / 2 - uz * o, p.z - uz * L0 / 2 + ux * o, a, L0, w - 0.25)); }
      return { T: 1.75 * quick(), upd() {}, fire() { land({ hue: 'hit', push: 8, from: { x: p.x - ux * 9, z: p.z - uz * 9 } }); qs.forEach((q, i) => { for (let j = 0; j < (LOW ? 2 : 4); j++) { const o = gnome(i + j, 1); o.rotation.y = a; thing(o, 1.15, (e, k) => { const s = k * (L0 + 6) - j * 1.7; e.o.visible = s > 0 && s < L0; const x = q.x + ux * s, z = q.z + uz * s; e.o.position.set(x, gy(x, z) + Math.abs(Math.sin(k * 26 + j)) * 0.3, z); e.o.rotation.z = Math.sin(k * 26 + j) * 0.16; }); } }); for (let i = 0; i < 6; i++) setTimeout(() => { if (alive) synth().chirp(i % 2 ? 150 : 190, 80, 0.09, 'sine', 0.09); }, i * 105)   /* little boots, left right left right */; } };
    },
    hop() {   // he jumps at you: out of the circle, then over the wave
      const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 3.3 }), x0 = B.x, z0 = B.z;
      return { T: 1.35 * quick(), upd(k) { if (k < 0.6) { const l = lead(); follow(q, l.x, l.z); } const s = clamp((k - 0.25) / 0.75, 0, 1); B.x = x0 + (q.x - x0) * s; B.z = z0 + (q.z - z0) * s; B.up = Math.sin(s * Math.PI) * 7; },
        fire() { B.up = 0; B.x = q.x; B.z = q.z; land({ hue: 'hit', mul: 1.1, push: 7 }); M.wave(B, { mul: 0.8, v: 9, R: 15 }, q.x, q.z); W.shakeAt(q.x, q.z, 0.6, 30); sfx('boom'); W.burst(q.x, gy(q.x, q.z) + 0.4, q.z, '🍄', 8, { spread: 5, up: 6 }); } };
    },
  };

  const SUNG = (W.keepGeo || (g => g))(new THREE.CylinderGeometry(0.8, 1, 1, 24, 1, true)), RINGG = (W.keepGeo || (g => g))(new THREE.RingGeometry(0.86, 1, 40)), RINGM = new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, fog: false });
  function spikes(x, z, h, n, secs, lean) {   // roots out of the ground
    const o = K.shape('oakroot' + n, m => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = n > 1 ? 0.35 + (i % 3) * 0.4 : 0; m.add(GEO.CONE, i % 2 ? 0x6b4a30 : 0x4a3220, Math.cos(a) * r, 0.7, Math.sin(a) * r, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4, 0.55, 1.9 - (i % 3) * 0.35, 0.55); } }); o.rotation.y = lean == null ? rnd(0, TAU) : -lean; const y = gy(x, z); o.position.set(x, y - 2, z);
    thing(o, secs || 0.9, (e, k) => { const up = k < 0.12 ? k / 0.12 : k > 0.65 ? Math.max(0, 1 - (k - 0.65) / 0.35) : 1; e.o.position.y = y - 2 * h * (1 - up); e.o.scale.set(h, h, h); }); W.burst(x, y + 0.3, z, '🪨', 3, { spread: 2.5, up: 4, size: 0.35 });
  }
  // ------------------------------------------------------------------ Gnorbert's garden
  function grow() {   // a ring of mushrooms, his throne, three fairies
    const R0 = B.t.ring; B.c = { x: B.x, z: B.z };
    const n = 13; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = [1, 0.8, 0.62, 0.45].find(q => !W.heightAt(B.c.x + Math.cos(a) * R0 * q, B.c.z + Math.sin(a) * R0 * q)); if (!k) continue; const x = B.c.x + Math.cos(a) * R0 * k, z = B.c.z + Math.sin(a) * R0 * k;   /* a house in the way: it grows nearer */ const o = W.decorMesh('mushroom', HUES[0][i % 3]); o.position.set(x, gy(x, z), z); o.rotation.y = a; o.scale.setScalar(0.01); W.scene.add(o); B.pads.push({ o, x, z, s: 0.01, to: 1 + (i % 3) * 0.25, ring: 1 }); }
    const th = W.decorMesh('mushroom', 0xffc21f); th.position.set(B.x, gy(B.x, B.z), B.z); W.scene.add(th); B.throne = th; B.up = B.ph ? 0 : 2.05; th.visible = !B.ph; put();
    if (!B.ph) fairies(3);
  }
  const HUES = [[0xe8453c, 0xff8a3d, 0xff5c8a], [0x9b5cf6, 0x38bdf8, 0x6b4eff], [0x35e06a, 0xffc21f, 0xff5c8a]];
  function fairies(n) { for (const f of B.fairies) W.removeObj(f.o); B.fairies = []; for (let i = 0; i < n; i++) { const o = fairy(i % 3); W.scene.add(o); B.fairies.push({ o, a: i / n * TAU, down: 0 }); } }
  function garden(dt) {
    for (const q of B.pads) {
      if (Math.abs(q.s - q.to) > 0.01) { q.s += (q.to - q.s) * Math.min(1, dt * 3); }
      q.sq = Math.max(0, (q.sq || 0) - dt * 3); q.o.scale.set(q.s * (1 + q.sq * 0.25), q.s * (1 - q.sq * 0.45), q.s * (1 + q.sq * 0.25));
      const p = P(); if (B.ph === 2 && q.pad && Math.hypot(p.x - q.x, p.z - q.z) < 1.5 && W.player.grounded && !(q.sq > 0.3)) { q.sq = 1; W.player.vy = 12.5; W.player.grounded = false; pop(q.x, gy(q.x, q.z) + 2.4, q.z, 'BOING!', '#35e06a', 1.2); synth().chirp(300, 900, 0.22, 'sine', 0.06); }
    }
    for (const f of B.fairies) {
      if (f.out) continue; const o = f.o, w = Math.sin(G.rt.t * 34) * 0.7; o.userData.w[0].rotation.y = -w; o.userData.w[1].rotation.y = w;
      if (f.fly) { const e = f.fly; e.t += dt; const k = Math.min(1, e.t / 0.42), y1 = gy(e.x1, e.z1) + 0.15; o.position.set(e.x0 + (e.x1 - e.x0) * k, e.y0 + (y1 + 0.5 - e.y0) * Math.min(1, k * 1.6), e.z0 + (e.z1 - e.z0) * k); if (k >= 1) { f.fly = null; f.busy = false; f.down = 5.5; o.position.y = y1; o.rotation.x = -1.2; W.burst(e.x1, y1 + 1, e.z1, '💫', 5, { spread: 1, up: 2 }); pop(e.x1, y1 + 1.9, e.z1, 'HIT HER!', '#ffc21f', 1); } continue; }
      if (f.down > 0) { f.down -= dt; o.rotation.z = Math.sin(G.rt.t * 9) * 0.2; if (Math.random() < dt * 4) W.burst(o.position.x, o.position.y + 0.9, o.position.z, '💫', 1, { spread: 0.5, up: 1, size: 0.4 }); if (f.down <= 0) { o.rotation.set(0, 0, 0); } continue; }
      if (f.busy) continue; f.a += dt * 0.9; const tx = B.x + Math.cos(f.a) * 3.4, tz = B.z + Math.sin(f.a) * 3.4, k = Math.min(1, dt * 3); o.position.x += (tx - o.position.x) * k; o.position.z += (tz - o.position.z) * k; o.position.y += (gy(B.x, B.z) + 3.6 + Math.sin(f.a * 3) * 0.4 - o.position.y) * k; o.rotation.y = -f.a;
      if (!f.up) { f.up = 1; o.position.set(tx, gy(tx, tz) + 3.6, tz); }
    }
  }
  function hitFairy(f) { f.out = true; const o = f.o.position; W.burst(o.x, o.y + 0.6, o.z, '✨', 14, { spread: 3, up: 4 }); pop(o.x, o.y + 1.8, o.z, pick(['POOF!', 'RUDE!', 'MY HAIR!']), '#ff8fd0', 1.3); W.removeObj(f.o); G.sfx.bonk(); synth().chirp(1800, 500, 0.3, 'sine', 0.06); W.shake(0.15); if (B.fairies.every(e => e.out)) { B.act = null; wipe(); G.moves.clearOf(B); fold(); } return true; }
  function fold() { if (B.throne && B.throne.visible) { B.throne.visible = false; W.burst(B.x, gy(B.x, B.z) + 1.5, B.z, '🍄', 12, { spread: 4, up: 5 }); sfx('thump'); } B.up = 0; openUp(); }
  // the world by phase: 1 his throne · 2 you are tiny, the mushrooms are houses · 3 everything bounces
  function phaseSet() {
    if (B.R) { if (B.R.phase) B.R.phase(B); return; }
    if (B.id === 'tree') { season(B.ph); W.burst(B.x, gy(B.x, B.z) + 5, B.z, B.ph === 1 ? '🍂' : '❄️', 26, { spread: 9, up: 3, grav: 2, life: 2.6 }); return; }
    if (B.id !== 'king') return;
    const tiny = B.ph === 1; B.throne.visible = false; B.up = 0; for (const f of B.fairies) if (!f.out) { f.out = true; W.removeObj(f.o); }
    B.pads.forEach((q, i) => { if (q.ring) { q.to = tiny ? 2.6 + (i % 3) * 0.5 : 1.3; const m = q.o.children[0]; if (m && m.material) m.material.color.setHex(HUES[B.ph][i % 3]); } });
    B.tiny = tiny; if (tiny) { pop(P().x, P().y + 2.5, P().z, 'SHRINK!', '#c78bff', 1.8); synth().chirp(1600, 300, 0.6, 'sine', 0.06); } else setSize(1);
    if (B.ph === 2) for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, r = 5 + (i % 3) * 3, x = B.c.x + Math.cos(a) * r, z = B.c.z + Math.sin(a) * r; if (!W.clearAt(x, z, 0.8)) continue; const o = W.decorMesh('mushroom', HUES[2][i % 3]); o.position.set(x, gy(x, z), z); W.scene.add(o); B.pads.push({ o, x, z, s: 0.01, to: 0.62, pad: 1 }); }
    W.burst(B.c.x, gy(B.c.x, B.c.z) + 2, B.c.z, '🍄', 16, { spread: 14, up: 6 });
  }
  let sizeK = 1; function setSize(k) { sizeK = k; W.avatar.scale.setScalar(k); W.bigK = 0; }

  // ------------------------------------------------------------------ open, hit, next phase, beaten
  // nobody is unbeatable: whoever misses his weak moment twice (R.tries) gets a shorter one for nothing (2027-01-01, the user: "make sure they do actually become vulnerable")
  function winded() { openUp(); B.open *= 0.8; pop(B.x, gy(B.x, B.z) + B.h + 2.2, B.z, B.R.winded || 'OUT OF BREATH!', '#35e06a', 1.9); }
  function openUp() { B.tries = 0;
    wipe(); B.act = null; const o = B.t.open, n = B.t.SEQ[B.ph].length; B.open = o[0] + (o[1] - o[0]) * clamp(1 - B.caught / Math.max(1, n * 0.6), 0, 1); B.got = 0; B.i = 0; B.caught = 0; B.up = 0; B.fam = 0; B.win = null; B.tg.length = 0; if (B.R && B.R.opened) B.R.opened(B);
    if (B.obj.userData.brolly) { B.obj.userData.brolly.visible = false; W.burst(B.x, gy(B.x, B.z) + 3, B.z, '☂️', 1, { spread: 1, up: 6, size: 1.2, life: 1.4 }); }
    pop(B.x, gy(B.x, B.z) + B.h + 1, B.z, 'OPEN!', '#ffc21f', 1.8); synth().chirp(500, 1500, 0.3, 'sine', 0.06); say('open', 3); W.burst(B.x, gy(B.x, B.z) + B.h, B.z, '💫', 8, { spread: 2, up: 3 });
  }
  function shut() { B.open = 0; B.wait = 0.9; if (B.R && B.R.shut) B.R.shut(B); if (B.obj.userData.brolly) B.obj.userData.brolly.visible = true; if (B.id === 'king' && !B.ph) { B.throne.visible = true; B.throne.position.set(B.x, gy(B.x, B.z), B.z); B.up = 2.05; fairies(3); } }
  function hurt(w, f, shot) {
    if (!B || B.leaving) return true; if (B.intro) { if (B.intro.p === 3 && B.intro.all > TS.deaf) begins(true); return true; } if (B.win && B.win.hit && !(B.open > 0)) { B.win.hit(w, shot); return true; } const y = gy(B.x, B.z) + (B.up || 0) + B.h * 0.75;
    if (!(B.open > 0)) { pop(B.x, y + 0.9, B.z, B.R ? pick(B.t.TONK) : B.id === 'agent' ? pick(['NOT COVERED!', 'TONK!', 'EXCLUDED!']) : B.id === 'tree' ? pick(['TOCK!', 'SOLID OAK!', 'JUST BARK!']) : pick(['TONK!', 'TOO HIGH!', 'ROYAL TONK!']), '#cfc9de', 0.9); G.sfx.bonk(); if (G.rt.t > B.hush) { B.hush = G.rt.t + 7; say('covered', 2); } return true; }
    // what counts is that you hit him, not what with: `hits` good ones a phase; quick shots count for less, crits for more
    const k = (B.R && B.R.worth ? B.R.worth(shot) : shot ? 0.45 : 1) * (/CRIT|COUNTER|KABONK/.test(w.word || '') ? 1.5 : 1) * clamp((w.stun || 0) > 1 ? 1.25 : 1, 1, 1.25), floor = 100 - (B.ph + 1) * 33.4;
    B.hp = Math.max(floor <= 1 ? 0 : floor, B.hp - 33.4 / B.t.hits * k); B.got++; B.obj.userData.hurt = 0.25; B.sq = 1;
    pop(B.x, y + 0.9, B.z, pick(B.R ? B.t.HIT : B.id === 'tree' ? ['TIMBER!', 'CHOP!', 'KAPOW!', 'SPLINTERS!', 'KNOTHOLE!'] : ['BONK!', 'CLAIM THAT!', 'SETTLED!', 'KAPOW!', 'PAID IN FULL!']), '#ff5c8a', 1.3); W.burst(B.x, y, B.z, B.R ? B.t.chip : B.id === 'agent' ? '📄' : B.id === 'tree' ? '🍃' : '⭐', 5, { spread: 3, up: 4 }); G.sfx.bonk(); W.shake(0.16); if (W.hitFlash) W.hitFlash(B.obj, 1, f || { x: 0, z: 1 });
    if (!shot) G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.06); if (G.hero) G.hero.swag(1.5); if (B.got % 3 === 1 && G.rt.t > B.hush) { B.hush = G.rt.t + 4; say('ouch', 2); }
    if (B.hp <= 0) beaten(); else if (B.hp <= floor + 0.01) next();
    return true;
  }
  function next() { B.ph++; st()[pk(B.id)] = B.ph; if (B.R && B.R.shut) B.R.shut(B); B.open = 0; B.i = 0; B.wait = 3; B.tag.visible = false; if (B.obj.userData.brolly) B.obj.userData.brolly.visible = true; line(B, LN(B).phase[B.ph - 1], 4); W.shakeAt(B.x, B.z, 0.5, 40); sfx('boom'); U.flash && U.flash(); phaseSet(); G.dirty(); }
  function beaten() {
    const id = B.id, L = G.level(), s = st(), x = B.x, z = B.z; wipe(); B.act = null; B.open = 0; B.hp = 0; B.leaving = 9; B.tag.visible = false; B.up = 0; B.tiny = false; setSize(1); s[id] = 'done'; delete s[pk(id)]; const R = B.R; B.win = null; B.tg.length = 0;
    line(B, LN(B).lost[0], 5); B.next = [LN(B).deal[0], 7.5]; G.moves.clearOf(B); W.burst(x, gy(x, z) + 2, z, '⭐', 24, { spread: 6, up: 9 }); G.rt.hitstop = 0.2; sfx('boom'); U.flash && U.flash(); U.confetti(); G.sfx.level();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, cx = x + Math.cos(a) * 3, cz = z + Math.sin(a) * 3; if (!W.heightAt(cx, cz)) G.spawnLoot(i % 4 ? 'coin' : 'cash', cx, cz, { from: B }); }
    G.addXp(250 + 40 * L, 'monster'); G.addMoney(120 + 25 * L, 'for ' + B.def.n); if (G.rpg) G.rpg.drop('boss'); api.bump(R ? R.bump || 'grudgedown' : id === 'agent' ? 'agentdown' : id === 'tree' ? 'treedown' : 'kingdown');
    if (R) { U.banner(B.t.won[0], B.t.won[1], 'done'); G.log(B.t.short + ': ' + B.t.won[1], B.t.e); if (R.won) R.won(B); }
    else if (id === 'agent') { reinforce(); U.banner('💼 Claim settled!', 'Percy calls the car makers: from today cars do not blow up any more. They bounce.', 'done'); G.log('Beat Percy Premium. Cars no longer blow up', '💼'); }
    else if (id === 'tree') { season(3); W.burst(x, gy(x, z) + 6, z, '🌸', 40, { spread: 9, up: 4, grav: 2, life: 3 }); U.banner('🌿 Photosynthesis!', 'In daylight, outside, your health comes back ' + T.sun.mul + ' times as fast.', 'done'); G.log('Barkimedes gave you photosynthesis: you heal faster in daylight', '🌿'); }
    else { U.banner('👑 The gnomes are yours!', 'Press G: they charge at the nearest figments and give everything they have.', 'done'); G.log('King Gnorbert gave you his gnomes (G)', '👑'); hud(true); }
    G.dirty(true);
  }
  function leave() { if (!B) return; const b = B; wipe(); restT = T.gap; if (b.R && b.R.leave) b.R.leave(b); G.moves.clearOf(b); setSize(1); for (const e of b.things) W.removeObj(e.o); for (const q of b.pads) W.removeObj(q.o); for (const f of b.fairies) if (!f.out) W.removeObj(f.o); if (b.throne) W.removeObj(b.throne); W.scene.remove(b.tag); W.burst(b.x, gy(b.x, b.z) + 1.2, b.z, '💨', 8, { spread: 2, up: 3 }); W.removeObj(b.obj); B = null; }

  // cars that bounce (W.toughCars, cft-world.js hitProp)
  function reinforce() { W.toughCars = true; W.onTough = e => { pop(e.x, W.groundAt(e.x, e.z) + 2.2, e.z, pick(['BOING!', 'REINFORCED!', 'BUMPER!', 'NICE TRY!']), '#38bdf8', 1.2); synth().chirp(220, 640, 0.25, 'sine', 0.06); }; }

  // ------------------------------------------------------------------ every frame of the fight
  function fight(dt) {
    const p = P(), t = B.t, d = dist(B, p);
    for (let i = B.things.length - 1; i >= 0; i--) { const e = B.things[i]; e.t += dt; if (e.tick) e.tick(e, e.t / e.secs); if (e.t >= e.secs) { W.removeObj(e.o); B.things.splice(i, 1); } }
    if (B.next && (B.next[1] -= dt) <= 0) { line(B, B.next[0], 5); B.next = null; }
    if (B.id === 'king') { garden(dt); const w = B.tiny ? 0.5 : 1; if (w !== sizeK) setSize(Math.abs(w - sizeK) < 0.02 ? w : sizeK + (w - sizeK) * Math.min(1, dt * 5)); }
    if (G.spot && !B.leaving) { const I = B.intro, k = I && I.p < 2 ? I.k : 1; if (dist(B, p) < 110 && !F.dying) G.spot.want(B, I && !I.p ? TS.wait : TS.grey, B.r * k, B.h * k); }   // the city goes grey, a light comes on under it (cft-spot.js)
    if (B.intro) return intro(dt);
    if (B.leaving) { B.leaving -= dt; look(6, dt); anim(dt, 0); put(); if (B.leaving <= 0 && !B.next) leave(); return; }
    if ((B.shooT = (B.shooT || 0) - dt) <= 0) { B.shooT = 1; shoo(); }
    if (B.R && B.R.tick) { B.R.tick(B, dt); if (!B || B.leaving) return; }
    if (B.open > 0) { B.open -= dt; B.tag.visible = true; B.tag.position.set(B.x, gy(B.x, B.z) + B.h + 1.6 + Math.sin(G.rt.t * 6) * 0.1, B.z); anim(dt, 0, true); put(); if (B.open <= 0) { B.tag.visible = false; shut(); } return; }
    B.tag.visible = false;
    // he always gets to you (Percy); Gnorbert lets you go, for now
    if (B.id === 'agent' || (B.R && B.R.chase)) {   // chase: the tax man too (cft-taxman.js)
      const up = p.y - gy(p.x, p.z); B.high = up > 3.2 ? B.high + dt : 0; const wheels = W.ride().mode !== 'foot';
      if (B.high > 2.2) { B.high = 0; const q = W.nearestWalk(p.x, p.z, 60); if (q) { W.burst(p.x, p.y + 1, p.z, '📄', 10, { spread: 3, up: 4 }); if (W.webLetGo) W.webLetGo(); p.x = q.x; p.z = q.z; p.y = gy(q.x, q.z); W.player.vel.x = W.player.vel.z = 0; W.player.vy = 0; W.player.climb = null; say('roof', 4); arrive(); } }
      else if ((d > t.far || (wheels && d < 9 && B.wait <= 0.4)) && !(B.act && d < (B.R ? 45 : 30))) { if (wheels && W.ride().mode === 'drive' || wheels) { G.offRide(); say('ride', 4); } else if (G.rt.t > (B.runSay || 0)) { B.runSay = G.rt.t + 9; say('catchup', 3); } arrive(); }
    } else { const fd = B.R && !B.R.arena ? Math.min(dist(B.c, p), dist(B, p)) : dist(B.c, p); B.far = fd > t.far ? B.far + dt : 0; if (B.far > 5 || (B.far && fd > 120)) { say('flee', 4); if (B.R) later[B.id] = G.rt.t + t.back; else wait = { id: B.id, t: t.back }; leave(); return; } }
    if (B.win && !B.act) {   // his weak moment: do the one thing that opens him
      const w = B.win; w.t -= dt; if (w.upd) w.upd(dt); if (!B || B.leaving) return; if (B.win === w && w.t <= 0) { B.win = null; B.tg.length = 0; B.i = 0; B.wait = 0.9; if (w.miss) w.miss(); }
      if (!w.still) look(6, dt); anim(dt, B.v || 0); B.v = 0; put(); return;
    }
    if (B.act) {
      const a = B.act; a.t += dt; const k = Math.min(1, a.t / a.T); if (!a.hold) for (const q of B.tl) q.k = k; for (const q of B.tl) if (G.moves.inside(q, p.x, p.z, 0.1)) q.near = true;
      if (a.come && k < 0.65 && d > a.come) go(dt, a.come); a.upd(k, dt); if (!B || !B.act) return;
      if (k >= 1) { a.fire(); if (!B || B.leaving || F.dying) return; if (B.act === a) { wipe(); B.act = null; B.i++; B.wait = t.rest * quick() + (a.hold ? 0.2 : 0.15); } }
    } else {
      look(8, dt); if (d > t.near && !B.up) go(dt, t.near);
      if ((B.wait -= dt) <= 0 && free()) {
        const S = t.SEQ[B.ph];
        if (B.i >= S.length) { if (B.R && B.R.end) { if (D.REST.BOSS[B.id] && (B.tries = (B.tries || 0) + 1) > (B.R.tries == null ? 2 : B.R.tries)) return winded(); B.R.end(B); return; } if (B.id === 'king' && !B.ph) { B.i = 0; if (B.fairies.every(f => f.out || f.down > 0)) { B.wait = 0.5; } if ((B.tries = (B.tries || 0) + 1) > 2) { for (const f of B.fairies) if (!f.out) { f.out = true; W.removeObj(f.o); } B.act = null; fold(); return; } } else { openUp(); return; } }
        if (B.i < S.length && B.wait <= 0) { const id = S[B.i]; B.w0 = F.here(); B.act = ((B.R && B.R.acts[id]) || ACT[id])(B); B.act.t = 0; B.act.id = id; if (Math.random() < 0.6 || B.i === 0) say(id, 2); }
      }
    }
    anim(dt, B.v || 0); B.v = 0; put();
  }
  function go(dt, near) { const p = P(), d = dist(B, p), s = Math.min(B.t.speed * dt, d - near), e = { x: B.x + (p.x - B.x) / d * s, z: B.z + (p.z - B.z) / d * s }; if (s <= 0) return; W.collide(e, B.r * 0.8); const m = Math.hypot(e.x - B.x, e.z - B.z); B.stuck = m < s * 0.3 ? (B.stuck || 0) + dt : 0; B.x = e.x; B.z = e.z; B.v = B.t.speed; if (B.stuck > 1.2) { B.stuck = 0; if (B.id === 'agent' || (B.R && B.R.chase)) arrive(); else { const q = front(6); B.x = q.x; B.z = q.z; } } }
  function arrive() { wipe(); if (B.R && B.act) B.i++; /* you ran out of it: that one is over, not again and again */ B.act = null; if (B.R && B.R.cut) B.R.cut(B); W.burst(B.x, gy(B.x, B.z) + 1, B.z, '📄', 6, { spread: 2, up: 3 }); const q = front(5.5); B.x = q.x; B.z = q.z; B.wait = 0.8; W.burst(B.x, gy(B.x, B.z) + 1, B.z, '💼', 5, { spread: 2, up: 4 }); synth().noise(0.2, 0.06, 900, 0.6); }
  function anim(dt, v, dizzy) {
    B.sq = Math.max(0, (B.sq || 0) - dt * 4);
    if (B.R) { B.R.anim(B, dt, v, dizzy); B.obj.scale.set(1 + B.sq * 0.08, 1 - B.sq * 0.12, 1 + B.sq * 0.08); if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; } return; }
    if (B.id === 'agent') { W.animate(B.obj, v, dt); if (B.point && B.obj.userData.armR) { B.obj.userData.armR.rotation.x = 1.45; B.obj.userData.armR.rotation.z = 0; if (B.obj.userData.elbowR) B.obj.userData.elbowR.rotation.x = 0.05; B.obj.userData.armR.rotation.x += jab() * 0.22; } hold(B.obj); const k = B.obj.userData.mk; B.obj.scale.set(k * (1 + B.sq * 0.12), k * (1 - B.sq * 0.14), k * (1 + B.sq * 0.12)); B.obj.rotation.z = dizzy ? Math.sin(G.rt.t * 7) * 0.14 : 0; if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; } }
    else if (B.id === 'tree') {
      const u = B.obj.userData, t = G.rt.t; B.slam = Math.max(0, (B.slam || 0) - dt); u.g.rotation.z = dizzy ? Math.sin(t * 6) * 0.09 : v ? Math.sin(t * 5) * 0.07 : Math.sin(t * 1.3) * 0.02; u.g.position.y = v ? Math.abs(Math.sin(t * 5)) * 0.25 : 0; u.g.rotation.x = dizzy ? -0.16 : 0;
      u.arms.forEach((a, i) => { const s = i ? 1 : -1, up = B.lift ? B.lift[i] : 0, to = B.point ? (i ? 1.5 + jab() * 0.2 : 0.2) : dizzy ? 0.95 : B.slam > 0 ? 1.35 : up * 2.9; a.rotation.x += (to - a.rotation.x) * Math.min(1, dt * (B.slam > 0 ? 22 : 8)); a.rotation.z += ((dizzy ? 0.15 : B.spin > 0 ? 1.4 : 0.45 - up * 0.3) * s + Math.sin(t * 1.7 + i) * 0.05 - a.rotation.z) * Math.min(1, dt * 9); });
      B.obj.scale.set(1 + B.sq * 0.06, 1 - B.sq * 0.08, 1 + B.sq * 0.06); if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; }
    } else { const stick = B.obj.userData.stick; if (stick) stick.rotation.x += ((B.point ? -1.3 - jab() * 0.2 : 0) - stick.rotation.x) * Math.min(1, dt * 10); const h = v ? Math.abs(Math.sin(G.rt.t * 9)) * 0.35 : 0; B.obj.children[0].position.y = h; B.obj.rotation.z = dizzy ? Math.sin(G.rt.t * 6) * 0.25 : v ? Math.sin(G.rt.t * 9) * 0.1 : 0; B.obj.scale.set(1 + B.sq * 0.12, 1 - B.sq * 0.16, 1 + B.sq * 0.12); if (B.spin > 0) { B.spin -= dt; B.obj.rotation.y += dt * 16; } }
  }
  const HINT = { stamp: 'Red: step out of it!', tape: 'Red: stand between the strips!', fine: 'Yellow: do not move!', sweep: 'Violet: roll under it (Shift + A or D + Space)!', ring: 'Orange: run out of it!', dust: 'Red: out of the sparkles!', dive: 'Out of her way, then hit her!', march: 'Find the gap!', hop: 'Step away, then jump the wave!', slam: 'Red: step out of the branch!', roots: 'Red: off the roots!', acorns: 'Red: out from under the acorns!', cage: 'Orange: run out of it!', squirrels: 'Find the gap!', sun: 'Stand in the sunbeam before he drinks it!' };
  const hint = () => (B.leaving ? '' : B.R && !(B.open > 0) ? (B.win ? B.win.hint : B.act ? B.t.HINT[B.act.id] || HINT[B.act.id] || '' : B.t.HINT.idle || '') : B.open > 0 ? (B.R ? B.t.tag.replace(/^\S+ /, '') : B.id === 'agent' ? 'Loophole! Hit him!' : 'He is stuck! Hit him!') : B.act ? HINT[B.act.id] || '' : B.fairies.some(f => f.down > 0 && !f.out) ? 'Hit the dizzy fairy!' : '');
  // hits: a fairy on the ground, or him
  function hitAt(x, z, r, w, f, shot, y) {
    if (!B) return false; if (B.leaving) return false;
    for (const e of B.fairies) if (!e.out && e.down > 0 && Math.hypot(e.o.position.x - x, e.o.position.z - z) < r + 1.1) return hitFairy(e);
    for (const e of B.tg) if (Math.hypot(e.x - x, e.z - z) < r + e.r) { e.hit(w, shot); return true; }
    if (B.hid) return false;
    if (Math.hypot(B.x - x, B.z - z) < r + B.r && !(shot && y != null && Math.abs(y - (gy(B.x, B.z) + (B.up || 0) + B.h / 2)) > B.h)) return hurt(w, f, shot);
    return false;
  }
  // one more boss (cft-grudge.js), and what its attacks are made of
  function add(id, R, t) { REG[id] = R; T[id] = t; IDS.push(id); }
  const kit = { K, M, GEO, ACT, LOW, TAU, tele, lane, lead, land, follow, thing, wipe, quick, say, pop, sfx, synth, look, front, openUp, go, pick, rnd, clamp, dist, gy, P };
  const Y = {
    add, kit, has: id => st()[id] === 'done',
    start: (id, again, giant) => start(id, again, giant), leave, lecture: said => { if (B && !B.intro && !B.leaving) lecture(said); }, hush: () => { if (B && B.intro && B.intro.p === 3) begins(); },   /* enough talk, now (tests, the debug panel) */ ids: () => IDS.slice(), come: id => { if (!B && !wait) wait = { id, t: D.REST.warn, first: true, giant: true }; }, fighting: () => !!B && !B.leaving, get boss() { return B; }, save: st,
    meleeHit(p, f, w) {   // a step short of him while he is open (or of a fairy): you lunge, like at a figment
      if (!B || B.leaving) return false; const r = (w.reach || 1.6) + 0.5, list = B.fairies.filter(e => !e.out && e.down > 0).map(e => ({ x: e.o.position.x, z: e.o.position.z })); for (const e of B.tg) list.push(e); if (!B.hid && (!list.length || B.open > 0 || dist(B, p) < r + B.r)) list.push(B); if (!list.length) return false;
      const q = list.sort((a, b) => dist(a, p) - dist(b, p))[0], d = dist(q, p), far = d - r; if (far > 0 && far < 3.4 && (q !== B || B.open > 0)) { const e = { x: p.x + (q.x - p.x) / d * far, z: p.z + (q.z - p.z) / d * far }; W.collide(e, 0.4); p.x = e.x; p.z = e.z; } if (dist(q, p) > r + 1) return false;
      W.player.face = Math.atan2(p.x - q.x, p.z - q.z); return hitAt(q.x, q.z, 0.4, w, f);
    },
    help: secs => { if (!B || B.leaving || !(B.open > 0) || (B.fam || 0) >= D.FAMILY.boss.most) return false; B.fam = (B.fam || 0) + secs; B.open += secs; return true; },   // your family keeps him busy a little longer (cft-family.js)
    shotHit: (s, o) => hitAt(o.x, o.z, 0.5, s.w, null, true, o.y),
    bar: () => (B && !B.leaving && B.intro && B.intro.p === 3 ? { name: B.t.e + ' ' + (B.t.short || B.t.n), p: B.hp / 100, open: false, hint: TS.HINT } : B && !B.leaving && !B.intro ? { name: B.t.e + ' ' + (B.t.short || B.t.n), p: B.hp / 100, open: B.open > 0, hint: hint() || 'Dodge the whole routine, then he is open' } : null),
  };

  // ------------------------------------------------------------------ the gnome charge (G)
  Y.hasSwarm = () => st().king === 'done';
  // one of them as a puppet, with nobody to fight (the floats of cft-parade.js): {obj, h: metres tall, tick(dt, speed)}. He waves, he looks about
  Y.puppet = function (id) {
    const R = REG[id]; if (!T[id]) return null; const o = R ? R.make(T[id]) : id === 'agent' ? percy() : id === 'tree' ? oak() : kingObj(), g = new THREE.Group(); g.add(o);
    const b = { id, t: T[id], R, obj: o, x: 0, z: 0, r: R ? R.r : 1.2, h: R ? R.h : id === 'agent' ? 2.6 : id === 'tree' ? 7 : 3, hp: 100, mhp: 100, ph: 0, tg: [], tl: [], things: [], fairies: [], pads: [], act: null, win: null, open: 0, sq: 0, i: 0, intro: { t: 0 }, c: { x: 0, z: 0 }, up: 0 }; let t = 0;
    return { obj: g, h: b.h, tick(dt, v) { const was = B, p = g.getWorldPosition(_ev); b.x = p.x; b.z = p.z; t += dt; b.intro.t = t; b.point = t % 5 > 3.4; B = b; try { anim(dt, v || 0, false); } catch (e) { b.R = b.R && { anim() {} }; } B = was; } };
  };
  Y.cool = () => cd;
  Y.count = id => colOf(id); Y.words = id => T[id];   // how much of it you smashed, and its words (T[id].after: one more calls it): cft-villains.js
  // photosynthesis (cft-fun.js heals you faster): outside, in daylight
  Y.sunny = () => { const h = save().clock; return st().tree === 'done' && h >= T.sun.from && h < T.sun.to && !(G.inside && G.inside.on); };
  G.hook('onSmash', e => { if (e && e.k === 'tree' && F.mine()) api.bump('trees_down'); }, 'payback');
  Y.swarm = function () {
    if (!Y.hasSwarm() || G.state() !== 'play' || G.rt.busy || U.isOpen() || W.ride().mode === 'drive' || F.dying) return false;
    if (cd > 0) { U.toast('🍄 The gnomes are still gluing themselves together: ' + Math.ceil(cd) + ' s'); return false; }
    const p = P(), t = T.swarm, foes = targets(), n = LOW ? Math.min(10, t.n) : t.n;
    cd = foes.length ? t.cd : t.idle; api.bump('swarms');
    for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd(-0.1, 0.1), r = 1.8 + (i % 3) * 0.8; const e = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; W.collide(e, 0.3); const o = gnome(i, rnd(0.8, 1.05)); W.scene.add(o); o.position.set(e.x, gy(e.x, e.z) - 1, e.z); swarmL.push({ o, x: e.x, z: e.z, t: -i * 0.045, i, ph: rnd(0, 6), foe: null, sad: !foes.length }); }
    W.burst(p.x, gy(p.x, p.z) + 0.3, p.z, '🍄', 8, { spread: 5, up: 4 }); G.sfx.swing(); [0, 0.12, 0.24, 0.36].forEach((d, i) => setTimeout(() => { if (alive) synth().chirp(900 + i * 140, 1500 + i * 160, 0.16, 'sine', 0.06); }, d * 1000));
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
    const t = T.swarm; if (miss) return; const w = pick(t.WORDS);
    if (big) G.camp.shotHit({ w: { dmg: m.mhp * t.mega, word: w } }, { x: m.x, y: gy(m.x, m.z) + 1, z: m.z });
    else F.hitMonster(m, { dmg: m.mhp * (m.def.boss || m.guard || m.captain || m.champ || m.def.rare ? t.big : t.share), knock: 4, stun: 0.7, type: 'bonk', move: 'car', auto: true, word: w }, { x: fx, z: fz });
    synth().noise(0.12, 0.08, 2200, 0.8);
  }
  function gone(i, crash) { const g = swarmL[i]; swarmL.splice(i, 1); if (crash) { W.burst(g.x, g.o.position.y + 0.5, g.z, pick(['🍄', '✨', '💥']), 4, { spread: 2.4, up: 3.5, size: 0.4 }); api.bump('gnomes_spent'); } W.scene.remove(g.o); }

  // ------------------------------------------------------------------ the hotbar button, and who comes when
  const btn = U.canvas.parentElement.querySelector('[data-gnomehb]'), num = btn && btn.querySelector('em'); let shown = '';
  function hud(force) { if (!btn) return; const on = Y.hasSwarm(), left = Math.ceil(cd), key = on + '|' + left; if (key === shown && !force) return; shown = key; btn.hidden = !on; num.textContent = left ? left + '' : ''; btn.style.setProperty('--p', clamp(cd / T.swarm.cd, 0, 1).toFixed(3)); }
  const prev = {}; let look0 = 0;
  function watch(dt) {
    if ((look0 -= dt) > 0) return; look0 = 0.5;
    const s = st();
    for (const id of IDS) {
      const n = colOf(id), t = T[id]; if (prev[id] == null) { prev[id] = n; continue; } if (n <= prev[id]) continue; const was = prev[id]; prev[id] = n; if (s[id]) continue;
      if (paced() && n > t.after) { s[id] = 'due'; G.rest.listed(id); continue; }
      if (REG[id] && n > t.after) { s[id] = 'due'; const R = REG[id]; if (R.when && !R.when()) { U.log.add({ kind: 'street', e: t.e, who: '', text: t.later }); if (G.hero) G.hero.ticker(t.later.replace(/^\S+\s/, ''), t.from, t.e); } continue; }
      if (n > t.after) { wait = wait || { id, t: 2.5, first: true }; continue; }
      t.warn.forEach((k, i) => { if (was <= t.after - k && n > t.after - k) { U.log.add({ kind: 'street', e: t.e, who: '', text: t.WARN[i] }); if (G.hero) G.hero.ticker(t.WARN[i].replace(/^\S+\s/, ''), REG[id] ? t.from : id === 'agent' ? 'Post' : id === 'tree' ? 'The park' : 'The garden', t.WARN[i].split(' ')[0]); } });
    }
  }
  const later = {};   // you lost, or walked away: not before then
  function due(dt) {   // somebody is on their way, or waits for you outside
    const s = st(); if (B || G.rt.race || G.rt.chase || (G.camp && G.camp.megaNear(80))) return;
    if (!wait) { if (s.agent === 'on') wait = { id: 'agent', t: 6, again: true }; else if (s.king === 'on') wait = { id: 'king', t: T.king.back, again: true }; else if (s.tree === 'on') wait = { id: 'tree', t: T.tree.back, again: true }; else { if (restT > 0) { restT -= dt; return; } if (paced()) return nextOne(s); const id = IDS.find(q => REG[q] && (s[q] === 'due' || s[q] === 'on') && (!REG[q].when || REG[q].when()) && !(later[q] > G.rt.t)); if (!id) return; wait = { id, t: 2.5, first: s[id] === 'due', again: s[id] !== 'due' }; } }
    if (wait.home) { const h = wait.home; wait.home = null; h.x = P().x; h.z = P().z; wait.from = { x: h.x, z: h.z }; }
    wait.t -= dt; if (wait.from && dist(wait.from, P()) > 9) wait.t = 0;
    if (wait.t > 0 || P().y - gy(P().x, P().z) > 2.5) return; const w = wait; wait = null; start(w.id, !w.first, w.giant); if (w.giant) G.rest.met();
  }
  // Paced (cft-rest.js): somebody you have not finished with comes back by himself; a new one only once per sleep, a minute after you woke up, and he says so first
  function nextOne(s) {
    const may = q => !REG[q] || !REG[q].when || REG[q].when(), on = IDS.filter(q => REG[q] && s[q] === 'on' && may(q));
    if (on.length) { const id = on.find(q => !(later[q] > G.rt.t)); if (id) wait = { id, t: 2.5, first: false, again: true }; return; }
    if (!G.rest.ready() || P().y - gy(P().x, P().z) > 2.5) return; const id = G.rest.order().find(q => s[q] === 'due' && may(q)); if (!id) return;
    wait = { id, t: D.REST.warn, first: true, giant: true }; G.rest.taunt(id, REG[id] ? id : VOICE[id]);
  }
  // you went into a building or came out of one (cft-inside.js stops our clock): he is there at once
  Y.tick = function (dt, paused) {
    if (!alive) return; hud(); watch(dt); pointer(); if (cd > 0 && !paused) { cd = Math.max(0, cd - dt); if (!cd) { U.feed('🍄', 'The gnomes are ready again (G)'); } }
    if (F.dying) { if (B && !B.leaving) { const id = B.id; line(B, LN(B).won[0], 5); leave(); if (REG[id]) later[id] = G.rt.t + T[id].back; else { wait = { id, t: id === 'agent' ? 14 : T.king.back, home: {}, again: true }; if (id !== 'agent') wait.home = null; } outT = 1; } return; }
    if (outT && free()) { outT = 0; F.heal(9999); if (wait && wait.id === 'agent') U.tip('💼 Percy is waiting for you on the pavement. Have something to eat first: you start again where you were in the fight.'); }
    if (paused || !dt || !free()) return;
    swarmTick(dt); if (calm()) return;
    if (B) fight(dt); else due(dt);
  };
  Y.outside = () => { if (wait && wait.id === 'agent') wait.t = 0; else if (st().agent === 'on' && !B) wait = { id: 'agent', t: 0.8, again: true }; };
  Y.markers = list => { if (B) list.push({ x: B.x, z: B.z, color: '#ff3b30', r: 7, emoji: B.t.e, ring: '#1f1a3d' }); };
  Y.destroy = function () { leave(); alive = false; eye.remove(); for (const g of swarmL) W.scene.remove(g.o); swarmL = []; W.toughCars = false; W.onTough = null; if (btn) btn.hidden = true; WINGM.dispose(); SUNM.dispose(); RINGM.dispose(); };
  Y.test = { ACT, models: { king: kingObj, agent: percy, tree: oak, fairy, gnome }, season: i => season(i), tough: reinforce, hurt: (w, s) => hurt(w || { word: '' }, null, s), openUp: () => openUp(), get wait() { return wait; }, set wait(v) { wait = v; }, get swarmN() { return swarmL.length; }, cool0: () => { cd = 0; }, targets, prev };
  if (st().agent === 'done') reinforce(); hud(true);
  return Y;
}
window.CFTPayback = { attach };
})();
