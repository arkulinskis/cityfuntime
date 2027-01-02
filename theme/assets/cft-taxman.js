/* cft-taxman.js (2026-12-31): The tax man: a boss for every million you earn, and half your money if he wins. The user: "for every million you
   get you have to fight him. he should be ridiculously strong, has super cool attack powers, deranged sentences, and if he beats you, half
   the money is gone and the player must really be shown that."

     G.taxman = CFTTaxman.attach(G, api)   its row: cft-parts.js     words and numbers: D.TAXMAN (cft-taxman-data.js)     test: --taxman (tools/live/taxmantest.js)
     .tick(dt, still)   still = a menu is open or a scene runs: move nothing (but his own scenes run on)
     .now() .notice(secs) .lose() .win()   the play-test panel's buttons       .lost()   cft-fun F.hurt asks: is it him? Then no blackout, but the scene
     .shown             the money the ticket shows while he takes it (else null)   .interest() x your savings' interest   .stamp(m, w) his present
     .destroy()         leaving the game: take down what you put up (meshes, page elements, listeners)
   WHEN: the highest million you ever carried (only the cash in your pocket since 2027-01-01, the bank is not his business; T.savings; looked at twice a second, so nobody who hands out money has to know him) against
   save.taxman.paid, the millions already settled. Spending a million and earning it again brings nobody; an old save with five millions
   brings him once and is settled up to five; what he takes or pays never calls him again. Settled = you won or he did; leaving is not.
   Once you beat him he stays away for ten more millions (save.taxman.rest, D.TAXMAN.rest); if he wins he comes at the very next one.
   HOW TO AVOID HIM: a gift to charity at any bank or community centre. He says so with his first letter (advice(), s.told), S.markers pins it on the map.
   THE FIGHT runs in cft-payback.js (order of attacks, covered until it is over, a third of his health per phase, he always finds you); here
   are his looks, his eleven powers and his three scenes (he lands; he saws your money in half; the receipt).
   THE LOSS is written to the save the moment you go down, then shown: a reload in the middle takes nothing twice and shows the receipt again.
   In the save: save.taxman = {paid, due (the million he comes for), left (s), step (letters sent), on (fight began), n, won, lost, free (day), receipt, given, auto, nudge} */
