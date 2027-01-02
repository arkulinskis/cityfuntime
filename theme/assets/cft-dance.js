/* The arrow game in 3D (2026-12-30, the user: "make the character do the moves on the side matching the arrows. that will give it
   back the 3d feel"). U.dance (cft-ui.js) keeps the arrows, the ring and the score; this puts you beside the card, face to the camera,
   on four arrow tiles lying on the real ground: the tile of the arrow lights up, you leap on it with the move, a miss is a stumble,
   four in a row a spin. Whoever you dance against stands next to you and shows every move first. Passers-by join in.
     G.dance = CFTDance.attach(G)
     const d = G.dance.start({who: figure or null, lift: true = with a barbell})   null = no room (in a car, indoors): the plain card
     d.call(k) an arrow shows (0 left, 1 up, 2 down, 3 right)   d.hit(k, perfect)   d.miss()   d.end(won)   d.stop() everything as before
   Left on the screen is left for the figure you see: it faces you, so it goes to its own right. Knobs: T below. */
(function () {
'use strict';
const T = { step: 0.62, tile: 0.62, dist: 5, fov: 40, gap: 2.25, move: 0.72, spin: 4, crowd: 9 };
const COL = [0xff5c9a, 0x35c9ff, 0xffc21f, 0x8f6bff], TURN = [Math.PI / 2, 0, Math.PI, -Math.PI / 2];

// ---------------------------------------------------------------- the moves: [legs, knees, arms, elbows, trunk, head]
// l / r = left / right limb: x swings forward, z outward (always positive = out), k knee, e elbow; b = trunk [x, y, z], h = head
const P0 = { lx: 0, lz: 0.08, lk: 0, rx: 0, rz: 0.08, rk: 0, ax: 0.2, az: 0.35, ae: 0.9, cx: 0.2, cz: 0.35, ce: 0.9, by: 0, bx: 0, bt: 0, bz: 0, hx: 0, hy: 0, hz: 0 };
const M = {   // a = left arm, c = right arm; "side" is towards the figure's right, mirrored for the other side
  side: [
    { lx: 0, lz: 0.62, lk: 0, rx: 0.62, rz: 0.24, rk: -0.95, ax: -0.1, az: 0.75, ae: 1.5, cx: 0.1, cz: 2.15, ce: 0.05, bz: -0.2, hy: -0.7, hz: -0.08 },          // the point: one arm up and out, the other on the hip
    { lx: 0.1, lz: 0.5, lk: -0.1, rx: 0.5, rz: 0.3, rk: -0.8, ax: 1.5, az: -0.75, ae: 0.15, cx: 0.3, cz: 1.5, ce: 0.1, bz: -0.1, bt: -0.45, hy: -0.5 },              // both arms sweep over
    { lx: 0, lz: 0.2, lk: 0, rx: 1.25, rz: 0.55, rk: -1.1, ax: 0.2, az: 1.45, ae: 0.1, cx: 0.2, cz: 1.45, ce: 0.1, bz: 0.24, hy: -0.35, hz: 0.1 }],                  // a kick to the side
  up: [
    { lx: 0.7, lz: 0.1, lk: -1.5, rx: 0.15, rz: 0.1, rk: -0.9, ax: 2.9, az: 0.32, ae: 0.1, cx: 2.9, cz: 0.32, ce: 0.1, bx: 0.06, hx: 0.35 },                          // arms in a V, knees up
    { lx: 0, lz: 0.62, lk: 0, rx: 0, rz: 0.62, rk: 0, ax: 0, az: 2.35, ae: 0, cx: 0, cz: 2.35, ce: 0, hx: 0.25 },                                                    // a star
    { lx: 0.2, lz: 0.1, lk: -1.2, rx: 0.2, rz: 0.1, rk: -1.2, ax: 0.4, az: 0.8, ae: 1.7, cx: 3.0, cz: 0.1, ce: 0, bt: 0.3, hx: 0.4 }],                                // one fist to the sky
  down: [
    { lx: 1.15, lz: 0.42, lk: -2.1, rx: 1.15, rz: 0.42, rk: -2.1, ax: 1.45, az: 0.1, ae: 0.1, cx: 1.45, cz: 0.1, ce: 0.1, bx: -0.3, hx: 0.25 },                       // right down, arms out
    { lx: 1.3, lz: 0.1, lk: -1.45, rx: -0.35, rz: 0.12, rk: -1.35, ax: 0.5, az: 0.6, ae: 1.7, cx: 0.7, cz: 0.05, ce: 0, bx: -0.5, bz: -0.08, hx: 0.45 },              // a lunge, one hand to the floor
    { lx: 1.0, lz: 0.6, lk: -1.85, rx: 1.0, rz: 0.6, rk: -1.85, ax: 0.5, az: 0.5, ae: 1.9, cx: 0.5, cz: 0.5, ce: 1.9, bx: -0.12, bt: 0.35, hz: 0.15 }] };              // knees wide, fists up
const RACK = { ax: 0.75, az: 0.12, ae: 2.05, cx: 0.75, cz: 0.12, ce: 2.05 };   // a barbell at the shoulders
const L = {
  side: [{ lx: 0, lz: 0.6, lk: 0, rx: 0.8, rz: 0.3, rk: -1.2, bz: -0.16, hy: -0.4, ...RACK }],
  up: [{ lx: 0, lz: 0.28, lk: 0, rx: 0, rz: 0.28, rk: 0, ax: 3.0, az: 0.2, ae: 0.05, cx: 3.0, cz: 0.2, ce: 0.05, hx: 0.3 }],
  down: [{ lx: 1.2, lz: 0.4, lk: -2.15, rx: 1.2, rz: 0.4, rk: -2.15, bx: -0.22, hx: 0.2, ...RACK }] };
const mirror = m => { const o = {}; for (const k in m) { const s = { l: 'r', r: 'l', a: 'c', c: 'a' }[k[0]]; o[s ? s + k[1] : k] = k === 'bz' || k === 'bt' || k === 'hy' || k === 'hz' ? -m[k] : m[k]; } return o; };
const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };

function pose(u, dt) {
  const d = u.dn; if (!d) return; d.t += dt; if (d.beat != null) d.ph = (d.beat + 0.5) * Math.PI; else d.ph += dt * 7.4;   // d.beat: a step on every beat of the music (cft-club.js)
  const s = Math.sin(d.ph), q = Math.abs(Math.sin(d.ph / 2)), g = d.g, o = d.o;
  Object.assign(g, P0);
  if (d.lift) Object.assign(g, RACK, { lk: -0.12 - q * 0.12, rk: -0.12 - q * 0.12, lx: 0.06 + q * 0.06, rx: 0.06 + q * 0.06, lz: 0.2, rz: 0.2 });
  else Object.assign(g, { lx: 0.1 + Math.max(0, s) * 0.3, lk: -0.2 - Math.max(0, s) * 0.6, rx: 0.1 + Math.max(0, -s) * 0.3, rk: -0.2 - Math.max(0, -s) * 0.6, ax: 0.5 - s * 0.45, cx: 0.5 + s * 0.45, ae: 1.35, ce: 1.35, bt: s * 0.14, bz: s * 0.05, hz: -s * 0.08 });
  let e = 0, m = d.m;
  if (d.st === 'move') { const k = d.t / T.move; e = k < 0.16 ? ease(k / 0.16) * 1.06 : k < 0.62 ? 1 : 1 - ease((k - 0.62) / 0.38); if (k >= 1) d.st = 'groove'; }
  else if (d.st === 'miss') { const k = d.t / 0.75, w = Math.sin(d.t * 24) * (1 - k); m = d.w; Object.assign(m, { lx: 0.5, lz: 0.1, lk: -0.7, rx: -0.2, rz: 0.2, rk: -0.2, ax: 0.6 + w * 0.7, az: 1.35, ae: 0.3, cx: 0.6 - w * 0.7, cz: 1.35, ce: 0.3, bx: 0.16, bt: 0, bz: w * 0.3, hx: -0.15, hy: 0, hz: -w * 0.3, by: 0 }); e = k < 0.15 ? k / 0.15 : 1 - ease((k - 0.5) / 0.5); if (k >= 1) d.st = 'groove'; }
  else if (d.st === 'show') { m = d.w; Object.assign(m, P0); m.clap = null; d.fn(d.beat == null ? d.ph / Math.PI : d.beat, m, d); e = ease(d.t / 0.2); }   // a move of somebody else's making: fn(beat, m) writes the limbs into m
  else if (d.st === 'win') { m = Math.floor(d.t / 0.55) % 2 ? M.up[1] : M.up[0]; if (d.lift) m = L.up[0]; e = ease(Math.min(1, d.t / 0.15)); }
  else if (d.st === 'lose') { m = d.w; Object.assign(m, P0, { ax: 0.12, az: 0.02, ae: 0.1, cx: 0.12, cz: 0.02, ce: 0.1, bx: -0.24, hx: -0.55, hy: Math.sin(d.t * 5) * 0.3 }); e = ease(d.t / 0.4); }
  for (const k in g) { const to = m && m[k] !== undefined ? m[k] : m ? P0[k] : 0; o[k] += (g[k] + (to - g[k]) * e - o[k]) * Math.min(1, dt * 26); }
  const LL = u.legL.rotation, RR = u.legR.rotation, B = u.body;
  LL.x = o.lx; LL.z = -o.lz; RR.x = o.rx; RR.z = o.rz; u.kneeL.rotation.x = o.lk; u.kneeR.rotation.x = o.rk;
  if (u.footL) { u.footL.rotation.x = -(o.lx + o.lk) * 0.9; u.footR.rotation.x = -(o.rx + o.rk) * 0.9; u.footL.rotation.z = o.lz * 0.8; u.footR.rotation.z = -o.rz * 0.8; }
  if (m && m.clap != null) u.clap = m.clap;   // the palms meet: clapHands in cft-figures.js
  u.armL.rotation.x = o.ax; u.armL.rotation.z = -o.az; u.armR.rotation.x = o.cx; u.armR.rotation.z = o.cz; u.elbowL.rotation.x = o.ae; u.elbowR.rotation.x = o.ce;
  B.rotation.set(o.bx, o.bt, o.bz); u.head.rotation.x = o.hx; u.head.rotation.y = o.hy; u.head.rotation.z = o.hz;
  // the lower foot stays on the ground: hips come down by what the bent or spread leg is shorter
  const reach = (x, z, k) => (Math.cos(x) + Math.cos(x + k)) * Math.cos(z) * 0.44; B.position.y = Math.min(0, Math.max(reach(o.lx, o.lz, o.lk), reach(o.rx, o.rz, o.rk)) - 0.88);
}
const fresh = lift => ({ st: 'groove', t: 0, ph: Math.random() * 6, m: null, w: {}, g: {}, o: Object.assign({}, P0), n: [0, 0, 0], lift, x: 0, z: 0, y: 0, fx: 0, fz: 0, tx: 0, tz: 0, yaw: 0 });
function go(d, k) {
  const kind = k === 1 ? 'up' : k === 2 ? 'down' : 'side', set = (d.lift ? L : M)[kind], i = kind === 'side' ? 0 : k, m = set[d.n[i]++ % set.length];
  d.m = k === 3 ? mirror(m) : m; d.st = 'move'; d.t = 0; d.fx = d.x; d.fz = d.z; d.hop = d.lift ? (k === 1 ? 0 : 0.05) : k === 1 ? 0.42 : 0.1; const s = d.lift ? 0.45 : 1;
  d.tx = (k === 0 ? -1 : k === 3 ? 1 : 0) * T.step * s; d.tz = (k === 1 ? -1 : k === 2 ? 1 : 0) * T.step * s;
}
function travel(d) {   // where on the mat, in steps to the right of the picture (x) and towards the camera (z)
  if (d.st === 'move') { const a = ease(d.t / (T.move * 0.24)), b = ease((d.t / T.move - 0.6) / 0.4); d.x = (d.fx + (d.tx - d.fx) * a) * (1 - b); d.z = (d.fz + (d.tz - d.fz) * a) * (1 - b); d.y = Math.sin(Math.min(1, d.t / (T.move * 0.55)) * Math.PI) * d.hop; }
  else { d.x *= 0.86; d.z *= 0.86; d.y = d.st === 'win' && !d.lift ? Math.abs(Math.sin(d.t / 0.55 * Math.PI)) * 0.4 : d.y * 0.7; }
}

function attach(G) {
  const W = G.W, THREE = W.THREE; let live = null, tex = null, geo = null;
  if (W.poses) W.poses.dnMove = pose;
  function picture() {
    if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.beginPath(); g.roundRect(10, 10, 236, 236, 40); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 14; g.strokeStyle = 'rgba(20,14,50,1)'; g.stroke();
    g.beginPath(); for (const [x, y] of [[128, 48], [204, 128], [158, 128], [158, 204], [98, 204], [98, 128], [52, 128]]) g.lineTo(x, y); g.closePath(); g.fillStyle = '#17103a'; g.lineJoin = 'round'; g.fill(); g.lineWidth = 12; g.stroke();
    tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }
  function barbell() {
    const b = new THREE.Group(), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.7, 8), new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.6, roughness: 0.35 })); bar.rotation.z = Math.PI / 2; b.add(bar);
    for (const [x, r, c] of [[0.7, 0.24, 0xff5c8a], [0.76, 0.19, 0xffc21f]]) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.055, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); p.rotation.z = Math.PI / 2; p.position.x = x * s; b.add(p); }
    b.traverse(m => { m.castShadow = true; }); return b;
  }
  // which way the camera can stand: where it already is, or as near to that as there is room for you, your partner and the view
  function room(p, who, D, gap) {
    const base = W.cam.yaw, k = W.CHAR_K || 1; let alone = null;
    for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI]) {
      const a = base + t, x = Math.sin(a), z = Math.cos(a); let ok = true;
      for (let d = 0.6; d <= D && ok; d += 0.45) ok = W.clearAt(p.x + x * d, p.z + z * d, 0.3) && !(W.carAt && W.carAt(p.x + x * d, p.z + z * d, 0.3)) && Math.abs(W.groundAt(p.x + x * d, p.z + z * d) - p.y) < 1;
      if (!ok || W.rayCast && W.rayCast(p.x, p.y + 1.3 * k, p.z, x, 0.06, z, D, 0.3)) continue;
      if (!who) return { a, side: 1, gap: 0 };
      if (!alone) alone = { a, side: 1, gap: 0 };
      const qx = p.x + z * gap - x * 0.35, qz = p.z - x * gap - z * 0.35; if (W.clearAt(qx, qz, 0.4) && !(W.carAt && W.carAt(qx, qz, 0.2)) && Math.abs(W.groundAt(qx, qz) - p.y) < 0.5) return { a, gap };
    }
    return alone;
  }
  function start(o) {
    o = o || {}; if (live) live.stop();
    const p = W.player.pos, ride = W.ride && W.ride(); if (!W.poses || G.inside && G.inside.on || W.mode && W.mode() === 'drive' || ride && ride.mode === 'drive' || !W.player.grounded) return null;
    const cv = W.renderer.domElement, tall = cv.clientWidth / Math.max(1, cv.clientHeight) < 1.05, k = W.CHAR_K || 1, big = Math.max(1, W.bigK || 1), D = T.dist * k * big * (tall ? 1.5 : 1.12), who = o.who && o.who.userData && o.who.userData.legL && o.who.userData.kind !== 'animal' ? o.who : null;
    const R = room(p, who, D, (tall ? 1.35 : T.gap) * k); if (!R) return null;
    const cx = Math.sin(R.a), cz = Math.cos(R.a), rx = cz, rz = -cx, x0 = p.x, y0 = p.y, z0 = p.z, face0 = W.player.face, old = W.cine, me = fresh(!!o.lift), mate = who && R.gap ? fresh(false) : null, face = R.a + Math.PI;
    const world = (x, z) => ({ x: x0 + rx * x + cx * z, z: z0 + rz * x + cz * z });
    // the mat
    geo = geo || new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const mat = new THREE.Group(), tiles = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: picture(), color: COL[i], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), q = world((i === 0 ? -1 : i === 3 ? 1 : 0) * T.step * 1.12, (i === 1 ? -1 : i === 2 ? 1 : 0) * T.step * 1.12);
      m.position.set(q.x, Math.max(y0, W.surfaceAt(q.x, q.z)) + 0.03, q.z); m.rotation.y = R.a + TURN[i]; m.scale.setScalar(0.01); m.renderOrder = 3; mat.add(m); tiles.push({ m, c: new THREE.Color(COL[i]), k: 0 });
    }
    W.scene.add(mat); const bar = o.lift ? barbell() : null; if (bar) W.scene.add(bar);

    let mu = null, wx = 0, wy = 0, wz = 0, wr = 0, wasCine = false;
    if (mate) { mu = who.userData; wx = who.position.x; wy = who.position.y; wz = who.position.z; wr = who.rotation.y; wasCine = mu.cine; mu.cine = true; mu.dn = mate; }
    // the camera glides over; the card has the left side (on a phone: the bottom)
    const half = Math.tan((T.fov + (tall ? 6 : 0)) * Math.PI / 360) * D, wide = half * cv.clientWidth / Math.max(1, cv.clientHeight), sx = tall ? (mate ? R.gap * 0.5 : 0) : (mate ? -0.02 : -0.3) * wide, up = tall ? -half * 0.42 : 0;
    const to = new THREE.Vector3(x0 + cx * D + rx * sx, y0 + (tall ? 1.7 : 1.45) * k * big, z0 + cz * D + rz * sx), at = new THREE.Vector3(x0 + rx * sx, y0 + 0.82 * k * big + up, z0 + rz * sx);
    const from = W.camera.position.clone(), dir = new THREE.Vector3(); W.camera.getWorldDirection(dir); const at0 = from.clone().addScaledVector(dir, D), fov0 = W.camera.fov;
    const cine = W.cine = { pos: from.clone(), look: at0.clone(), fov: fov0, face: face0, pose: 'dnMove', still: true }, body = W.myBody(); body.userData.dn = me;
    let t = 0, dead = false, called = -1, streak = 0, spin = -1; const turn = Math.atan2(Math.sin(face - face0), Math.cos(face - face0)), hand = new THREE.Vector3(), hand2 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
    const tick = dt => {
      if (dead) return; if (W.cine !== cine) { if (!W.cine) W.cine = cine; else return; }
      t += dt; const e = ease(t / 0.75); cine.pos.lerpVectors(from, to, e); cine.look.lerpVectors(at0, at, e); cine.fov = fov0 + (T.fov + (tall ? 6 : 0) - fov0) * e;
      travel(me); const q = world(me.x, me.z); p.x = q.x; p.z = q.z; p.y = y0 + me.y * k * big;
      if (spin >= 0) { spin += dt / 0.55; if (spin >= 1) spin = -1; } cine.face = face0 + turn * ease(t / 0.5) + (spin >= 0 ? ease(spin) * Math.PI * 2 : 0);
      if (mate) { travel(mate); const w = world(R.gap + mate.x * 0.8, -0.35 + mate.z * 0.8), g = ease(t / 0.6); who.position.set(wx + (w.x - wx) * g, W.surfaceAt(w.x, w.z) * g + wy * (1 - g) + mate.y * k, wz + (w.z - wz) * g); who.rotation.y = face; W.animate(who, 0, dt, 'dnMove'); }
      tiles.forEach((c, i) => { c.k += ((i === called ? 1 : 0) - c.k) * Math.min(1, dt * (i === called ? 18 : 7)); const s = T.tile * ease((t - 0.25 - i * 0.07) / 0.3) * (1 + c.k * (0.1 + Math.sin(t * 13) * 0.05)); c.m.scale.set(Math.max(0.01, s), 1, Math.max(0.01, s)); c.m.material.color.copy(c.c).multiplyScalar(0.42 + c.k * 1.15); });
      if (bar) { const b = body.userData; b.handL.updateWorldMatrix(true, false); b.handR.updateWorldMatrix(true, false); hand.setFromMatrixPosition(b.handL.matrixWorld); hand2.setFromMatrixPosition(b.handR.matrixWorld); bar.position.copy(hand).add(hand2).multiplyScalar(0.5); bar.quaternion.setFromUnitVectors(X, hand2.sub(hand).normalize()); }
    };
    const party = () => { if (!W.life) return; for (const q of W.life.peds) { const a = q.obj.position; if (!q.ctl && q.type !== 'bike' && Math.hypot(a.x - x0, a.z - z0) < T.crowd) W.holdPed(q, 2.2, 'dance'); } };
    const api = live = {
      tick,
      call(i) { called = i; if (mate) go(mate, i); },
      hit(i, perfect) { called = -1; go(me, i); tiles[i].k = 1.5; streak++; const q = tiles[i].m.position; W.burst(q.x, q.y + 0.25, q.z, perfect ? '⭐' : '🎵', perfect ? 4 : 2, { spread: 1.4, up: 2.4, size: 0.34, life: 0.6 }); if (streak % T.spin === 0) { if (!me.lift) spin = 0; party(); } },
      miss() { called = -1; streak = 0; me.st = 'miss'; me.t = 0; },
      end(won) { called = -1; me.st = won ? 'win' : 'lose'; me.t = 0; if (mate) { mate.st = won ? 'lose' : 'win'; mate.t = 0; } if (won) party(); },
      stop() {
        if (dead) return; dead = true; if (live === api) live = null;
        W.scene.remove(mat); for (const c of tiles) c.m.material.dispose(); if (bar) { W.scene.remove(bar); bar.traverse(m => { if (m.geometry) { m.geometry.dispose(); m.material.dispose(); } }); }
        p.set(x0, y0, z0); W.player.face = W.player.heading = face; if (W.cine === cine) W.cine = old; delete body.userData.dn;
        if (mate) { who.position.set(wx, wy, wz); who.rotation.y = wr; mu.cine = wasCine; delete mu.dn; }
      },
      state: () => ({ me, mate, cine, tiles, tall, at, to })
    };
    return api;
  }
  return { start, T, live: () => live, tick: dt => { if (live) live.tick(dt); } };   // tick: every frame, after the camera (cft-game.js updateArrow)
}
window.CFTDance = { attach, fresh, go, travel, mirror, M, COL };   // the figures' part, for the clubs (cft-club.js)
})();
