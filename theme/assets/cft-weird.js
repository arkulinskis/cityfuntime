/* cft-weird.js (2026-12-31): fourteen more weird things to PLAY with in the street. The user: "bubble wrap popping is so fun, avoiding a
   finger from god is fun too. more of that please."

   A plug-in list for cft-wacky.js (the engine): window.CFTWeird(K) -> { id: event }. The engine starts, times, pays and clears them up;
   the clock that picks them is F.whim in cft-fun.js (D.TUNE.whimsy). Rows: D.EVENTS (wacky: true), seconds / goals / words: D.WACKY.
     wroll    a carpet of giant bubble wrap rolls out: pop the bright ones, they play a tune
     wpiano   the pavement is a piano, the giant hand points at the next key: run the tune with your feet
     wmarble  the hand flicks marbles down the street: step aside, jump, or hit one back
     wcrayon  the hand draws a line on the road with a crayon: run along it and it turns to gold
     wwalk    the hand goes for a walk on two fingers, after you: dodge the pounce, then tickle it
     wjelly   the street is jelly: every landing throws you higher, fruit hangs in the air
     wclouds  a staircase of bouncy clouds with a star at the top; you float down
     wzip     a zipper in the road: grab the tab and run, the street opens behind you
     wducks   it rains giant rubber ducks: bounce from one to the next
     wpaws    boxes with cat paws in them: boop the paw before it is gone
     wsneeze  a giant nose is about to sneeze: be in the air when it does, and fly
     weraser  an eraser rubs the street out: run over the paper to colour it in again
     wcopy    everybody copies you: jump, swing, spin
     wbowl    a bowling alley as wide as the road: run into the ball, or hit it

   How to write one: docs/dev/modules/cft-wacky.md ("How one event is built"). Here on top of that:
     lane(len, ahead)     the middle of the road in front of you as a line: .at(s) -> {x, z, y, ux, uz}, .put(s, side), .on(x, z) -> {s, off}
     ribbon(lane, ...)    a strip that lies on it       many(geo, n, glass)   n pieces in one draw call: .set(i, x, y, z, yaw, sx, sy, sz), .tint(i, hex)
     glove(ev) / reach()  the giant hand, in one of four gloves; tip(ev, x, y, z, yaw) = where its finger points
     hold(ev)             cars wait outside while something lies on the road
   Everything made with put / many / ribbon / disc is taken away by the engine (ev.mine, ev.bin). */