(function () {
'use strict';
window.CFTTaxman = { attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, F = G.fun, THREE = W.THREE, T = D.TAXMAN, Y = G.payback, k = Y.kit, { K, M, GEO, LOW, TAU, tele, lane, lead, follow, thing, pop, sfx, synth } = k;
  const { P, pick, rnd, clamp, gy, onFoot } = CFTParts.tools(G), S = {}, ID = 'taxman', shell = U.canvas.parentElement, keep = W.keepGeo || (g => g);
  const st = () => G.save.taxman || (G.save.taxman = { paid: 0 }), calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm && !window.CFT_TEST.taxman), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const total = () => Math.max(0, (G.save.money || 0) + (T.savings ? G.save.savings || 0 : 0)), millions = () => Math.floor(total() / T.million), fmt = v => G.fmt$(v);
  const free = () => G.state() === 'play' && !G.rt.busy && !U.isOpen() && !F.dying && !G.dreaming() && !W.cine && !(G.inside && G.inside.on);
  let alive = true, B = null, sc = null, lookT = 0, waitT = 0, pending = null, stampAt = 0, tiny = 0, fx = [], sheets = null, dead = [];
  S.shown = null; S.save = st;

  // ------------------------------------------------------------------ materials and small shapes
  const mats = [], mat = m => { mats.push(m); return m; }, texs = [];
  const GOLD = mat(new THREE.MeshPhongMaterial({ color: 0xe88a06, emissive: 0x2a1200, specular: 0x8a7440, shininess: 60, side: THREE.DoubleSide }));
  const BEAM = mat(new THREE.MeshBasicMaterial({ color: 0xffe98a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false })), HOLE = mat(new THREE.MeshBasicMaterial({ color: 0x1b0d3a, side: THREE.DoubleSide, fog: false })), SWIRL = mat(new THREE.MeshBasicMaterial({ color: 0xb48cff, side: THREE.DoubleSide, fog: false }));
  // a dark rim round the big digits: they stay readable before any street
  const RIM = mat(new THREE.MeshBasicMaterial({ color: 0x2b1650, side: THREE.BackSide, fog: false })); RIM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.055;'); };
  const COINM = mat(new THREE.MeshPhongMaterial({ color: 0xf5a81c, emissive: 0x3d1f00, specular: 0x998048, shininess: 80 })), COING = keep(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14)), DISCG = keep(new THREE.CircleGeometry(1, 40)), CONEG = keep(new THREE.CylinderGeometry(0.12, 1, 1, 28, 1, true)), PLANE = keep(new THREE.PlaneGeometry(1, 1));
  const ball = keep(new THREE.SphereGeometry(0.5, 30, 20)), tube = keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 26)), ringG = (r, t, arc) => new THREE.TorusGeometry(r, t, 10, 30, arc || TAU);
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; texs.push(t); return t; }
  const paper = canvasTex(256, 512, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2; g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h); g.font = '700 13px Nunito, system-ui, sans-serif'; const L = ['BISCUIT', 'SOCKS, 2', 'A SMILE', 'SUNSHINE', 'HICCUP', 'LEFT SHOE', 'HOPE', 'NAP, 1 H', 'CHEESE', 'WALKING', 'MOON', 'GIGGLES', 'ONE PEA', 'TOTAL']; g.globalAlpha = 0.8; L.forEach((t, i) => { const y = 17 + i * 18; g.fillStyle = i === 13 ? '#d92b3a' : '#4a4468'; g.textAlign = 'left'; g.fillText(t, 9, y); g.textAlign = 'right'; g.fillText((i * 37 % 90) + '.' + (10 + i * 53 % 89), w - 9, y); }); g.globalAlpha = 1; g.fillStyle = '#d9d3e4'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); }); paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  const PAPER = mat(new THREE.MeshLambertMaterial({ map: paper, emissive: 0x77736a, emissiveMap: paper, side: THREE.DoubleSide })), TAPE = mat(new THREE.MeshLambertMaterial({ color: 0xe11d2e, emissive: 0x5a0a12, side: THREE.DoubleSide }));
  const inks = {};
  function ink(text, col) {   // the mark a stamp leaves
    return inks[text] || (inks[text] = mat(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, map: canvasTex(512, 256, (g, w, h) => {
      g.strokeStyle = g.fillStyle = col; g.lineWidth = 16; g.strokeRect(20, 20, w - 40, h - 40); g.lineWidth = 5; g.strokeRect(40, 40, w - 80, h - 80); g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 128; do { g.font = '800 ' + f + 'px Nunito, system-ui, sans-serif'; f -= 6; } while (g.measureText(text).width > w - 110); g.fillText(text, w / 2, h / 2 + 6);
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 150; i++) { g.globalAlpha = 0.6; g.beginPath(); g.arc((i * 137) % w, (i * 71) % h, 1 + (i % 4), 0, TAU); g.fill(); } }) })));
  }
  function mark(text, col, x, z, size, secs) { const m = new THREE.Mesh(PLANE, ink(text, col)); m.rotation.set(-Math.PI / 2, 0, rnd(-0.5, 0.5) + (W.cam ? W.cam.yaw : 0)); m.scale.set(size, size / 2, 1); m.position.set(x, gy(x, z) + 0.12, z); m.renderOrder = 3; W.scene.add(m); fx.push({ o: m, t: 0, secs, tick: (e, c) => { const s = size * (c < 0.05 ? 1.25 - c * 5 : 1) * (c > 0.85 ? (1 - c) / 0.15 : 1); m.scale.set(Math.max(0.01, s), Math.max(0.01, s / 2), 1); } }); }
  const fxTick = dt => { for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; if (e.t >= 0 && e.tick) e.tick(e, Math.min(1, e.t / e.secs), dt); if (e.t >= e.secs) { fx.splice(i, 1); W.scene.remove(e.o); if (e.done) e.done(); } } };

  // a strip of paper or tape through a row of points, wide across `up`: the scarf, the whip, the red tape. One mesh, its points rewritten
  function strip(n, w, m, flat) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), ix = []; for (let i = 0; i < n; i++) { uv.set([0, i * 0.35, 1, i * 0.35], i * 4); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).fill(0).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix);
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; const q = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0 }));
    return { o, q, lay() { for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], c = q[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; if (flat) { const ox = -dz / l * w / 2, oz = dx / l * w / 2; pos.set([c.x - ox, c.y, c.z - oz, c.x + ox, c.y, c.z + oz], i * 6); } else pos.set([c.x, c.y - w / 2, c.z, c.x, c.y + w / 2, c.z], i * 6); } g.attributes.position.needsUpdate = true; }, off() { W.scene.remove(o); g.dispose(); } };
  }

  // ------------------------------------------------------------------ Mr. Cuthbert Decimal: four metres of pinstripe, a small hat, a door of a briefcase
  const SUIT = 0x3b2d63, DARK = 0x241b42, MINT = 0x8ff0c8, SKIN = 0xf3c6a4, HAIR = 0xe8622a, BRASS = 0xffc23a;
  const lathe = (pts, s) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), s || 30);
  const part = (n, fn) => { if (W.latePacks) W.latePacks(); return K.shape('tax_' + n, fn); };   // sculpted: tools/models_vil5.py, which has these joints too
  const hang = (o, x, y, z, ...kids) => { const g = new THREE.Group(); g.position.set(x, y, z); for (const c of kids) g.add(c); if (o) o.add(g); return g; };
  function make() {
    const root = new THREE.Group(), g = hang(root, 0, 0, 0), body = hang(g, 0, 1.75, 0);
    body.add(part('torso', m => {
      m.add(lathe([[0.02, -0.12], [0.4, -0.1], [0.45, 0.02], [0.42, 0.2], [0.38, 0.42], [0.43, 0.7], [0.52, 0.95], [0.5, 1.12], [0.36, 1.26], [0.17, 1.33], [0.15, 1.5]]), SUIT, 0, 0, 0, 0, 0, 0, 1, 1, 0.78);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1; if (Math.cos(a) < -0.72) continue; m.box(0.018, 0.98, 0.02, MINT, Math.sin(a) * 0.45, 0.5, Math.cos(a) * 0.36, 0, a, 0); }
      m.add(ball, 0xffffff, 0, 0.72, -0.2, 0.06, 0, 0, 0.44, 1.02, 0.5); m.add(ball, 0x2fa67e, 0, 0.42, -0.21, 0, 0, 0, 0.58, 0.72, 0.5);   // shirt, waistcoat
      for (let i = 0; i < 3; i++) m.add(ball, BRASS, 0, 0.27 + i * 0.16, -0.455 - i * 0.004, 0, 0, 0, 0.055, 0.055, 0.035);
      m.add(new THREE.CylinderGeometry(0.05, 0.1, 0.4, 4), 0xe11d2e, 0, 0.88, -0.45, -0.12, Math.PI / 4, 0, 1, 1, 0.5); m.add(ball, 0xb3122e, 0, 1.12, -0.38, 0, 0, 0, 0.15, 0.12, 0.12);
      for (const s of [-1, 1]) {
        m.box(0.13, 0.62, 0.05, DARK, s * 0.235, 0.9, -0.385, 0.13, s * 0.35, s * 0.3); m.add(ball, SUIT, s * 0.47, 1.06, 0, 0, 0, s * -0.3, 0.42, 0.34, 0.42); }   // lapel, shoulder
      m.box(0.2, 0.2, 0.05, DARK, 0.33, 0.78, -0.345, 0, -0.5, 0); for (let i = 0; i < 3; i++) { m.add(tube, [0xe11d2e, 0x2b6cb0, 0xffc21f][i], 0.27 + i * 0.055, 0.93, -0.385 + i * 0.03, 0, 0, 0, 0.034, 0.22, 0.034); }   // pens
      m.add(ringG(0.23, 0.085), 0xfffdf4, 0, 1.36, 0, Math.PI / 2, 0, 0, 1, 0.9, 1.15);   // the scarf round his neck: all your receipts
      m.add(tube, SKIN, 0, 1.45, 0, 0, 0, 0, 0.24, 0.3, 0.24);
    }));
    // what swings on him: the coat tails, the watch chain and the watch
    const tails = [-1, 1].map(s => hang(body, s * 0.19, -0.02, 0.32, part('tail' + s, m => { m.box(0.3, 0.7, 0.045, SUIT, 0, -0.32, 0.03, -0.12); m.box(0.24, 0.05, 0.06, MINT, 0, -0.64, 0.07, -0.12); }))), chain = hang(body, 0.115, 0.42, -0.53, part('chain', m => m.add(ringG(0.13, 0.014, 2.6), BRASS, 0, 0, 0.03, 0, 0, 3.4))), watch = hang(body, 0.275, 0.335, -0.43, part('watch', m => m.add(tube, BRASS, 0, -0.09, 0, Math.PI / 2, 0, 0, 0.12, 0.04, 0.12)));
    const head = hang(body, 0, 1.82, 0);
    head.add(part('head', m => {
      m.add(ball, SKIN, 0, 0, 0, 0, 0, 0, 0.8, 0.94, 0.78); m.add(ball, SKIN, 0, -0.2, -0.05, 0, 0, 0, 0.7, 0.5, 0.68);
      for (const s of [-1, 1]) { m.add(ball, SKIN, s * 0.41, -0.02, 0.03, 0, s * 0.4, 0, 0.14, 0.27, 0.18); m.add(ball, 0xe59a7d, s * 0.43, -0.02, 0.0, 0, s * 0.4, 0, 0.07, 0.16, 0.1); m.add(ball, 0xff9a94, s * 0.26, -0.16, -0.29, 0, s * -0.5, 0, 0.2, 0.15, 0.1);
        for (let i = 0; i < 5; i++) m.add(ball, i % 2 ? HAIR : 0xf47c3c, s * (0.4 + (i % 3) * 0.045), 0.1 + i * 0.05, 0.12 - (i % 3) * 0.08, i, i * 0.7, 0, 0.2, 0.17, 0.2); }   // tufts
      m.add(ball, 0xf5a58c, 0, -0.05, -0.42, 0, 0, 0, 0.19, 0.17, 0.2);
      m.add(ringG(0.185, 0.022), BRASS, -0.18, 0.1, -0.435, 0, 0.12, 0); m.add(ringG(0.13, 0.022), BRASS, 0.18, 0.1, -0.425, 0, -0.16, 0); m.add(tube, BRASS, 0.02, 0.12, -0.445, 0, 0, Math.PI / 2, 0.026, 0.09, 0.026); for (const s of [-1, 1]) m.add(tube, BRASS, s * 0.375, 0.11, -0.2, Math.PI / 2, 0, s * 0.18, 0.02, 0.45, 0.02);
    }));
    // soft parts of the face: moustache, chin (it is his jaw) and jowls, each hung where it swings from
    const tache = hang(head, 0, -0.15, -0.42, part('tache', m => { for (const s of [-1, 1]) { m.add(ball, HAIR, s * 0.12, -0.015, 0, 0, s * -0.25, s * 0.22, 0.27, 0.09, 0.1); m.add(ringG(0.085, 0.026, 4.4), HAIR, s * 0.3, 0.035, 0.045, 0, s * -0.55, s > 0 ? -2.3 : 1.05); } }));
    const chin = hang(head, 0, -0.22, 0, part('chin', m => m.add(ball, SKIN, 0, -0.27, -0.12, 0, 0, 0, 0.5, 0.2, 0.42))), jowls = [-1, 1].map(s => hang(head, s * 0.3, -0.14, -0.12, part('jowl' + s, m => m.add(ball, SKIN, 0, -0.14, 0, 0, 0, 0, 0.24, 0.32, 0.26))));
    // an eye: the ball (with its lower lid), the pupil that turns in it, the upper lid that comes down
    const eyes = [[-1, -0.19, 0.296], [1, 0.18, 0.216]].map(([s, x, r]) => { const e = hang(head, x, 0.11, -0.3, part('eye' + s, m => m.add(ball, 0xffffff, 0, 0, 0, 0, 0, 0, r, r, r))), pupil = hang(e, 0, 0, 0, part('pupil' + s, m => { m.add(ball, 0x2fa67e, 0, 0, r * -0.46, 0, 0, 0, r * 0.52, r * 0.52, r * 0.14); m.add(ball, 0x15102a, 0, 0, r * -0.5, 0, 0, 0, r * 0.3, r * 0.3, r * 0.12); m.add(ball, 0xffffff, r * 0.09, r * 0.11, r * -0.55, 0, 0, 0, r * 0.12, r * 0.12, r * 0.05); })); const lid = hang(e, 0, 0, 0, part('lid' + s, m => m.add(new THREE.SphereGeometry(0.58, 18, 6, 0, TAU, 0, Math.PI / 2), 0xd99a80, 0, 0, 0, 0, 0, 0, r, r, r))); lid.rotation.order = 'ZXY'; lid.rotation.x = 0.6; e.userData = { r, pupil, lid, s }; return e; });
    const brows = [-1, 1].map(s => hang(head, s * 0.185, 0.3, -0.37, part('brow' + s, m => { m.add(ball, HAIR, 0, 0, 0, 0, 0, 0, 0.3, 0.085, 0.11); for (const q of [-1, 0, 1]) m.add(ball, 0xf47c3c, q * 0.08, 0.02, -0.01, 0, 0, q * 0.5, 0.09, 0.09, 0.08); })));
    const mouths = {
      grin: part('grin', m => { m.add(ball, 0x4a0f1c, 0, 0, 0, 0, 0, 0, 0.44, 0.23, 0.14); for (let i = 0; i < 7; i++) m.box(0.054, 0.085 - Math.abs(i - 3) * 0.008, 0.05, i === 5 ? BRASS : 0xffffff, (i - 3) * 0.058, 0.042 - Math.abs(i - 3) * 0.006, -0.052 + Math.abs(i - 3) * 0.009); for (let i = 0; i < 6; i++) m.box(0.05, 0.055, 0.045, 0xfff6e0, (i - 2.5) * 0.054, -0.052 + Math.abs(i - 2.5) * 0.007, -0.05 + Math.abs(i - 2.5) * 0.008); }),
      shout: part('shout', m => { m.add(ball, 0x4a0f1c, 0, -0.06, 0, 0, 0, 0, 0.35, 0.42, 0.14); m.add(ball, 0xff6f7d, 0.02, -0.17, -0.035, 0, 0, 0, 0.22, 0.15, 0.1); for (let i = 0; i < 5; i++) m.box(0.054, 0.07, 0.05, i === 3 ? BRASS : 0xffffff, (i - 2) * 0.058, 0.09 - Math.abs(i - 2) * 0.012, -0.045 + Math.abs(i - 2) * 0.008); }),
      sad: part('sad', m => { m.add(ringG(0.13, 0.028, 2.5), 0x4a0f1c, 0, -0.12, -0.04, 0, 0, 0.32); m.add(ball, 0xff6f7d, 0.13, -0.08, -0.045, 0, 0, -0.4, 0.09, 0.16, 0.05); }),
    };
    for (const n in mouths) { mouths[n].position.set(0, -0.29, -0.34); mouths[n].rotation.x = 0.1; mouths[n].visible = n === 'grin'; head.add(mouths[n]); }
    const hat = hang(head, 0.03, 0.37, 0.02, part('hat', m => { m.add(new THREE.SphereGeometry(0.32, 30, 14, 0, TAU, 0, Math.PI / 2), 0x1d1733, 0, 0.02, 0, 0, 0, 0, 1, 1.12, 1); m.add(ringG(0.35, 0.05), 0x1d1733, 0, 0.01, 0, Math.PI / 2, 0, 0, 1, 1.05, 0.7); m.add(tube, 0x1d1733, 0, 0.0, 0, 0, 0, 0, 0.7, 0.04, 0.72); m.add(tube, 0xe11d2e, 0, 0.07, 0, 0, 0, 0, 0.655, 0.09, 0.655); m.box(0.17, 0.25, 0.015, 0xfffdf4, 0.18, 0.17, -0.3, -0.12, -0.5, -0.2); m.box(0.1, 0.03, 0.02, 0xe11d2e, 0.18, 0.21, -0.31, -0.12, -0.5, -0.2); })); hat.rotation.z = -0.13;
    // an arm: shoulder, elbow; the hand is in line with the forearm
    const arm = (s, fore) => { const a = hang(body, s * 0.6, 1.05, 0, part('upper', m => { m.add(tube, SUIT, 0, -0.32, 0, 0, 0, 0, 0.27, 0.66, 0.27); m.add(ball, SUIT, 0, 0, 0, 0, 0, 0, 0.34, 0.34, 0.34); m.add(ball, SUIT, 0, -0.66, 0, 0, 0, 0, 0.28, 0.28, 0.28); m.add(tube, MINT, 0, -0.42, 0, 0, 0, 0, 0.285, 0.05, 0.285); })); a.userData.low = hang(a, 0, -0.66, 0, fore); return a; };
    const hand = (m, y) => { m.add(ball, 0xffffff, 0, y, 0, 0, 0, 0, 0.3, 0.32, 0.26); for (let i = 0; i < 4; i++) m.add(ball, 0xffffff, (i - 1.5) * 0.07, y - 0.13, -0.05, 0.3, 0, 0, 0.085, 0.19, 0.1); m.add(ball, 0xffffff, 0.14, y, -0.08, 0, 0, 0.6, 0.09, 0.2, 0.1); };
    const right = arm(1, part('foreR', m => {
      m.add(tube, SUIT, 0, -0.26, 0, 0, 0, 0, 0.24, 0.52, 0.24); m.add(tube, 0xffffff, 0, -0.54, 0, 0, 0, 0, 0.26, 0.08, 0.26); hand(m, -0.68);
      m.box(0.44, 0.52, 0.17, 0x2a2f3f, 0.0, -0.27, -0.17); m.box(0.36, 0.12, 0.03, 0x9dffb0, 0, -0.1, -0.262); for (let i = 0; i < 4; i++) m.box(0.035, 0.07, 0.034, 0x14502a, -0.12 + i * 0.08, -0.1, -0.266); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) m.box(0.07, 0.07, 0.04, c === 3 ? 0xff7a2a : r === 2 && !c ? 0xe11d2e : 0xe9ecf4, -0.135 + c * 0.09, -0.24 - r * 0.1, -0.265);   // the calculator gauntlet
      m.add(tube, 0x8a5226, 0, -0.72, -0.55, Math.PI / 2, 0, 0, 0.11, 2.1, 0.11); m.add(tube, BRASS, 0, -0.72, -1.38, Math.PI / 2, 0, 0, 0.17, 0.12, 0.17); m.add(tube, 0x6b3d1c, 0, -0.72, -1.62, 0, 0, 0, 0.42, 0.62, 0.42); for (const s of [-1, 1]) { m.add(tube, 0x8a5226, 0, -0.72 + s * 0.36, -1.62, 0, 0, 0, 0.62, 0.14, 0.62); m.add(tube, s < 0 ? 0xe11d2e : BRASS, 0, -0.72 + s * 0.47, -1.62, 0, 0, 0, 0.66, 0.1, 0.66); }   // the stamp hammer
    })), left = arm(-1, part('foreL', m => { m.add(tube, SUIT, 0, -0.26, 0, 0, 0, 0, 0.24, 0.52, 0.24); m.add(tube, 0xffffff, 0, -0.54, 0, 0, 0, 0, 0.26, 0.08, 0.26); m.add(ball, BRASS, -0.12, -0.54, -0.05, 0, 0, 0, 0.06, 0.06, 0.06); hand(m, -0.68); }));
    const bag = bagOf(1); bag.position.y = -0.76; left.userData.low.add(bag);
    const legs = [-1, 1].map(s => { const l = hang(g, s * 0.22, 1.72, 0, part('thigh', m => { m.add(tube, SUIT, 0, -0.42, 0, 0, 0, 0, 0.34, 0.86, 0.34); m.add(ball, SUIT, 0, -0.84, 0, 0, 0, 0, 0.32, 0.32, 0.32); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.box(0.016, 0.84, 0.016, MINT, Math.sin(a) * 0.17, -0.42, Math.cos(a) * 0.17, 0, a, 0); } }));
      l.userData.low = hang(l, 0, -0.84, 0, part('shin', m => { m.add(new THREE.CylinderGeometry(0.15, 0.19, 0.74, 24), SUIT, 0, -0.36, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.box(0.016, 0.7, 0.016, MINT, Math.sin(a) * 0.175, -0.36, Math.cos(a) * 0.175, 0, a, 0); } m.add(ball, 0x17122b, 0, -0.78, -0.16, 0, 0, 0, 0.3, 0.24, 0.66); m.add(ball, 0xffffff, 0, -0.73, -0.02, 0, 0, 0, 0.28, 0.2, 0.32); m.box(0.27, 0.05, 0.6, 0x0f0b1f, 0, -0.86, -0.15); })); return l; });
    root.userData = { h: 4.2, size: 1, sayY: 4.75, ownVoice: true, g, body, head, eyes, brows, mouths, hat, tails, chain, watch, tache, chin, jowls, arms: [left, right], legs, bag, talk: 0, jit: 0, blink: 1, soft: {}, bob: {}, sway: {}, yaw: 0 };
    return root;
  }
  // the briefcase hangs from its handle (0); its lower half is a jaw on a hinge at the back
  function bagOf(s) { const c = hang(null, 0, 0, 0, part('case', m => briefcase(m, 0, -0.78, 0, 1))); c.scale.setScalar(s); c.userData.jaw = hang(c, 0, -0.535, 0.165, part('casejaw', m => m.add(ball, 0xe0606c, 0.12, -0.1, -0.38, 0, 0, 0, 0.16, 0.26, 0.05))); return c; }
  function briefcase(m, x, y, z, s) {   // as big as a door, with a lock that grins
    const L = 0x8a4a22, E = 0x5e2f14; m.box(1.15 * s, 1.5 * s, 0.34 * s, L, x, y, z); m.box(1.19 * s, 0.07 * s, 0.38 * s, E, x, y + 0.28 * s, z); for (const q of [-1, 1]) { m.box(1.19 * s, 0.1 * s, 0.38 * s, E, x, y + q * 0.71 * s, z); m.box(0.1 * s, 1.5 * s, 0.37 * s, E, x + q * 0.54 * s, y, z); for (const r of [-1, 1]) m.add(ball, BRASS, x + q * 0.55 * s, y + r * 0.71 * s, z, 0, 0, 0, 0.2 * s, 0.2 * s, 0.46 * s); }
    m.add(ringG(0.16 * s, 0.045 * s, Math.PI), E, x, y + 0.75 * s, z); for (const f of [-1, 1]) { for (const q of [-1, 1]) m.add(ball, BRASS, x + q * 0.24 * s, y + 0.36 * s, z + f * 0.19 * s, 0, 0, 0, 0.16 * s, 0.2 * s, 0.05 * s); for (const q of [-1, 1]) m.add(ball, 0x1f1a3d, x + q * 0.24 * s, y + 0.35 * s, z + f * 0.215 * s, 0, 0, 0, 0.06 * s, 0.09 * s, 0.03 * s); for (let i = 0; i < 8; i++) m.add(new THREE.ConeGeometry(0.07 * s, 0.17 * s, 4), 0xfff6e0, x + (i - 3.5) * 0.125 * s, y + 0.22 * s, z + f * 0.2 * s, Math.PI, 0, 0); }
  }

  // how he stands and moves. o: {v (walking speed), dizzy, act (its id), c (how far), hit (s since the blow), look}
  const REST = { r: [0.35, 0.22, 0.75, -0.6], l: [-0.25, -0.2, 0.95], lean: 0, twist: 0 };   // shoulder x, z, elbow x, elbow y
  const POSE = {
    stamps: c => ({ r: [2.7 * Math.min(1, c * 2), 0.2, 0.35], l: [0.1, -0.35, 0.1], lean: -0.14 }), slam: () => ({ r: [0.75, 0.05, 0.05], l: [-0.4, -0.5, 0.2], lean: 0.32 }),
    blades: c => ({ r: [1.5, -0.4 + c, 0.2], l: [0.5, -0.9, 0.3], twist: Math.sin(c * 9) * 0.35 }), whip: () => ({ r: [1.35, 1.0, 0], l: [0.4, -1.1, 0.2], lean: 0.1 }), spotlight: c => ({ r: [2.2, 0.3 + Math.sin(c * 30) * 0.2, 0.4], l: [0.2, -0.4, 0.3], lean: -0.08 }),
    deduct: () => ({ r: [1.55, 0, 0], l: [-0.2, -0.3, 0.4], lean: 0.12 }), cage: c => ({ r: [2.5, 0.5 + Math.sin(c * 14) * 0.3, 0.45], l: [2.3, -0.85 - Math.sin(c * 14) * 0.3, 0.5] /* arms and case beside his face, not in it */ }), digits: c => ({ r: [1.5, 0.05, 0.15], l: [0.9 + Math.sin(c * 60) * 0.12, 0.35, 1.2] }),
    hole: c => ({ r: [0.5, 0.7, 1], l: [1.3, -0.3, 0.1], lean: -0.2 + Math.sin(c * 40) * 0.03 }), tornado: c => ({ r: [2.0 + Math.sin(c * 20) * 0.5, 0.5, 0.5], l: [2.0 - Math.sin(c * 20) * 0.5, -0.5, 0.5], twist: Math.sin(c * 20) * 0.3 }), compound: c => ({ r: [1.2, -0.3, 1.5 + Math.sin(c * 90) * 0.2], l: [1.2, 0.3, 1.5 - Math.sin(c * 90) * 0.2] }),
    triple: () => ({ r: [0.9, 1.1, 0.7], l: [0.9, -1.1, 0.7], lean: -0.06 }), saw: c => ({ r: [1.35, 0.1, 0.5 + Math.sin(c) * 0.45], l: [1.35, -0.1, 0.5 - Math.sin(c) * 0.45], lean: 0.12 }), bow: () => ({ r: [2.35, -0.3, 1.25], l: [0.1, -0.4, 0.2], lean: 0.42 }), open: () => ({ r: [1.6, 1.25, 0.3], l: [1.6, -1.25, 0.3], lean: -0.22 }),
  };
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _e = new THREE.Euler();
  // something soft follows `to` on a spring: gives back how far it hangs behind
  const lag = (s, to, stiff, damp, dt) => { if (s.p == null) { s.p = to; s.v = 0; } for (let h = Math.min(dt, 0.1); h > 0; h -= 0.02) { const d = Math.min(h, 0.02); s.v += ((to - s.p) * stiff - s.v * damp) * d; s.p += s.v * d; } return clamp(s.p - to, -0.9, 0.9); };
  function animate(o, dt, a) {
    const u = o.userData, t = G.rt.t, w = Math.min(1, dt * 13), q = (a.dizzy ? { r: [0.15, 0.55, 0.3], l: [0.05, -0.5, 0.3], lean: 0.25 } : a.act && POSE[a.act] ? POSE[a.act](a.c || 0) : REST), to = (n, k2, v) => { n.rotation[k2] += (v - n.rotation[k2]) * w; };
    const sw = a.v ? Math.sin(t * 9) : 0; u.legs.forEach((l, i) => { const s = i ? 1 : -1; to(l, 'x', a.v ? sw * 0.75 * s : a.dizzy ? 0.12 * s : 0); to(l.userData.low, 'x', a.v ? -Math.max(0, -sw * s) * 1.1 : 0); });
    [q.l, q.r].forEach((r, i) => { const n = u.arms[i]; to(n, 'x', r[0] + (a.act ? 0 : Math.sin(t * 1.9 + i) * 0.05 + (a.v ? -sw * (i ? 1 : -1) * 0.35 : 0))); to(n, 'z', r[1] || 0); to(n.userData.low, 'x', r[2] || 0); to(n.userData.low, 'y', r[3] || 0); });
    to(u.body, 'x', -(q.lean || 0)); to(u.body, 'y', q.twist || 0); to(u.body, 'z', a.dizzy ? Math.sin(t * 5) * 0.2 : a.v ? sw * 0.06 : Math.sin(t * 1.3) * 0.02); u.g.position.y = a.v ? Math.abs(Math.sin(t * 9)) * 0.12 : 0;
    // the face: one eye never agrees with the other
    u.talk = Math.max(0, u.talk - dt); if ((u.jit -= dt) <= 0) { u.jit = a.dizzy ? 0.05 : rnd(0.12, 0.7); u.look2 = [rnd(-1, 1), rnd(-0.7, 0.7), rnd(-1, 1), rnd(-0.7, 0.7)]; u.tilt = rnd(-0.22, 0.22); u.br = [rnd(-0.1, 0.35), rnd(-0.1, 0.35)]; }
    to(u.head, 'z', a.dizzy ? Math.sin(t * 4) * 0.45 : u.tilt); to(u.head, 'x', (q.lean || 0) * 0.8 + (u.talk > 0 ? Math.sin(t * 13) * 0.06 : 0)); u.hat.position.y = 0.37 + (u.talk > 0 ? Math.abs(Math.sin(t * 11)) * 0.05 : 0) + (a.tip || 0);
    if ((u.blink -= dt) < -0.16) u.blink = rnd(1.4, 4.2); const shut = u.blink < 0 && !a.dizzy ? Math.sin(-u.blink / 0.16 * Math.PI) : 0;
    u.eyes.forEach((e, i) => { const { pupil: p, lid, s } = e.userData, wide = a.act ? 0.35 : 1, x = a.dizzy ? Math.cos(t * 9 * s) * 0.4 : u.look2[i * 2] * 0.42 * wide, y = a.dizzy ? Math.sin(t * 9) * 0.35 : u.look2[i * 2 + 1] * 0.36 * wide, f = Math.min(1, dt * 22); p.rotation.y += (-x - p.rotation.y) * f; p.rotation.x += (y - p.rotation.x) * f; e.scale.setScalar(1 + (a.act ? 0.1 : 0) + Math.sin(t * (i ? 3.1 : 2.3)) * 0.02); lid.rotation.x = (a.dizzy ? 0.3 + Math.sin(t * 3 + i * 2) * 0.15 : a.act ? 0.95 : i ? 0.75 : 0.6) * (1 - shut) - 0.42 * shut; to(lid, 'z', s * (a.dizzy ? -0.35 : a.act ? 0.3 : 0.12)); });
    u.brows.forEach((b, i) => { const s = i ? 1 : -1; to(b, 'z', a.dizzy ? s * -0.45 : s * (0.26 + u.br[i] * 0.6)); b.position.y = 0.3 + (a.dizzy ? 0.05 : i ? 0.04 + u.br[1] * 0.08 : -0.01) - shut * 0.02 + (u.talk > 0 ? Math.sin(t * 9 + i) * 0.015 : 0); });
    const m = a.dizzy ? 'sad' : a.act && a.act !== 'triple' ? 'shout' : u.talk > 0 && Math.sin(t * 17) > -0.1 ? 'shout' : 'grin'; for (const n in u.mouths) u.mouths[n].visible = n === m; const mo = u.mouths[m], open = u.talk > 0 ? Math.abs(Math.sin(t * 15)) : 0; mo.scale.y = u.talk > 0 ? 0.75 + open * 0.45 : 1;
    // what hangs on him comes after him: jowls and moustache quickly, chain, watch and coat tails slowly
    const dy = o.rotation.y - u.yaw; u.yaw = o.rotation.y; u.spin = (u.spin || 0) + Math.atan2(Math.sin(dy), Math.cos(dy)); const nod = u.body.rotation.x + u.head.rotation.x * 0.5 + u.g.position.y * 2.2, side = u.body.rotation.z + u.head.rotation.z * 0.5 + (u.body.rotation.y + u.spin) * 0.6, j = lag(u.soft, nod + open * 0.12, 260, 9, dt), bob = lag(u.bob, nod, 70, 4.5, dt), sway = lag(u.sway, side, 60, 4, dt);
    u.jowls.forEach((q, i) => { const s = i ? 1 : -1; q.rotation.x = j * 0.7; q.rotation.z = sway * 0.35 + s * Math.abs(j) * 0.3; q.scale.y = 1 + clamp(j, -0.3, 0.3) * 0.3; });
    to(u.chin, 'x', m === 'shout' ? -0.14 - open * 0.12 : m === 'sad' ? 0.04 : -open * 0.05); u.tache.rotation.z = sway * 0.12 + (u.talk > 0 ? Math.sin(t * 15) * 0.05 : Math.max(0, Math.sin(t * 0.8) - 0.93) * Math.sin(t * 40) * 1.2); u.tache.rotation.x = j * 0.25; u.tache.position.y = -0.15 + (m === 'shout' ? 0.012 : 0);
    u.chain.rotation.x = Math.max(-0.05, bob * 0.9); u.chain.rotation.z = sway * 0.12; u.watch.rotation.x = Math.max(-0.05, bob * 1.2); u.watch.rotation.z = sway * 0.9 + Math.sin(t * 2.1) * 0.05;
    u.tails.forEach((q, i) => { q.rotation.x = -clamp(0.03 + (a.v ? 0.28 + Math.sin(t * 18 + i * 1.6) * 0.1 : 0) + Math.abs(sway) * 0.7 - bob * 0.8 + u.body.rotation.x * -0.5, -0.02, 1.2); q.rotation.z = sway * 0.4 + (i ? 1 : -1) * Math.abs(sway) * 0.15; });
    // the case is heavy: it hangs down whatever his arm does, and it chews
    if (u.bag.visible) { const l = u.arms[0]; _qa.copy(u.body.quaternion).multiply(l.quaternion).multiply(l.userData.low.quaternion).invert(); _qb.setFromEuler(_e.set(bob * 0.5 + (a.v ? sw * 0.14 : 0), 0, sway * 0.5)); u.bag.quaternion.copy(_qc.identity().slerp(_qa.multiply(_qb), 0.85)); u.bag.userData.jaw.rotation.x = -(a.dizzy ? 0.3 : a.act ? 0.2 + Math.abs(Math.sin(t * 11)) * 0.22 : 0.03 + open * 0.1 + Math.pow(Math.max(0, Math.sin(t * 1.3)), 10) * Math.abs(Math.sin(t * 16)) * 0.3); }
  }
  // the scarf: receipts without end, trailing behind him
  function scarfOf(o) { const s = strip(16, 0.36, PAPER); W.scene.add(s.o); s.at = v => { const u = o.userData, q = s.q, v0 = new THREE.Vector3(0.12, 1.4, 0.3); u.body.localToWorld(v0); Object.assign(q[0], { x: v0.x, y: v0.y, z: v0.z }); const g0 = gy(o.position.x, o.position.z) + 0.24; if (!s.on || v) { s.on = 1; for (let i = 1; i < 16; i++) Object.assign(q[i], { x: v0.x + Math.sin(o.rotation.y) * i * 0.33, y: Math.max(g0, v0.y - i * 0.33), z: v0.z + Math.cos(o.rotation.y) * i * 0.33 }); } for (let i = 1; i < 16; i++) { const a = q[i - 1], b = q[i]; b.y = Math.max(g0 + Math.sin(G.rt.t * 5 + i) * 0.04, b.y - 0.06 + Math.sin(G.rt.t * 6 + i * 0.9) * 0.022); const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, m = 0.36; b.x = a.x + dx / l * m; b.y = Math.max(g0, a.y + dy / l * m); b.z = a.z + dz / l * m; } s.lay(); }; return s; }

  // ------------------------------------------------------------------ what his powers are made of
  const speech = (kind, pri) => { k.say(kind, pri); if (B) B.obj.userData.talk = 2.2; };
  let ez = null; T.t0 = T.t0 || { open: T.t.open, intro: T.t.intro };   // ez: he has fought you before (T.known)
  const qk = () => (1 - B.ph * 0.09) * (1 - Math.min(1, G.level() / T.quickAt) * T.quick * (ez ? ez.quick : 1)), toYou = l => Math.atan2(B.x - l.x, B.z - l.z), along = (q, s) => ({ x: q.x - Math.sin(q.yaw) * s, z: q.z - Math.cos(q.yaw) * s });
  const inside = (q, pad) => G.moves.inside(q, P().x, P().z, pad == null ? 0.1 : pad);
  const atk = () => F.maxHp() * B.t.atk * (100 + F.armor() * (ez ? ez.pierce : T.pierce)) / 100;
  // the shapes in qs go off (the others of the attack stay): 'hit', 'dodge' ...; then they are gone
  function strike(qs, o) { const b = B, rest = b.tl.filter(q => !qs.includes(q)); b.tl.length = 0; b.tl.push(...qs); const r = k.land(o); b.tl.length = 0; b.tl.push(...rest); for (const q of qs) M.drop(q); return r; }
  function sting(mul, o) { B.atk = atk(); const p = P(), r = M.land(B, true, Object.assign({ src: { x: p.x, z: p.z }, from: B, hue: 'hit', mul, push: 6 }, o)); if (r === 'hit') B.caught++; return r; }
  const last = () => B.things[B.things.length - 1];
  const STAMP = () => part('bigstamp', m => { m.box(5.2, 0.34, 3.4, 0xe11d2e, 0, 0.17, 0); m.box(4.7, 0.6, 3.0, 0x6b3d1c, 0, 0.62, 0); m.box(4.2, 0.2, 2.6, 0x8a5226, 0, 1.0, 0); m.add(lathe([[0.9, 0], [0.55, 0.35], [0.4, 0.9], [0.45, 1.4], [0.8, 1.8], [0.85, 2.15], [0.5, 2.5], [0.01, 2.6]]), 0xa8662f, 0, 1.05, 0); m.add(ringG(0.62, 0.09), BRASS, 0, 1.35, 0, Math.PI / 2); });
  const PCT = () => part('percent', m => { for (const s of [-1, 1]) { m.add(ringG(0.36, 0.13), s < 0 ? 0xe11d2e : 0xffc21f, s * 0.5, 0, s * 0.42, Math.PI / 2, 0, 0); } m.box(0.2, 0.2, 2.0, 0xe9ecf4, 0, 0, 0, 0, -0.62, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.add(new THREE.ConeGeometry(0.17, 0.42, 4), 0xc9d2e2, Math.cos(a) * 1.16, 0, Math.sin(a) * 1.16, Math.PI / 2, 0, -a - Math.PI / 2 + 0.6, 1, 1, 0.4); } m.add(ringG(1.02, 0.07), 0x98a4b8, 0, 0, 0, Math.PI / 2); });
  const MINUS = () => part('minus', m => { m.box(2.3, 0.62, 0.45, 0xe11d2e, 0, 0, 0); m.box(2.42, 0.74, 0.3, 0xffffff, 0, 0, 0.02); });
  const CASH = n => part('pile' + n, m => { const N = 5 + n * 4; for (let i = 0; i < N; i++) { const a = i * 2.4, r = 0.12 + (i % 5) * 0.09 * (1 + n * 0.25); m.add(tube, i % 3 ? 0xffc21f : 0xe0a010, Math.cos(a) * r, 0.05 + (i / N) * (0.4 + n * 0.28), Math.sin(a) * r, (i % 3) * 0.2, 0, (i % 4) * 0.15, 0.34, 0.07, 0.34); } for (const s of [-1, 1]) { m.add(ball, 0xffffff, s * 0.13, 0.42 + n * 0.2, -0.3 - n * 0.06, 0, 0, 0, 0.19, 0.22, 0.1); m.add(ball, 0x1f1a3d, s * 0.11, 0.4 + n * 0.2, -0.36 - n * 0.06, 0, 0, 0, 0.09, 0.12, 0.05); } });
  const CALC = () => { const o = new THREE.Group(); const b = hang(o, 0, 0.75, 0, part('calcu', m => { m.box(1.5, 2.1, 0.5, 0x2a2f3f, 0, 1.05, 0); m.box(1.56, 0.1, 0.56, 0x151827, 0, 0.02, 0); m.box(1.24, 0.5, 0.06, 0x9dffb0, 0, 1.7, -0.26); for (const s of [-1, 1]) { m.box(0.12, 0.26, 0.03, 0x14502a, s * 0.3, 1.72, -0.3); m.box(0.32, 0.07, 0.03, 0x14502a, s * 0.3, 1.89, -0.3, 0, 0, s * 0.4); } m.box(0.4, 0.07, 0.03, 0x14502a, 0, 1.52, -0.3); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) m.box(0.25, 0.22, 0.12, c === 3 ? 0xff7a2a : r === 3 && !c ? 0xe11d2e : 0xe9ecf4, -0.45 + c * 0.3, 1.16 - r * 0.29, -0.28); })); o.userData.legs = [-1, 1].map(s => hang(b, s * 0.42, 0.05, 0, part('calcleg', m => { m.add(tube, 0x98a4b8, 0, -0.35, 0, 0, 0, 0, 0.15, 0.7, 0.15); m.add(ball, 0xe11d2e, 0, -0.68, -0.12, 0, 0, 0, 0.34, 0.24, 0.56); }))); return o; };

  // ---- digits as fat golden tubes: the calculator's shots, and your balance in the street
  const arc = (x, y, rx, ry, a, b, n) => { const l = []; for (let i = 0; i <= (n || 14); i++) { const t = (a + (b - a) * i / (n || 14)) * Math.PI / 180; l.push([x + Math.cos(t) * rx, y + Math.sin(t) * ry]); } return l; };
  const GLYPH = { 0: [arc(0, 0, 0.42, 0.75, 90, 450, 26)], 1: [[[-0.28, 0.42], [0.06, 0.75], [0.06, -0.75]]], 2: [[...arc(0, 0.34, 0.42, 0.41, 165, -35), [-0.42, -0.75], [0.45, -0.75]]], 3: [arc(-0.03, 0.38, 0.38, 0.37, 150, -90), arc(-0.03, -0.37, 0.44, 0.38, 90, -150)], 4: [[[0.2, -0.75], [0.2, 0.75], [-0.48, -0.28], [0.5, -0.28]]], 5: [[[0.38, 0.75], [-0.33, 0.75], [-0.38, 0.12], ...arc(-0.02, -0.28, 0.43, 0.47, 118, -145)]],
    6: [[[0.3, 0.72], ...arc(0.42, -0.25, 0.84, 0.95, 118, 175, 8), ...arc(0, -0.33, 0.42, 0.42, 180, 540, 24)]], 7: [[[-0.43, 0.75], [0.44, 0.75], [-0.12, -0.75]]], 8: [arc(0, 0.38, 0.35, 0.37, -90, 270, 20), arc(0, -0.38, 0.43, 0.38, 90, 450, 22)], 9: [[[-0.3, -0.72], ...arc(-0.42, 0.25, 0.84, 0.95, -62, -5, 8), ...arc(0, 0.33, 0.42, 0.42, 0, 360, 24)]],
    $: [[...arc(0, 0.33, 0.38, 0.32, 35, 270), ...arc(0, -0.31, 0.4, 0.33, 90, -145)], [[0, 0.95], [0, -0.95]]], ',': [[[0.02, -0.68], [-0.12, -0.98]]], '-': [[[-0.35, 0], [0.35, 0]]], '.': [[[0, -0.72], [0.01, -0.74]]] };
  const glyphs = {};
  function glyphGeo(ch) {
    if (glyphs[ch]) return glyphs[ch]; const m = new W.Merge(), R = 0.135;
    for (let l of GLYPH[ch] || GLYPH['-']) {
      const pts = l.map(q => new THREE.Vector3(q[0], q[1], 0)), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1])); const all = len[len.length - 1], c = new THREE.Curve();
      c.getPoint = c.getPointAt = (t, out) => { const s = clamp(t, 0, 1) * all; let i = 1; while (i < len.length - 1 && len[i] < s) i++; return (out || new THREE.Vector3()).lerpVectors(pts[i - 1], pts[i], clamp((s - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]), 0, 1)); };
      m.add(new THREE.TubeGeometry(c, Math.max(4, Math.round(all * 16)), R, 12, false), 0xffffff, 0, 0, 0); for (const e of [pts[0], pts[pts.length - 1]]) m.add(ball, 0xffffff, e.x, e.y, 0, 0, 0, 0, R * 2, R * 2, R * 2);
    }
    return (glyphs[ch] = keep(m.build()));
  }
  const wide = ch => (ch === ',' || ch === '.' ? 0.5 : ch === '1' ? 0.9 : 1.2);
  function number(text, upper) {   // a row of digits, 1.7 high, centred; upper: 1 = only the top half, -1 = only the lower half, else whole
    const g = new THREE.Group(), all = [...text].reduce((a, c) => a + wide(c), 0); let x = -all / 2;
    for (const ch of text) { const geo = upper ? half(ch, upper) : glyphGeo(ch), m = new THREE.Mesh(geo, GOLD); m.castShadow = !LOW; m.position.x = x + wide(ch) / 2; m.add(new THREE.Mesh(geo, RIM)); x += wide(ch); g.add(m); }
    g.userData.w = all; return g;
  }
  function half(ch, up) {   // the digit sawn through at its waist
    const key = ch + up; if (glyphs[key]) return glyphs[key]; const g = glyphGeo(ch), A = g.attributes.position.array, N = g.attributes.normal.array, p = [], n = [], cut = 0;
    for (let i = 0; i < A.length; i += 9) {
      let poly = [0, 1, 2].map(j => [A[i + j * 3], A[i + j * 3 + 1], A[i + j * 3 + 2], N[i + j * 3], N[i + j * 3 + 1], N[i + j * 3 + 2]]); const res = [];
      for (let j = 0; j < 3; j++) { const a = poly[j], b = poly[(j + 1) % 3], da = (a[1] - cut) * up, db = (b[1] - cut) * up; if (da >= 0) res.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); res.push(a.map((v, q) => v + (b[q] - v) * t)); } }
      for (let j = 2; j < res.length; j++) for (const v of [res[0], res[j - 1], res[j]]) { p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); }
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.computeBoundingSphere(); return (glyphs[key] = keep(o));
  }

  // ------------------------------------------------------------------ his eleven powers (what they mean on the ground: cft-moves.js)
  const ACT = {
    // ---- OVERDUE: stamps as big as a van, one for every step you take; the last one shakes the ground
    stamps() {
      const n = 4 + B.ph, iv = 0.7 * qk(), one = 1.05 * qk(), l = []; let made = 0;
      return { T: (n - 1) * iv + one + 0.05, hold: 1, upd() {
        while (made < n && this.t >= made * iv) { const p = P(), q = tele({ shape: 'circle', hue: 'hit', x: p.x, z: p.z, r: 3.1 }), o = STAMP(); o.visible = false; o.rotation.y = rnd(0, TAU); thing(o, 99); l.push({ q, o, e: last(), t0: made * iv, i: made }); made++; }
        for (const s of l) { if (s.done) continue; const c = (this.t - s.t0) / one; s.q.k = Math.min(1, c); if (c < 0.5) { const v = lead(); follow(s.q, v.x, v.z); } s.o.visible = c > 0.4; s.o.position.set(s.q.x, gy(s.q.x, s.q.z) + (1 - clamp((c - 0.4) / 0.6, 0, 1)) * 17, s.q.z); if (inside(s.q)) s.q.near = true;
          if (c < 1) continue; s.done = true; const { x, z } = s.q, y = gy(x, z); s.o.position.y = y; s.e.t = 0; s.e.secs = 0.5; s.e.tick = (e, d) => { e.o.position.y = y + (d > 0.35 ? (d - 0.35) * 24 : 0); }; mark('OVERDUE', '#4a2fb0', x, z, 5.4, 3); W.shakeAt(x, z, 0.45, 24); sfx('boom'); B.obj.userData.slam = 0.3; W.burst(x, y + 0.4, z, '🧾', LOW ? 2 : 5, { spread: 5, up: 5 }); strike([s.q], { hue: 'hit', push: 6 }); if (!B || F.dying || pending) return; if (s.i === n - 1) { pop(x, y + 3.4, z, 'OVERDUE!', '#ff3b30', 1.8); M.wave(B, { mul: 0.8, v: 11, R: 16 }, x, z); } }
      }, fire() {} };
    },
    // ---- percent signs, ground sharp: out, and back again
    blades() {
      const n = 3 + B.ph, qs = [], T0 = 1.15 * qk(), T1 = T0 + 0.95; let out = false; for (let i = 0; i < n; i++) qs.push(lane(B.x, B.z, 0, 20, 2.2)); const os = qs.map(() => { const o = PCT(); o.scale.setScalar(1.05); thing(o, 99); return last(); });
      return { T: T1, hold: 1, upd() { const t = this.t; if (t < T0 * 0.62) { const y = toYou(lead()); qs.forEach((q, i) => { q.x = B.x; q.z = B.z; q.yaw = y + (i - (n - 1) / 2) * 0.4; M.lay(q); }); B.obj.rotation.y = y; }
        os.forEach((e, i) => { const q = qs[i], s = t < T0 ? 1.8 : 1.8 + Math.sin(clamp((t - T0) / 0.95, 0, 1) * Math.PI) * (q.len - 2), a = along(q, s); e.o.position.set(a.x, gy(a.x, a.z) + 1.1 + (t < T0 ? Math.sin(t * 8 + i) * 0.12 : 0), a.z); e.o.rotation.y = t * (t < T0 ? 5 + t * 14 : 26); });
        for (const q of qs) q.k = t < T0 ? t / T0 : (t - T0) / 0.95; if (t >= T0 && !out) { out = true; k.land({ hue: 'hit', push: 5 }); synth().noise(0.4, 0.08, 3200, 2); sfx('whoosh'); } }, fire() { k.land({ hue: 'hit', push: 5 }); synth().noise(0.3, 0.08, 2600, 2); for (const e of os) { e.t = 0; e.secs = 0.15; } } };
    },
    // ---- the receipt whip: one long till roll sweeps round him at knee height. Jump
    whip() {
      const two = B.ph > 0, dir = Math.random() < 0.5 ? 1 : -1, y0 = B.obj.rotation.y + Math.PI * (two ? 0.5 : 0.8), W0 = 1.05 * qk(), rate = (2.75 + B.ph * 0.2) * dir, turn = TAU * 1.3, L0 = 17, arms = (two ? [0, Math.PI] : [0]).map(a => { const s = strip(26, 0.62, PAPER); thing(s.o, 99); return { a, s, e: last(), q: lane(B.x, B.z, y0 + a, L0, 1.5, 'jump'), cd: 0 }; }), D0 = turn / Math.abs(rate); let snd = 0;
      return { T: W0 + D0, hold: 1, upd(c, dt) { const t = this.t, go = Math.max(0, t - W0); for (const h of arms) { h.q.k = t < W0 ? t / W0 : 1; h.q.x = B.x; h.q.z = B.z; h.q.yaw = y0 + h.a + rate * go; M.lay(h.q); h.cd -= dt; if (go > 0 && h.cd <= 0 && inside(h.q, 0.15)) { h.cd = 0.55; sting(0.9, { hue: 'jump', push: 8 }); if (!B || F.dying || pending) return; }
          const len = L0 * Math.min(1, t / W0); h.s.q.forEach((v, i) => { const s = i / 25 * len, a = h.q.yaw - rate * 0.05 * (go > 0 ? i / 25 * 3 : 0), x = B.x - Math.sin(a) * s, z = B.z - Math.cos(a) * s; v.x = x; v.z = z; v.y = gy(x, z) + 0.45 + Math.sin(i * 0.8 - t * 17) * 0.16 + (i < 3 ? (3 - i) * 0.5 : 0); }); h.s.lay(); }
        B.obj.rotation.y = y0 + rate * go; if (go > 0 && (snd -= dt) <= 0) { snd = 0.28; synth().noise(0.2, 0.05, 1500, 0.7); } }, fire() { for (const h of arms) h.e.t = 99; } };
    },
    // ---- the audit light: it follows you a little slower than you walk. Standing in it, you are counted
    spotlight() {
      const p = P(), a0 = rnd(0, TAU), q = tele({ shape: 'circle', hue: 'hit', x: p.x + Math.cos(a0) * 7, z: p.z + Math.sin(a0) * 7, r: 3 }), o = new THREE.Group(), cone = new THREE.Mesh(CONEG, BEAM); cone.scale.set(3, 9, 3); cone.position.y = 4.5; o.add(cone); const eye = part('auditeye', m => { m.add(ringG(0.75, 0.13), BRASS, 0, 0, 0, Math.PI / 2); m.add(ball, 0xffffff, 0, 0, 0, 0, 0, 0, 1.35, 0.8, 1.35); m.add(ball, 0x2fa67e, 0, -0.27, 0, 0, 0, 0, 0.7, 0.35, 0.7); m.add(ball, 0x15102a, 0, -0.38, 0, 0, 0, 0, 0.35, 0.2, 0.35); m.add(tube, 0x8a5226, 1.4, 0, 0, 0, 0, Math.PI / 2, 0.2, 1.4, 0.2); }); eye.position.y = 9.2; o.add(eye); thing(o, 99); const e = last(), v = 7.2 + B.ph * 0.4; let m = 0, tk = 0;
      return { T: 4.6, hold: 1, upd(c, dt) { const p2 = P(), d = dist(q, p2), s = Math.min(d, v * dt * Math.min(1, this.t / 0.6)); if (d > 0.05) follow(q, q.x + (p2.x - q.x) / d * s, q.z + (p2.z - q.z) / d * s); const y = gy(q.x, q.z); o.position.set(q.x, y, q.z); eye.rotation.y = this.t * 1.5; const on = this.t > 0.7 && inside(q, 0); m = clamp(m + (on ? dt / 0.7 : -dt * 0.8), 0, 1); q.k = m; if (on && (tk -= dt) <= 0) { tk = 0.12; synth().chirp(900 + m * 900, 950 + m * 900, 0.05, 'square', 0.03); W.burst(p2.x, p2.y + 1.6, p2.z, pick(['💲', '🪙', '🔎']), 1, { spread: 0.8, up: 2, size: 0.4, life: 0.5 }); }
        if (m >= 1) { m = 0; pop(p2.x, p2.y + 2.8, p2.z, pick(['FOUND SOMETHING!', 'UNDECLARED!', 'AHA!']), '#ffc21f', 1.4); sting(0.8, { push: 4 }); } }, fire() { e.t = 0; e.secs = 0.3; e.tick = (z, d) => z.o.scale.set(1 - d, 1, 1 - d); if (!m && F.moved(B.w0)) { M.dodged('', B, B.w0); } } };
    },
    // ---- deductions: minus signs. One that hits takes your weapon away for a while, or half of you
    deduct() {
      const n = 3 + B.ph * 2 - 2, qs = []; for (let i = 0; i < n; i++) qs.push(lane(B.x, B.z, 0, 22, 1.8));
      return { T: 1.05 * qk(), upd(c) { if (c < 0.66) { const y = toYou(lead()); qs.forEach((q, i) => { q.x = B.x; q.z = B.z; q.yaw = y + (i - (n - 1) / 2) * 0.3; M.lay(q); }); B.obj.rotation.y = y; } },
        fire() { const r = k.land({ hue: 'hit', mul: 0.6, push: 3 }); for (const q of qs) { const o = MINUS(); o.rotation.y = q.yaw; thing(o, 0.45, (e, d) => { const a = along(q, d * q.len); e.o.position.set(a.x, gy(a.x, a.z) + 1.2, a.z); }); } synth().chirp(900, 200, 0.3, 'square', 0.05); if (r === 'hit') deducted(); } };
    },
    // ---- red tape: a ring that shuts. Caught = tied up: hit it to pieces before it squeezes
    cage() {
      const p = P(), q = tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: 5.6 }), T0 = 1.35 * qk(), rs = [0, 1, 2, 3].map(() => { const s = strip(30, 0.26, TAPE); thing(s.o, 99); return { s, e: last() }; }), lay = (x, z, r, wob) => rs.forEach((h, j) => { h.s.q.forEach((v, i) => { const a = i / 29 * TAU + j; v.x = x + Math.cos(a) * r; v.z = z + Math.sin(a) * r; v.y = gy(x, z) + 0.35 + j * 0.48 + Math.sin(a * 2 + j * 1.7 + G.rt.t * 3) * 0.14 * wob; }); h.s.lay(); }); let held = null, fired = false;
      const off = () => { for (const h of rs) { h.e.t = 0; h.e.secs = 0.05; } if (B) { B.tg.length = 0; B.caged = false; } };
      return { T: T0 + 0.35, hold: 1, off, upd(c, dt) { const t = this.t, y = P();
        if (!fired) { q.k = Math.min(1, t / T0); if (t < T0 * 0.2) follow(q, y.x, y.z); lay(q.x, q.z, 5.6 * (1 - 0.08 * q.k), 1); if (t < T0) return; fired = true; const r = strike([q], { hue: 'dash', mul: 0.35, push: 0 }); if (!B || pending) return; if (r !== 'hit') return; held = { x: y.x, z: y.z, n: 5, t: 3.4 }; this.T = t + held.t + 0.2; B.caged = true; pop(y.x, y.y + 2.9, y.z, 'TIED UP! HIT THE TAPE!', '#ff3b30', 1.5); sfx('thump'); const g = { x: y.x, z: y.z, r: 1.4, hit() { held.n--; W.burst(held.x, P().y + 1.2, held.z, '✂️', 3, { spread: 2.5, up: 3 }); pop(held.x, P().y + 2.6, held.z, held.n > 0 ? 'RIP! ' + held.n : 'FREE!', '#20c997', 1.2); synth().noise(0.12, 0.1, 2400, 1); if (held.n <= 0) { held = null; off(); if (B && B.act) B.act.T = B.act.t + 0.25; } } }; B.tg.push(g); return; }
        if (!held) { lay(q.x, q.z, Math.max(0.2, 5.1 * (1 - (t - T0) / 0.3)), 1); return; }
        held.t -= dt; lay(held.x, held.z, 1.05 + held.t * 0.13 + Math.sin(t * 30) * 0.03, 1.4); const dx = y.x - held.x, dz = y.z - held.z, d = Math.hypot(dx, dz); if (d > 0.7) { y.x = held.x + dx / d * 0.7; y.z = held.z + dz / d * 0.7; W.player.vel.x *= 0.3; W.player.vel.z *= 0.3; }
        if (held.t <= 0) { held = null; off(); sting(1.05, { push: 2 }); if (B && !pending) pop(y.x, y.y + 2.7, y.z, 'SQUEEZED!', '#ff3b30', 1.3); } }, fire() { off(); } };
    },
    // ---- the walking calculator: it marches round you and fires sums
    digits() {
      const n = 5 + B.ph * 2, iv = 0.55 * qk(), one = 0.85 * qk(), o = CALC(), p = P(), a0 = Math.atan2(B.x - p.x, B.z - p.z) + 1.1, shots = []; thing(o, 99); const e = last(), at = { x: B.x, z: B.z }; let made = 0, ex = 0;
      return { T: 0.8 + (n - 1) * iv + one + 0.25, hold: 1, upd(c, dt) { const t = this.t, y = P(), a = a0 + t * 0.35, w = { x: y.x + Math.sin(a) * 8.5, z: y.z + Math.cos(a) * 8.5 }, d = dist(at, w) || 1, s = Math.min(d, 9 * dt); at.x += (w.x - at.x) / d * s; at.z += (w.z - at.z) / d * s; if (W.heightAt(at.x, at.z) > 1) { at.x += (y.x - at.x) * dt * 3; at.z += (y.z - at.z) * dt * 3; } ex = Math.max(0, ex - dt * 5); o.position.set(at.x, gy(at.x, at.z) + Math.abs(Math.sin(t * 11)) * 0.16, at.z); o.rotation.y = Math.atan2(at.x - y.x, at.z - y.z); o.rotation.z = Math.sin(t * 11) * 0.09; o.scale.set(1 + ex * 0.12, 1 - ex * 0.12, 1 + ex * 0.12); o.userData.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 11) * (i ? 0.7 : -0.7); });
        while (made < n && t >= 0.8 + made * iv) { shots.push({ q: lane(at.x, at.z, o.rotation.y, 20, 1.6), t0: 0.8 + made * iv }); made++; synth().chirp(600 + made * 90, 640 + made * 90, 0.07, 'square', 0.04); }
        for (const h of shots) { if (h.done) continue; const f = (t - h.t0) / one; h.q.k = Math.min(1, f); if (f < 0.5) { const l = lead(); h.q.x = at.x; h.q.z = at.z; h.q.yaw = Math.atan2(at.x - l.x, at.z - l.z); M.lay(h.q); } if (inside(h.q)) h.q.near = true; if (f < 1) continue; h.done = true; ex = 1; const g = new THREE.Mesh(glyphGeo('' + Math.floor(rnd(1, 10))), GOLD), q = { x: h.q.x, z: h.q.z, yaw: h.q.yaw }; g.rotation.y = q.yaw; g.scale.setScalar(1.15); thing(g, 0.38, (b, v) => { const r = along(q, 1 + v * 19); b.o.position.set(r.x, gy(r.x, r.z) + 1.2, r.z); b.o.rotation.z = v * 7; }); synth().chirp(1500, 500, 0.12, 'square', 0.05); strike([h.q], { hue: 'hit', mul: 0.6, push: 4, from: { x: h.q.x, z: h.q.z } }); if (!B || pending) return; }
      }, fire() { e.t = 0; e.secs = 0.4; e.tick = (b, d) => b.o.scale.setScalar(Math.max(0.02, 1 - d)); W.burst(at.x, gy(at.x, at.z) + 1.5, at.z, '🧮', 3, { spread: 3, up: 4 }); } };
    },
    // ---- the briefcase opens: it pulls in coins, paper and you. Run. (Brave ones hit it: it jams)
    hole() {
      const p = P(), a0 = toYou(p), d0 = Math.min(5.5, dist(B, p) * 0.75), at = { x: B.x - Math.sin(a0) * d0 * 0.5, z: B.z - Math.cos(a0) * d0 * 0.5 }, R = 15, q = tele({ shape: 'circle', hue: 'dash', x: at.x, z: at.z, r: 4 }), o = new THREE.Group(), y = gy(at.x, at.z); o.add(part('opencase', m => { m.box(3.2, 0.5, 2.3, 0x8a4a22, 0, 0.25, 0); m.box(3.3, 0.14, 2.4, 0x5e2f14, 0, 0.5, 0); m.box(3.2, 2.2, 0.4, 0x8a4a22, 0, 1.55, 1.3, -0.2); for (const s of [-1, 1]) { m.add(ball, BRASS, s * 0.7, 1.85, 1.05, 0, 0, 0, 0.55, 0.65, 0.16); m.add(ball, 0x1f1a3d, s * 0.66, 1.8, 0.97, 0, 0, 0, 0.2, 0.3, 0.1); } for (let i = 0; i < 10; i++) { m.add(new THREE.ConeGeometry(0.15, 0.42, 4), 0xfff6e0, (i - 4.5) * 0.31, 0.72, -1.05); m.add(new THREE.ConeGeometry(0.15, 0.42, 4), 0xfff6e0, (i - 4.5) * 0.31, 0.85, 1.0, Math.PI); } })); const hole = new THREE.Mesh(DISCG, HOLE); hole.rotation.x = -Math.PI / 2; hole.scale.set(1.45, 1, 1); hole.position.y = 0.59; o.add(hole); const sw = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(k.swirl || (k.swirl = keep(new THREE.RingGeometry(0.72, 0.86, 28, 1, 0, 3.6))), SWIRL); r.rotation.x = -Math.PI / 2; r.rotation.z = i * 2.1; r.scale.setScalar(1.15 - i * 0.32); r.position.y = 0.61 + i * 0.012; sw.add(r); } o.add(sw); o.position.set(at.x, y, at.z); o.rotation.y = a0; thing(o, 99); const e = last(), t0 = 0.9 * qk(), secs = 3.3; let hits = 4, c0 = 0, bit = false, jam = false;
      B.obj.userData.bag.visible = false; const off = () => { if (B) { B.obj.userData.bag.visible = true; B.tg.length = 0; } e.t = 0; e.secs = 0.3; e.tick = (b, d) => b.o.scale.setScalar(Math.max(0.02, 1 - d)); };
      B.tg.push({ x: at.x, z: at.z, r: 1.6, hit() { if (jam) return; hits--; W.burst(at.x, y + 1, at.z, '🪙', 4, { spread: 3, up: 5 }); G.sfx.bonk(); pop(at.x, y + 2.8, at.z, hits > 0 ? 'CLONK! ' + hits : 'JAMMED!', '#ffc21f', 1.4); if (hits <= 0) { jam = true; B.caught = Math.max(0, B.caught - 1); if (B.act) B.act.T = B.act.t + 0.15; } } });
      return { T: t0 + secs, hold: 1, off, upd(c, dt) { const t = this.t, y2 = P(), d = dist(at, y2), on = clamp((t - t0 * 0.6) / 0.5, 0, 1); q.k = clamp(t / (t0 + secs), 0, 1); sw.rotation.y -= dt * (4 + on * 9); o.scale.y = 1 + Math.sin(t * 20) * 0.03 * on; if (jam) return;
        if ((c0 -= dt) <= 0) { c0 = LOW ? 0.12 : 0.05; const a = rnd(0, TAU), r = rnd(5, 11), x0 = at.x + Math.cos(a) * r, z0 = at.z + Math.sin(a) * r, m = new THREE.Mesh(COING, COINM), h = rnd(0.4, 2.5); thing(m, 0.7, (b, v) => { const s = 1 - v * v; b.o.position.set(at.x + (x0 - at.x) * s, y + 0.6 + h * s + Math.sin(v * 3) * 0.6, at.z + (z0 - at.z) * s); b.o.rotation.set(v * 9, v * 7, 0); }); if (Math.random() < 0.3) synth().noise(0.25, 0.04, 400, 0.4); }
        if (on > 0 && d < R && d > 0.3 && onFoot()) { const s = 6.6 * on * (1 - d / R * 0.6) * dt * (W.dodging && W.dodging() ? 0.2 : 1), n = { x: y2.x + (at.x - y2.x) / d * Math.min(s, d), z: y2.z + (at.z - y2.z) / d * Math.min(s, d) }; W.collide(n, 0.4); y2.x = n.x; y2.z = n.z; }
        if (on >= 1 && !bit && d < 1.9 && y2.y - y < 2) { bit = true; pop(at.x, y + 3, at.z, 'CHOMP!', '#ff3b30', 1.9); sfx('boom'); sting(1.2, { push: 11, from: at }); if (!B || pending) return; this.T = t + 0.2; } }, fire() { off(); sfx('thump'); if (!bit && !jam && F.moved(B.w0)) M.dodged('', B, B.w0); } };
    },
    // ---- a whirlwind of forms. It lives on through the next attacks: lead it into him and he is open
    tornado() { return { T: 1.2 * qk(), upd() {}, fire() { storm(); } }; },
    // ---- compound interest: coins that double until you smash them. All gone = he is open; the rest goes off, and he gets it
    compound() {
      const p = P(), l = B.debt = [], add = (x, z, n) => { if (l.length >= 10) return; const o = CASH(n); W.scene.add(o); const q = { x, z, r: 0.95, n, o, t: 0, hit() { const i = l.indexOf(q); if (i < 0) return; l.splice(i, 1); const j = B.tg.indexOf(q); if (j >= 0) B.tg.splice(j, 1); W.scene.remove(o); W.burst(q.x, gy(q.x, q.z) + 0.7, q.z, '🪙', 6, { spread: 3.5, up: 5 }); pop(q.x, gy(q.x, q.z) + 1.9, q.z, pick(['SMASHED!', 'WRITTEN OFF!', 'ZERO!']), '#ffc21f', 1); G.sfx.coin(); if (!l.length && B.act && B.act.id === 'compound') { pop(P().x, P().y + 2.9, P().z, 'DEBT FREE!', '#20c997', 1.8); B.act = null; for (const v of B.tl) M.drop(v); B.tl.length = 0; k.openUp(); speech('smash', 4); } } }; l.push(q); B.tg.push(q); W.burst(x, gy(x, z) + 0.5, z, '✨', 3, { spread: 1.5, up: 2 }); };
      for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), s = spot(p.x + Math.cos(a + i * 2.6) * 4.6, p.z + Math.sin(a + i * 2.6) * 4.6); add(s.x, s.z, 0); }
      const iv = 1.75, rounds = 4, T0 = iv * rounds + 1.1; let r = 0, rings = null, st0 = 1.6;
      return { T: T0, hold: 1, off: clearDebt, upd(c, dt) { const t = this.t; for (const q of l) { q.t += dt; const s = Math.min(1, q.t * 4) * (1 + Math.max(0, Math.sin(t * 7 + q.x)) * 0.08) * 1.15; q.o.scale.set(s, s * (1 + Math.sin(t * 9 + q.z) * 0.07), s); q.o.position.set(q.x, gy(q.x, q.z) + Math.abs(Math.sin(t * 6 + q.x)) * 0.22, q.z); q.o.rotation.y = Math.atan2(q.x - P().x, q.z - P().z); }
        if (r < rounds - 1 && t > iv * (r + 1)) { r++; for (const q of l.slice()) { const a = Math.atan2(P().z - q.z, P().x - q.x) + rnd(-0.9, 0.9) /* the new one lands nearer to you */, s = spot(q.x + Math.cos(a) * 2.1, q.z + Math.sin(a) * 2.1); add(s.x, s.z, Math.min(3, r)); } pop(B.x, gy(B.x, B.z) + 5, B.z, 'TIMES TWO!', '#ffc21f', 1.5); synth().chirp(500 + r * 160, 1000 + r * 220, 0.2, 'triangle', 0.06); }
        if (!rings && t > T0 - 1.1) rings = l.map(q => tele({ shape: 'circle', hue: 'hit', x: q.x, z: q.z, r: 2.3 })); if (rings) for (const q of rings) { q.k = 1 - (T0 - t) / 1.1; if (inside(q)) q.near = true; } },
        fire() { const n = l.length; if (n) { for (const q of l) { W.burst(q.x, gy(q.x, q.z) + 0.6, q.z, '🪙', 4, { spread: 4, up: 6 }); } sfx('boom'); W.shakeAt(P().x, P().z, 0.35, 20); B.hp = Math.min(100 - B.ph * 33.4, B.hp + n * 1.2); pop(B.x, gy(B.x, B.z) + 5, B.z, 'INTEREST COLLECTED!', '#ffc21f', 1.5); k.land({ hue: 'hit', mul: 0.9, push: 6 }); } clearDebt(); } };
    },
  };
  const spot = (x, z) => { for (let i = 0; i < 8; i++) { const a = i * 0.8, r = i * 0.5, q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; if (W.clearAt(q.x, q.z, 0.5) && !F.walled(q)) return q; } return { x: P().x + rnd(-2, 2), z: P().z + rnd(-2, 2) }; };
  function clearDebt() { if (!B || !B.debt) return; for (const q of B.debt) W.scene.remove(q.o); B.debt = null; B.tg.length = 0; }
  function deducted() {
    const p = P(), w = F.weapon ? F.weapon() : null, armed = !!(G.save.equip.weapon || (G.rpg && G.rpg.weapon())) && !(F.noWeapon > G.rt.t);
    if (armed && Math.random() < 0.55) { F.noWeapon = G.rt.t + T.deduct; pop(p.x, p.y + 3, p.z, 'WEAPON DEDUCTED!', '#ff3b30', 1.6); W.burst(p.x, p.y + 1.4, p.z, (w && w.e) || '🔨', 1, { spread: 1, up: 8, size: 1.1, life: 1.2 }); }
    else { tiny = T.deduct; pop(p.x, p.y + 3, p.z, '50% OFF YOU!', '#ff3b30', 1.6); synth().chirp(1500, 300, 0.5, 'sine', 0.06); }
  }
  let sizeK = 1; function sizeTick(dt) { tiny = Math.max(0, tiny - dt); if (tiny > T.deduct - 2.5) G.moves.slow(0.1);   // short legs: slow until you are used to them
     const to = tiny > 0 ? 0.5 : 1; if (sizeK === to) return; sizeK = Math.abs(to - sizeK) < 0.02 ? to : sizeK + (to - sizeK) * Math.min(1, dt * 7); W.avatar.scale.setScalar(sizeK); W.bigK = 0; }
  const giveBack = () => { tiny = 0; F.noWeapon = 0; if (sizeK !== 1) { sizeK = 1; W.avatar.scale.setScalar(1); W.bigK = 0; } };

  // the whirlwind
  function storm() {
    if (B.wind) calmDown(); const n = LOW ? 26 : 60, o = new THREE.InstancedMesh(PLANE, PAPER, n); o.frustumCulled = false; W.scene.add(o); const a = B.obj.rotation.y; B.wind = { o, n, x: B.x - Math.sin(a) * 2.6, z: B.z - Math.cos(a) * 2.6, t: 0, cd: 0, q: M.tele({ shape: 'circle', hue: 'hit', x: B.x, z: B.z, r: 1.9 }) }; synth().noise(1.2, 0.1, 500, 0.4); sfx('whoosh');
  }
  const _o = new THREE.Object3D();
  function windTick(dt) {
    const w = B.wind; if (!w) return; w.t += dt; w.cd -= dt; const p = P(), d = dist(w, p) || 1, v = 6.6 * Math.min(1, w.t / 0.8), s = Math.min(d, v * dt); w.x += (p.x - w.x) / d * s + Math.sin(w.t * 2.2) * dt * 1.6; w.z += (p.z - w.z) / d * s + Math.cos(w.t * 1.7) * dt * 1.6; w.q.x = w.x; w.q.z = w.z; w.q.k = 0.55 + Math.sin(w.t * 8) * 0.2; M.lay(w.q);
    const y = gy(w.x, w.z), big = Math.min(1, w.t * 2) * (w.t > 10.4 ? (11 - w.t) / 0.6 : 1); for (let i = 0; i < w.n; i++) { const h = (i / w.n + w.t * 0.22) % 1, r = (0.5 + h * 2.3) * big, a = i * 2.4 + w.t * (9 - h * 4); _o.position.set(w.x + Math.cos(a) * r + Math.sin(w.t * 3 + h * 4) * h * 0.5, y + 0.2 + h * 6.5, w.z + Math.sin(a) * r); _o.rotation.set(a * 0.7, -a, h * 6); _o.scale.set(0.5 * big, 0.72 * big, 1); _o.updateMatrix(); w.o.setMatrixAt(i, _o.matrix); } w.o.instanceMatrix.needsUpdate = true;
    if (w.t > 0.9 && w.cd <= 0 && d < 1.8 && p.y - y < 3) { w.cd = 2.4; if (sting(0.75, { push: 3 }) === 'hit' && B && !pending) { W.player.vy = 13; W.player.grounded = false; pop(p.x, p.y + 2.6, p.z, 'FILED UNDER WHEEE!', '#ffffff', 1.3); } if (!B || pending) return; }
    if (w.t > 2.2 && dist(w, B) < 2.3 && !(B.open > 0) && !B.win) { calmDown(); if (B.act && B.act.off) B.act.off(); B.act = null; for (const q of B.tl) M.drop(q); B.tl.length = 0; pop(B.x, gy(B.x, B.z) + 5.6, B.z, 'PAPER CUT!', '#20c997', 2); W.burst(B.x, gy(B.x, B.z) + 2, B.z, '🧾', 14, { spread: 6, up: 8 }); G.rt.hitstop = 0.08; k.openUp(); speech('own', 4); return; }
    if (w.t > 11) calmDown();
  }
  function calmDown() { const w = B && B.wind; if (!w) return; W.scene.remove(w.o); w.o.dispose && w.o.dispose(); M.drop(w.q); B.wind = null; }

  // in triplicate: three of him; two are cut out of paper, as thin as a form. Hit the real one
  function triple(b) {
    const p = P(), a0 = rnd(0, TAU), at = [0, 1, 2].map(i => { let r = 6.2, x, z; for (; r > 3; r -= 0.6) { x = p.x + Math.cos(a0 + i * TAU / 3) * r; z = p.z + Math.sin(a0 + i * TAU / 3) * r; if (W.clearAt(x, z, 0.8) && !F.walled({ x, z })) break; } return { x, z }; }), me = Math.floor(rnd(0, 3)); b.copies = [];
    W.burst(b.x, gy(b.x, b.z) + 2, b.z, '🧾', 16, { spread: 5, up: 6 }); b.x = at[me].x; b.z = at[me].z; k.look(1e3, 1); b.scarf.at(1); at.forEach((s, i) => { W.burst(s.x, gy(s.x, s.z) + 2, s.z, '🧾', 6, { spread: 3, up: 4 }); if (i === me) return; const o = make(), c = { x: s.x, z: s.z, r: 0.9, o, a: rnd(0, 6) }; o.scale.z = 0.05; W.scene.add(o); const s2 = new THREE.Mesh(PLANE, ink('COPY', '#d11a2b')); s2.position.set(0, 2.5, 9); s2.rotation.y = 0; s2.scale.set(1.5, 0.75, 1); o.add(s2); c.hit = () => { const j = b.copies.indexOf(c); if (j < 0) return; b.copies.splice(j, 1); b.tg.splice(b.tg.indexOf(c), 1); W.scene.remove(o); const y = gy(c.x, c.z); W.burst(c.x, y + 2, c.z, '🧾', 18, { spread: 5, up: 6 }); pop(c.x, y + 4, c.z, pick(['ONLY A COPY!', 'PINK COPY!', 'JUST PAPER!']), '#ffffff', 1.4); synth().noise(0.3, 0.12, 2600, 0.8); sting(0.6, { push: 7, from: c }); }; b.copies.push(c); b.tg.push(c); });
    b.win = { t: 9, hint: T.t.HINT.triple, still: false, hit() { b.sq = 1; pop(b.x, gy(b.x, b.z) + 5.4, b.z, 'THE ORIGINAL!', '#ffc21f', 2); sfx('boom'); W.shake(0.2); k.openUp(); }, miss() { unfold(); pop(b.x, gy(b.x, b.z) + 5.2, b.z, 'ALL FILED!', '#ffffff', 1.3); }, upd() { } };
    pop(p.x, p.y + 3, p.z, 'WHICH ONE IS REAL?', '#ffffff', 1.5); speech('triple', 3); synth().chirp(700, 1400, 0.15, 'square', 0.05); synth().chirp(900, 1700, 0.15, 'square', 0.04);
  }
  function copyTick(dt) { const b = B; if (!b.copies || !b.copies.length) return; for (const c of b.copies) { c.a += dt; animate(c.o, dt, { act: 'triple', c: 0 }); c.o.position.set(c.x, gy(c.x, c.z), c.z); c.o.rotation.y = Math.atan2(c.x - P().x, c.z - P().z) + Math.sin(c.a * 1.6) * 0.95; } }
  function unfold() { if (!B || !B.copies) return; for (const c of B.copies) W.scene.remove(c.o); B.copies = null; B.tg.length = 0; }

  // ------------------------------------------------------------------ his row for cft-payback.js
  const R = {
    r: 0.95, h: 4.1, chase: true, bump: 'taxdown', count: () => 0, when: () => false /* never by itself: this file calls him */, acts: ACT, atk,
    make(t) { const n = Math.max(1, st().due || 1); t.atk = Math.min(T.atkMost, T.atk + T.atkMore * (n - 1)); t.hits = Math.min(T.hitsMost, T.hits + T.hitsMore * (n - 1)); t.open = T.t0.open; t.intro = T.t0.intro;
      ez = null; const s = st(), won = s.won || 0, lost = s.lost || 0, K = T.known; if (won + lost > 0) { ez = K; const x = Math.max(0, lost - 1); t.hits = Math.max(K.hitsMin, K.hits - K.hitsLess * x + K.hitsWon * won); t.atk = Math.max(K.atkMin, K.atk - K.atkLess * x + K.atkWon * won); t.hits = Math.min(T.hits, t.hits); t.atk = Math.min(T.atk, t.atk); t.open = K.open; t.intro = K.intro; } return make(); },
    worth: shot => (shot ? T.shot : 1) * (1 + T.gear.add * Math.min(1, Math.log(Math.max(1, F.gear())) / Math.log(T.gear.most))),
    begin(b) { B = b; b.scarf = scarfOf(b.obj); b.wait = 2.4; },
    end(b) { if (!b.ph) k.openUp(); else triple(b); },
    cut(b) { if (b.act && b.act.off) b.act.off(); clearDebt(); unfold(); b.caged = false; b.tg.length = 0; for (const e of b.things) if (e.secs > 50) { e.t = 0; e.secs = 0.05; } b.obj.userData.bag.visible = true; },
    opened(b) { calmDown(); R.cut(b); },
    phase(b) { if (b.lastPh === b.ph) return; b.lastPh = b.ph; if (b.ph) { F.heal(F.maxHp() * (ez ? ez.refund : T.refund)); const p = P(); pop(p.x, p.y + 2.9, p.z, 'TAX REFUND! +❤️', '#20c997', 1.6); b.obj.userData.talk = 4; W.burst(b.x, gy(b.x, b.z) + 3, b.z, '🧾', 26, { spread: 9, up: 9, grav: 4, life: 2.2 }); } },
    tick(b, dt) { windTick(dt); if (B !== b) return; copyTick(dt); if ((b.clearT = (b.clearT || 0) - dt) <= 0) { b.clearT = 1.5; for (const m of F.monsters.slice()) if (!m.guard && !m.outpost && !m.event && !m.own && !m.dead && dist(m, b) < 45) F.shoo(m); }   /* he works alone */ },
    anim(b, dt, v, dizzy) { const u = b.obj.userData; u.slam = Math.max(0, (u.slam || 0) - dt); const id = u.slam > 0 ? 'slam' : b.act ? b.act.id : b.win ? 'triple' : null; animate(b.obj, dt, { v: b.act ? 0 : v, dizzy: dizzy || b.leaving > 0, act: id, c: b.act ? Math.min(1, b.act.t / b.act.T) : 0 }); b.obj.updateMatrixWorld(); b.scarf.at(); },
    won, leave(b) { calmDown(); clearDebt(); unfold(); if (b.scarf) b.scarf.off(); giveBack(); B = null; },
  };
  Y.add(ID, R, T.t);
  S.on = () => !!B && !B.leaving; S.frozen = () => !!(sc && sc.loss);   // cft-game step(): people and cars stand still too

  // ------------------------------------------------------------------ settled, won, lost
  function settle() { const s = st(); s.paid = Math.max(s.paid || 0, s.test ? 0 : s.due || 0, millions()); delete s.test; delete s.due; delete s.left; delete s.step; delete s.on; }
  function won(b) {
    const s = st(), n = Math.max(1, s.due || 1); s.won = (s.won || 0) + 1; s.free = G.save.day + T.free.days; G.addXp(T.xp[0] + T.xp[1] * G.level(), 'monster'); G.addMoney(T.reward + T.rewardMore * (n - 1), 'back from the Tax Man'); settle(); s.rest = s.paid + T.rest; giveBack();   // after the reward: that never calls him
    const y = gy(b.x, b.z), o = STAMP(); W.scene.add(o); o.position.set(b.x + 4, y + 22, b.z); fx.push({ o, t: -0.6, secs: 1.6, tick(e, c) { const k2 = Math.min(1, e.t / 0.35); o.position.y = y + (1 - k2 * k2) * 22 + (c > 0.6 ? (c - 0.6) * 50 : 0); if (k2 >= 1 && !e.hit) { e.hit = 1; sfx('boom'); W.shakeAt(b.x + 4, b.z, 0.5, 40); mark('PAID IN FULL', '#0f9d58', b.x + 4, b.z, 9, 14); U.confetti(); } } });
    U.log.add({ kind: 'street', e: '🧾', who: 'The Tax Man', text: 'PAID IN FULL. ' + fmt(T.reward + T.rewardMore * (n - 1)) + ' back. Tax free until day ' + s.free + '. He does not come back before you have ' + fmt(nextAt()) + '. The big stamp is yours: it comes down with your hits.' }); if (G.saveNow) G.saveNow('now');
  }
  // you went down in his fight (cft-fun F.hurt): no blackout. Half is gone from the save this very moment; the scene comes next step
  S.lost = function () {
    if (pending || (sc && sc.loss)) return true; if (!S.on() || !Y.fighting()) return false;
    const g = G.save, s = st(), a = Math.max(0, Math.round(g.money || 0)), b = T.savings ? Math.max(0, Math.round(g.savings || 0)) : 0, all = a + b, taken = Math.floor(all * T.take), tb = Math.floor(b * T.take), ta = Math.min(a, taken - tb);
    settle(); g.money = a - ta; if (T.savings) g.savings = b - tb; s.n = (s.n || 0) + 1; s.lost = (s.lost || 0) + 1;
    s.receipt = { no: s.n, before: all, taken: ta + tb, left: all - ta - tb, pocket: [a, a - ta], bank: [b, b - tb], day: g.day, seen: false }; S.shown = a; pending = s.receipt; g.fun.hp = Math.max(1, F.maxHp() * T.wake); giveBack();
    U.log.add({ kind: 'street', e: '🧾', who: 'The Tax Man', text: 'Receipt no. ' + s.n + '. Before: ' + fmt(all) + '. Taken: ' + fmt(ta + tb) + '. Left: ' + fmt(all - ta - tb) + '.' }); G.log('The Tax Man took ' + fmt(ta + tb), '🧾'); api.bump('taxed', ta + tb);
    if (G.saveNow) G.saveNow('now'); return true;
  };
  S.interest = () => (st().free >= G.save.day ? T.free.interest : 1);

  // ------------------------------------------------------------------ a scene of his: sc = {t, tick(dt) -> true when over, end()}. The city stands still
  const sub = document.createElement('div'); sub.className = 'cft-tax-sub'; sub.hidden = true; shell.insertBefore(sub, shell.querySelector('[data-layer]'));
  const pill = document.createElement('div'); pill.className = 'cft-tax-pill'; pill.hidden = true; pill.innerHTML = '<b>FINAL NOTICE</b><i></i>'; shell.insertBefore(pill, sub);
  const big = document.createElement('div'); big.className = 'cft-tax-big'; big.hidden = true; big.innerHTML = '<small>YOUR MONEY</small><b></b>'; shell.insertBefore(big, sub);
  function open(o) { U.clearBanners(); sc = Object.assign({ t: 0, objs: [] }, o); G.rt.busy = true; shell.classList.add('taxed'); }   // the mouse stays caught: letting go of it opened the phone, and you need it for the fight
  function close() { const o = sc; sc = null; if (!o) return; for (const q of o.objs) W.scene.remove(q); if (o.actor) { W.removeObj(o.actor); } if (o.scarf) o.scarf.off(); W.cine = null; sub.hidden = big.hidden = true; shell.classList.remove('taxed'); G.rt.busy = false; G.rt.last = performance.now(); if (o.end) o.end(); }
  const speak = (kind, u) => { const l = T.t.LINES[kind], t = pick(l); sub.textContent = t; sub.hidden = false; if (u) u.talk = 1 + t.length * 0.055; if (G.cine && G.cine.tell) G.cine.tell(ID, t, { pri: 5, keep: 14 }); return t; };
  const cam = (px, py, pz, lx, ly, lz, fov, pose, face) => { const c = W.cine || (W.cine = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 }); c.pos.set(px, py, pz); c.look.set(lx, ly, lz); c.fov = fov || 50; c.pose = pose || null; c.face = face; }, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const tall = () => innerHeight > innerWidth;
  // he lands on a stamp as big as a van, tips his hat, and says what he came for
  function arrive(again) {
    const s = st(); s.on = 1; for (const m of F.monsters.slice()) if (!m.guard && !m.outpost && !m.event && dist(m, P()) < 60) F.shoo(m); if (W.ride().mode !== 'foot') G.offRide();
    delete Y.save()[ID + '_p']; const b = Y.start(ID, again); if (!b) return false; b.next = null; b.wait = 1.2; s.step = 3; pill.hidden = true; G.dirty(true);
    const x = b.x, z = b.z, y = gy(x, z), p = P(), yaw = Math.atan2(x - p.x, z - p.z), o = STAMP(); W.scene.add(o); o.rotation.y = yaw; const fx0 = -Math.sin(yaw), fz0 = -Math.cos(yaw); let hit = false, said = false; b.obj.rotation.y = yaw;
    open({ objs: [o], tick(dt) {
      const t = this.t, d = clamp(t / 0.9, 0, 1), h = (1 - d * d) * 34, sink = t > 1.9 ? ease((t - 1.9) / 0.7) * 3.8 : 0; o.position.set(x, y + h - sink * 1.05, z); b.obj.position.set(x, y + Math.max(0, h + 3.62 - sink * 0.955), z);
      if (d >= 1 && !hit) { hit = true; W.shake(0.6); sfx('boom'); mark('OVERDUE', '#4a2fb0', x + fx0 * 3, z + fz0 * 3, 7, 9); W.burst(x, y + 0.5, z, '🧾', 22, { spread: 9, up: 7 }); W.burst(x, y + 0.5, z, '🪙', 10, { spread: 7, up: 8 }); }
      if (t > 0.9 && !said) { said = true; const l = T.t.LINES[again ? 'again' : 'hello'], was = G.cine && G.cine.tellLog ? G.cine.tellLog.filter(q => q.id === ID).pop() : null; sub.textContent = was ? was.raw : l[0]; sub.hidden = false; b.obj.userData.talk = 5; }   // Y.start said it already
      animate(b.obj, dt, { act: t < 1.2 ? 'open' : t > 2.7 && t < 4 ? 'bow' : null, c: 0, tip: t > 2.8 && t < 4.1 ? Math.sin((t - 2.8) / 1.3 * Math.PI) * 0.4 : 0 }); b.obj.updateMatrixWorld(); b.scarf.at(t < 0.05);
      const s2 = 0.55 + t * 0.03, back = tall() ? 9.5 : 7.2, a = yaw + Math.PI + s2 * 0.8 * (this.side || 1); if (!this.side) { this.side = 1; for (const q of [1, -1]) { const a2 = yaw + Math.PI + 0.5 * q; if (!W.heightAt(x + Math.sin(a2) * back, z + Math.cos(a2) * back)) { this.side = q; break; } } }
      cam(x + Math.sin(a) * back, y + 1.0, z + Math.cos(a) * back, x, y + 2.3 + Math.max(0, 1 - t) * 6 - ease(t / 2) * 0.2, z, 50, null, Math.atan2(p.x - x, p.z - z)); return t > (again ? 5 : 7.2) || (this.skip && t > 1.6);
    }, end() { if (B) { B.obj.position.y = y; B.wait = 1; if (!again) Y.lecture(); } } });
    return true;
  }
  // ---- time stops: your balance stands in the street, he saws it in half with the red tape, one half runs into his briefcase
  function stage(w) {   // where there is room for it: {x, z, yaw}; the camera stands at +z' of it
    const p = P(), back = w.back, hit = (x, z) => W.heightAt(x, z) > 0.5; let best = null, bs = -1e9;   // houses lean out over the pavement: keep three metres off them, best in the middle of a street
    for (let gx = -8; gx <= 8; gx++) for (let gz = -8; gz <= 8; gz++) {
      const c = { x: p.x + gx * 3, z: p.z + gz * 3 }, far = Math.hypot(gx, gz) * 3; if (far > 25 || hit(c.x, c.z)) continue; const mid = W.onStreet(c.x, c.z) ? 3 : 0;
      for (let i = 0; i < 16; i++) { const yaw = i / 16 * TAU, ux = Math.sin(yaw), uz = Math.cos(yaw), cx = c.x + ux * back, cz = c.z + uz * back; let v = mid - far * 0.07; if (!W.clearAt(cx, cz, 3)) v -= 9; if (v <= bs) continue;
        for (let j = 0; j <= 6 && v > bs; j++) { const s = (j / 6 - 0.5) * (w.w + 4); if (hit(c.x + uz * s, c.z - ux * s)) v -= 2; }
        for (let j = 1; j <= 6 && v > bs; j++) { const s = j / 6 * back, h = Math.max(3, (w.w / 2 + 2) * (1 - j / 7)); for (const o of [-h, 0, h]) if (hit(c.x + ux * s + uz * o, c.z + uz * s - ux * o)) v -= o ? 1.5 : 4; }
        if (W.onStreet(cx, cz)) v += 2; if (v > bs && W.nearestKind) { const m = w.w / 2 - 1; for (const [a, b, e, c2] of [[0, back, 5, 3], [0, back * 0.55, 4.5, 3], [m, 1.3, 3.2, 3], [-m, 2.5, 3, 2], [0, 0.5, 3.5, 2]]) if (v > bs && W.nearestKind(c.x + ux * b + uz * a, c.z + uz * b - ux * a, e, 'tree')) v -= c2; } if (v > bs) { bs = v; best = { x: c.x, z: c.z, yaw }; } } }
    return best;
  }
  function foreclose(rc) {
    const port = tall(), txt = fmt(rc.before), rest = fmt(rc.left), whole = number(txt), scale = Math.min(port ? 6.4 / whole.userData.w : 10.5 / whole.userData.w, 1.9), w = whole.userData.w * scale, fov = 50, hf = Math.tan(fov * Math.PI / 360) * (innerWidth / innerHeight), back = Math.max(port ? 13 : 11.5, w * 0.5 / hf * (port ? 1.12 : 1.3)), A = stage({ w: w + 4, back }), y = gy(A.x, A.z), ux = Math.sin(A.yaw), uz = Math.cos(A.yaw), rx = uz, rz = -ux;   // u: towards the camera, r: to its right
    const at = (r, u) => ({ x: A.x + rx * r + ux * u, z: A.z + rz * r + uz * u }), mid = y + (port ? 4.4 : 2.0) + scale * 0.9, root = new THREE.Group(); root.position.set(A.x, mid, A.z); root.rotation.y = A.yaw; root.scale.setScalar(scale); W.scene.add(root); root.add(whole);
    const top = number(txt, 1), low = number(txt, -1), left = number(rest); top.visible = low.visible = left.visible = false; root.add(top, low, left);
    const man = make(), mp = at(port ? 1.6 : w / 2 + 1.0, port ? 1.6 : 1.3); W.scene.add(man); man.position.set(mp.x, gy(mp.x, mp.z), mp.z); const scarf = scarfOf(man); man.userData.bag.visible = false; const turn = v => { man.rotation.y = v; };
    const bagAt = at(port ? 2.4 : w / 2 - 0.9, port ? 3.2 : 2.9), bag = new THREE.Group(), bagC = bagOf(1.25); bagC.position.y = 0.98; bagC.rotation.y = Math.PI; bagC.userData.jaw.rotation.x = -0.45; bag.add(bagC); bag.position.set(bagAt.x, gy(bagAt.x, bagAt.z) + 0.25, bagAt.z); bag.rotation.set(-Math.PI / 2 + 0.12, 0, 0); const bagG = new THREE.Group(); bagG.position.copy(bag.position); bagG.rotation.y = A.yaw; bag.position.set(0, 0, 0); bagG.add(bag); W.scene.add(bagG);
    const you = at(port ? -1.7 : -w / 2 + 1.4, port ? 3.4 : 3.6), p = P(), from = { x: p.x, y: p.y, z: p.z }; p.x = you.x; p.z = you.z; p.y = gy(p.x, p.z); W.player.vel.x = W.player.vel.z = W.player.vy = 0; const youFace = Math.atan2(p.x - A.x, p.z - A.z);
    const tape = strip(24, 0.3, TAPE); W.scene.add(tape.o); tape.o.visible = false; const N = LOW ? 90 : 220, coins = new THREE.InstancedMesh(COING, COINM, N); coins.frustumCulled = false; coins.count = 0; W.scene.add(coins); const seed = Array.from({ length: N }, () => [rnd(-0.5, 0.5), rnd(0.02, 0.85), rnd(0, 1), rnd(0, 6), rnd(1.5, 4)]);
    big.hidden = false; const bigN = big.querySelector('b'); bigN.textContent = txt; let step = 0, snd = 0, shownAll = rc.before; const v0 = new THREE.Vector3(), once = (n, fn) => { if (step < n) { step = n; fn(); } };
    if (W.mood) W.mood(null, 'worried', 8);
    const TT = { drop: 1.5, saw: 2.6, cut: 5.6, pour: 6.8, done: 11.2, paper: 12.6 };
    open({ loss: true, objs: [root, bagG, tape.o, coins], actor: man, scarf, tick(dt) {
      const t = this.t; if (this.skip && t < TT.done && (st().lost || 0) > 1 && t > 2) { this.t = Math.max(t, TT.done); }
      // the number falls into the street, digit by digit
      whole.children.forEach((m, i) => { const c = clamp((t - 0.15 - i * 0.07) / 0.5, 0, 1); m.position.y = (1 - c * c) * 9 + (c >= 1 ? Math.max(0, Math.sin(clamp((t - 0.65 - i * 0.07) / 0.3, 0, 1) * Math.PI)) * 0.18 : 0); });
      if (t < TT.drop && (snd -= dt) <= 0 && t > 0.6) { snd = 0.09; synth().chirp(200 + t * 90, 120, 0.09, 'triangle', 0.07); }
      let act = null, c = 0;
      if (t > TT.drop) once(1, () => { speak('saw', man.userData); pop(A.x, mid + scale * 1.4, A.z, 'TIME STANDS STILL', '#ffffff', 1.2); });
      // red tape through the middle, to and fro
      if (t > TT.saw && t < TT.cut) { const s = (t - TT.saw) / (TT.cut - TT.saw), o = Math.sin(t * 13) * 0.9, cutX = w / 2 - s * w; tape.o.visible = true; act = 'saw'; c = t * 13; tape.q.forEach((q, i) => { const r = (i / 23 - 0.5) * (w + 4.4) + o, f = Math.max(0, 1 - Math.abs(i / 23 - 0.5) * 2), h = at(r, r > cutX ? 0 : 0.22 + scale * 0.16); q.x = h.x; q.z = h.z; q.y = mid + Math.sin(i * 1.3 + t * 40) * 0.03 - f * 0.02; }); tape.lay(); if ((snd -= dt) <= 0) { snd = 0.12; synth().noise(0.13, 0.12, o > 0 ? 1500 : 1000, 2.5); const h = at(cutX, 0.4); W.burst(h.x, mid, h.z, pick(['✨', '🪙', '⚡']), 2, { spread: 2.5, up: 3, size: 0.4, life: 0.6 }); } root.position.y = mid + Math.sin(t * 40) * 0.012; }
      if (t > TT.cut) { once(2, () => { whole.visible = false; top.visible = low.visible = true; tape.o.visible = false; pop(A.x, mid + scale * 1.6, A.z, 'HALF!', '#ff3b30', 2.4); sfx('boom'); W.shake(0.4); speak('half', man.userData); G.sfx.fail(); if (W.mood) W.mood(null, 'sad', 14); }); }
      if (t > TT.cut) { const s = ease((t - TT.cut) / 0.9); top.position.set(s * 0.12, s * 0.42, s * 0.25); top.rotation.set(s * 0.2, 0, -s * 0.05); act = act || (t < TT.pour ? 'open' : t < TT.done ? 'tornado' : null); c = c || t * 0.12; }
      // the upper half crumbles into coins, and they run into his briefcase while the counter runs down
      if (t > TT.pour) { const s = clamp((t - TT.pour) / (TT.done - TT.pour), 0, 1), n = top.children.length; top.children.forEach((m, i) => { const q = clamp(s * 1.25 * n - i, 0, 1); m.scale.setScalar(Math.max(0.001, 1 - q)); m.rotation.z = q * 2; m.position.z = q * 0.8; });
        coins.count = s < 1 ? N : 0; for (let i = 0; i < N; i++) { const e = seed[i], f = ((s * 5.5 + e[2]) % 1), x = (clamp(s * 1.15 + e[0] * 0.28, 0, 1) - 0.5) * w, a = at(x, 0.5), g = f * f; _o.position.set(a.x + (bagAt.x - a.x) * f, mid + e[1] * scale * (1 - f) + Math.sin(f * Math.PI) * e[4] * 0.8 + (bagG.position.y + 0.3 - mid) * g, a.z + (bagAt.z - a.z) * f); _o.rotation.set(t * 9 + e[3], e[3] + t * 5, 0); _o.scale.setScalar(s < 0.03 ? 0.01 : 1.25); _o.updateMatrix(); coins.setMatrixAt(i, _o.matrix); } coins.instanceMatrix.needsUpdate = true; bagG.scale.setScalar(1 + Math.abs(Math.sin(t * 16)) * 0.05 * (s < 1 ? 1 : 0));
        shownAll = Math.round(rc.before - rc.taken * ease(s)); S.shown = Math.round(rc.pocket[0] + (rc.pocket[1] - rc.pocket[0]) * ease(s)); const x = fmt(shownAll); if (bigN.textContent !== x) bigN.textContent = x; big.classList.toggle('run', s < 1); if (s < 1 && (snd -= dt) <= 0) { snd = 0.07; synth().chirp(1700 - s * 1100, 1500 - s * 1000, 0.05, 'square', 0.035); if (Math.random() < 0.35) G.sfx.coin(); U.hud.bump('money'); } }
      if (t > TT.done) once(3, () => { top.visible = low.visible = false; left.visible = true; sfx('thump'); G.sfx.cash(); pop(A.x, mid + scale * 1.5, A.z, '-' + fmt(rc.taken), '#ff3b30', 2); W.burst(A.x, mid, A.z, '💨', 10, { spread: w * 0.6, up: 3 }); });
      if (t > TT.done) { const s = clamp((t - TT.done) / 0.35, 0, 1); left.scale.setScalar(0.3 + 0.7 * s + Math.sin(s * Math.PI) * 0.15); }
      if (t > TT.paper) once(4, () => { speak('receipt', man.userData); receipt(rc, () => { if (sc) sc.signed = sc.t; speak('bye', man.userData); }); });
      if (this.signed != null) { const s = t - this.signed; act = s < 2.2 ? 'bow' : 'open'; this.tip = s > 0.3 && s < 2.2 ? Math.sin(clamp((s - 0.3) / 1.7, 0, 1) * Math.PI) * 0.5 : 0; if (s > 2.4) { man.position.y = gy(mp.x, mp.z) + (s - 2.4) * (s - 2.4) * 16; if (step < 6) { step = 6; bagG.visible = false; man.userData.bag.visible = true; W.burst(mp.x, gy(mp.x, mp.z) + 1, mp.z, '🧾', 14, { spread: 5, up: 6 }); sfx('whoosh'); } } }
      turn(act === 'saw' || !act || act === 'tornado' ? A.yaw + Math.PI + (port ? 0.25 : 0.45) : A.yaw + Math.PI + 0.2); animate(man, dt, { act: act || 'triple' /* arms wide, the hammer out of his face */, c, tip: this.tip || 0 }); man.updateMatrixWorld(); scarf.at();
      const push = ease(t / 9), bk = back * (1.06 - push * 0.08), sway = Math.sin(t * 0.25) * 0.8, cy = y + (port ? 3.4 : 2.7), ly = port ? y + 3.9 : y + 2.35, e = at(sway, bk); cam(e.x, cy, e.z, A.x, ly, A.z, fov, null, youFace); return this.signed != null && t - this.signed > 3.6;
    }, end() { p.x = from.x; p.y = from.y; p.z = from.z; finish(rc); } });
  }
  function finish(rc) { rc.seen = true; S.shown = null; G.save.fun.hp = Math.max(1, F.maxHp() * T.wake); U.hud.bump('money'); G.dirty(true); if (G.saveNow) G.saveNow('now'); U.banner('🧾 ' + fmt(rc.taken) + ' taken', 'You have ' + fmt(rc.left) + ' left. The receipt is in your messages. You know his routine now: next time he is weaker.', 'fail'); if (G.moves && G.moves.thrown) G.moves.thrown(); }
  // the receipt: long, silly, and it wants your signature
  function receipt(rc, done) {
    const Q = T.RECEIPT, row = (a, b, c) => '<div class="' + (c || '') + '"><span>' + a + '</span><i></i><b>' + b + '</b></div>', bank = rc.bank && rc.bank[0] > 0;
    const ov = U.overlay('<div class="cft-tax-rc" role="dialog" aria-label="Receipt"><header>' + Q.head + '</header><p>' + Q.no + rc.no + ' · day ' + rc.day + '</p>' + Q.extras.map(e => row(e[0], Q.incl, 's')).join('') + '<hr>' + row(Q.rows[0], fmt(rc.before), 'b') + row(Q.rows[1], '-' + fmt(rc.taken), 't') + row(Q.rows[2], fmt(rc.left), 'l') + (bank ? row('of which in your pocket', fmt(rc.pocket[1]), 's') + row('of which in the bank', fmt(rc.bank[1]), 's') : '') + '<em>TAKEN</em><p>' + Q.foot + '<br>' + Q.beat + '</p><button type="button" class="cft-btn" data-sign disabled>' + Q.btn + '</button></div>', 'cft-center cft-tax-ov');
    const b = ov.el.querySelector('[data-sign]'); let off = false; const key = e => { if (e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); } }; window.addEventListener('keydown', key, true); dead.push(() => window.removeEventListener('keydown', key, true));
    synth().noise(0.9, 0.05, 1800, 3); setTimeout(() => { if (!alive) return; b.disabled = false; b.focus({ preventScroll: true }); }, 1500); b.addEventListener('click', () => { if (off || b.disabled) return; off = true; window.removeEventListener('keydown', key, true); rc.seen = true; G.dirty(true); G.sfx.snap(); ov.close(); done(); }); S.rc = b;
  }
  const skip = e => { if (sc && sc.t > 0.8 && !U.isOpen() && (e.type === 'pointerdown' || e.code === 'Space' || e.code === 'Enter')) sc.skip = true; }; window.addEventListener('pointerdown', skip); window.addEventListener('keydown', skip);

  // ------------------------------------------------------------------ before he comes: letters from the sky, stamps in the street, a countdown
  function letters(n, secs) {
    if (sheets) { W.scene.remove(sheets.o); sheets = null; } n = LOW ? Math.ceil(n / 2) : n; const o = new THREE.InstancedMesh(PLANE, PAPER, n); o.frustumCulled = false; W.scene.add(o); sheets = { o, t: 0, secs, l: Array.from({ length: n }, (q, i) => ({ a: rnd(0, TAU), r: 2 + rnd(0, 12), d: rnd(0, secs * 0.45), p: rnd(0, 6), s: rnd(0.45, 0.8) })), x: P().x, z: P().z };
  }
  function lettersTick(dt) { const s = sheets; if (!s) return; s.t += dt; let y = gy(s.x, s.z); s.l.forEach((e, i) => { const t = s.t - e.d, h = Math.max(0.05, 13 - Math.max(0, t) * 3.2), land = h <= 0.05, end = s.secs - s.t < 1 ? Math.max(0.01, s.secs - s.t) : 1; _o.position.set(s.x + Math.cos(e.a) * e.r + (land ? 0 : Math.sin(t * 2.2 + e.p) * 0.9), y + h + 0.04 * (i % 4), s.z + Math.sin(e.a) * e.r + (land ? 0 : Math.cos(t * 1.7 + e.p) * 0.7)); _o.rotation.set(-Math.PI / 2 + (land ? 0 : Math.sin(t * 3 + e.p) * 0.9), 0, e.p); _o.scale.setScalar(t < 0 ? 0.001 : e.s * end); _o.updateMatrix(); s.o.setMatrixAt(i, _o.matrix); }); s.o.instanceMatrix.needsUpdate = true; if (s.t >= s.secs) { W.scene.remove(s.o); sheets = null; } }
  function smallStamp() { const p = P(), a = rnd(0, TAU), r = rnd(3.5, 7), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!W.clearAt(x, z, 0.8)) return; const o = STAMP(), y = gy(x, z); o.scale.setScalar(0.34); o.rotation.y = a; W.scene.add(o); fx.push({ o, t: 0, secs: 1, tick(e, c) { o.position.set(x, y + (c < 0.4 ? (1 - c / 0.4) * 12 : Math.max(0, c - 0.6) * 30), z); if (c >= 0.4 && !e.hit) { e.hit = 1; mark('FINAL NOTICE', '#d11a2b', x, z, 2.4, 9); synth().chirp(170, 90, 0.12, 'sine', 0.08); } } }); }
  const RUN = { race: 1, chase: 1, escort: 1, defend: 1, dance: 1, rush: 1, speed: 1, ufo: 1, slimes: 1, goose: 1, tag: 1 };
  function step() { const s = G.save, id = s.track, m = id && s.m[id] && s.m[id].s === 'active' && G.getM(id), q = m && m.steps && m.steps[s.m[id].st || 0]; return !!q && !!RUN[q.do]; }
  // may he come now? hard: nothing else could go on beside him; soft (patience): you are driving, a step of a mission is running
  function fit() {
    if (!free() || Y.boss || !F.awake() || G.rt.race || G.rt.chase || (G.camp && G.camp.megaNear(80)) || F.event || (G.snag && G.snag.g) || (G.cine && G.cine.playing) || U.talking() || (F.chasers && F.chasers.length)) return false; const p = P(); if (W.player.climb || W.tether || p.y - gy(p.x, p.z) > 2.5) return false;
    return waitT > T.patience || (onFoot() && !step());
  }
  function letter(i) { const n = T.NOTICE[i]; letters([16, 26, 36][i], 9); U.banner(n[0], n[1], i === 2 ? 'fail' : 'note'); U.log.add({ kind: 'street', e: '🧾', who: 'The Tax Man', text: n[1] }); synth().noise(0.6, 0.05, 1300, 1); if (G.sfx.low) G.sfx.low(3); }
  // He says himself how to keep him away (2027-01-01, the user: "tax man should say what to do to avoid him.. like you should just pay a charity"): from the first
  // letter on every bank and community centre takes a gift, the nearest one is on the map, and the gift sends him back (recount)
  const till = () => { const p = P(); let b = null, bd = 1e9; for (const q of G.allPlaces()) if (q.kind === 'bank' || q.kind === 'community') { const d = Math.hypot(q.pin.x - p.x, q.pin.z - p.z); if (d < bd) { bd = d; b = q; } } return b ? { q: b, d: bd } : null; };
  function advice() {
    const s = st(), l = T.t.LINES.avoid[0], n = till(); s.told = 1; if (G.cine && G.cine.tell) G.cine.tell(ID, l, { pri: 5, keep: 14 }); U.log.add({ kind: 'street', e: '🧾', who: 'The Tax Man', text: l });
    U.tip('🫙 To keep the Tax Man away: do not carry a million in cash. Give what is over to charity at any bank or community centre, or put it into savings: he only counts your pocket.' + (n ? ' The nearest is ' + (n.q.name || D.KINDS[n.q.kind].n) + ', ' + Math.round(n.d) + ' m from here (🫙 on the map).' : ''));
  }
  S.markers = list => { const s = st(); if (!s.due || s.on || s.test || S.on() || sc || total() < nextAt()) return; const n = till(); if (n) list.push({ x: n.q.pin.x, z: n.q.pin.z, color: '#35e06a', r: 9, emoji: '🫙', ring: '#1f1a3d', edge: true, top: true }); };
  function coming(dt) {
    const s = st(); if (s.left == null) { s.left = s.on ? T.again : T.notice; s.step = s.on ? 2 : 0; if (s.on) { letters(20, 9); U.banner(T.BACK[0], T.BACK[1], 'fail'); } }
    if (!s.on || s.step < 2) { const all = T.notice; if (s.step < 1) { s.step = 1; letter(0); advice(); G.dirty(); } else if (s.step < 2 && s.left < Math.min(all * 0.5, s.all ? s.all * 0.5 : 1e9)) { s.step = 2; letter(1); } }
    if (Y.boss) { pill.hidden = true; return; } if (s.left > T.countdown || fit()) s.left -= dt; else waitT += dt;
    if (s.step === 2 && s.left <= T.countdown) { s.step = 3; if (!s.on) letter(2); }
    const show = s.left <= T.countdown && free(); if (pill.hidden === show) pill.hidden = !show; if (show) { const n = Math.max(0, Math.ceil(s.left)) + ''; if (pill.lastChild.textContent !== n) { pill.lastChild.textContent = n; G.sfx.tick(); if (n % 2) smallStamp(); } }
    if (s.left <= 0) { s.left = 0; if (fit()) { waitT = 0; delete s.all; arrive(!!s.on); } }
  }

  // ------------------------------------------------------------------ his present: every few seconds your hit brings down the big stamp
  let stamping = false;
  S.stamp = function (m, w) {
    const s = st(); if (!s.won || stamping || !(w.dmg > 0) || m.introFoe || m.own || G.rt.t < stampAt) return; const Q = T.stamp; stampAt = G.rt.t + Math.max(Q.cdMin, Q.cd - Q.cdLess * (s.won - 1)); const o = STAMP(), x = m.x, z = m.z, y = gy(x, z); o.rotation.y = rnd(0, TAU); W.scene.add(o); o.position.set(x, y + 15, z);
    fx.push({ o, t: 0, secs: 0.95, tick(e, c) { const d = Math.min(1, e.t / 0.32); o.position.y = y + (1 - d * d) * 15 + Math.max(0, c - 0.6) * 45; if (d < 1 || e.hit) return; e.hit = 1; mark('PAID', '#0f9d58', x, z, 5, 3.5); W.shakeAt(x, z, 0.3, 18); let any = 0; stamping = true;
      try { for (const f of F.monsters.slice()) if (!f.dead && !f.hidden && !f.introFoe && Math.hypot(f.x - x, f.z - z) < Q.r) { any++; F.hitMonster(f, { dmg: f.mhp * (f.def.boss || f.guard || f.captain || f.champ || f.def.rare ? Q.big : Q.share), knock: 5, stun: 1, type: 'bonk', auto: true, word: pick(['PAID!', 'STAMPED!', 'APPROVED!', 'FILED!']) }, { x: 0, z: 1 }); } } finally { stamping = false; } if (any) sfx('boom'); api.bump('taxstamps'); } });
  };

  // ------------------------------------------------------------------ giving it away (mission s-charity): under the next million he has nothing to come for
  // In the save: save.taxman.given (all you gave), .auto (the order: everything you earn goes there), .nudge (Rosa's hint was shown)
  // the next million he comes for: the very next one, or T.rest further on once you beat him (saves from before that rule count from what they settled)
  const nextN = () => { const s = st(); if (s.won && s.rest == null) s.rest = (s.paid || 0) + T.rest; return Math.max((s.paid || 0) + 1, s.rest || 0); };
  const nextAt = () => nextN() * T.million, late = () => !!(st().on || S.on() || sc || pending);
  S.canGive = () => { const m = G.save.m['s-charity']; return !!(st().told || st().given || st().auto || (m && m.s === 'done')); };
  S.giving = () => ({ given: st().given || 0, auto: !!st().auto, limit: nextAt(), over: total() >= nextAt() ? Math.ceil(total() - nextAt() + T.give.slack) : 0, late: late() });
  S.give = function (n, quiet) {
    const g = G.save, s = st(); n = Math.floor(Math.min(n, (g.money || 0) + (g.savings || 0))); if (!(n > 0) || S.on() || sc || pending) return 0;
    const a = Math.min(n, Math.floor(g.money || 0)); g.money -= a; g.savings = Math.max(0, (g.savings || 0) - (n - a)); s.given = (s.given || 0) + n; G.bump('given', n);
    if (!quiet) { let h = 0; for (const q of T.give.happy) if (n >= q[0]) h = q[1]; G.addHappy(h); } U.feed('🫙', fmt(n) + ' for Nonna Rosa\'s kitchen'); U.hud.bump('money'); recount(); G.dirty(true); return n;
  };
  S.standing = on => { const s = st(); if (on) s.auto = 1; else delete s.auto; G.dirty(true); };   // on: what you earn goes to her and not to your pocket (G.earn -> cft-bank.js take)
  // his letters are out, but there is no million any more: he turns round. Not once the fight has begun
  function recount() { const s = st(); if (!s.due || late()) return; const n = millions(); if (n >= nextN()) { s.due = n; return; } delete s.due; delete s.left; delete s.step; delete s.all; delete s.test; waitT = 0; pill.hidden = true; U.banner('🫙 Nothing to count', 'You do not carry a million any more, so the Tax Man turned round at the corner. He looked very sad.', 'done'); }

  // ------------------------------------------------------------------ every frame
  S.tick = function (dt, still) {
    if (!alive) return;
    if (sc) { sc.t += dt; let over = false; try { over = sc.tick(dt); } catch (e) { const was = sc; close(); if (was.loss) finish(st().receipt); throw e; } if (sc && over) close(); fxTick(dt); lettersTick(dt); return; }
    if (pending) { const r = pending; pending = null; Y.leave(); foreclose(r); return; }
    if (!still) { fxTick(dt); lettersTick(dt); sizeTick(dt); }
    if (still || !dt || G.state() !== 'play') { pill.hidden = true; return; }
    const s = st(); if (s.receipt && !s.receipt.seen && free()) { const rc = s.receipt; S.shown = null; receipt(rc, () => { finish(rc); }); return; }   // you closed the game in the middle of it
    if (calm()) return;
    if ((lookT -= dt) <= 0) { lookT = 0.5; if (!G.dreaming()) { if (!s.nudge && !S.canGive() && total() >= nextAt() * 0.7 && G.save.m['c2-room'] && G.save.m['c2-room'].s === 'done') { s.nudge = 1; U.log.add({ kind: 'street', e: '🫙', who: 'Nonna Rosa', text: 'You are nearly a millionaire, and a man in a tall hat likes millionaires. Come and see me at the community centre first: "Too Many Zeros".' }); U.feed('🫙', 'A message from Nonna Rosa'); } } if (s.due && !s.test) recount(); /* spent, or put into the bank */ const n = millions(); if (!G.dreaming() && n >= nextN() && n > (s.due || 0)) { const first = !s.due; s.due = n; if (first) { delete s.left; waitT = 0; G.dirty(true); } } }
    if (s.due && !S.on()) coming(dt); else pill.hidden = true;
  };
  // ---- the play-test panel
  S.now = () => { if (sc) return false; Y.leave(); const s = st(); s.test = !s.due; s.due = Math.max(1, s.due || 0, millions()); s.left = 0; s.step = 3; return arrive(false); };
  S.notice = secs => { const s = st(); s.test = !s.due; s.due = Math.max(1, s.due || 0, millions()); s.left = s.all = secs; s.step = 0; delete s.on; };
  S.lose = () => { if (sc) return false; if (total() < 100) G.save.money = 1234567; if (!S.on()) { S.now(); if (sc) close(); } return S.lost(); };
  S.win = () => { if (sc && !sc.loss) close(); if (!S.on()) { S.now(); if (sc) close(); } if (!B) return false; Y.hush(); B.ph = 2; k.openUp(); B.hp = 0.5; Y.test.hurt({ word: 'CRIT', stun: 2 }); return true; };
  S.test = { ACT, get sc() { return sc; }, get b() { return B; }, get pending() { return pending; }, fit, millions, settle, triple: () => triple(B), storm: () => storm(), close: () => close(), step, arrive, get wait() { return waitT; }, set wait(v) { waitT = v; }, deducted, get tiny() { return tiny; }, set tiny(v) { tiny = v; }, make, animate };
  S.destroy = function () {
    if (sc) { sc.end = null; close(); } alive = false; for (const e of fx) W.scene.remove(e.o); fx = []; if (sheets) W.scene.remove(sheets.o); giveBack(); window.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip); for (const f of dead) f(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose(); sub.remove(); pill.remove(); big.remove();
  };
  return S;
} };
})();