(function () {
'use strict';
window.CFTWeird = function (K) {
  const { G, W, F, THREE, L, LOW, pick, rnd, clamp, smooth, near, P, gy, csfx, synth, blip, word, mayhem, shake, face, shape, put, limb, torus, S, CYL, CONE, RING, DISC, flat, ringFx, note, sheet, FRAG, VERT, keep, cars,
    tossPed, folkNear, carsNear, hop, chatter, launch, tip, score, hand, sleeve } = K;
  const api = K.api, PI = Math.PI, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  const EV = {};

  // ------------------------------------------------------------------ notes: tunes everybody knows (all of them older than your grandmother)
  const TUNES = [[4, 5, 7, 5, 4, 2, 0, 2, 4, 2, 4, 5, 7, 5, 4, 2, 0, 2, 4, 2, 0], [0, 7, 9, 7, 5, 4, 2, 0, 7, 5, 4, 2, 7, 5, 4, 2, 0, 7, 9, 7, 0], [0, 2, 4, 0, 2, 4, 0, 4, 5, 7, 4, 5, 7, 9, 7, 5, 4, 0, 7, 0], [7, 4, 5, 2, 0, 2, 4, 5, 7, 12, 11, 9, 7, 5, 4, 2, 7, 12, 7, 12]];
  const tone = (n, len, vol, w) => { const f = 523.25 * Math.pow(2, n / 12), s = synth(); s.chirp(f, f, len || 0.35, w || 'triangle', vol || 0.11); s.chirp(f * 2, f * 2, (len || 0.35) * 0.6, 'sine', (vol || 0.11) * 0.35); };
  const later = (ev, ms, fn) => setTimeout(() => { if (K.on(ev)) fn(); }, ms);
  const run = (ev, l, gap, vol) => l.forEach((n, i) => later(ev, i * gap, () => tone(n, 0.3, vol || 0.08)));

  // ------------------------------------------------------------------ the road in front of you as a line you can lay things on
  function lane(len, ahead, half) {
    const p = P(), fx = -Math.sin(W.cam.yaw), fz = -Math.cos(W.cam.yaw), R = half || 1.8; let best = null;
    for (const flip of [false, true]) {
      const a = W.agentOn(p.x, p.z, true) || W.agentOn(p.x, p.z, false); if (!a) return null; a.off = 0;
      let q = W.agentPoint(a); const back = q.ux * fx + q.uz * fz < 0; if (back !== flip) { a.dir = -a.dir; a.t = a.sg.L - a.t; q = W.agentPoint(a); }
      if (Math.hypot(q.x - p.x, q.z - p.z) > 16) continue;
      let ux = q.ux, uz = q.uz; const straight = l => l.slice().sort((A, B) => turn(B) - turn(A))[0], turn = o => { const s = o[0], d = o[1], L0 = s.L || 1; return ((s.x2 - s.x1) * ux + (s.z2 - s.z1) * uz) * d / L0; };
      const l = []; W.agentAdvance(a, ahead || 4, false, straight);
      for (let i = 0; i <= len * 2; i++) { q = W.agentPoint(a); if (q.ux * ux + q.uz * uz < 0.2 && l.length) break; ux = q.ux; uz = q.uz; if (W.heightAt(q.x - uz * R, q.z + ux * R) || W.heightAt(q.x + uz * R, q.z - ux * R)) break; l.push({ x: q.x, z: q.z }); W.agentAdvance(a, 0.5, false, straight); }
      if (!best || l.length > best.length * 1.6) best = l; if (best.length >= len * 1.7) break;
    }
    if (!best || best.length < Math.min(len, 22) * 1.3) return null;
    for (let k = 0; k < 3; k++) { const o = best.map(q => ({ x: q.x, z: q.z })); for (let i = 1; i < o.length - 1; i++) { const a = Math.max(0, i - 4), b = Math.min(o.length - 1, i + 4), r = Math.min(i - a, b - i); let x = 0, z = 0; for (let j = i - r; j <= i + r; j++) { x += o[j].x; z += o[j].z; } best[i].x = x / (r * 2 + 1); best[i].z = z / (r * 2 + 1); } }   // round the corners
    const pt = best, n = pt.length, J = { len: (n - 1) / 2, pt }; let last = 0;
    pt.forEach((q, i) => { const a = pt[Math.max(0, i - 1)], b = pt[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.ux = (b.x - a.x) / d; q.uz = (b.z - a.z) / d; q.y = gy(q.x, q.z); });
    J.at = (s, o) => { const f = clamp(s * 2, 0, n - 1.001), i = Math.floor(f), k = f - i, a = pt[i], b = pt[i + 1]; o = o || {}; o.x = a.x + (b.x - a.x) * k; o.z = a.z + (b.z - a.z) * k; o.y = a.y + (b.y - a.y) * k; o.ux = a.ux + (b.ux - a.ux) * k; o.uz = a.uz + (b.uz - a.uz) * k; if (s < 0 || s > J.len) { const e = s < 0 ? s : s - J.len; o.x += o.ux * e; o.z += o.uz * e; } o.yaw = face(o.ux, o.uz); return o; };
    J.put = (s, side, o) => { o = J.at(s, o); o.x -= o.uz * side; o.z += o.ux * side; return o; };
    const near2 = (x, z, a, b) => { let bi = -1, bd = 1e9; for (let i = a; i < b; i++) { const d = (pt[i].x - x) ** 2 + (pt[i].z - z) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }, res = { s: 0, off: 0 };
    J.on = (x, z, mine) => { let i = mine ? near2(x, z, Math.max(0, last - 8), Math.min(n, last + 9)) : near2(x, z, 0, n); if (mine && Math.hypot(pt[i].x - x, pt[i].z - z) > 5) i = near2(x, z, 0, n); if (mine) last = i; const q = pt[i], dx = x - q.x, dz = z - q.z, r = mine ? res : {}; r.s = i / 2 + dx * q.ux + dz * q.uz; r.off = -dx * q.uz + dz * q.ux; return r; };
    return J;
  }
  // a strip on the lane from s0 to s1; pts = [[side, height, colour], ...] across it. o.show(k) = how much of it is there
  function ribbon(ev, J, s0, s1, pts, mat, step) {
    const st = step || 0.5, n = Math.max(2, Math.ceil((s1 - s0) / st)), w = pts.length, pos = new Float32Array((n + 1) * w * 3), col = new Float32Array((n + 1) * w * 3), nor = new Float32Array((n + 1) * w * 3), idx = [], q = {};
    for (let i = 0; i <= n; i++) for (let j = 0; j < w; j++) { const o = J.put(s0 + (s1 - s0) * i / n, pts[j][0], q), k = (i * w + j) * 3; pos[k] = o.x; pos[k + 1] = Math.max(o.y, gy(o.x, o.z)) + pts[j][1]; pos[k + 2] = o.z; nor[k + 1] = 1; _c.set(pts[j][2] == null ? 0xffffff : pts[j][2]).toArray(col, k); if (i < n && j < w - 1) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = 2; W.scene.add(o); ev.bin.push(() => { W.scene.remove(o); g.dispose(); mat.dispose(); });
    o.show = (a, b) => { const i0 = Math.floor(clamp(b == null ? 0 : a, 0, 1) * n), i1 = Math.floor(clamp(b == null ? a : b, 0, 1) * n); g.setDrawRange(i0 * (w - 1) * 6, Math.max(0, i1 - i0) * (w - 1) * 6); }; return o;
  }
  const paint = (op, o) => new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }, o));
  const boards = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });   // solid, lit like the street
  // n pieces of one shape in one draw call, each with its own place and colour
  const glass = () => new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.66, roughness: 0.1, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.06, envMapIntensity: 1.3, depthWrite: false });
  const solid = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0 });
  function many(ev, geo, n, see) {
    const o = new THREE.InstancedMesh(geo, see ? glass() : solid(), n); o.frustumCulled = false; o.castShadow = !LOW && !see; o.receiveShadow = !see; if (see) o.renderOrder = 3;
    for (let i = 0; i < n; i++) { o.setColorAt(i, _c.set(0xffffff)); o.setMatrixAt(i, _m.makeScale(0, 0, 0)); } W.scene.add(o); ev.bin.push(() => { W.scene.remove(o); o.material.dispose(); o.dispose(); });
    o.set = (i, x, y, z, yaw, sx, sy, sz, rx, rz) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, yaw || 0, rz || 0, 'YXZ')), _s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz)); o.setMatrixAt(i, _m); o.instanceMatrix.needsUpdate = true; };
    o.tint = (i, hex) => { o.setColorAt(i, _c.set(hex)); o.instanceColor.needsUpdate = true; }; return o;
  }
  const disc = (ev, geo, color, op) => { const o = flat(geo, color, op); W.scene.add(o); ev.bin.push(() => K.unflat(o)); return o; };
  const lay = (o, x, z, r, op, up) => { o.position.set(x, gy(x, z) + 0.24 + (up || 0), z); o.scale.setScalar(r); if (op != null) o.material.opacity = op; };
  const box = (w, h, d, r) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, PI / 2); s.absarc(-a, b, r, PI / 2, PI); s.absarc(-a, -b, r, PI, PI * 1.5); s.absarc(a, -b, r, PI * 1.5, PI * 2); return new THREE.ExtrudeGeometry(s, { depth: d - r * 1.2, bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.6, bevelSegments: LOW ? 1 : 3, curveSegments: LOW ? 3 : 6 }).translate(0, 0, -(d - r * 1.2) / 2); };   // rounded all over
  const KEPT = {}, kept = (k, fn) => KEPT[k] || (KEPT[k] = keep(fn()));
  // cars wait at the ends while something lies on the road; the ones that are on it already drive on
  function hold(ev) {
    const J = ev.J, a = J.pt[0], b = J.pt[J.pt.length - 1], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, R = J.len / 2 + 16;
    for (const c of W.life.cars) { const o = c.obj.position; if (cars.has(c) || Math.hypot(o.x - mx, o.z - mz) > R) continue; const q = J.on(o.x, o.z), out = Math.max(-q.s, q.s - J.len, Math.abs(q.off) - 2.6); if (out > 1.5 && out < 9) c.speed = 0; else if (out <= 1.5 && ev.t < 1.2) W.rockTraffic(c, { down: 1 }); }
  }
  // you, sent flying: up, and along (x, z); you keep the momentum for a moment
  function fling(vy, x, z) { const pl = W.player; launch(vy); pl.vel.x = x; pl.vel.z = z; pl.webAir = 0.7; }
  const boopWord = (t, c, k) => { const p = P(); W.pop(p.x, p.y + 2.6, p.z, t, c || '#ff7ab8', k || 1.3); };

  // ------------------------------------------------------------------ the giant hand
  function glove(ev, x, y, z, yaw) {
    const f = W.cam.yaw, p = P(), k = Math.floor(rnd(0, 4)); ev.h = put(ev, hand(k)); ev.arm = put(ev, sleeve(k)); ev.arm.ax = x - Math.sin(f) * 30; ev.arm.az = z - Math.cos(f) * 30;
    ev.h.position.set(x, y + 60, z); ev.go = new THREE.Vector3(x, y, z); ev.gq = new THREE.Quaternion(); ev.curl = [0.2, 0.2, 0.2]; ev.th = 0.3; ev.spd = 4; ev.rot = 7; poseTo(ev, x, y, z, 0, yaw || 0, PI); ev.h.quaternion.copy(ev.gq); if (p) G.sfx.slide();
  }
  function poseTo(ev, x, y, z, rx, yaw, rz) { ev.go.set(x, y, z); ev.gq.setFromEuler(_e.set(rx, yaw, rz, 'YXZ')); }
  function reach(ev, dt) { const h = ev.h; h.position.lerp(ev.go, 1 - Math.exp(-ev.spd * dt)); h.quaternion.slerp(ev.gq, 1 - Math.exp(-ev.rot * dt)); h.pose(ev.curl, ev.th, dt); ev.arm.lay(h); }
  // the index finger's tip on (x, y, z), the hand above it, pointing down
  const TIP = { x: 1.45, y: 4.1 };
  function point(ev, x, y, z, yaw, lean) { ev.curl = [0.04, 1.5, 1.5]; ev.th = 1.1; const c = Math.cos(yaw), s = Math.sin(yaw); poseTo(ev, x - TIP.x * c, y + TIP.y, z + TIP.x * s, lean || 0, yaw, PI); }
  const bye = (ev, dt) => { ev.curl = [0, 0, 0]; ev.th = 0; const h = ev.h.position, p = P(); ev.byeT = (ev.byeT || 0) + dt; poseTo(ev, h.x, p.y + 8 + Math.max(0, ev.byeT - 1.4) * 60, h.z, 0.1, face(p.x - h.x, p.z - h.z), 0.75 + Math.sin(ev.byeT * 9) * 0.35); ev.spd = 5; };   // it waves

  // ================================================================== 1. a carpet of giant bubble wrap that plays a tune
  const DOME2 = () => new THREE.SphereGeometry(0.5, LOW ? 14 : 26, LOW ? 5 : 10, 0, PI * 2, 0, PI * 0.5);
  const WRAPS = [[0xaee3ff, 0xffb400], [0xffb8dc, 0x35d0ff], [0xb6f5c8, 0xff5c8a], [0xd3c4ff, 0xffd23f]];
  EV.wroll = {
    e: '🫧', foot: true, short: 'the big bubble wrap', label: ev => '🫧 ' + ev.n + ' / ' + ev.goal + ' bright ones',
    start(ev) {
      const J = ev.J = lane(LOW ? 36 : 54, 3, 2.6); if (!J) return false; const B = 1.9, rows = Math.floor((J.len - 2) / B), t = pick(WRAPS), big = ev.big = Math.random() < 0.3, lanes = big ? 2 : 3; ev.cols = t; ev.B = B; ev.rows = rows; ev.lanes = lanes; ev.tune = pick(TUNES); ev.list = []; ev.next = 0; ev.combo = 0; ev.out = 0; ev.vy = 0;
      ev.dots = many(ev, kept('dome2', DOME2), rows * lanes, true); ev.mat = ribbon(ev, J, 0, J.len, [[-2.95, 0.05, t[0]], [-2.85, 0.13, 0xffffff], [-2.7, 0.12, t[0]], [2.7, 0.12, t[0]], [2.85, 0.13, 0xffffff], [2.95, 0.05, t[0]]], paint(0.62)); ev.mat.show(0);
      ev.tube = put(ev, shape('wroller', m => { m.as(9); m.add(CYL, 0xf4fbff, 0, 0, 0, 0, 0, PI / 2, 1.7, 5.9, 1.7); m.add(CYL, 0xc98a4b, 0, 0, 0, 0, 0, PI / 2, 0.6, 6.5, 0.6); for (let i = 0; i < 12; i++) for (let j = -3; j <= 3; j++) { const a = i / 12 * PI * 2 + (j & 1) * 0.26; m.add(S, 0xd8f1ff, j * 0.82, Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0, 0, 0, 0.52, 0.3, 0.52); } m.as(null); }));
      let c = 1; for (let r = 0; r < rows; r++) { c = clamp(c + pick(big ? [-1, 1] : [-1, -1, 0, 1, 1]), 0, lanes - 1); for (let k = 0; k < lanes; k++) { const s = 1.6 + r * B, side = big ? (k - 0.5) * 2.7 : (k - 1) * 1.8, o = J.put(s, side), hot = k === c && r > 0; ev.list.push({ i: ev.list.length, r, k, s, side, x: o.x, z: o.z, y: gy(o.x, o.z) + 0.12, yaw: o.yaw, hot, big: big ? 1.35 : 1, up: 0 }); if (hot) ev.goal0 = (ev.goal0 || 0) + 1; ev.dots.tint(ev.list.length - 1, hot ? t[1] : t[0]); } }
      ev.goal = Math.max(8, Math.round(ev.goal0 * 0.7)); csfx('whoosh'); return true;
    },
    pop(ev, b, mine) {
      if (b.off) return false; b.off = true; ev.dots.set(b.i, b.x, b.y, b.z, b.yaw, 1.6 * b.big, 0.12, 1.6 * b.big); const s = synth(), f = mine ? 560 : 420; s.chirp(f + rnd(-60, 60), f * 2.3, 0.07, 'sine', mine ? 0.14 : 0.05); s.noise(0.06, mine ? 0.16 : 0.05, 1900, 1.2);
      if (!mine) return true; W.burst(b.x, b.y + 0.5, b.z, '🫧', 2, { spread: 2, up: 3, size: 0.5 }); tip(ev, 0.3);
      if (b.hot) { ev.combo++; tone(ev.tune[ev.n % ev.tune.length], 0.45, 0.14); if (ev.combo % 5 === 0) boopWord(ev.combo + ' IN A ROW!', '#7ae8ff', 1.1); tip(ev, 1.2); mayhem('hit'); F.boost = 0.7; F.boostMul = 1.25; score(ev, 1, 'POP STAR!', 'the bubbles wrote you a song'); }
      return true;
    },
    tick(ev, dt) {
      const J = ev.J, t = ev.tube, q = J.at(ev.out, ev.q0 || (ev.q0 = {})); hold(ev); ev.out = Math.min(J.len, ev.out + 24 * dt); ev.mat.show(ev.out / J.len); const k = 1 - ev.out / J.len * 0.65;
      t.position.set(q.x, q.y + 0.85 * k, q.z); t.rotation.set(-ev.out / 0.85, q.yaw, 0, 'YXZ'); t.scale.set(1, k, k); t.visible = ev.out < J.len;
      for (const b of ev.list) if (!b.off) { const g = clamp((ev.out - b.s) / 5, 0, 1); if (b.up !== 1 || b.hot) { b.up = g; const w = (b.hot ? 1.04 + Math.sin(ev.t * 6 - b.r * 0.7) * 0.07 : 1) * g * (1 + Math.sin(g * PI) * 0.3); ev.dots.set(b.i, b.x, b.y, b.z, b.yaw, 1.6 * b.big * w || 0.001, (b.hot ? 1.5 : 1.15) * w || 0.001, 1.6 * b.big * w || 0.001); } }
      let nx = null; const me = J.on(P().x, P().z, true).s; for (const b of ev.list) if (b.hot && !b.off && b.s > me - 1) { nx = b; break; } ev.x = nx ? nx.x : null; ev.z = nx ? nx.z : null;
      ev.crowd = (ev.crowd || 0) - dt; if (ev.crowd <= 0) { ev.crowd = 0.15; for (const o of folkNear(34, P().x, P().z, true)) for (const b of ev.list) if (!b.off && b.up === 1 && Math.hypot(b.x - o.obj.position.x, b.z - o.obj.position.z) < 0.8) EV.wroll.pop(ev, b); }
      chatter(folkNear(26, P().x, P().z), L.bubble, 2.8, dt);
      if ((!nx && ev.out >= J.len && me > J.len - 4 || ev.t > ev.secs - 2.2) && !ev.fin) { ev.fin = true; ev.secs = Math.min(ev.secs, ev.t + 2.4); ev.list.filter(b => !b.off).forEach(b => later(ev, (J.len - b.s) / J.len * 1500, () => { EV.wroll.pop(ev, b); W.burst(b.x, b.y + 0.4, b.z, '🫧', 1, { spread: 1, up: 4, size: 0.5 }); })); }   // what is left goes off in one long wave
    },
    after(ev) {
      const pl = W.player, p = pl.pos, me = ev.J.on(p.x, p.z, true); if (pl.grounded && Math.abs(me.off) < 3.4) { const land = ev.vy < -5; let n = 0; for (const b of ev.list) if (!b.off && b.up === 1 && Math.hypot(b.x - p.x, b.z - p.z) < (land ? 2.7 : 0.75 + b.big * 0.35) && EV.wroll.pop(ev, b, true)) n++; if (land && n > 1) { ringFx(p.x, p.z, 3.6, ev.cols[0]); boopWord('BIG POP!', '#7ae8ff', 1.1); } for (const b of ev.list) if (b.hot && !b.off && !b.miss && b.s < me.s - 2.4) { b.miss = true; ev.combo = 0; } }
      ev.vy = pl.grounded ? 0 : pl.vy;
    },
    end() {},
  };

  // ================================================================== 2. a piano for your feet
  const WHITE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24], KEYW = 1.5;
  EV.wpiano = {
    e: '🎹', foot: true, short: 'the street piano', label: ev => '🎹 ' + ev.n + ' / ' + ev.goal + ' notes',
    start(ev) {
      const J = ev.J = lane(24, 4, 2.6); if (!J || J.len < 14) return false; const n = ev.k = Math.min(15, Math.floor(J.len / KEYW)); ev.down = new Float32Array(n + 1); ev.lit = new Float32Array(n + 1); ev.at = -1; ev.i = 0; ev.wrong = 0;
      ev.white = many(ev, kept('pkey', () => box(KEYW - 0.07, 0.42, 5.4, 0.1)), n); ev.black = many(ev, kept('pkeyb', () => box(0.78, 0.5, 3.1, 0.12)), n); ev.keys = []; const w0 = J.pt[0], frame = [0xff5c8a, 0x7b52c7, 0x2f8f9d, 0xe8453c][Math.floor(rnd(0, 4))];
      for (let i = 0; i < n; i++) { const o = J.at((i + 0.5) * KEYW), b = J.put((i + 1) * KEYW, -1.15); ev.keys.push({ x: o.x, z: o.z, y: o.y, yaw: o.yaw + PI / 2, bx: b.x, bz: b.z, by: b.y, byaw: b.yaw + PI / 2, sharp: i < n - 1 && ![2, 6, 9, 13].includes(i) }); ev.black.tint(i, 0x20202a); }
      ribbon(ev, J, -0.4, n * KEYW + 0.4, [[-3.1, 0.02, frame], [-3.05, 0.42, frame], [-2.75, 0.44, frame], [-2.72, 0.1, 0x3a2030], [2.8, 0.08, 0x3a2030]], boards());
      const deg = s => WHITE.indexOf(s); let last = -1; ev.song = pick(TUNES).map(deg).map(q => (q >= n ? q - 7 : q)).filter(q => { const ok = q >= 0 && q !== last; if (ok) last = q; return ok; });
      glove(ev, w0.x, w0.y + 8, w0.z, 0); W.standOn = (x, z, y) => EV.wpiano.top(ev, x, z, y); csfx('whoosh'); return true;
    },
    top(ev, x, z, y) { const q = ev.J.on(x, z, true); if (Math.abs(q.off) > 2.75 || q.s < 0 || q.s >= ev.k * KEYW) return null; const i = Math.floor(q.s / KEYW), h = ev.keys[i].y + 0.45 * smooth(0, 0.6, ev.t - 0.4 - i * 0.06) - ev.down[i] * 0.2; return y > h - 0.7 ? h : null; },
    tick(ev, dt) {
      const J = ev.J, p = P(); hold(ev); const want = ev.song[ev.i % ev.song.length], out = smooth(0, 0.8, ev.secs - ev.t);
      for (let i = 0; i < ev.k; i++) {
        const k = ev.keys[i], up = smooth(0, 0.6, ev.t - 0.4 - i * 0.06) * out, hot = i === want && !ev.won && ev.t > 1.4; ev.down[i] = near(ev.down[i], ev.at === i ? 1 : 0, 16, dt); ev.lit[i] = Math.max(0, ev.lit[i] - dt * 2.2); const pop = Math.sin(clamp((ev.t - 0.4 - i * 0.06) / 0.6, 0, 1) * PI) * 0.35;
        ev.white.set(i, k.x, k.y + 0.24 * up - ev.down[i] * 0.2 + pop, k.z, k.yaw, 1, Math.max(0.01, up), 1); if (k.sharp) ev.black.set(i, k.bx, k.by + 0.42 * up + pop, k.bz, k.byaw, 1, Math.max(0.01, up), 1);
        ev.white.tint(i, hot ? (Math.sin(ev.t * 9) > -0.2 ? 0xffc21f : 0xffe27a) : ev.lit[i] > 0.05 ? _c.setHSL((i * 0.09 + 0.5) % 1, 0.9, 0.98 - ev.lit[i] * 0.35).getHex() : 0xfbf8f0);
      }
      const h = ev.keys[want]; ev.x = h.x; ev.z = h.z; if (ev.won || ev.t > ev.secs - 3) bye(ev, dt); else { const s = J.put((want + 0.5) * KEYW, -1.6, ev.q0 || (ev.q0 = {})), tap = Math.max(0, Math.sin(ev.t * 6)); point(ev, s.x, s.y + 1 + tap * 1.3 + (ev.t < 1.3 ? 4 : 0), s.z, s.yaw, 0); ev.spd = 9; } reach(ev, dt);
      chatter(folkNear(28, p.x, p.z), L.piano, 2.6, dt); if (!(ev.shy > ev.t)) { ev.shy = ev.t + 0.5; for (const q of folkNear(12, p.x, p.z).slice(0, 5)) if (Math.random() < 0.5) W.holdPed(q, 1.2, ev.n > 4 ? 'dance' : 'cheer'); }
    },
    after(ev) {
      const pl = W.player, p = pl.pos, q = ev.J.on(p.x, p.z, true), on = pl.grounded && Math.abs(q.off) < 2.75 && q.s >= 0 && q.s < ev.k * KEYW && ev.t > 1.4 ? Math.floor(q.s / KEYW) : -1; if (on === ev.at) return; ev.at = on; if (on < 0) return;
      ev.lit[on] = 1; const good = on === ev.song[ev.i % ev.song.length] && !ev.won; tone(WHITE[on] - 5, 0.55, good ? 0.17 : 0.07);
      if (good) { ev.i++; tone(WHITE[on] - 17, 0.5, 0.08); W.burst(p.x, p.y + 1.4, p.z, pick(['🎵', '🎶']), 2, { spread: 1.6, up: 3, grav: 1, life: 1.1 }); tip(ev, 2); mayhem('hit'); if (ev.i % 6 === 0) boopWord(pick(['ENCORE!', 'VIRTUOSO!', 'BRAVO!']), '#ffc21f', 1.1); score(ev, 1, 'TOE-TALLY MOZART!', 'he only had ten fingers'); if (ev.won) { ev.secs = Math.min(ev.secs, ev.t + 4.5); ev.keys.forEach((k, i) => later(ev, 300 + i * 70, () => { ev.lit[i] = 1; tone(WHITE[i] - 5, 0.4, 0.08); })); } }
    },
    end() { W.standOn = null; },
  };

  // ================================================================== 3. marbles
  const SWIRL = [[0xffffff, 0xe8453c, 0xffc21f], [0xdff6ff, 0x1f6fe0, 0x35d0ff], [0xffffff, 0x35a05a, 0xb8f14a], [0xfff0fa, 0x9b5cf6, 0xff5c8a]];
  function swirl(i) {   // a glass ball of radius 1 with three colours twisted through it
    const c = SWIRL[i % SWIRL.length].map(h => new THREE.Color(h));
    return shape('swirl' + i % SWIRL.length, m => { const g = new THREE.SphereGeometry(1, LOW ? 24 : 48, LOW ? 16 : 32).toNonIndexed(), A = g.attributes.position, C = new Float32Array(A.count * 3), o = new THREE.Color(); for (let k = 0; k < A.count; k++) { const x = A.getX(k), y = A.getY(k), z = A.getZ(k), a = Math.atan2(z, x) + y * 1.9, w = (a / (PI * 2) * 3 + 6) % 1, e = w * 3, j = Math.floor(e) % 3, f = smooth(0.8, 1, e - Math.floor(e)); o.copy(c[j]).lerp(c[(j + 1) % 3], f).toArray(C, k * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); m.as(5); m.addRaw(g); m.as(null); });
  }
  EV.wmarble = {
    e: '🔮', foot: true, short: 'the marbles', label: ev => '🔮 ' + ev.n + ' / ' + ev.goal + ' dodged or sent back',
    start(ev) {
      const J = ev.J = lane(40, 2, 2); if (!J || J.len < 20) return false; const e = J.at(J.len); ev.balls = []; ev.next = 2.2; ev.shot = 0; ev.ends = e; ev.lane = ribbon(ev, J, 0, J.len, [[-3.3, 0.06, 0xffffff], [-3.12, 0.06, 0xffffff]], paint(0.85)); ribbon(ev, J, 0, J.len, [[3.12, 0.06, 0xffffff], [3.3, 0.06, 0xffffff]], paint(0.85));   // a chalk alley
      ev.aim = disc(ev, RING, 0xff3b4e, 0); ev.sh = many(ev, kept('chev', () => { const s = new THREE.Shape(); s.moveTo(-0.9, 0); s.lineTo(0, 0.9); s.lineTo(0.9, 0); s.lineTo(0.9, 0.55); s.lineTo(0, 1.45); s.lineTo(-0.9, 0.55); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-PI / 2); }), 12, true); for (let i = 0; i < 12; i++) ev.sh.tint(i, 0xff3b4e);
      glove(ev, e.x, e.y + 2.6, e.z, 0); return true;
    },
    tick(ev, dt) {
      const J = ev.J, p = P(), me = J.on(p.x, p.z, true), e = ev.ends, late = ev.t > ev.secs - 4 || ev.won; hold(ev); ev.x = e.x; ev.z = e.z;
      ev.next -= dt; const w = ev.next; let show = 0;
      if (!late && w <= 0.95) {   // it takes aim (red arrows down the alley), then: flick
        if (!ev.load) { const R = pick([0.85, 1, 1.15, ev.n > 3 ? 1.6 : 1]), m = put(ev, swirl(ev.shot)); ev.load = { o: m, R, side: 0, s: J.len - 1.5, v: 0, rot: 0 }; m.scale.setScalar(R); G.sfx.tick(); } const b = ev.load; if (w > 0.3) b.side = near(b.side, clamp(me.off, -2.3, 2.3), 9, dt); show = smooth(0.95, 0.7, w);
        if (w <= 0) { ev.load = null; b.v = -(15 + Math.min(7, ev.shot * 0.7)); ev.balls.push(b); ev.shot++; ev.flick = 0.35; ev.next = Math.max(0.95, 2.2 - ev.shot * 0.11); csfx('pop'); synth().chirp(500, 1300, 0.08, 'square', 0.07); if (ev.shot % 4 === 0) ev.next = 0.96; }
      }
      const b0 = ev.load; for (let i = 0; i < 12; i++) { if (!b0) { ev.sh.set(i, 0, -50, 0, 0, 0.001); continue; } const o = J.put(J.len - 3 - i * 3 - (ev.t * 9) % 3, b0.side, ev.q0 || (ev.q0 = {})); ev.sh.set(i, o.x, gy(o.x, o.z) + 0.2, o.z, o.yaw + PI, show * b0.R || 0.001); }
      for (let i = ev.balls.length - 1; i >= 0; i--) {
        const b = ev.balls[i], q = J.put(b.s, b.side, b.q || (b.q = {})); b.s += b.v * dt; b.side += (b.vs || 0) * dt; b.rot -= b.v * dt / b.R; const y = gy(q.x, q.z); b.o.position.set(q.x, y + b.R, q.z); b.o.rotation.set(-b.rot, q.yaw + PI, 0, 'YXZ'); b.o.rotation.order = 'YXZ';
        if ((b.puff = (b.puff || 0) - dt) < 0) { b.puff = 0.18; W.burst(q.x, y + 0.2, q.z, '💨', 1, { spread: 1, up: 0.7, size: 0.4, life: 0.4 }); synth().noise(0.07, 0.05, 260, 0.8); }
        for (const o of folkNear(b.R + 0.5, q.x, q.z)) tossPed(o, q.ux * -5 + rnd(-2, 2), 7, q.uz * -5 + rnd(-2, 2), pick(L.kicked));
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (b.v < 0 && !b.done && d < b.R + 0.45 && p.y < y + b.R * 1.7) { b.done = true; b.v *= 0.7; csfx('thump'); shake(0.3); fling(11, q.ux * -7 + rnd(-3, 3), q.uz * -7 + rnd(-3, 3)); boopWord(pick(['BOWLED OVER!', 'CLONK!', 'MARBLED!']), '#ff5c5c', 1.4); ev.combo = 0; }
        else if (b.v < 0 && !b.done && b.s < me.s - 0.8) { b.done = true; if (Math.abs(me.off - b.side) < 7) { ev.combo = (ev.combo || 0) + 1; blip(ev.combo * 2); tip(ev, 2, p.y > y + b.R ? 'OVER IT!' : pick(['WHOOSH!', 'MISSED ME!', 'OLÉ!'])); mayhem('dodge'); score(ev, 1, 'YOU KEPT YOUR MARBLES!', 'the hand is out of them'); } }
        if (b.back && b.s > J.len - 2.5) { b.s = J.len - 2.5; ev.ouch = 1; csfx('boom'); shake(0.35); W.burst(q.x, y + 3, q.z, '⭐', 9, { spread: 6, up: 6, size: 0.7 }); W.pop(q.x, y + 6, q.z, pick(['OW!', 'RIGHT ON THE KNUCKLE!', 'YOWCH!']), '#ffc21f', 2); tip(ev, 6); K.take(ev, b.o); ev.balls.splice(i, 1); score(ev, 1, 'YOU KEPT YOUR MARBLES!', 'the hand is out of them'); continue; }
        if (b.s < -26 || b.s < me.s - 24) { W.burst(q.x, y + 1, q.z, '✨', 4, { spread: 2, up: 3, size: 0.5 }); K.take(ev, b.o); ev.balls.splice(i, 1); }
      }
      if (ev.load) { const b = ev.load, q = J.put(b.s, b.side); b.o.position.set(q.x, gy(q.x, q.z) + b.R, q.z); }
      ev.flick = (ev.flick || 0) - dt; ev.ouch = Math.max(0, (ev.ouch || 0) - dt); if (late && !ev.balls.length) bye(ev, dt); else { const b = ev.load, q = J.put(J.len + 1.2, b ? b.side : 0), yaw = q.yaw + PI; ev.curl = ev.flick > 0 ? [0, 1.3, 1.3] : [1.35, 1.3, 1.3]; ev.th = ev.flick > 0 ? 0.2 : 0.9; ev.spd = 8; poseTo(ev, q.x, q.y + 2.4 + Math.sin(ev.ouch * 30) * ev.ouch, q.z, -0.9 + ev.ouch * 1.2, yaw + PI, ev.ouch ? Math.sin(ev.t * 26) * 0.4 : 0); } reach(ev, dt);
      chatter(folkNear(26, p.x, p.z), L.marble, 2.8, dt);
    },
    hit(ev) { const p = P(), me = ev.J.on(p.x, p.z, true); let best = null; for (const b of ev.balls) if (!b.done && b.v < 0 && b.s - me.s > -0.6 && b.s - me.s < 5.5 && Math.abs(b.side - me.off) < 2.3 && (!best || b.s < best.s)) best = b; if (!best) return; best.done = best.back = true; best.v = 30; best.vs = -best.side * 0.6; G.sfx.bonk(); shake(0.25); G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.06); boopWord('RETURN TO SENDER!', '#9bff6a', 1.3); mayhem('reflect'); },
    end() {},
  };

  // ================================================================== 4. the crayon
  // two seconds without progress (a car stands on the line): it counts when you join it again further on
  EV.wcrayon = {
    e: '🖍️', foot: true, short: 'the crayon line', label: ev => '🖍️ ' + Math.min(100, Math.round(ev.fill / Math.max(1, ev.line.length - 1) * 100)) + '% of the line',
    start(ev) {
      const J = ev.J = lane(LOW ? 44 : 62, 5, 2); if (!J || J.len < 20) return false; const kind = pick(['wave', 'loops', 'zig', 'steps']), col = pick([0xff4d6d, 0x2f7bff, 0x35c46a, 0xff8a1f, 0x9b5cf6]), rain = ev.rain = Math.random() < 0.35; ev.line = []; let last = null;
      for (let u = 0; ; u += 0.1) { let s = u, o = 0; if (kind === 'wave') o = Math.sin(u * 0.42) * 2.3; else if (kind === 'loops') { s = u * 0.55 - Math.sin(u * 0.75) * 1.7; o = 2.1 * (1 - Math.cos(u * 0.75)) - 2.1; } else if (kind === 'zig') { const k = (u / 5) % 2; o = (k < 1 ? k : 2 - k) * 4.6 - 2.3; } else { const k = (u / 6) % 2; o = (smooth(0.35, 0.65, k % 1) * (k < 1 ? 1 : -1) + (k < 1 ? 0 : 1)) * 4.4 - 2.2; } if (s > J.len || ev.line.length > 420) break; const q = J.put(Math.max(0, s), o); if (last && Math.hypot(q.x - last.x, q.z - last.z) < 0.34) continue; last = { x: q.x, z: q.z, y: gy(q.x, q.z), s, o }; ev.line.push(last); }
      const n = ev.line.length, mk = (w, lift, colOf) => { const L2 = { at: null, put: null }, pos = i => ev.line[clamp(Math.round(i), 0, n - 1)]; L2.put = (s, side, o) => { const a = pos(s - 1), b = pos(s + 1), c = pos(s), d = Math.hypot(b.x - a.x, b.z - a.z) || 1; o = o || {}; o.x = c.x - (b.z - a.z) / d * side; o.z = c.z + (b.x - a.x) / d * side; o.y = c.y; return o; }; const r = ribbon(ev, L2, 0, n - 1, [[-w * 0.5, lift, 0xffffff], [w * 0.5, lift, 0xffffff]], paint(0.96), 1), C = r.geometry.attributes.color; for (let i = 0; i < C.count; i++) { colOf(_c, i >> 1); const g = 0.9 + ((i * 7919) % 13) / 60; C.setXYZ(i, _c.r * g, _c.g * g, _c.b * g); } r.show(0); return r; };
      ev.wax = mk(0.8, 0.13, (c, i) => (rain ? c.setHSL(i / 46 % 1, 0.9, 0.55) : c.set(col))); ev.gold = mk(1.05, 0.16, c => c.set(0xffc21f)); ev.head = 0; ev.fill = 0; ev.mark = 0;
      ev.pen = put(ev, shape('crayon' + col, m => { m.as(4); m.add(CONE, col, 0, 0.55, 0, PI, 0, 0, 0.86, 1.1, 0.86); m.add(CYL, col, 0, 1.2, 0, 0, 0, 0, 1.0, 0.3, 1.0); m.as(6); const dk = new THREE.Color(col).multiplyScalar(0.72).getHex(); m.add(CYL, dk, 0, 3.4, 0, 0, 0, 0, 1.14, 4.2, 1.14); for (const y of [1.55, 1.8, 5.0, 5.25]) m.add(CYL, 0x20202a, 0, y, 0, 0, 0, 0, 1.17, 0.1, 1.17); m.add(S, 0xf4f1ea, 0, 3.4, 0, 0, 0, 0, 1.2, 1.9, 1.2); m.as(4); m.add(CYL, col, 0, 5.75, 0, 0, 0, 0, 1.0, 0.5, 1.0); m.as(null); }));
      ev.ring = disc(ev, RING, 0xffc21f, 0.9); const a = ev.line[0]; glove(ev, a.x, a.y + 8, a.z, 0); return true;
    },
    tick(ev, dt) {
      const n = ev.line.length - 1, p = P(); hold(ev); if (ev.t > 0.9) ev.head = Math.min(n, Math.max(ev.head, Math.min(ev.head + 46 * dt, ev.fill + 62)));   // the hand waits when you are far behind
      const h = ev.line[Math.floor(ev.head)], going = ev.head < n; ev.wax.show(ev.head / n); let f = ev.fill; if (Math.abs(p.y - ev.line[f].y) < 3) for (let k = 0; k < 9 && f < ev.head; k++) { const q = ev.line[Math.min(n, f + 1)]; if (Math.hypot(q.x - p.x, q.z - p.z) < 1.75) f++; else { let j = 0; for (let i = 2; i < (ev.t - (ev.fT || 0) > 2 ? 34 : 7) && f + i <= ev.head; i++) { const w = ev.line[f + i]; if (Math.hypot(w.x - p.x, w.z - p.z) < 1.5) j = i; } if (!j) break; f += j; } }
      if (f > ev.fill) ev.fT = ev.t; ev.fill = Math.min(f, Math.floor(ev.head)); ev.gold.show(ev.fill / n); const g = ev.line[ev.fill]; ev.x = g.x; ev.z = g.z; lay(ev.ring, g.x, g.z, 1.2 + Math.sin(ev.t * 7) * 0.16, 0.95); const m = Math.floor(ev.fill / n * 10);
      while (ev.mark < m) { ev.mark++; tone([0, 2, 4, 5, 7, 9, 11, 12, 14, 16][ev.mark - 1], 0.4, 0.13); W.burst(g.x, g.y + 0.6, g.z, '✨', 4, { spread: 2, up: 4, size: 0.5 }); tip(ev, 3); mayhem('hit'); score(ev, 1, 'INSIDE THE LINES!', 'straight onto the fridge'); }
      if (going && ev.t > 0.9 && (ev.scr = (ev.scr || 0) - dt) < 0 && ev.head - (ev.h0 || 0) > 1) { ev.scr = 0.09; ev.h0 = ev.head; synth().noise(0.08, 0.05, 1500 + (Math.floor(ev.head / 9) % 2) * 700, 1.5); }
      const w = ev.line[Math.min(n, Math.floor(ev.head) + 2)], tilt = ev.won ? 0 : Math.sin(ev.head * 0.25) * 0.12, up = going ? 0 : 3; if (ev.pen) { ev.pen.position.set(near(ev.pen.position.x || h.x, w.x, 24, dt), w.y + 0.1 + up + (ev.t < 0.9 ? (0.9 - ev.t) * 30 : 0), near(ev.pen.position.z || h.z, w.z, 24, dt)); ev.pen.rotation.set(0.22 + tilt, 0, 0.2 - tilt); }
      if (ev.t > ev.secs - 2.6) { bye(ev, dt); if (ev.pen) { W.burst(ev.pen.position.x, ev.pen.position.y + 2, ev.pen.position.z, '🖍️', 5, { spread: 3, up: 5 }); K.take(ev, ev.pen); ev.pen = null; } } else { const c = ev.pen.position; ev.curl = [1.1, 1.2, 1.2]; ev.th = 1; ev.spd = 16; poseTo(ev, c.x - 0.2, c.y + 5.6, c.z + 2.1, 0.55, 0, PI); } reach(ev, dt);
      if (ev.won && !ev.fin) { ev.fin = true; ev.secs = Math.min(ev.secs, ev.t + 4); for (let i = 0; i < 22; i++) { const q = ev.line[Math.floor(i / 22 * n)]; later(ev, i * 45, () => { W.burst(q.x, q.y + 0.4, q.z, '✨', 2, { spread: 1.4, up: 6, size: 0.6 }); if (i % 4 === 0) api.spawnPickup('coin', q.x, q.z); }); } run(ev, [0, 4, 7, 12, 16], 90, 0.12); }
      chatter(folkNear(26, p.x, p.z), L.crayon, 3, dt);
    },
    end() {},
  };

  // ================================================================== 5. two fingers go for a walk
  EV.wwalk = {
    e: '✌️', foot: true, short: 'the walking fingers', label: ev => '✌️ ' + ev.n + ' / ' + ev.goal + ' · ' + (ev.st === 'rest' ? 'tickle it!' : ev.st === 'wind' || ev.st === 'leap' ? 'jump away!' : 'here it comes'),
    start(ev) {
      const p = P(), f = W.cam.yaw; let d = 17; while (d > 7 && W.heightAt(p.x - Math.sin(f) * d, p.z - Math.cos(f) * d)) d -= 1; ev.w = { x: p.x - Math.sin(f) * d, z: p.z - Math.cos(f) * d, yaw: f, hop: 0 }; ev.st = 'walk'; ev.a = 0; ev.ph = 0; ev.side = 1;
      glove(ev, ev.w.x, gy(ev.w.x, ev.w.z) + 6, ev.w.z, f); ev.sh = disc(ev, DISC, 0x120a24, 0); ev.rim = disc(ev, RING, 0xff3b4e, 0); return true;
    },
    go(ev, st) { ev.st = st; ev.a = 0; },
    tick(ev, dt) {
      const p = P(), w = ev.w, dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1; ev.a += dt; ev.x = w.x; ev.z = w.z; let dip = 0, lean = 0, legs = [0, 0], rim = 0; const yaw = face(dx, dz);
      if (ev.t > ev.secs - 2.6 || ev.won && ev.st !== 'leap') { bye(ev, dt); reach(ev, dt); ev.sh.material.opacity = ev.rim.material.opacity = 0; if (ev.won) ev.secs = Math.min(ev.secs, ev.t + 3); return; }
      if (ev.st === 'walk') {   // one finger in front of the other, a little slower than you run
        w.yaw += Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)) * Math.min(1, dt * 5); const v = Math.min(d > 14 ? 9 : 5.6, Math.max(0, d - 4) * 3) * smooth(0.6, 1.4, ev.t); w.x += dx / d * v * dt; w.z += dz / d * v * dt; ev.ph += dt * (v * 0.9 + 1.5); const s = Math.sin(ev.ph); legs = [s * 0.55, -s * 0.55]; dip = Math.abs(s) * 0.35;
        const st = Math.sign(Math.cos(ev.ph)); if (st !== ev.side) { ev.side = st; const c = Math.cos(w.yaw), n = Math.sin(w.yaw); W.burst(w.x + c * st * 0.7, gy(w.x, w.z) + 0.2, w.z - n * st * 0.7, '💨', 2, { spread: 1.6, up: 0.8, size: 0.6 }); synth().chirp(st > 0 ? 210 : 170, 70, 0.11, 'sine', 0.13 * clamp(1 - d / 40, 0.2, 1)); }
        if (d < 8.5 && ev.a > 1.3) { EV.wwalk.go(ev, 'wind'); ev.tx = p.x; ev.tz = p.z; synth().chirp(180, 520, 0.7, 'triangle', 0.08); }
      } else if (ev.st === 'wind') {   // it crouches: the red ring is where it will land
        dip = 1.5 * smooth(0, 0.35, ev.a); legs = [0.5, 0.35]; if (ev.a < 0.55) { ev.tx = near(ev.tx, p.x, 12, dt); ev.tz = near(ev.tz, p.z, 12, dt); ev.from = F.here(); } rim = 1; w.yaw += Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw)) * Math.min(1, dt * 8); if (ev.a > 0.95) { ev.fx = w.x; ev.fz = w.z; EV.wwalk.go(ev, 'leap'); csfx('whoosh'); }
      } else if (ev.st === 'leap') {
        const k = Math.min(1, ev.a / 0.32); rim = 1; w.x = ev.fx + (ev.tx - ev.fx) * k; w.z = ev.fz + (ev.tz - ev.fz) * k; dip = -Math.sin(k * PI) * 5; legs = [0.7 * (1 - k), -0.5 * (1 - k)];
        if (k >= 1) { const y = gy(w.x, w.z), hd = Math.hypot(p.x - w.x, p.z - w.z); EV.wwalk.go(ev, 'rest'); csfx('thump'); shake(0.4); ringFx(w.x, w.z, 6, 0xffffff); W.burst(w.x, y + 0.4, w.z, '💨', 6, { spread: 5, up: 2, size: 1.1 }); for (const q of folkNear(3.5, w.x, w.z)) tossPed(q, rnd(-3, 3), 7, rnd(-3, 3), pick(L.kicked)); const e = W.propNear(w.x, w.z, 1.8); if (e) F.smashProp(e, 99, { x: 1, z: 0 }, false);
          if (hd < 2.5 && p.y < y + 2.2) { fling(15, (p.x - w.x) / (hd || 1) * 9, (p.z - w.z) / (hd || 1) * 9); boopWord('BOOP!', '#ff7ab8', 1.6); G.sfx.boing(); mayhem('launch'); ev.booped = true; } else { ev.booped = false; if (F.moved(ev.from)) { blip(ev.n * 2); tip(ev, 3, pick(['TOO SLOW!', 'MISSED ME!', 'DODGED!'])); mayhem('dodge'); score(ev, 1, 'OUT OF ITS HANDS!', 'it needs a nap and a manicure'); } } }
      } else { dip = 1.1; legs = [1.0, -0.7]; lean = Math.sin(ev.t * 4) * 0.08; if ((ev.star = (ev.star || 0) - dt) < 0) { ev.star = 0.4; W.burst(w.x, gy(w.x, w.z) + 6.5, w.z, '💫', 1, { spread: 1.6, up: 1, grav: 0, size: 0.7 }); } if (ev.gig > 0) { ev.gig -= dt; lean = Math.sin(ev.t * 34) * 0.22; } if (ev.a > (ev.booped ? 0.9 : 2.3)) EV.wwalk.go(ev, 'walk'); }
      const y = gy(w.x, w.z); ev.curl = [0.05 + legs[0], 0.05 + legs[1], 1.5]; ev.th = 1.1; ev.spd = ev.st === 'leap' ? 40 : 14; ev.rot = 12; const c = Math.cos(w.yaw + PI), s = Math.sin(w.yaw + PI); poseTo(ev, w.x - 0.75 * c, y + 4.5 - dip, w.z + 0.75 * s, lean, w.yaw + PI, PI + lean); reach(ev, dt);
      lay(ev.sh, w.x, w.z, 1.9, 0.35); lay(ev.rim, rim ? ev.tx : w.x, rim ? ev.tz : w.z, 2.5, near(ev.rim.material.opacity, rim ? 0.7 + 0.3 * Math.sin(ev.t * 30) : 0, 20, dt), 0.03); chatter(folkNear(28, p.x, p.z), L.walk, 2.8, dt);
    },
    hit(ev) { const p = P(), w = ev.w; if (Math.hypot(p.x - w.x, p.z - w.z) > 4.6 || ev.st === 'leap' || ev.gig > 0) return; if (ev.st !== 'rest') { W.pop(w.x, gy(w.x, w.z) + 5, w.z, 'AFTER IT LANDS!', '#c9d1e0', 0.9); return; } ev.gig = 0.9; ev.a = Math.min(ev.a, 1.2); for (let i = 0; i < 4; i++) later(ev, i * 110, () => synth().chirp(700 + i * 120, 1100 + i * 120, 0.09, 'square', 0.05)); W.pop(w.x, gy(w.x, w.z) + 7, w.z, pick(['HEE HEE!', 'STOP! HAHA!', 'TICKLES!']), '#ffc21f', 1.7); W.burst(w.x, gy(w.x, w.z) + 4, w.z, '😂', 4, { spread: 4, up: 5, size: 0.8 }); tip(ev, 5); mayhem('peel'); score(ev, 1, 'OUT OF ITS HANDS!', 'it needs a nap and a manicure'); },
    end() {},
  };

  // ================================================================== 6. jelly
  const RIP = 'uniform vec4 rp[4]; uniform float t; float rip(vec2 p) { float y = 0.055 * sin(p.x * 1.1 + t * 2.3) * sin(p.y * 1.3 - t * 1.9); for (int i = 0; i < 4; i++) { float a = t - rp[i].z; if (a < 0.0 || a > 2.6) continue; float d = length(p - rp[i].xy), w = d - a * 8.0; y += rp[i].w * exp(-a * 1.7) * exp(-abs(w) * 0.42) * cos(w * 1.5); } return y; }\n';
  VERT.jelly = RIP + 'varying vec3 vP; void main() { vP = position; vP.y += rip(position.xz); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }';
  FRAG.jelly = `uniform vec4 rp[4]; uniform vec3 tint; float rip(vec2 p) { float y = 0.055 * sin(p.x * 1.1 + t * 2.3) * sin(p.y * 1.3 - t * 1.9); for (int i = 0; i < 4; i++) { float a = t - rp[i].z; if (a < 0.0 || a > 2.6) continue; float d = length(p - rp[i].xy), w = d - a * 8.0; y += rp[i].w * exp(-a * 1.7) * exp(-abs(w) * 0.42) * cos(w * 1.5); } return y; }
    void main() { float r = length(vP.xz - c), e = 1.0 - smoothstep(R - 1.2, R, r); if (e * k < 0.01) discard; vec2 p = vP.xz; float h = rip(p); vec3 n = normalize(vec3(h - rip(p + vec2(0.12, 0.0)), 0.12, h - rip(p + vec2(0.0, 0.12)))), v = normalize(cameraPosition - vP);
      float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0), sp = pow(max(dot(reflect(-v, n), normalize(vec3(0.35, 0.8, 0.45))), 0.0), 60.0), lam = 0.72 + 0.4 * dot(n, normalize(vec3(0.35, 0.8, 0.45)));
      vec2 b = fract(p * 0.62 + n2(p * 0.2) * 0.8) - 0.5; float bub = smoothstep(0.13, 0.1, length(b)) * step(0.72, h1(floor(p * 0.62 + n2(p * 0.2) * 0.8))), rimb = smoothstep(R - 1.6, R - 1.0, r);
      vec3 col = tint * lam * (0.82 + 0.25 * n2(p * 0.7)); col = mix(col, tint * 1.25 + 0.12, bub * 0.7 + rimb * 0.5); col += vec3(1.0) * (sp * 0.9 + fr * 0.28); gl_FragColor = vec4(col, e * k * clamp(0.72 + fr * 0.25 + bub * 0.1, 0.0, 1.0)); }`;
  const FRUIT = [['🍓', 'BERRY'], ['🍊', 'ORANGE'], ['🍇', 'GRAPE']];
  const fruit = i => shape('jfruit' + i % 3, m => { m.as(5);
    if (i % 3 === 0) { m.add(S, 0xe8283c, 0, 0.12, 0, 0, 0, 0, 1.25, 1.0, 1.25); m.add(CONE, 0xe8283c, 0, -0.38, 0, PI, 0, 0, 1.18, 1.0, 1.18); for (let k = 0; k < 26; k++) { const y = 0.34 - k / 26 * 0.85, a = k * 2.4, r = y > 0 ? 0.6 * Math.sqrt(Math.max(0, 1 - ((y - 0.12) / 0.5) ** 2)) : 0.59 * (1 + (y + 0.0) / 0.95); m.add(S, 0xffe08a, Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, 0, 0.07, 0.11, 0.07); } m.as(8); for (let k = 0; k < 6; k++) m.add(CONE, 0x3fae4a, Math.cos(k * 1.05) * 0.26, 0.6, Math.sin(k * 1.05) * 0.26, Math.sin(k * 1.05) * 1.25, 0, -Math.cos(k * 1.05) * 1.25, 0.2, 0.55, 0.1); m.add(CYL, 0x3fae4a, 0, 0.75, 0, 0, 0, 0, 0.08, 0.3, 0.08); }
    else if (i % 3 === 1) { m.add(S, 0xff9420, 0, 0, 0, 0, 0, 0, 1.3, 1.24, 1.3); m.add(S, 0xffb35c, 0, 0.56, 0, 0, 0, 0, 0.3, 0.12, 0.3); m.as(8); m.add(S, 0x3fae4a, 0.24, 0.68, 0, 0, 0, 0.35, 0.62, 0.07, 0.3); m.add(CYL, 0x6b4a2a, 0, 0.68, 0, 0, 0, 0, 0.09, 0.22, 0.09); }
    else { for (const [x, y, z] of [[0, -0.6, 0], [-0.25, -0.22, 0.1], [0.25, -0.22, 0.1], [0, -0.22, -0.28], [-0.42, 0.2, 0.16], [0, 0.2, 0.36], [0.42, 0.2, 0.16], [-0.24, 0.2, -0.3], [0.24, 0.2, -0.3], [0, 0.42, 0]]) m.add(S, 0x8a3fd6, x, y, z, 0, 0, 0, 0.5, 0.5, 0.5); m.as(8); m.add(CYL, 0x5a8a3a, 0, 0.8, 0, 0, 0, 0.2, 0.09, 0.4, 0.09); m.add(S, 0x3fae4a, 0.26, 0.78, 0, 0, 0, 0.3, 0.55, 0.07, 0.4); }
    m.as(null); });
  EV.wjelly = {
    e: '🍮', foot: true, short: 'the jelly', label: ev => '🍓 ' + ev.n + ' / ' + ev.goal + ' pieces of fruit',
    start(ev) {
      ev.rp = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)); ev.tint = new THREE.Vector3(...pick([[0.95, 0.16, 0.32], [0.3, 0.8, 0.25], [1.0, 0.55, 0.1], [0.55, 0.3, 0.95]])); ev.sheet = sheet('jelly', LOW ? 18 : 28, 0.9, 0.34, { rp: { value: ev.rp }, tint: { value: ev.tint } }); W.scene.add(ev.sheet); ev.i = 0; ev.fruit = []; ev.vy = 0; ev.ch = 0; ev.step = 0; ev.mk = 0; const p = P(); EV.wjelly.drop(ev, p.x, p.z, 0.5); return true;
    },
    drop(ev, x, z, a) { ev.rp[ev.i = (ev.i + 1) % 4].set(x, z, ev.t, a); },
    rip(ev, x, z) { let y = 0.055 * Math.sin(x * 1.1 + ev.t * 2.3) * Math.sin(z * 1.3 - ev.t * 1.9); for (const r of ev.rp) { const a = ev.t - r.z; if (a < 0 || a > 2.6) continue; const w = Math.hypot(x - r.x, z - r.y) - a * 8; y += r.w * Math.exp(-a * 1.7) * Math.exp(-Math.abs(w) * 0.42) * Math.cos(w * 1.5); } return y; },
    tick(ev, dt) {
      const p = P(), u = ev.sheet.material.uniforms, out = Math.min(smooth(0, 1, ev.t), smooth(0, 1, ev.secs - ev.t)); ev.sheet.follow(p.x, p.z); u.t.value = ev.t; u.k.value = ev.k = out; const l = folkNear(24, p.x, p.z, true); for (const q of l) hop(q, Math.max(0, 0.3 * out + EV.wjelly.rip(ev, q.obj.position.x, q.obj.position.z) * 1.4)); chatter(l, L.jelly, 2.4, dt);
      ev.mk -= dt; if (ev.mk <= 0) { ev.mk = 0.2; const far = ev.fruit.findIndex(f => f.got || Math.hypot(f.x - p.x, f.z - p.z) > 26), i = ev.fruit.length < (LOW ? 6 : 10) ? ev.fruit.length : far; if (i >= 0 && ev.t < ev.secs - 3) { const v = W.player.vel, a = Math.hypot(v.x, v.z) > 2 && Math.random() < 0.7 ? Math.atan2(v.z, v.x) + rnd(-0.8, 0.8) : rnd(0, 6.28), d = rnd(4, 17), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!W.heightAt(x, z) && !W.heightAt(x + 1.2, z) && !W.heightAt(x - 1.2, z) && !W.heightAt(x, z + 1.2) && !W.heightAt(x, z - 1.2)) { const f = ev.fruit[i], k = ev.made = (ev.made || 0) + 1; if (f && f.o && !f.got) K.take(ev, f.o); ev.fruit[i] = { o: put(ev, fruit(k)), kind: k % 3, x, z, y: gy(x, z) + rnd(3.6, 7.4), born: ev.t }; } } }
      let best = null, bd = 1e9; for (const f of ev.fruit) if (!f.got) { const d = Math.hypot(f.x - p.x, f.z - p.z); f.o.position.set(f.x, f.y + Math.sin(ev.t * 2 + f.x) * 0.25, f.z); f.o.rotation.set(0.2, ev.t * 1.5 + f.z, 0.15); f.o.scale.setScalar(1.25 * smooth(0, 0.35, ev.t - f.born) * out || 0.001); if (d < bd) { bd = d; best = f; } if (d < 1.7 && Math.abs(p.y + 0.9 - f.y) < 1.9) { f.got = true; K.take(ev, f.o); blip(ev.n + 2); tone([0, 4, 7, 12, 16, 19][ev.n % 6], 0.3, 0.1); W.burst(f.x, f.y, f.z, FRUIT[f.kind][0], 5, { spread: 3, up: 4, size: 0.6 }); tip(ev, 3, pick(['YUM!', FRUIT[f.kind][1] + '!', 'GULP!']), f.x, f.y + 1, f.z); mayhem('hit'); score(ev, 1, 'JELLY LEGS!', 'five portions a day, all of them in the air'); } } ev.x = best ? best.x : null; ev.z = best ? best.z : null; ev.over = bd;
    },
    after(ev, dt) {
      const pl = W.player, p = pl.pos, i = W.input, busy = i.f || i.b || i.l || i.r || i.jx || i.jy || i.jump || i.hold; if (busy || pl.vy > 6 && !(ev.vy > 6) && !ev.ours) ev.awake = ev.t; ev.ours = false;   // a hop of your own counts too (the key is used up by now)
      const idle = ev.t - (ev.awake || 0) > 4 && !(ev.over < 2.5);   // it only calms down when you let go for a while, never under a piece of fruit
      const hopped = !pl.grounded && pl.vy > 5 && ev.vy < -4.5;   // Space on the way down is a landing too: it must not cut the bounce short
      if ((pl.grounded || hopped) && ev.k > 0.5 && p.y < gy(p.x, p.z) + (hopped ? 1.6 : 0.6)) { if (ev.vy < -4.5) { const up = Math.min(19, idle ? -ev.vy * 0.6 : Math.max(9.5 + ev.ch * 2, -ev.vy * 0.92 + 3)); ev.ch = idle ? 0 : ev.ch + 1; EV.wjelly.drop(ev, p.x, p.z, Math.min(0.75, 0.25 + up * 0.03)); W.burst(p.x, p.y + 0.3, p.z, '💧', 4, { spread: 3, up: 4, size: 0.4 }); synth().chirp(150 + ev.ch * 14, 380 + ev.ch * 22, 0.22, 'sine', 0.17); if (up > 5) { launch(up); pl.jumps = 2; ev.ours = true; } if (ev.ch > 2) mayhem('bounce'); ev.vy = 0; return; } ev.step += pl.speed * dt; if (ev.step > 2.6) { ev.step = 0; EV.wjelly.drop(ev, p.x, p.z, 0.13); synth().chirp(240, 130, 0.07, 'sine', 0.07); } }
      ev.vy = pl.grounded ? 0 : pl.vy; for (const c of carsNear(24, p.x, p.z)) if (!cars.has(c)) { const o = c.obj.position; o.y += (0.2 + EV.wjelly.rip(ev, o.x, o.z)) * ev.k; }
    },
    end(ev) { ev.sheet.drop(); },
  };

  // ================================================================== 7. a staircase of clouds
  const cloud = i => shape('stepcloud' + i, m => { const w = i ? [0xffe0ef, 0xfff3c9, 0xd6f0ff, 0xdcffe2][i - 1] : 0xffffff; m.as(6); for (const [x, y, z, s] of [[0, 0, 0, 1.75], [1.0, -0.05, 0.1, 1.3], [-1.0, -0.05, -0.05, 1.35], [0.45, -0.1, 0.72, 1.2], [-0.5, -0.1, 0.7, 1.15], [0.4, -0.08, -0.72, 1.2], [-0.45, -0.08, -0.7, 1.25], [1.45, -0.18, -0.1, 0.8], [-1.5, -0.18, 0.1, 0.8]]) m.add(S, w, x, y, z, 0, 0, 0, s, s * 0.72, s); m.as(5); for (const s of [-1, 1]) { m.add(S, 0x2a2a3a, s * 0.32, -0.12, 1.28, 0, 0, 0, 0.13, i ? 0.17 : 0.045, 0.07); m.add(S, 0xffa9c0, s * 0.58, -0.25, 1.2, 0, 0, 0, 0.2, 0.11, 0.07); } m.add(S, i ? 0xc23a5a : 0x2a2a3a, 0, -0.28, 1.3, 0, 0, 0, i ? 0.15 : 0.1, i ? 0.12 : 0.04, 0.06); m.as(null); });   // asleep, until you step on it
  EV.wclouds = {
    e: '☁️', foot: true, short: 'the cloud stairs', label: ev => '☁️ ' + ev.n + ' / ' + ev.goal + (ev.n < ev.goal - 1 ? ' steps up' : ' · touch the star!'),
    start(ev) {
      const J = ev.J = lane(36, 5, 2.4); if (!J || J.len < 18) return false; const n = ev.goal - 1, tight = J.len / n; ev.cl = []; let side = pick([-1, 1]);
      for (let i = 0; i < n; i++) { const q = J.put(i * Math.min(3, tight), side * 1.05); side = -side; ev.cl.push({ i, x: q.x, z: q.z, y: gy(q.x, q.z) + 0.22 + i * 2.05, sq: 0, yaw: q.yaw, o: put(ev, cloud(0)) }); }
      const t = ev.cl[n - 1], q = J.put(Math.min(J.len, n * Math.min(3, tight)), 0); ev.star = put(ev, shape('skystar', m => { m.as(3); const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? 0.52 : 1.15; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } m.add(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelSegments: 3 }).translate(0, 0, -0.11), 0xffc928, 0, 0, 0); m.as(5); for (const x of [-0.24, 0.24]) for (const z of [-0.3, 0.3]) m.add(S, 0x2a1a0a, x, 0.14, z, 0, 0, 0, 0.15, 0.26, 0.08); m.as(null); })); ev.top = { x: q.x, z: q.z, y: t.y + 3.4 }; W.standOn = (x, z, y) => EV.wclouds.on(ev, x, z, y); ev.max = 0; return true;
    },
    on(ev, x, z, y) { ev.on = null; let b = null; for (const c of ev.cl) if (y > c.y + 0.42 - 0.7 && (!b || c.y > b.y) && Math.hypot(c.x - x, c.z - z) < 1.75) b = c; ev.on = b; return b ? b.y + 0.42 : null; },
    tick(ev, dt) {
      const p = P(), out = smooth(0, 0.7, ev.secs - ev.t); for (const c of ev.cl) { const g = smooth(0, 0.5, ev.t - 0.25 - c.i * 0.09) * out; c.sq = near(c.sq, 0, 6, dt); c.o.position.set(c.x, c.y + Math.sin(ev.t * 1.4 + c.i) * 0.08 - c.sq * 0.5, c.z); c.o.rotation.y = c.yaw; c.o.scale.set(g * (1 + c.sq * 0.35) || 0.001, g * (1 - c.sq * 0.5) || 0.001, g * (1 + c.sq * 0.35) || 0.001); }
      const s = ev.star, t = ev.top; if (s) { s.position.set(t.x, t.y + Math.sin(ev.t * 2) * 0.25, t.z); s.rotation.y = ev.t * 1.6; s.scale.setScalar(1.3 * smooth(1, 1.8, ev.t) || 0.001); if (Math.random() < dt * 5) W.burst(t.x, t.y, t.z, '✨', 1, { spread: 2, up: 1, grav: 1, size: 0.5 });
        if (Math.hypot(p.x - t.x, p.z - t.z) < 2.2 && Math.abs(p.y + 0.9 - t.y) < 2.5) { K.take(ev, s); ev.star = null; ev.n = ev.goal - 1; score(ev, 1, 'STAIRWAY TO... HERE!', 'enjoy the way down'); tip(ev, 15); W.burst(t.x, t.y, t.z, '⭐', 14, { spread: 8, up: 6, size: 0.8 }); run(ev, [0, 4, 7, 12, 16, 19, 24], 70, 0.12); W.gravMul = 0.16; ev.float = true; W.player.vy = Math.max(W.player.vy, 3); for (let i = 0; i < 6; i++) { const q = F.streetSpot(p.x, p.z, 4, 18); if (q) api.spawnPickup('coin', q.x, q.z); } } }
      const nx = ev.cl[Math.min(ev.cl.length - 1, ev.max)]; ev.x = nx.x; ev.z = nx.z; const l = folkNear(24, p.x, p.z); if (ev.max > 2) for (const q of l.slice(0, 4)) if (Math.random() < dt) W.holdPed(q, 1.5, 'cheer'); chatter(l, L.clouds, 3, dt);
    },
    after(ev, dt) {
      const pl = W.player, c = ev.on; pl.noGrab = Math.max(pl.noGrab || 0, ev.on || ev.max > 1 && !pl.grounded ? 0.2 : 0); if (ev.float) { if (pl.grounded) { ev.float = false; W.gravMul = 1; ev.secs = Math.min(ev.secs, ev.t + 1.2); } else if (Math.random() < 0.25) W.burst(pl.pos.x, pl.pos.y, pl.pos.z, '✨', 1, { spread: 1, up: 1, grav: -1, size: 0.35 }); return; }
      if (!pl.grounded && ev.to && ev.t > 1) {   // in the air: a gentle pull to the next step if you head for it, a strong one after a fall
        const n = ev.to, dx = n.x - pl.pos.x, dz = n.z - pl.pos.z, d = Math.hypot(dx, dz) || 1, i = W.input, go = i.f || i.b || i.l || i.r || i.jx || i.jy, on = ev.back || go && (pl.vel.x * dx + pl.vel.z * dz) / d > 0.5; if (on && d < 9) { const s = Math.min(d, (ev.back ? 9 : 3.2) * dt); pl.pos.x += dx / d * s; pl.pos.z += dz / d * s; }
        else if (ev.back) { const s = Math.min(d, 22 * dt); pl.pos.x += dx / d * s; pl.pos.z += dz / d * s; }
      }
      if (pl.grounded && !c && ev.max > 0 && ev.t < ev.secs - 5 && !ev.won && (ev.falls || 0) < 5) {   // missed a step: a puff throws you back up to where you were
        ev.falls = (ev.falls || 0) + 1; const n = ev.cl[ev.max - 1]; ev.to = n; ev.back = true; launch(Math.sqrt(52 * (Math.max(0, n.y - pl.pos.y) + 2.2))); synth().chirp(200, 760, 0.3, 'sine', 0.15); W.burst(pl.pos.x, pl.pos.y + 0.2, pl.pos.z, '☁️', 6, { spread: 4, up: 1, grav: 1, size: 0.9 }); W.pop(pl.pos.x, pl.pos.y + 2.6, pl.pos.z, 'UP AGAIN!', '#aee8ff', 1); return;
      }
      if (!pl.grounded || !c || ev.t < 1) return; c.sq = 1; ev.back = false; const last = c.i === ev.cl.length - 1; ev.to = last ? ev.top : ev.cl[c.i + 1]; const first = !c.hit; launch(12.2); synth().chirp(260 + c.i * 26, 520 + c.i * 40, 0.16, 'sine', 0.13); W.burst(pl.pos.x, pl.pos.y, pl.pos.z, '☁️', 3, { spread: 2, up: 0.8, grav: 1, size: 0.6 });
      if (first) { c.hit = true; const o = c.o; c.o = put(ev, cloud(1 + c.i % 4)); c.o.position.copy(o.position); K.take(ev, o); if (c.i + 1 > ev.max) { ev.max = c.i + 1; tone([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21][c.i % 13], 0.4, 0.13); tip(ev, 1.5, c.i % 3 === 2 ? pick(['HIGHER!', 'FLUFFY!', 'UP!']) : null); mayhem('bounce'); if (!ev.won) ev.n = Math.min(ev.goal - 1, ev.max); } }
    },
    end(ev) { W.standOn = null; if (ev.float) W.gravMul = 1; for (const c of ev.cl) W.burst(c.x, c.y, c.z, '☁️', 1, { spread: 1, up: 1, grav: 1, size: 0.9 }); },
  };

  // ================================================================== 8. a zipper in the road
  FRAG.under = `uniform vec3 cola, colb; void main() { vec3 v = normalize(vP - cameraPosition); vec3 col = mix(cola, colb, 0.5 + 0.5 * sin((vP.x + vP.z) * 0.12 + t * 0.4));
      for (int i = 0; i < 3; i++) { float dp = 1.6 + float(i) * 2.6; vec2 q = (vP.xz + v.xz / max(0.12, -v.y) * dp) * (0.95 - float(i) * 0.2), id = floor(q), f = fract(q) - 0.5; float r = h1(id + float(i) * 13.0); vec2 o = vec2(h1(id + 3.0), h1(id + 7.0)) * 0.5 - 0.25; float a = atan(f.y - o.y, f.x - o.x), d = length(f - o), st = d * (1.0 + 0.55 * cos(a * 5.0 + r * 20.0 + t * (r - 0.5) * 3.0)); float on = step(0.45, r) * smoothstep(0.2, 0.17, st);
        vec3 h = clamp(abs(fract(r * 5.0 + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); col = mix(col, mix(vec3(1.0, 0.95, 0.7), h, 0.45), on * (1.0 - float(i) * 0.22)); }
      gl_FragColor = vec4(col, 1.0); }`;
  EV.wzip = {
    e: '🤐', foot: true, short: 'the zipper', label: ev => (ev.held ? '🤐 ' + Math.round(ev.sl / ev.J.len * 100) + '% unzipped' : '🤐 Grab the zipper and run!'),
    start(ev) {
      const J = ev.J = lane(LOW ? 36 : 52, 5, 2.6); if (!J || J.len < 20) return false; ev.sl = 1.2; ev.mark = 0; ev.close = 1; ev.pop = 0; ev.N = Math.floor(J.len / 0.55) * 2; ev.teeth = many(ev, kept('tooth', () => box(0.62, 0.26, 0.36, 0.08)), ev.N); const gold = pick([0xffc93c, 0xdfe6ee, 0xff9db8]); for (let i = 0; i < ev.N; i++) ev.teeth.tint(i, gold);
      const n = ev.M = Math.ceil(J.len / 0.5), mk = (w, mat) => { const pos = new Float32Array((n + 1) * w * 3), idx = []; for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = w; W.scene.add(o); ev.bin.push(() => { W.scene.remove(o); g.dispose(); mat.dispose(); }); return o; };
      const two = pick([[[0.16, 0.05, 0.4], [0.42, 0.1, 0.55]], [[0.02, 0.2, 0.42], [0.05, 0.45, 0.6]], [[0.5, 0.1, 0.25], [0.85, 0.3, 0.2]]]); ev.hole = mk(2, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 }, R: { value: 1 }, hot: { value: 0 }, c: { value: new THREE.Vector2() }, cola: { value: new THREE.Vector3(...two[0]) }, colb: { value: new THREE.Vector3(...two[1]) } }, vertexShader: K.VS, fragmentShader: K.FS(FRAG.under) }));
      const cloth = pick([0xe8453c, 0x2f6fd8, 0x7b52c7]); ev.tape = [-1, 1].map(() => mk(2, new THREE.MeshBasicMaterial({ color: cloth, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 })));
      ev.tab = put(ev, shape('ziptab', m => { m.as(3); m.add(box(1.5, 0.6, 1.7, 0.2), 0xf0b429, 0, 0.45, 0); m.add(box(0.7, 0.4, 0.9, 0.14), 0xffd76a, 0, 0.92, 0); m.add(torus(0.42, 0.13), 0xf0b429, 0, 1.15, -0.55, 0, PI / 2, 0, 1, 1, 1); m.add(box(0.9, 2.1, 0.24, 0.1), 0xffd76a, 0, 1.65, -1.5, PI / 2 - 0.75, 0, 0); m.as(6); m.add(S, 0xe8453c, 0, 2.5, -2.35, 0, 0, 0, 0.95, 0.95, 0.95); m.as(null); })); ev.ring = disc(ev, RING, 0xffc21f, 0.95); return true;
    },
    half(ev, s) { return Math.min(2.1, Math.max(0, ev.sl - s) * 0.42) * smooth(-0.1, 2.4, s) * ev.close; },
    tick(ev, dt) {
      const J = ev.J, p = P(), me = J.on(p.x, p.z, true), q = ev.q0 || (ev.q0 = {}), o = J.at(ev.sl, q); hold(ev); ev.x = o.x; ev.z = o.z;
      if (!ev.held && Math.hypot(p.x - o.x, p.z - o.z) < 2.3 && ev.t > 0.8 && !ev.fin) { ev.held = true; G.sfx.pick(); boopWord(ev.said ? 'GOT IT!' : 'NOW RUN!', '#ffc21f', 1.2); ev.said = true; } else if (ev.held && (Math.abs(me.off) > 4.5 || me.s < ev.sl - 5)) ev.held = false;
      if (ev.held && !ev.fin) { const s0 = ev.sl; ev.sl = clamp(Math.max(ev.sl, Math.min(me.s + 0.7, ev.sl + 17 * dt)), 0, J.len); ev.zz = (ev.zz || 0) + ev.sl - s0; if (ev.zz > 0.55) { ev.zz = 0; synth().chirp(700 + ev.sl * 22, 900 + ev.sl * 24, 0.035, 'square', 0.045); } }
      while (ev.mark < Math.floor(ev.sl / J.len * 10 + 0.01)) { ev.mark++; const a = J.at(Math.max(1, ev.sl - 4)); W.burst(a.x, a.y + 0.3, a.z, pick(['🧦', '🦆', '🧸', '⭐', '🥕', '🎩']), 3, { spread: 4, up: 9, size: 0.9, life: 1.5 }); api.spawnPickup('coin', a.x + rnd(-2, 2), a.z + rnd(-2, 2)); csfx('pop'); tip(ev, 3, ev.mark % 3 === 0 ? pick(['A SOCK!', 'MY OTHER GLOVE!', 'SO THAT\'S WHERE IT WAS!']) : null); mayhem('hit'); score(ev, 1, 'THE STREET IS OPEN!', 'mind the gap'); }
      if (ev.won && !ev.fin) { ev.fin = true; ev.held = false; ev.secs = Math.min(ev.secs, ev.t + 5); for (let i = 0; i < 12; i++) later(ev, i * 90, () => { const a = J.at(rnd(2, J.len - 2)); W.burst(a.x, a.y + 0.3, a.z, pick(['🧦', '🦆', '🧸', '⭐', '🎉']), 3, { spread: 5, up: 11, size: 0.9, life: 1.6 }); }); run(ev, [0, 4, 7, 12], 100, 0.12); }
      if (ev.t > ev.secs - 1.3) { if (ev.close === 1) { synth().chirp(1700, 500, 1.1, 'square', 0.04); } ev.close = smooth(0, 1.1, ev.secs - 0.2 - ev.t); }
      const up = smooth(0, 0.7, ev.t), n = ev.M, H = ev.hole.geometry.attributes.position, A = ev.tape[0].geometry.attributes.position, B = ev.tape[1].geometry.attributes.position; ev.hole.material.uniforms.t.value = ev.t;
      for (let i = 0; i <= n; i++) { const s = J.len * i / n, w = EV.wzip.half(ev, s) + 0.02, l = J.put(s, -w, q), lx = l.x, lz = l.z, y = l.y, ux = l.uz, uz = -l.ux, r = J.put(s, w, q); H.setXYZ(i * 2, lx, y + 0.13, lz); H.setXYZ(i * 2 + 1, r.x, y + 0.13, r.z); const e = 0.75 * up; A.setXYZ(i * 2, lx, y + 0.17, lz); A.setXYZ(i * 2 + 1, lx + ux * e, y + 0.12, lz + uz * e); B.setXYZ(i * 2, r.x, y + 0.17, r.z); B.setXYZ(i * 2 + 1, r.x - ux * e, y + 0.12, r.z - uz * e); } H.needsUpdate = A.needsUpdate = B.needsUpdate = true;
      for (let i = 0; i < ev.N; i++) { const sd = i % 2 ? 1 : -1, s = i * 0.275, w = EV.wzip.half(ev, s), a = J.put(s, sd * (w + 0.12), q); ev.teeth.set(i, a.x, a.y + 0.26, a.z, a.yaw + (w > 0.05 ? sd * 0.25 : 0), up || 0.001); }
      const t = ev.tab, sway = ev.held ? Math.sin(ev.t * 20) * 0.05 : Math.sin(ev.t * 4) * 0.12, a = J.at(ev.sl, q); t.position.set(a.x, a.y + 0.1, a.z); t.rotation.set(0, a.yaw + sway, sway); t.scale.setScalar(up * (ev.close || 0.001) || 0.001); lay(ev.ring, a.x, a.z, 2.1 + Math.sin(ev.t * 6) * 0.2, ev.held || ev.fin ? 0 : 0.95);
      chatter(folkNear(26, p.x, p.z), L.zip, 3, dt);
    },
    after(ev) {   // the hole is a safety net: it throws you out again, and people go round it
      const J = ev.J, pl = W.player, p = pl.pos, me = J.on(p.x, p.z, true); if (pl.grounded && me.s > 0 && me.s < ev.sl - 2.5 && Math.abs(me.off) < EV.wzip.half(ev, me.s) - 0.25) { launch(12); G.sfx.boing(); if (!(ev.bw > ev.t)) { ev.bw = ev.t + 2; boopWord(pick(['BOING!', 'NOT THAT WAY!', 'STARS, UP CLOSE!']), '#7ae8ff', 1.1); } W.burst(p.x, p.y, p.z, '⭐', 3, { spread: 2, up: 5, size: 0.5 }); mayhem('bounce'); }
      for (const q of folkNear(30, p.x, p.z, true)) { const o = q.obj.position, a = J.on(o.x, o.z), w = EV.wzip.half(ev, a.s); if (a.s > 0 && a.s < J.len && Math.abs(a.off) < w + 0.4 && w > 0.2) hop(q, 1.3 + Math.sin(ev.t * 7 + q.id % 6)); }
    },
    end() {},
  };

  // ================================================================== 9. rubber ducks
  const DUCKS = [[0xffd21f, 0], [0xff8fc4, 1], [0x5cc8ff, 2], [0xffd21f, 3], [0x9bea5a, 0], [0xffd21f, 2]];
  const duck = i => shape('bigduck' + i % DUCKS.length, m => {   // 2 m tall, looking at -z
    const [c, hat] = DUCKS[i % DUCKS.length]; m.as(9); m.add(S, c, 0, 0.62, 0.05, 0, 0, 0, 1.7, 1.24, 2.05); m.add(S, c, 0, 0.36, 0.02, 0, 0, 0, 1.55, 0.72, 1.85); m.add(CONE, c, 0, 0.98, 1.0, 0.95, 0, 0, 0.8, 0.95, 0.42); for (const s of [-1, 1]) { m.add(S, c, s * 0.78, 0.72, 0.18, -0.2, 0, s * 0.22, 0.36, 0.72, 1.15); m.add(S, c, s * 0.8, 0.88, 0.62, -0.5, 0, s * 0.2, 0.26, 0.42, 0.6); } limb(m, c, 0, 0.95, -0.4, 0, 1.3, -0.48, 0.44, 0.44); m.add(S, c, 0, 1.52, -0.5, 0, 0, 0, 1.12, 1.06, 1.08);
    m.add(S, 0xff7a1a, 0, 1.43, -1.06, 0.12, 0, 0, 0.6, 0.15, 0.55); m.add(S, 0xf0640a, 0, 1.33, -1.0, 0.25, 0, 0, 0.46, 0.12, 0.42); m.as(5); for (const s of [-1, 1]) { m.add(S, 0xffffff, s * 0.3, 1.68, -0.88, 0, s * -0.35, 0, 0.27, 0.32, 0.16); m.add(S, 0x14141c, s * 0.31, 1.68, -0.95, 0, s * -0.35, 0, 0.17, 0.22, 0.1); m.add(S, 0xffffff, s * 0.29, 1.74, -1.0, 0, 0, 0, 0.06, 0.07, 0.04); }
    if (hat === 1) { m.as(6); m.add(CYL, 0x20202a, 0, 2.02, -0.5, 0, 0, 0, 1.05, 0.06, 1.05); m.add(CYL, 0x20202a, 0, 2.3, -0.5, 0, 0, 0, 0.66, 0.56, 0.66); m.add(CYL, 0xe8453c, 0, 2.1, -0.5, 0, 0, 0, 0.68, 0.12, 0.68); } else if (hat === 2) { m.as(2); for (const s of [-1, 1]) m.add(S, 0x14141c, s * 0.29, 1.69, -0.97, 0, s * -0.3, 0, 0.44, 0.3, 0.12); m.as(9); m.box(0.24, 0.05, 0.05, 0x14141c, 0, 1.74, -1.03); for (const s of [-1, 1]) m.box(0.04, 0.05, 0.6, 0x14141c, s * 0.52, 1.74, -0.7, 0, s * 0.1, 0); } else if (hat === 3) { m.as(6); m.add(CONE, 0x9b5cf6, 0, 2.35, -0.5, 0, 0, 0.12, 0.62, 0.85, 0.62); m.add(S, 0xffffff, -0.05, 2.78, -0.5, 0, 0, 0, 0.22, 0.22, 0.22); } m.as(null);
  });
  EV.wducks = {
    e: '🦆', foot: true, short: 'the rubber ducks', label: ev => '🦆 ' + ev.n + ' / ' + ev.goal + ' squeaks' + (ev.combo > 1 ? ' · ' + ev.combo + ' without the ground' : ''),
    start(ev) { ev.d = []; ev.mk = 0.1; ev.combo = 0; ev.vy = 0; ev.sz = pick([1, 1, 1.25]); const n = LOW ? 8 : 14; ev.max = n; ev.sh = many(ev, DISC, n, true); for (let i = 0; i < n; i++) ev.sh.tint(i, 0x120a24); return true; },
    free(ev, x, z) { return !W.heightAt(x, z) && !W.heightAt(x + 1.5, z) && !W.heightAt(x - 1.5, z) && !W.heightAt(x, z + 1.5) && !W.heightAt(x, z - 1.5) && !ev.d.some(q => Math.hypot(q.x - x, q.z - z) < 3.1); },
    squeak(ev, d, v) { d.sq = 1; const f = 620 + (d.i % 5) * 90 + Math.min(12, ev.combo) * 45; synth().chirp(f, f * 1.7, 0.09, 'square', 0.05 * v); setTimeout(() => synth().chirp(f * 1.5, f * 0.9, 0.12, 'square', 0.035 * v), 90); },
    tick(ev, dt) {
      const p = P(), late = ev.t > ev.secs - 3; ev.mk -= dt;
      if (ev.mk <= 0 && !late) { ev.mk = 0.28; const v = W.player.vel, sp = Math.hypot(v.x, v.z), old = ev.d.length < ev.max ? null : ev.d.find(q => q.land && Math.hypot(q.x - p.x, q.z - p.z) > 26); if (ev.d.length < ev.max || old) for (let i = 0; i < 6; i++) { const a = sp > 1 && Math.random() < 0.65 ? Math.atan2(v.z, v.x) + rnd(-1, 1) : Math.atan2(-Math.cos(W.cam.yaw), -Math.sin(W.cam.yaw)) + rnd(-1.3, 1.3), r = rnd(3.5, old ? 20 : 15), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!EV.wducks.free(ev, x, z)) continue; const d = old || { i: ev.d.length, o: put(ev, duck(Math.floor(rnd(0, 6)))) }; Object.assign(d, { x, z, y: gy(x, z) + 26 + rnd(0, 6), vy: -4, vx: 0, vz: 0, land: false, sq: 0, yaw: rnd(0, 6.28), w: rnd(-3, 3), wob: 0 }); if (!old) ev.d.push(d); break; } }
      let best = null, bd = 1e9;
      for (const d of ev.d) {
        const g = gy(d.x, d.z); d.sq = near(d.sq, 0, 7, dt); d.wob = near(d.wob, 0, 1.6, dt);
        if (!d.land || d.y > g) { d.vy -= 26 * dt; d.y += d.vy * dt; if (!d.land) d.yaw += d.w * dt; if (d.y <= g) { const hard = d.vy < -8; d.y = g; if (!d.land) { d.land = true; } d.vy = hard ? -d.vy * 0.28 : 0; if (hard) { EV.wducks.squeak(ev, d, clamp(1.2 - Math.hypot(d.x - p.x, d.z - p.z) / 30, 0.2, 1)); d.wob = 1; W.burst(d.x, g + 0.2, d.z, '💨', 3, { spread: 3, up: 1, size: 0.7 }); for (const q of folkNear(1.5, d.x, d.z)) tossPed(q, rnd(-3, 3), 6, rnd(-3, 3), pick(L.ducks)); if (Math.hypot(d.x - p.x, d.z - p.z) < 1.3 && p.y < g + 1.5) { fling(8, rnd(-4, 4), rnd(-4, 4)); boopWord('QUACKED!', '#ffd21f', 1.2); } } } }
        const sp = Math.hypot(d.vx, d.vz); if (sp > 0.1) { d.x += d.vx * dt; d.z += d.vz * dt; const k = Math.exp(-2.2 * dt); d.vx *= k; d.vz *= k; W.collide(d, 1.0); d.yaw += sp * dt * 0.6; for (const o of ev.d) if (o !== d && o.land) { const dx = o.x - d.x, dz = o.z - d.z, q = Math.hypot(dx, dz) || 1; if (q < 1.8) { o.vx += dx / q * sp * 0.6; o.vz += dz / q * sp * 0.6; d.x -= dx / q * (1.8 - q); d.z -= dz / q * (1.8 - q); if (sp > 3 && o.sq < 0.2) EV.wducks.squeak(ev, o, 0.6); } } }
        const s = ev.sz * (late ? smooth(0, 0.6, ev.secs - 0.3 - ev.t - d.i * 0.12) : 1) || 0.001; d.o.position.set(d.x, d.y, d.z); d.o.rotation.set(Math.sin(ev.t * 9) * 0.14 * d.wob, d.yaw, Math.cos(ev.t * 8 + d.i) * 0.16 * d.wob); d.o.scale.set(s * (1 + d.sq * 0.28), s * (1 - d.sq * 0.42), s * (1 + d.sq * 0.28)); const hh = d.y - g; ev.sh.set(d.i, d.x, g + 0.22, d.z, 0, hh > 0.4 ? 0.9 + hh * 0.03 : 0.001, 1); const q = Math.hypot(d.x - p.x, d.z - p.z); if (d.land && d !== ev.last && q < bd) { bd = q; best = d; }
      }
      ev.x = best ? best.x : null; ev.z = best ? best.z : null; const l = folkNear(24, p.x, p.z); chatter(l, L.ducks, 2.6, dt);
    },
    after(ev) {
      const pl = W.player, p = pl.pos; if (pl.grounded && p.y < gy(p.x, p.z) + 0.5) { if (ev.combo > 4) boopWord(ev.combo + ' DUCKS IN A ROW!', '#ffd21f', 1.2); ev.combo = 0; ev.last = null; }
      for (const d of ev.d) { if (!d.land) continue; const dx = p.x - d.x, dz = p.z - d.z, q = Math.hypot(dx, dz) || 0.01, h = p.y - d.y; if (pl.vy < 0 && !pl.grounded && q < 1.35 * ev.sz && h > 0.5 && h < 2.1 * ev.sz) { ev.combo++; ev.last = d; launch(Math.min(16, 11.5 + ev.combo * 0.4)); EV.wducks.squeak(ev, d, 1); d.wob = 1; W.burst(d.x, p.y, d.z, '⭐', 3, { spread: 2.5, up: 3, size: 0.45 }); tip(ev, 1 + ev.combo * 0.2, ev.combo > 1 ? 'SQUEAK x' + ev.combo : pick(['SQUEAK!', 'QUACK!'])); mayhem('bounce'); score(ev, 1, 'QUACK ADDICT!', 'bath time will never be the same'); return; }
        if (h < 1 && q < 1.15 * ev.sz) { const v = Math.max(3, pl.speed); d.vx = -dx / q * v; d.vz = -dz / q * v; p.x = d.x + dx / q * 1.15 * ev.sz; p.z = d.z + dz / q * 1.15 * ev.sz; if (d.sq < 0.15) EV.wducks.squeak(ev, d, 0.7); } }
    },
    hit(ev) { const p = P(), f = W.player.face; let n = 0; for (const d of ev.d) { const dx = d.x - p.x, dz = d.z - p.z, q = Math.hypot(dx, dz) || 1; if (d.land && q < 3.8 && (dx * -Math.sin(f) + dz * -Math.cos(f)) / q > 0.1) { d.vx = dx / q * 17; d.vz = dz / q * 17; d.vy = 6; d.y += 0.05; d.wob = 1; EV.wducks.squeak(ev, d, 1); n++; } } if (n) { tip(ev, 2, 'DUCK SHOT!'); score(ev, 1, 'QUACK ADDICT!', 'bath time will never be the same'); } },
    end(ev) { for (const d of ev.d) W.burst(d.x, d.y + 0.6, d.z, '🫧', 2, { spread: 2, up: 3, size: 0.5 }); },
  };

  // ================================================================== 10. cat paws in boxes
  const PAWS = [[0xf0913a, 0xffd9a8], [0x3a3a46, 0xff9db0], [0xf4f1ea, 0xff9db0], [0x9a9aa8, 0xffc4d0]], GOLD = [0xffc21f, 0xfff0a8];
  const paw = i => shape('paw' + i, m => { const [c, pad] = i > 3 ? GOLD : PAWS[i]; m.as(i > 3 ? 3 : 7); limb(m, c, 0, -1.7, 0, 0, 0.35, 0, 0.42, 0.44); if (i < 4) for (const y of [-0.9, -0.45, 0]) m.add(torus(0.43, 0.05), new THREE.Color(c).multiplyScalar(0.8).getHex(), 0, y, 0, PI / 2, 0, 0, 1, 1, 1); m.add(S, c, 0, 0.72, 0, 0, 0, 0, 1.25, 1.12, 0.92); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.36, y = 1.16 - Math.abs(k - 1.5) * 0.12; m.add(S, c, x, y, -0.05, 0, 0, 0, 0.44, 0.5, 0.52); m.as(5); m.add(S, pad, x, y + 0.03, -0.27, 0, 0, 0, 0.24, 0.28, 0.16); m.as(i > 3 ? 3 : 7); } m.as(5); m.add(S, pad, 0, 0.66, -0.38, 0, 0, 0, 0.62, 0.5, 0.24); m.add(S, pad, -0.18, 0.52, -0.38, 0, 0, 0, 0.32, 0.3, 0.2); m.add(S, pad, 0.18, 0.52, -0.38, 0, 0, 0, 0.32, 0.3, 0.2); m.as(null); });
  const crate = () => shape('catbox', m => { const c = 0xc99557, d = 0xa87840, t = 0.07; m.as(null); for (const s of [-1, 1]) { m.box(1.7, 1.25, t, c, 0, 0.64, s * 0.82); m.box(t, 1.25, 1.7, c, s * 0.82, 0.64, 0); m.box(1.62, t * 0.7, 0.62, d, 0, 1.12, s * 1.08, s * 0.62, 0, 0); m.box(0.62, t * 0.7, 1.62, d, s * 1.08, 1.12, 0, 0, 0, s * -0.62); m.box(0.34, 1.26, 0.02, 0xe6c88f, 0, 0.64, s * 0.868); } m.box(1.6, 0.05, 1.6, 0x4a3018, 0, 0.7, 0); m.as(6); for (const s of [-1, 1]) { m.add(S, 0x5a3a1c, 0.48, 0.5, s * 0.86, 0, 0, 0, 0.26, 0.22, 0.03); for (let k = 0; k < 3; k++) m.add(S, 0x5a3a1c, 0.36 + k * 0.12, 0.68 - Math.abs(k - 1) * 0.04, s * 0.86, 0, 0, 0, 0.09, 0.11, 0.03); } m.as(null); });
  EV.wpaws = {
    e: '🐾', foot: true, short: 'the cat boxes', label: ev => '🐾 ' + ev.n + ' / ' + ev.goal + ' boops',
    start(ev) { ev.b = []; ev.next = 1.6; ev.gone = 0; for (let i = 0; i < 7; i++) EV.wpaws.box(ev, null); if (ev.b.length < 4) return false; return true; },
    box(ev, b) {
      const p = P(), f = Math.atan2(-Math.cos(W.cam.yaw), -Math.sin(W.cam.yaw));
      for (let k = 0; k < 26; k++) { const a = f + rnd(-1, 1) * (ev.b.length < 5 ? 1.2 : PI), r = rnd(3.6, 8.5), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (W.heightAt(x, z) || W.heightAt(x + 1, z) || W.heightAt(x - 1, z) || W.heightAt(x, z + 1) || W.heightAt(x, z - 1) || W.carAt(x, z, 1.4) || ev.b.some(q => q !== b && Math.hypot(q.x - x, q.z - z) < 2.9)) continue; if (!b) { b = { o: put(ev, crate()), paw: null, kind: -1 }; ev.b.push(b); } Object.assign(b, { x, z, y: gy(x, z), born: ev.t || 0, st: 'shut', a: 0, h: 0, sq: 0, yaw: rnd(-0.5, 0.5), dl: ev.b.indexOf(b) * 0.09, fell: false }); return b; }
      return null;
    },
    tick(ev, dt) {
      const p = P(), late = ev.t > ev.secs - 1.4; ev.next -= dt; const up = ev.b.filter(b => b.st !== 'shut').length;
      if (ev.next <= 0 && !late && up < (ev.n > 6 ? 3 : 2)) { const l = ev.b.filter(b => b.st === 'shut' && b.fell && b !== ev.lastB); if (l.length) { const b = pick(l), gold = Math.random() < 0.14; ev.next = Math.max(0.35, 1.0 - ev.n * 0.05); b.st = 'shake'; b.a = 0; b.gold = gold; const kind = gold ? 4 : Math.floor(rnd(0, 4)); if (b.kind !== kind) { if (b.paw) K.take(ev, b.paw); b.paw = put(ev, paw(kind)); b.kind = kind; } synth().noise(0.12, 0.05, 900, 1); } }
      let best = null;
      for (const b of ev.b) {
        b.a += dt; const fall = clamp((ev.t - b.born - b.dl) / 0.4, 0, 1), y = b.y + (1 - fall * fall) * 14, live = Math.max(0.85, 1.7 - ev.n * 0.07); let wig = 0; b.sq = near(b.sq, 0, 8, dt); if (fall >= 1 && !b.fell) { b.fell = true; b.sq = 0.6; csfx('thump'); W.burst(b.x, b.y + 0.2, b.z, '💨', 3, { spread: 2.4, up: 1, size: 0.6 }); }
        if (b.st === 'shut' && Math.hypot(b.x - p.x, b.z - p.z) > 15 && b.fell && !late) { W.burst(b.x, b.y + 0.6, b.z, '💨', 3, { spread: 2, up: 1 }); EV.wpaws.box(ev, b); continue; }
        if (b.st === 'shake') { wig = Math.sin(b.a * 48) * 0.09; b.h = 0; if (b.a > 0.45) { b.st = 'up'; b.a = 0; synth().chirp(500 + rnd(0, 200), 900, 0.12, 'triangle', 0.08); } } else if (b.st === 'up') { b.h = near(b.h, 1, 14, dt); best = best || b; if (b.a > live) { if (Math.hypot(p.x - b.x, p.z - b.z) < 2.5 && p.y < b.y + 2) { const d = Math.hypot(p.x - b.x, p.z - b.z) || 1; fling(8, (p.x - b.x) / d * 8, (p.z - b.z) / d * 8); boopWord('BAP!', '#ff9db0', 1.4); G.sfx.bonk(); } b.st = 'down'; b.a = 0; } } else if (b.st === 'down') { b.h = near(b.h, 0, 12, dt); if (b.a > 0.5) { b.st = 'shut'; b.h = 0; ev.lastB = b; } }
        const s = (late ? smooth(0, 0.7, ev.secs - 0.2 - ev.t) : 1) || 0.001; b.o.position.set(b.x, y, b.z); b.o.rotation.set(0, b.yaw + wig, wig * 0.8); b.o.scale.set(s * (1 + b.sq * 0.2), s * (1 - b.sq * 0.35), s * (1 + b.sq * 0.2)); if (b.paw) { b.paw.visible = b.h > 0.03; const to = face(p.x - b.x, p.z - b.z); b.paw.position.set(b.x, b.y + 0.2 + b.h * 1.55 - b.sq * 0.5, b.z); b.paw.rotation.set(-0.12 - b.h * 0.1 + Math.sin(ev.t * 7) * 0.12, to, Math.sin(ev.t * 9 + b.x) * 0.22 * b.h, 'YXZ'); b.paw.scale.setScalar(s * 1.05); }
      }
      ev.x = best ? best.x : null; ev.z = best ? best.z : null; chatter(folkNear(24, p.x, p.z), L.paws, 2.8, dt);
    },
    boop(ev, b, stomp) { if (b.st !== 'up') return false; b.st = 'down'; b.a = 0; b.sq = 1; const y = b.y + 2.4; G.sfx.bonk(); synth().chirp(700, 1250, 0.13, 'triangle', 0.1); later(ev, 120, () => synth().chirp(1200, 640, 0.26, 'triangle', 0.09)); W.burst(b.x, y, b.z, b.gold ? '🌟' : '🐾', b.gold ? 8 : 4, { spread: 3, up: 4, size: 0.6 }); tip(ev, b.gold ? 8 : 2.5, b.gold ? 'GOLDEN BEANS!' : pick(['BOOP!', 'MEW!', 'TOE BEANS!', 'GOTCHA!']), b.x, y + 1, b.z); mayhem('hit'); ev.next = Math.min(ev.next, 0.3); score(ev, b.gold ? 3 : 1, 'BOOP MASTER!', 'every cat in town has your number'); if (stomp) launch(11); return true; },
    hit(ev) { const p = P(), l = ev.b.filter(b => b.st === 'up' && Math.hypot(b.x - p.x, b.z - p.z) < 4).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); if (l[0]) EV.wpaws.boop(ev, l[0]); },
    after(ev) { const pl = W.player, p = pl.pos; for (const b of ev.b) { if (!b.fell) continue; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 0.01, h = p.y - b.y; if (d < 1.5 && pl.vy < 0 && !pl.grounded && h > 0.7 && h < 2.9) { if (!EV.wpaws.boop(ev, b, true)) { launch(9); b.sq = 0.7; csfx('thump'); } return; } if (h < 1 && d < 1.3) { p.x = b.x + dx / d * 1.3; p.z = b.z + dz / d * 1.3; } } },
    end(ev) { for (const b of ev.b) W.burst(b.x, b.y + 0.6, b.z, '📦', 1, { spread: 1, up: 3, size: 0.7 }); },
  };

  // ================================================================== 11. the sneeze
  const nose = () => shape('bignose', m => {   // 5 m wide, sniffing at -z
    const c = 0xf0b48c, d = 0xd98f68; m.as(4); limb(m, c, 0, 3.2, 1.2, 0, 0.6, -0.4, 0.95, 1.35); m.add(S, c, 0, 0, -0.75, 0, 0, 0, 3.1, 2.7, 2.7); for (const s of [-1, 1]) { m.add(S, c, s * 1.3, -0.35, -0.05, 0, 0, 0, 2.0, 1.7, 2.1); m.add(S, 0x5a2a20, s * 0.95, -0.98, -0.75, 0.35, 0, s * 0.25, 0.95, 0.42, 1.05); m.add(S, d, s * 2.05, -0.2, 0.15, 0, 0, 0, 0.5, 0.9, 1.1); } m.add(S, 0xffd0b0, 0.5, 0.75, -1.75, 0, 0, 0, 0.7, 0.4, 0.3);
    m.as(7); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = i / 8, x = s * (0.25 + a * 3.1), y = -1.72 - Math.sin(a * 2.6) * 0.28 + a * a * 1.1; m.add(S, i % 2 ? 0x6b4326 : 0x59361d, x, y, -0.85 + a * 0.7, 0, s * -0.3, s * (0.5 * a), 0.85 - a * 0.42, 0.75 - a * 0.42, 0.8 - a * 0.35); } m.as(null); });
  EV.wsneeze = {
    e: '🤧', foot: true, short: 'the big sneeze', label: ev => '🤧 ' + Math.floor(ev.n) + ' / ' + ev.goal + ' m flown',
    start(ev) { const p = P(), f = W.cam.yaw; ev.o = put(ev, nose()); ev.o.position.set(p.x - Math.sin(f) * 12, p.y + 40, p.z - Math.cos(f) * 12); ev.a = -1.1; ev.no = 0; ev.ring = disc(ev, RING, 0xffffff, 0); ev.gr = disc(ev, RING, 0xffc21f, 0); ev.leaf = many(ev, kept('leaf', () => new THREE.SphereGeometry(0.5, 8, 6).scale(1, 0.18, 0.55)), 26); for (let i = 0; i < 26; i++) ev.leaf.tint(i, [0x5fae4a, 0xe8a33c, 0xd9553c, 0xffffff][i % 4]); ev.l = Array.from({ length: 26 }, () => ({ k: Math.random(), a: rnd(0, 6.28), r: rnd(1, 7), h: rnd(0.4, 5) })); ev.yaw = f; return true; },
    tick(ev, dt) {
      const p = P(), o = ev.o.position, IN = 2.3; ev.a += dt; const a = ev.a, last = ev.t > ev.secs - 2.4;
      if (!ev.fly && a < 0.4) ev.yaw = ev.no ? near(ev.yaw, face(o.x - p.x, o.z - p.z), 2, dt) : ev.yaw;
      let d = 13; const fx = -Math.sin(ev.yaw), fz = -Math.cos(ev.yaw); if (!(ev.look > ev.t)) { ev.look = ev.t + 0.4; while (d > 6 && W.heightAt(p.x + fx * d, p.z + fz * d)) d -= 1; ev.d = d; } d = ev.d; if (!ev.fly && a < IN - 0.2) { ev.wx = p.x + fx * d; ev.wz = p.z + fz * d; }
      const gyy = gy(ev.wx, ev.wz), breath = clamp(a / IN, 0, 1), rec = a > IN ? Math.exp(-(a - IN) * 5) : 0; o.x = near(o.x, ev.wx, 5, dt); o.z = near(o.z, ev.wz, 5, dt); o.y = near(o.y, gyy + (last ? 60 : 4.6 + breath * 1.1 - rec * 2.2), last ? 2 : 6, dt); const yy = face(p.x - o.x, p.z - o.z); ev.o.rotation.set(-0.25 - breath * 0.4 + rec * 1.0, yy, Math.sin(ev.t * 34) * 0.05 * breath, 'YXZ'); const sw = 1 + breath * 0.22 + Math.sin(ev.t * 26) * 0.02 * breath; ev.o.scale.set(sw, sw, sw * (1 + rec * 0.3)); ev.x = null;
      if (a > 0 && a < IN && !last) { const w = a < 0.8 ? 0 : a < 1.6 ? 1 : 2; if (w !== ev.w) { ev.w = w; W.pop(o.x, o.y + 4.2, o.z, ['Aah...', 'AAAH...', 'AAAAAH...'][w], '#ffffff', 1.5 + w * 0.5); synth().chirp(180 + w * 60, 300 + w * 110, 0.6, 'triangle', 0.09); } }
      const k = clamp(a / IN, 0, 1), near1 = a > IN - 0.55; lay(ev.gr, p.x, p.z, 1.1, a > 0 && a < IN + 0.1 && !last ? 0.9 : 0); lay(ev.ring, p.x, p.z, 1.1 + (1 - k) * 3.6, a > 0 && a < IN && !last ? 0.35 + 0.6 * k : 0, 0.02); ev.ring.material.color.setHex(near1 ? 0x7dff8a : 0xffffff); if (near1 && !ev.cue && a < IN && !last) { ev.cue = true; boopWord('JUMP!', '#7dff8a', 1.3); }
      for (let i = 0; i < 26; i++) { const l = ev.l[i], out = a >= IN, sp = out ? 3 : 0.5 + breath * 1.4; l.k += dt * sp * (out ? 1 : -1) * 0.7; if (l.k < 0) { l.k = 1; l.a = rnd(0, 6.28); } if (l.k > 1.4) { l.k = out && a > IN + 0.6 ? 0.9 : l.k; } const D2 = l.k * 17, x = o.x + (p.x - o.x) / (d || 1) * D2 + Math.cos(l.a) * l.r * l.k * 0.7, z = o.z + (p.z - o.z) / (d || 1) * D2 + Math.sin(l.a) * l.r * l.k * 0.7, y = gyy + 0.4 + l.h * (0.4 + 0.6 * (1 - l.k)) + (1 - l.k) * 2.4; ev.leaf.set(i, x, y, z, ev.t * 6 + i, last || a < -0.5 ? 0.001 : 0.42, null, null, ev.t * 5 + i, ev.t * 3); }
      if (a >= IN && !ev.did && !last) { ev.did = true; EV.wsneeze.choo(ev); } if (a > IN + 1.1 && !ev.fly) { ev.a = -0.5; ev.did = ev.cue = false; ev.w = -1; ev.no++; }
      chatter(folkNear(26, p.x, p.z), L.sneeze, 3, dt);
    },
    choo(ev) {
      const pl = W.player, p = pl.pos, o = ev.o.position, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, air = !pl.grounded, h = p.y - gy(p.x, p.z); W.pop(o.x, o.y + 3, o.z, 'CHOO!!!', '#9bff6a', 3); synth().noise(0.55, 0.4, 900, 0.5); synth().chirp(620, 130, 0.35, 'sawtooth', 0.1); shake(0.55); W.burst(o.x + ux * 3, o.y - 1, o.z + uz * 3, '💨', 10, { spread: 9, up: 3, size: 1.6 }); W.burst(o.x + ux * 3, o.y - 1, o.z + uz * 3, '💦', 6, { spread: 8, up: 5, size: 0.7 });
      for (const q of folkNear(20, p.x, p.z).slice(0, 7)) tossPed(q, ux * rnd(6, 10), rnd(5, 8), uz * rnd(6, 10), pick(L.sneeze)); for (const c of carsNear(24, p.x, p.z)) W.rockTraffic(c, { down: 2 }); for (let i = 0; i < 2; i++) { const e = W.propNear(p.x, p.z, 5); if (e && e.k !== 'tree') F.smashProp(e, 99, { x: ux, z: uz }, false); }
      const good = air && h > 0.35; launch(good ? 12 : 6); ev.fly = { x: p.x, z: p.z, vx: ux * (good ? 25 : 9), vz: uz * (good ? 25 : 9), t: 0, good }; if (good) { W.gravMul = 0.5; ev.gm = true; word('GESUNDHEIT!', 'gold', 'lean back and enjoy it'); mayhem('launch', 2); } else boopWord('TUMBLE!', '#ffb35c', 1.1);
    },
    after(ev, dt) {
      const f = ev.fly, pl = W.player, p = pl.pos; if (!f) return; f.t += dt; const x = p.x, z = p.z; p.x += f.vx * dt; p.z += f.vz * dt; W.collide(p, 0.4, p.y); const k = Math.exp(-0.35 * dt); f.vx *= k; f.vz *= k; pl.noGrab = 0.3; pl.climb = null; const m = Math.hypot(p.x - x, p.z - z); if (f.good) { ev.n += m; if (ev.n >= ev.goal && !ev.won) { ev.n -= 0.001; score(ev, 0.001, 'FREQUENT FLYER!', 'bless you'); } if (Math.random() < dt * 20) W.burst(p.x, p.y + 0.6, p.z, pick(['🍃', '💨']), 1, { spread: 1, up: 0.6, grav: 1, size: 0.5 }); }
      if ((pl.grounded && f.t > 0.25) || f.t > 5) { if (f.good) { const q = Math.round(Math.hypot(p.x - f.x, p.z - f.z)); tip(ev, q * 0.25, q + ' METRES!'); if (ev.gm) { W.gravMul = 1; ev.gm = false; } W.burst(p.x, p.y + 0.2, p.z, '💨', 5, { spread: 3, up: 1 }); } ev.fly = null; ev.a = Math.max(ev.a, 2.3 + 0.7); }
    },
    end(ev) { if (ev.gm) W.gravMul = 1; },
  };

  // ================================================================== 12. the eraser
  const CELL = 0.75, NC = 64;
  FRAG.paper = `uniform sampler2D m; uniform vec2 o; void main() { vec2 q = (vP.xz - o) / ${(CELL * NC).toFixed(1)}; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) discard; float a = texture2D(m, q).r + (n2(vP.xz * 3.1) - 0.5) * 0.34; if (a < 0.5) discard;
      vec2 g = abs(fract(vP.xz * 0.8) - 0.5); float ln = smoothstep(0.47, 0.49, max(g.x, g.y)), gr = n2(vP.xz * 9.0) * 0.04; vec3 col = vec3(0.985, 0.975, 0.94) - gr; col = mix(col, vec3(0.62, 0.78, 0.95), ln * 0.75);
      float w = abs(fract(vP.x * 0.21 + n2(vP.xz * 0.5) * 0.22) - 0.5), w2 = abs(fract(vP.z * 0.17 + n2(vP.xz * 0.45 + 5.0) * 0.25) - 0.5), pen = smoothstep(0.012, 0.004, w) + smoothstep(0.012, 0.004, w2) * step(0.45, n2(vP.xz * 0.2)); col = mix(col, vec3(0.3, 0.31, 0.36), pen * (0.55 + 0.4 * n2(vP.xz * 7.0)));
      col = mix(vec3(0.36, 0.36, 0.42), col, smoothstep(0.5, 0.56, a)); gl_FragColor = vec4(col, 1.0); }`;
  EV.weraser = {
    e: '✏️', foot: true, short: 'the eraser', label: ev => '✏️ ' + Math.floor(ev.n) + ' / ' + ev.goal + ' coloured in',
    start(ev) {
      const p = P(), f = W.cam.yaw; ev.cx = p.x - Math.sin(f) * 9; ev.cz = p.z - Math.cos(f) * 9; ev.ox = ev.cx - CELL * NC / 2; ev.oz = ev.cz - CELL * NC / 2; ev.data = new Uint8Array(NC * NC * 4); ev.tex = new THREE.DataTexture(ev.data, NC, NC, THREE.RGBAFormat); ev.tex.magFilter = ev.tex.minFilter = THREE.LinearFilter; ev.tex.needsUpdate = true;
      ev.sheet = sheet('paper', CELL * NC / 2 - 1, 1.2, 0.19, { m: { value: ev.tex }, o: { value: new THREE.Vector2(ev.ox, ev.oz) } }); W.scene.add(ev.sheet); ev.solid = new Uint8Array(NC * NC); for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) ev.solid[j * NC + i] = W.heightAt(ev.ox + (i + 0.5) * CELL, ev.oz + (j + 0.5) * CELL) ? 1 : 0;
      ev.er = put(ev, shape('eraser', m => { m.as(9); m.add(box(2.1, 1.5, 2.0, 0.3), 0xff8fa8, 0, 0.8, -1.05); m.add(box(2.12, 1.52, 1.5, 0.24), 0x5a7fd6, 0, 0.8, 0.75); m.as(6); m.add(box(2.2, 1.6, 0.9, 0.16), 0xf7f3ea, 0, 0.8, 0.05); m.add(box(2.22, 1.62, 0.22, 0.08), 0x24304f, 0, 0.8, 0.12); m.as(null); })); ev.e = { x: ev.cx, z: ev.cz, a: 0, scare: 0 }; EV.weraser.aim(ev); glove(ev, ev.cx, p.y + 6, ev.cz, 0); ev.paint = 0; ev.hue = 0; return true;
    },
    aim(ev) { const p = P(); for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28), r = rnd(3, 13), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.abs(x - ev.cx) > 20 || Math.abs(z - ev.cz) > 20 || W.heightAt(x, z)) continue; ev.tx = x; ev.tz = z; return; } ev.tx = ev.cx; ev.tz = ev.cz; },
    brush(ev, x, z, r, v) { const ci = (x - ev.ox) / CELL - 0.5, cj = (z - ev.oz) / CELL - 0.5, R = r / CELL; let n = 0; for (let j = Math.max(1, Math.floor(cj - R)); j <= Math.min(NC - 2, Math.ceil(cj + R)); j++) for (let i = Math.max(1, Math.floor(ci - R)); i <= Math.min(NC - 2, Math.ceil(ci + R)); i++) { const k = j * NC + i; if (ev.solid[k] || (i - ci) ** 2 + (j - cj) ** 2 > R * R || ev.data[k * 4] === v) continue; ev.data[k * 4] = v; n++; } if (n) ev.tex.needsUpdate = true; return n; },
    tick(ev, dt) {
      const p = P(), e = ev.e; ev.sheet.follow(ev.cx, ev.cz); ev.sheet.visible = ev.sheet.ready; e.scare = Math.max(0, e.scare - dt); const work = ev.t > 0.9 && ev.t < ev.secs - 7 && !ev.won, dx = ev.tx - e.x, dz = ev.tz - e.z, d = Math.hypot(dx, dz) || 1; if (d < 1.2 || (ev.stuck = (ev.stuck || 0) + dt) > 2.5) { ev.stuck = 0; EV.weraser.aim(ev); }
      if (work) { const v = e.scare > 0 ? 16 : 8.5, s = Math.min(d, v * dt); e.x += dx / d * s; e.z += dz / d * s; e.a += dt; } const rub = Math.sin(e.a * 15) * 0.7, rx = -dz / d * rub, rz = dx / d * rub, lift = !work ? 4 : e.scare > 0 ? 2.2 : 0, y = gy(e.x, e.z);
      ev.er.position.set(e.x + rx, near(ev.er.position.y || y + 9, y + 0.1 + lift, 9, dt), e.z + rz); ev.er.rotation.set(0, face(dx, dz) + 0.5, rub * 0.12); ev.er.visible = ev.t > 0.3; ev.curl = [1.0, 1.1, 1.0]; ev.th = 1; ev.spd = 14; if (ev.won || ev.t > ev.secs - 6) { bye(ev, dt); if (ev.byeT > 1.4) ev.er.position.y += (ev.byeT - 1.4) * 60; } else poseTo(ev, ev.er.position.x, ev.er.position.y + 4.9, ev.er.position.z + 0.6, 0.12, 0, PI); reach(ev, dt);
      if (work && !lift) { const n = EV.weraser.brush(ev, e.x + rx, e.z + rz, 2.3, 255); if (n && Math.random() < 0.3) W.burst(e.x, y + 0.3, e.z, '💨', 1, { spread: 2, up: 1.4, size: 0.4 }); if ((ev.scr = (ev.scr || 0) - dt) < 0) { ev.scr = 0.12; synth().noise(0.09, 0.06 * clamp(1 - Math.hypot(e.x - p.x, e.z - p.z) / 40, 0.2, 1), 620 + (ev.flip = !ev.flip) * 260, 1.6); } if (Math.hypot(p.x - e.x, p.z - e.z) < 1.9 && p.y < y + 1.6 && !(ev.bump > ev.t)) { ev.bump = ev.t + 1.5; const q = Math.hypot(p.x - e.x, p.z - e.z) || 1; fling(9, (p.x - e.x) / q * 7, (p.z - e.z) / q * 7); boopWord('RUBBED OUT!', '#ff8fa8', 1.2); } }
      ev.x = e.x; ev.z = e.z; if (ev.t > ev.secs - 1.2 && !ev.clean) { ev.clean = true; ev.data.fill(0); ev.tex.needsUpdate = true; W.burst(ev.cx, gy(ev.cx, ev.cz) + 1, ev.cz, '🎨', 8, { spread: 9, up: 6, size: 0.8 }); } chatter(folkNear(26, p.x, p.z), L.eraser, 3, dt);
    },
    after(ev, dt) {
      const pl = W.player, p = pl.pos; if (!pl.grounded || p.y > gy(p.x, p.z) + 1.5) { ev.air = pl.vy; return; } const land = ev.air < -5; ev.air = 0; const n = EV.weraser.brush(ev, p.x, p.z, land ? 3.6 : 2.0, 0); if (!n) return; ev.paint += n; tip(ev, n * 0.05); if ((ev.ps = (ev.ps || 0) - dt) < 0) { ev.ps = 0.09; ev.hue = (ev.hue + 1) % 8; tone([0, 2, 4, 7, 9, 12, 14, 16][ev.hue] - 5, 0.18, 0.07); W.burst(p.x, p.y + 0.3, p.z, pick(['🟥', '🟨', '🟦', '🟩', '🟪', '🟧']), 2, { spread: 3, up: 3.4, size: 0.35 }); } if (land && n > 8) { boopWord('SPLASH OF COLOUR!', '#ffc21f', 1.1); ringFx(p.x, p.z, 4.4, 0xffc21f); mayhem('hit'); } score(ev, n, 'A TRUE ARTIST!', 'the street has never looked this good');
    },
    hit(ev) { const p = P(), e = ev.e; if (Math.hypot(p.x - e.x, p.z - e.z) > 4.8 || e.scare > 0) return; e.scare = 2.4; EV.weraser.aim(ev); G.sfx.bonk(); synth().chirp(900, 500, 0.2, 'square', 0.05); W.pop(e.x, gy(e.x, e.z) + 5, e.z, pick(['HEY!', 'RUDE!', 'EEK!']), '#ff8fa8', 1.5); tip(ev, 4); mayhem('hit'); },
    end(ev) { ev.sheet.drop(); ev.tex.dispose(); },
  };

  // ================================================================== 13. everybody copies you
  EV.wcopy = {
    e: '🪞', foot: true, short: 'the copycats', label: ev => '🪞 ' + ev.n + ' / ' + ev.goal + ' moves copied · jump, swing, spin',
    can() { const p = P(), l = folkNear(24, p.x, p.z), f = W.cam.yaw; return l.length >= 3 && l.filter(q => { const o = q.obj.position; return -Math.sin(f) * (o.x - p.x) - Math.cos(f) * (o.z - p.z) > 1; }).length >= 2; },
    start(ev) { ev.h = new Float32Array(48); ev.hi = 0; ev.was = true; ev.last = []; ev.turn = 0; ev.f0 = W.player.face; ev.punch = 0; ev.crew = []; return EV.wcopy.can(); },
    did(ev, what, say, semi) {
      const n = ev.crew.length; if (!n || ev.t < 1 || ev.busy > ev.t) return; ev.busy = ev.t + 0.28; ev.last.push(what); if (ev.last.length > 3) ev.last.shift(); if (ev.last.length === 3 && ev.last.every(q => q === what)) { if (!(ev.nag > ev.t)) { ev.nag = ev.t + 3; W.pop(P().x, P().y + 2.7, P().z, 'SOMETHING ELSE!', '#c9d1e0', 0.9); } return; }
      later(ev, 170, () => { for (const q of ev.crew.slice(0, 3)) W.say(q.obj, say, 1); tone(semi, 0.2, 0.1); tone(semi + 4, 0.2, 0.08); synth().noise(0.05, 0.12, 1700, 0.9); }); tip(ev, 1 + Math.min(4, n * 0.3), n + (n === 1 ? ' COPYCAT!' : ' COPYCATS!')); mayhem('hit'); score(ev, 1, 'TREND SETTER!', 'the whole street is you now');
    },
    tick(ev, dt) {
      const p = P(), pl = W.player; if (!(ev.lookT > ev.t)) { ev.lookT = ev.t + 0.3; const l = folkNear(24, p.x, p.z).slice(0, LOW ? 8 : 16); for (const q of ev.crew) if (!l.includes(q)) { q.hold = 0; q.holdPose = null; } ev.crew = l; } for (const q of ev.crew) { if (!q.wkD) q.wkD = 3 + Math.floor(rnd(0, 7)); q.hold = Math.max(q.hold || 0, 0.15); q.holdPose = ev.punch > 0 ? 'cheer' : null; }
      ev.punch -= dt; ev.hi = (ev.hi + 1) % 48; ev.h[ev.hi] = Math.max(0, Math.min(4, p.y - gy(p.x, p.z))); const df = Math.atan2(Math.sin(pl.face - ev.f0), Math.cos(pl.face - ev.f0)); ev.f0 = pl.face; ev.turn = ev.turn * Math.exp(-1.1 * dt) + df; if (Math.abs(ev.turn) > 4.4) { ev.turn = 0; EV.wcopy.did(ev, 'spin', pick(['WHEEE!', 'Dizzy!', 'Round we go!']), 9); }
      const air = !pl.grounded && pl.vy > 3; if (air && ev.was) EV.wcopy.did(ev, 'jump', pick(['HUP!', 'Hop!', 'BOING!']), 4); ev.was = !air && pl.grounded; if (Math.random() < dt * 0.5 && ev.crew.length) W.say(pick(ev.crew).obj, pick(L.copy), 1.6);
    },
    after(ev, dt) { const pl = W.player, on = Math.min(smooth(0, 0.6, ev.t), smooth(0, 0.4, ev.secs - ev.t)); for (const q of ev.crew) { if (!q.obj.parent || q.ctl) continue; const h = ev.h[(ev.hi - (q.wkD || 3) + 48) % 48] * on; q.obj.position.y += h; q.obj.rotation.y = pl.face; if (ev.punch <= 0) W.animate(q.fig, h > 0.2 ? 0 : pl.speed, dt, h > 0.2 ? 'air' : undefined); } for (const c of carsNear(20, pl.pos.x, pl.pos.z)) if (!cars.has(c)) c.obj.position.y += ev.h[(ev.hi - 8 + 48) % 48] * 0.35 * on; },
    hit(ev) { ev.punch = 0.45; EV.wcopy.did(ev, 'swing', pick(['HA!', 'HI-YA!', 'POW!']), 0); },
    end(ev) { for (const q of ev.crew) { q.hold = 0; q.holdPose = null; } for (const q of ev.crew.slice(0, 2)) W.say(q.obj, pick(L.copyend), 2.4); },
  };

  // ================================================================== 14. bowling
  const pin = () => shape('bigpin', m => {   // 2.6 m tall, standing on 0
    const pts = [[0, 0], [0.34, 0], [0.4, 0.12], [0.56, 0.6], [0.6, 0.92], [0.52, 1.3], [0.33, 1.68], [0.27, 1.88], [0.32, 2.12], [0.36, 2.3], [0.28, 2.52], [0, 2.62]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(LOW ? 16 : 34).map(v => new THREE.Vector2(Math.max(0, v.x), v.y)), LOW ? 14 : 28).toNonIndexed(); m.as(9); m.add(g, 0xfbf8f2, 0, 0, 0);
    for (const y of [1.62, 1.8]) m.add(torus(y > 1.7 ? 0.285 : 0.345, 0.055), 0xe8283c, 0, y, 0, PI / 2, 0, 0, 1, 1, 0.9); m.as(5); for (const s of [-1, 1]) { m.add(S, 0x1c1c26, s * 0.13, 2.24, 0.31, 0, 0, 0, 0.1, 0.16, 0.06); m.add(S, 0xffa9c0, s * 0.24, 2.09, 0.24, 0, 0, 0, 0.11, 0.07, 0.06); } m.add(S, 0x8a2230, 0, 2.06, 0.3, 0, 0, 0, 0.11, 0.13, 0.06); m.as(null); });
  EV.wbowl = {
    e: '🎳', foot: true, short: 'the bowling alley', label: ev => '🎳 ' + ev.n + ' / ' + ev.goal + ' pins',
    start(ev) {
      const J = ev.J = lane(30, 3, 2.6); if (!J || J.len < 20) return false; ev.ps = Math.min(J.len - 5.4, 20); ribbon(ev, J, 0, ev.ps + 5.2, [[-3.2, 0.03, 0x8a4a20], [-3.15, 0.14, 0xb06a34], [-2.8, 0.14, 0xb06a34], [-2.79, 0.13, 0xc08a48], [-1.4, 0.13, 0xae7838], [-1.39, 0.13, 0xcc9a58], [0, 0.13, 0xc08a48], [0.01, 0.13, 0xae7838], [1.4, 0.13, 0xcc9a58], [1.41, 0.13, 0xb48040], [2.79, 0.13, 0xc08a48], [2.8, 0.14, 0xb06a34], [3.15, 0.14, 0xb06a34], [3.2, 0.03, 0x8a4a20]], boards());
      ev.pins = []; let i = 0; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++, i++) ev.pins.push({ o: put(ev, pin()), s: ev.ps + r * 1.28, off: (k - r / 2) * 1.42, i }); ev.ball = { o: put(ev, swirl(Math.floor(rnd(0, 4)))), R: 1.15, q: new THREE.Quaternion() }; EV.wbowl.rack(ev); ev.arrow = many(ev, kept('chev2', () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0, 0.7); s.lineTo(0.5, 0); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-PI / 2); }), 5, true); for (let k = 0; k < 5; k++) { const a = J.put(6.5, (k - 2) * 0.9); ev.arrow.set(k, a.x, a.y + 0.16, a.z, a.yaw, 0.8); ev.arrow.tint(k, 0xc23a2a); } ev.vs = 1; return true;
    },
    rack(ev) { const J = ev.J; ev.down = 0; ev.wait = 0; ev.rolled = false; ev.t0 = ev.t || 0; for (const p of ev.pins) { const q = J.put(p.s, p.off); Object.assign(p, { x: q.x, z: q.z, y0: gy(q.x, q.z) + 0.14, yaw: q.yaw, h: 9 + p.i * 0.8, vh: 0, hit: false, vx: 0, vz: 0, vy: 0, rx: 0, spin: 0, ax: 0, az: 0 }); p.o.rotation.set(0, p.yaw, 0); } const b = ev.ball, q = J.at(2.2); Object.assign(b, { x: q.x, z: q.z, vx: 0, vz: 0, h: 7 }); },
    strike(ev, p, vx, vz, k) { if (p.hit) return; p.hit = true; ev.down++; const v = Math.max(5, Math.hypot(vx, vz)) * k, a = Math.atan2(vz, vx) + rnd(-0.55, 0.55); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = rnd(4, 8) * k; p.spin = rnd(4, 9); p.ax = -Math.sin(a); p.az = Math.cos(a); synth().noise(0.07, 0.3, 1250 + rnd(-250, 250), 2.2); synth().chirp(520 + rnd(-80, 80), 240, 0.08, 'triangle', 0.16); tip(ev, 1); score(ev, 1, 'ALLEY LEGEND!', 'the pins want a rematch'); if (Math.random() < 0.3) W.say(p.o, pick(L.pins), 1.5); },
    tick(ev, dt) {
      const J = ev.J, b = ev.ball, p = P(), pl = W.player; hold(ev); b.h = Math.max(0, b.h - dt * 16);
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1, sp0 = Math.hypot(b.vx, b.vz); if (d < b.R + 0.5 && p.y < gy(b.x, b.z) + b.R * 1.6 && b.h < 0.2) { const v = Math.max(4.5, pl.speed * 1.7); if (sp0 < v) { b.vx = dx / d * v; b.vz = dz / d * v; } if (!ev.rolled) { ev.rolled = true; csfx('thump'); } }
      if (sp0 > 0.05) {   // rolling: the gutter boards keep it in the alley
        const x0 = b.x, z0 = b.z; b.x += b.vx * dt; b.z += b.vz * dt; const q = J.on(b.x, b.z); if (Math.abs(q.off) > 2.1 && q.s > 0) { const a = J.at(q.s), sx = -a.uz, sz = a.ux, vo = b.vx * sx + b.vz * sz; if (vo * q.off > 0) { b.vx -= sx * vo * 1.7; b.vz -= sz * vo * 1.7; } b.x -= sx * (Math.abs(q.off) - 2.1) * Math.sign(q.off); b.z -= sz * (Math.abs(q.off) - 2.1) * Math.sign(q.off); } W.collide(b, b.R * 0.9); const mx = b.x - x0, mz = b.z - z0, m = Math.hypot(mx, mz); if (m > 1e-4) b.q.premultiply(_q.setFromAxisAngle(_p.set(mz / m, 0, -mx / m), m / b.R)); const k = Math.exp(-0.16 * dt); b.vx *= k; b.vz *= k; if ((ev.rum = (ev.rum || 0) - dt) < 0) { ev.rum = 0.1; synth().noise(0.11, Math.min(0.09, sp0 * 0.006), 150, 0.8); }
        for (const o of folkNear(b.R + 0.5, b.x, b.z)) if (sp0 > 4) tossPed(o, b.vx * 0.5, 6, b.vz * 0.5, pick(L.kicked));
      }
      b.o.position.set(b.x, gy(b.x, b.z) + 0.12 + b.R + b.h, b.z); b.o.quaternion.copy(b.q); b.o.scale.setScalar(b.R);
      let up = 0; for (const q of ev.pins) { if (!q.hit) { up++; q.h = Math.max(0, q.h - dt * 15); if (q.h === 0 && b.h < 0.3 && Math.hypot(q.x - b.x, q.z - b.z) < b.R + 0.5 && sp0 > 1) { EV.wbowl.strike(ev, q, b.vx + (q.x - b.x) * 4, b.vz + (q.z - b.z) * 4, 0.75); b.vx *= 0.93; b.vz *= 0.93; } q.o.position.set(q.x, q.y0 + q.h, q.z); if (Math.hypot(q.x - p.x, q.z - p.z) < 0.85 && q.h === 0 && p.y < q.y0 + 2 && pl.speed > 3) EV.wbowl.strike(ev, q, pl.vel.x, pl.vel.z, 0.6); }
        else { q.vy -= 22 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.h += q.vy * dt; if (q.h < 0) { q.h = 0; q.vy = q.vy < -4 ? -q.vy * 0.35 : 0; q.vx *= 0.7; q.vz *= 0.7; q.spin *= 0.6; if (q.vy) synth().noise(0.04, 0.07, 1100, 2); } q.rx += q.spin * dt; if (!q.vy && q.h === 0) q.rx = near(q.rx, (Math.round((q.rx - PI / 2) / PI) + 0.5) * PI, 8, dt); q.o.position.set(q.x, q.y0 + q.h + 0.36, q.z); q.o.quaternion.setFromAxisAngle(_p.set(q.ax, 0, q.az).normalize(), -q.rx); for (const o of ev.pins) if (!o.hit && o.h === 0 && Math.hypot(o.x - q.x, o.z - q.z) < 1.15 && Math.hypot(q.vx, q.vz) > 1.5) EV.wbowl.strike(ev, o, q.vx, q.vz, 0.7); } }
      const s = J.on(b.x, b.z).s; ev.x = b.x; ev.z = b.z; if (ev.rolled && (ev.down && (sp0 < 2 || s > ev.ps + 5) || s > ev.ps + 7 || !up || sp0 < 0.5 && s > 5)) ev.wait += dt; if (ev.wait > 1.5 && !ev.said) { ev.said = true; const m = ev.pins[4]; if (!up) { word('STRIKE!', 'gold', 'all ten, one ball', true); tip(ev, 12); mayhem('combo', 2); run(ev, [0, 4, 7, 12], 90, 0.13); W.burst(m.x, m.y0 + 2, m.z, '🎉', 12, { spread: 7, up: 8, size: 0.8 }); } else boopWord(ev.down ? ev.down + ' DOWN!' : 'GUTTER BALL!', ev.down ? '#7ae8ff' : '#c9d1e0', 1.3); } if (ev.wait > 2.8 && ev.t < ev.secs - 4) { ev.said = false; W.burst(ev.pins[4].x, ev.pins[4].y0 + 1, ev.pins[4].z, '💨', 5, { spread: 4, up: 2, size: 1 }); EV.wbowl.rack(ev); csfx('whoosh'); }
      chatter(folkNear(26, p.x, p.z), L.bowl, 3, dt);
    },
    hit(ev) { const b = ev.ball, p = P(), dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > b.R + 2.6 || b.h > 0.3) return; const f = W.cam.yaw, fx = -Math.sin(f), fz = -Math.cos(f), a = dx / d * fx + dz / d * fz > 0.3; b.vx = (a ? fx : dx / d) * 19; b.vz = (a ? fz : dz / d) * 19; ev.rolled = true; G.sfx.bonk(); csfx('boom'); shake(0.3); boopWord('ROLL!', '#ffc21f', 1.2); },
    end() {},
  };

  // one of each odd material, for the warm-up behind the loading screen (cft-wacky.js M.sample)
  K.sample = (g, x, y, z) => { for (const see of [true, false]) { const ev = { bin: [] }, o = many(ev, kept('dome2', DOME2), 1, see); W.scene.remove(o); o.set(0, x, y + 0.5, z, 0, 1); g.add(o); } const r = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint(0.6)); r.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); r.position.set(x, y + 0.6, z); const b = new THREE.Mesh(r.geometry, boards()); b.position.set(x + 1, y + 0.6, z); g.add(r, b); };
  K.models = { fruit, cloud, duck, paw, crate, nose, pin, swirl };
  return EV;
};
})();
