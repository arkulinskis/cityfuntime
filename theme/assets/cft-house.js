/* City Fun Time: the house gun and telekinesis (2026-12-18). The user: "experiment with city destruction and telekinetic
   throws. each house can be destroyed into big chunks. the inside of the destroyed house has to be a weird texture to keep
   with the weird theme of the game. Each destroyed building slowly reassembles over the course of 60 seconds... the
   business is still accessible. To destroy the building, you can't just hit it, you need a special weapon. It is dropped by
   the Kaijus that are defeated. For each kaiju, the power of the house gun grows. it destroys, 1 then 2 then 3 and so on
   houses per bullet. It takes 30 seconds to recharge. It doesn't damage the enemies. Spiderweb no longer klings to
   destroyed buildings (for those 60 seconds). Resetting the game, or restarting reassembles all buildings. The initial 3
   minutes have that weapon."

   - THE HOUSE GUN (tools, key 3): aim at a building (or just face one: the nearest in front within 35 m) and left click. A
     glowing round flies there; the building and (power - 1) of its nearest neighbours burst into big chunks whose broken
     sides show the city's weird inside (a swirling dream texture). Nothing else is hurt. Power = MEGA figments (kaijus)
     beaten, up to T.maxPower; one round, then T.recharge seconds. Each kaiju drops a 🏠 crate where it fell (a beam on
     the map); walking into it is the power-up. The opening's three minutes lend you the gun at power T.introPower.
   - A KNOCKED-DOWN BUILDING (W.smashBuilding in cft-world): no collisions, no roof, no web, its shop still works (the
     place and its sign stay). The chunks tumble and settle, then from T.restSecs float back one by one and click into
     place; at T.rebuild seconds the real building is back. A reload or a new game brings every building back.
   - TELEKINESIS (tools, key 3, comes with the house gun): hold the left button while aiming to lift the chunk or figment
     nearest the crosshair (not MEGAs or bosses); it floats in front of you; let go to throw it where you aim. A thrown chunk
     or figment hits every figment it passes (YEET!). A thrown chunk still goes home when its building rebuilds.

   const H = CFTHouse.attach(G, api)   by cft-game.js after G.aim (G.house = H). api: {bump}
   H.tick(dt, paused) · H.onKaiju(m, x, z) (cft-camp megaDie) · H.markers(list) · H.sample() (shader warm-up) · H.destroy()
   Data: D.TUNE.house. State: save.house {kaiju}. Counters: houses_down, tk_throws, tk_hits. Tests: tools/live/housetest.js
   (game_test.py --house). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, A = G.aim, T = D.TUNE.house;
  const save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const P = () => W.player.pos;
  const H = {};
  let alive = true, cd = 0, had = false, readySaid = true, tkCd = 0;
  const downs = [], shots = [], crates = [], flying = [];
  let held = null;
  function st() { const s = save(); if (!s.house || typeof s.house !== 'object') s.house = { kaiju: 0 }; if (typeof s.house.kaiju !== 'number') s.house.kaiju = 0; return s.house; }
  const intro = () => !!(G.camp && G.camp.inIntro && G.camp.inIntro());
  const has = () => intro() || st().kaiju > 0;
  const power = () => Math.min(T.maxPower, intro() ? Math.max(T.introPower, st().kaiju) : st().kaiju);
  const lvlMul = () => D.calc.dmgMul(G.level());
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';

  // ---- the weird inside of a building: a swirling dream (rainbow stripes, eyes, spirals), scrolled every frame
  function weirdTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 256, 256); bg.addColorStop(0, '#3a0f5c'); bg.addColorStop(0.5, '#0f5c58'); bg.addColorStop(1, '#5c0f3a');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {   // wobbly rainbow stripes
      g.strokeStyle = 'hsl(' + (i * 26) + ', 90%, 62%)'; g.lineWidth = 6; g.beginPath();
      for (let x = -10; x <= 266; x += 8) g.lineTo(x, i * 19 + Math.sin(x / 18 + i) * 9);
      g.stroke();
    }
    const eye = (x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, r, r * 0.62, 0, 0, 7); g.fill(); g.fillStyle = '#1f1a3d'; g.beginPath(); g.arc(x + r * 0.15, y, r * 0.38, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.3, y - r * 0.15, r * 0.1, 0, 7); g.fill(); };
    for (const [x, y, r] of [[48, 60, 22], [180, 40, 15], [120, 150, 28], [40, 200, 14], [210, 190, 20], [230, 110, 10]]) eye(x, y, r);
    g.strokeStyle = '#ffe14d'; g.lineWidth = 4; g.beginPath();   // a spiral
    for (let a = 0; a < 18; a += 0.2) g.lineTo(190 + Math.cos(a) * a * 2.2, 240 - 18 + Math.sin(a) * a * 2.2);
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  const weirdTex = weirdTexture();
  const WEIRD = new THREE.MeshBasicMaterial({ map: weirdTex });
  const wallMats = new Map();
  const wallMat = hex => { let m = wallMats.get(hex); if (!m) { m = new THREE.MeshLambertMaterial({ color: hex }); wallMats.set(hex, m); } return m; };
  const ROUND = new THREE.MeshBasicMaterial({ color: 0xff5cc8 });
  const ROUND_GEO = new THREE.IcosahedronGeometry(0.45, 1);
  const BEAM = new THREE.MeshBasicMaterial({ color: 0xff5cc8, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending });
  const BEAM_GEO = new THREE.CylinderGeometry(0.22, 0.22, 30, 8, 1, true).translate(0, 15, 0);

  // a chunk: a box whose sides facing out of the building are wall, the broken ones weird (material 0 / 1 per face)
  function chunkMesh(sx, sy, sz, out, col) {
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    geo.groups.forEach((gr, i) => { gr.materialIndex = out[i] ? 0 : 1; });   // BoxGeometry faces: +x, -x, +y, -y, +z, -z
    const m = new THREE.Mesh(geo, [wallMat(col), WEIRD]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  H.sample = () => { const g = new THREE.Group(); g.add(chunkMesh(1, 1, 1, [1, 0, 1, 0, 1, 0], 0xb0a490)); const r = new THREE.Mesh(ROUND_GEO, ROUND); r.position.x = 1.5; g.add(r); const b = new THREE.Mesh(BEAM_GEO, BEAM); b.position.x = -1.5; g.add(b); return g; };

  // ---- knocking a building down: big chunks fly, settle, and float back over T.rebuild seconds
  function knockDown(b, from) {
    if (!b || b.gone || !W.smashBuilding(b, true)) return false;
    const base = b.base != null ? b.base : W.groundAt(b.cx, b.cz), h = Math.max(3, b.h || 6);
    const w = b.x1 - b.x0, d = b.z1 - b.z0;
    let nx = Math.max(1, Math.min(3, Math.round(w / 6))), nz = Math.max(1, Math.min(3, Math.round(d / 6))), ny = Math.max(1, Math.min(3, Math.round(h / 5)));
    while (nx * ny * nz > T.chunksMax) { if (ny > 1) ny--; else if (nx >= nz && nx > 1) nx--; else nz--; }
    const sx = w / nx, sy = h / ny, sz = d / nz, col = new THREE.Color().set(b.c && /^#|^rgb/.test(b.c) ? b.c : '#b0a490').getHex();
    const rec = { b, t: 0, chunks: [] };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      const out = [i === nx - 1, i === 0, j === ny - 1, j === 0, k === nz - 1, k === 0];
      const m = chunkMesh(sx * 0.98, sy * 0.98, sz * 0.98, out, col);
      const hx = b.x0 + (i + 0.5) * sx, hy = base + (j + 0.5) * sy, hz = b.z0 + (k + 0.5) * sz;
      m.position.set(hx, hy, hz);
      W.scene.add(m);
      const ox = hx - (from ? from.x : b.cx), oz = hz - (from ? from.z : b.cz), ol = Math.hypot(ox, oz) || 1;
      const sp = rnd(4, 11);
      rec.chunks.push({ m, home: new THREE.Vector3(hx, hy, hz), half: sy / 2, r: Math.max(sx, sy, sz) / 2,
        v: new THREE.Vector3(ox / ol * sp + rnd(-2, 2), rnd(5, 12) + j * 2, oz / ol * sp + rnd(-2, 2)),
        w: new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), state: 'fly', back: T.restSecs + Math.random() * (T.rebuild - T.restSecs - T.flySecs[1] - 2), from: null, q0: null, dur: rnd(T.flySecs[0], T.flySecs[1]), bt: 0 });
    }
    downs.push(rec);
    W.burst(b.cx, base + h * 0.5, b.cz, pick(['💥', '🏚️', '✨']), 14, { spread: Math.max(w, d) * 0.6, up: 8, size: 1.1 });
    W.burst(b.cx, base + 1, b.cz, '💨', 10, { spread: Math.max(w, d) * 0.7, up: 3, size: 1.4, life: 1.4, grav: -1 });
    if (G.chaos && G.chaos.sfx && G.chaos.sfx.boom) G.chaos.sfx.boom();
    api.bump('houses_down');
    return true;
  }
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(), ID_Q = new THREE.Quaternion();
  function chunkTick(rec, c, dt) {
    const m = c.m;
    if (c === (held && held.c)) return;
    if (c.state === 'fly') {   // tumbling: gravity, a bounce on the ground, then lying still
      c.v.y -= 22 * dt;
      m.position.addScaledVector(c.v, dt);
      _e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt); _q.setFromEuler(_e); m.quaternion.multiply(_q);
      if (c.thrown) thrownHits(c.m.position, c.r, c, c.v);
      const g = W.groundAt(m.position.x, m.position.z) + c.half * 0.6;
      if (m.position.y < g) {
        m.position.y = g;
        if (Math.abs(c.v.y) > 3) { c.v.y = -c.v.y * 0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); }
        else { c.state = 'rest'; c.thrown = false; c.v.set(0, 0, 0); }
      }
      return;
    }
    if (c.state === 'rest' && rec.t >= c.back) { c.state = 'home'; c.from = m.position.clone(); c.q0 = m.quaternion.clone(); c.bt = 0; c.dur = Math.min(c.dur, Math.max(1.5, T.rebuild - 1 - rec.t)); }
    if (c.state === 'home') {   // floating back on an arc, turning straight, slowing into place
      c.bt += dt;
      const k = Math.min(1, c.bt / c.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      m.position.lerpVectors(c.from, c.home, e); m.position.y += Math.sin(Math.PI * e) * 4;
      m.quaternion.slerpQuaternions(c.q0, ID_Q, e);
      if (Math.random() < dt * 2) W.burst(m.position.x, m.position.y, m.position.z, '✨', 1, { spread: 0.6, up: 0.6, size: 0.4, life: 0.6 });
      if (k >= 1) { c.state = 'set'; m.position.copy(c.home); m.quaternion.identity(); }
    }
  }
  function standUp(rec, quietly) {
    for (const c of rec.chunks) { W.scene.remove(c.m); c.m.geometry.dispose(); }
    if (held && rec.chunks.includes(held.c)) held = null;
    W.smashBuilding(rec.b, false);
    const i = downs.indexOf(rec); if (i >= 0) downs.splice(i, 1);
    if (quietly) return;
    const b = rec.b, p = P();
    W.burst(b.cx, (b.base || 0) + (b.h || 6) * 0.6, b.cz, '✨', 10, { spread: 4, up: 3, size: 0.6 });
    if (Math.hypot(b.cx - p.x, b.cz - p.z) < 60) W.pop(b.cx, (b.base || 0) + (b.h || 6) + 1.5, b.cz, pick(['BACK TO NORMAL!', 'REBUILT!', 'AS IF NOTHING HAPPENED']), '#b79cff', 1);
  }

  // ---- firing: the round flies to the building under the crosshair (or the nearest in front)
  function targetBuilding() {
    const p = P(), ap = W.aiming && W.aimPoint, r = ray();
    if (ap && ap.kind === 'wall' && r) { const b = W.buildingAt(ap.x + r.dx * 0.6, ap.z + r.dz * 0.6, 2); if (b && Math.hypot(b.cx - p.x, b.cz - p.z) < T.range) return { b, x: ap.x, y: ap.y, z: ap.z }; }
    const fx = r ? r.dx : -Math.sin(W.player.face), fz = r ? r.dz : -Math.cos(W.player.face), fl = Math.hypot(fx, fz) || 1;
    let best = null, bs = 1e9;
    for (const b of W.standingNear(p.x, p.z, 35)) {
      const dx = b.cx - p.x, dz = b.cz - p.z, d = Math.hypot(dx, dz) || 1, cs = (dx * fx + dz * fz) / d / fl;
      if (cs < 0.55) continue;
      const sc = d * (2 - cs);
      if (sc < bs) { bs = sc; best = b; }
    }
    return best ? { b: best, x: best.cx, y: (best.base || 0) + Math.min(best.h || 6, 6) * 0.6, z: best.cz } : null;
  }
  function fireHouse() {
    if (!has()) return false;
    if (cd > 0) { U.toast('🏠 The house gun is recharging: ' + Math.ceil(cd) + ' s'); return false; }
    if (!onFoot()) { U.toast('🏠 Hop off your ride first (V).'); return false; }
    const t = targetBuilding();
    if (!t) { U.toast('🏠 No building in front of you. Aim at a wall (hold the right mouse button).'); return false; }
    const p = P(), y0 = p.y + W.charH(1.4), m = new THREE.Mesh(ROUND_GEO, ROUND);
    m.position.set(p.x, y0, p.z); W.scene.add(m);
    const d = Math.hypot(t.x - p.x, t.y - y0, t.z - p.z);
    shots.push({ m, from: new THREE.Vector3(p.x, y0, p.z), to: new THREE.Vector3(t.x, t.y, t.z), t: 0, dur: Math.max(0.12, d / T.speed), b: t.b, n: power() });
    cd = intro() ? T.introRecharge : T.recharge; readySaid = false;
    W.shootPose('cannon', 1); W.shake(0.15);
    if (G.sfx && G.sfx.swing) G.sfx.swing();
    return true;
  }
  function shotTick(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      s.m.position.lerpVectors(s.from, s.to, k);
      if (Math.random() < 0.6) W.burst(s.m.position.x, s.m.position.y, s.m.position.z, pick(['✨', '🏠']), 1, { spread: 0.2, up: 0.3, size: 0.35, life: 0.35, grav: 0 });
      if (k < 1) continue;
      W.scene.remove(s.m); shots.splice(i, 1);
      // the building it hit, then the nearest others standing, up to the gun's power
      const list = [s.b].concat(W.standingNear(s.b.cx, s.b.cz, 40).filter(o => o !== s.b)).slice(0, s.n);
      let n = 0;
      list.forEach((b, j) => setTimeout(() => { if (alive && knockDown(b, { x: s.to.x, z: s.to.z })) n++; }, j * 140));
      W.shake(0.6);
      setTimeout(() => { if (!alive) return; word(list.length > 1 ? list.length + ' HOUSES DOWN!' : pick(['KABOOM!', 'HOUSE DOWN!', 'WHERE DID IT GO?']), 'violet', 'They put themselves back in a minute', list.length > 2); }, 200);
      if (!st().tipDown) { st().tipDown = 1; setTimeout(() => U.toast('🏚️ Knocked down! The shops inside still work, the web won\'t stick to it, and it builds itself back in a minute. Telekinesis (🌀, key 3 again) throws the chunks.'), 1200); }
    }
  }

  // ---- telekinesis: lift the chunk or figment nearest the crosshair, throw it where you aim
  function tkGrab() {
    if (!has()) return false;
    if (!onFoot()) { U.toast('🌀 Hop off your ride first (V).'); return false; }
    const p = P(), r = ray();
    const ox = r ? r.ox : p.x, oy = r ? r.oy : p.y + 1.6, oz = r ? r.oz : p.z;
    const dx = r ? r.dx : -Math.sin(W.player.face), dy = r ? r.dy : 0, dz = r ? r.dz : -Math.cos(W.player.face);
    let best = null, bs = 1e9;
    const consider = (x, y, z, rad, o, bias) => {
      if (Math.hypot(x - p.x, z - p.z) > T.tkRange) return;
      const vx = x - ox, vy = y - oy, vz = z - oz, t = vx * dx + vy * dy + vz * dz;
      if (t < 0) return;
      const miss = Math.hypot(vx - dx * t, vy - dy * t, vz - dz * t) - rad;
      if (miss > 2.5) return;
      const sc = miss * 3 + t * 0.05 - (bias || 0);
      if (sc < bs) { bs = sc; best = o; }
    };
    for (const rec of downs) for (const c of rec.chunks) if (c.state !== 'set') consider(c.m.position.x, c.m.position.y, c.m.position.z, c.r, { c, rec });
    for (const m of F.monsters) if (!m.dead && !m.def.boss && !(m.thrownT > G.rt.t)) consider(m.x, m.obj.position.y + 0.8, m.z, m.r + 0.3, { m }, 2);   // a figment wins over rubble next to it
    if (!best) { U.toast('🌀 Nothing to lift there: aim at a figment or a chunk of a knocked-down building.'); return false; }
    held = best; held.aimed = !!W.aiming;   // touch has no sight: then only letting go of the button throws
    if (held.c) { held.c.state = 'fly'; held.c.v.set(0, 0, 0); held.c.thrown = false; }
    if (held.m) { held.m.wind = 0; held.m.kx = held.m.kz = 0; W.pop(held.m.x, held.m.obj.position.y + 2.2, held.m.z, pick(['HEY!', 'PUT ME DOWN!', 'WHEEE?']), '#b79cff', 0.7); }
    return true;
  }
  function heldPos() {
    const p = P(), r = ray(), fx = r ? r.dx : -Math.sin(W.player.face), fz = r ? r.dz : -Math.cos(W.player.face), fl = Math.hypot(fx, fz) || 1;
    return new THREE.Vector3(p.x + fx / fl * 4.2, p.y + W.charH(2.4) + (r ? Math.max(-0.5, Math.min(2, r.dy * 3)) : 0), p.z + fz / fl * 4.2);
  }
  function heldTick(dt) {
    if (!held) return;
    const want = heldPos(), k = Math.min(1, dt * 9);
    if (held.c) {
      const m = held.c.m; m.position.lerp(want, k);
      _e.set(dt * 0.8, dt * 1.3, 0); _q.setFromEuler(_e); m.quaternion.multiply(_q);
    } else if (held.m) {
      const m = held.m;
      if (m.dead || !F.monsters.includes(m)) { held = null; return; }
      m.x += (want.x - m.x) * k; m.z += (want.z - m.z) * k; m.stun = Math.max(m.stun, 0.4); m.wind = 0;
      m.obj.position.set(m.x, m.obj.position.y + (want.y - 0.2 - m.obj.position.y) * k, m.z);
    }
    if (Math.random() < dt * 10) { const q = held.c ? held.c.m.position : held.m.obj.position; W.burst(q.x, q.y + 0.4, q.z, '🌀', 1, { spread: 0.8, up: 0.4, size: 0.4, life: 0.4, grav: 0 }); }
  }
  function tkThrow() {
    if (!held) return false;
    const r = ray(), p = P();
    const dx = r ? r.dx : -Math.sin(W.player.face), dy = r ? r.dy : 0, dz = r ? r.dz : -Math.cos(W.player.face);
    const v = new THREE.Vector3(dx, dy + 0.12, dz).normalize().multiplyScalar(T.tkThrow);
    if (held.c) { held.c.state = 'fly'; held.c.thrown = true; held.c.v.copy(v); held.c.w.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); }
    else if (held.m) { const m = held.m; m.thrownT = G.rt.t + 4; flying.push({ m, v, y: m.obj.position.y }); }
    held = null;
    api.bump('tk_throws');
    W.castPose('spirit');
    const q = P(); W.pop(q.x, q.y + 2.4, q.z, pick(['YEET!', 'MIND POWER!', 'FWOOSH!']), '#b79cff', 0.7);
    return true;
  }
  // a thrown thing hits every figment it passes (once each), with the damage of a big bonk
  function thrownHits(pos, rad, who, v) {
    const hit = who.hit || (who.hit = new Set());
    for (const m of F.monsters.slice()) {
      if (m.dead || hit.has(m) || m === who.m) continue;
      if (Math.hypot(m.x - pos.x, m.z - pos.z) > m.r + rad + 0.4 || Math.abs(pos.y - (m.obj.position.y + 0.9)) > rad + 1.6) continue;
      hit.add(m);
      const l = Math.hypot(v.x, v.z) || 1;
      F.hitMonster(m, { dmg: T.tkDmg * lvlMul(), type: 'bonk', knock: 9, stun: 1.6, word: pick(['YEET!', 'SPLAT!', 'INCOMING!', 'BONK-A-DONK!']), puff: '💥' }, { x: v.x / l, z: v.z / l });
      api.bump('tk_hits');
    }
  }
  function flyingTick(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i], m = f.m;
      if (m.dead || !F.monsters.includes(m)) { flying.splice(i, 1); continue; }
      f.v.y -= 22 * dt;
      m.x += f.v.x * dt; m.z += f.v.z * dt; f.y += f.v.y * dt; m.stun = Math.max(m.stun, 0.3);
      if (W.heightAt(m.x, m.z) && f.y < W.standAt(m.x, m.z)) { m.x -= f.v.x * dt; m.z -= f.v.z * dt; f.v.x *= -0.3; f.v.z *= -0.3; }   // a wall
      m.obj.position.set(m.x, f.y, m.z); m.obj.rotation.x += dt * 9;
      thrownHits(m.obj.position, m.r, f, f.v);
      const g = W.standAt(m.x, m.z);
      if (f.y <= g) {   // landing: it takes a big bonk too
        m.obj.position.y = g; m.obj.rotation.x = 0; flying.splice(i, 1);
        F.hitMonster(m, { dmg: T.tkDmg * 0.8 * lvlMul(), type: 'stomp', knock: 2, stun: 1.4, word: 'SPLAT!', puff: '💥' }, { x: f.v.x, z: f.v.z });
        W.shake(0.2);
      }
    }
  }
  const onFoot = () => W.ride().mode === 'foot';
  const ray = () => (W.aiming ? W.aimRay : null);   // the camera's ray only means the crosshair while you aim

  // ---- the tools: section 3 of the hotbar (cft-aim)
  A.toolUse.house = down => (down ? fireHouse() : true);
  A.toolUse.tk = down => (down ? (tkCd > 0 ? false : tkGrab()) : (tkThrow(), tkCd = 0.25, true));
  A.toolCount.house = () => (cd > 0 ? Math.ceil(cd) + 's' : 'x' + power());
  A.toolCount.tk = () => (held ? '✋' : '∞');
  function syncTools() {
    const now = has();
    if (now === had) return;
    had = now;
    if (now) {
      A.addTool('house', '🏠 House gun'); A.addTool('tk', '🌀 Telekinesis');
      if (intro()) U.feed('🏠', 'For the first three minutes: the HOUSE GUN and TELEKINESIS (tools, key 3)');
    } else {
      A.dropTool('house'); A.dropTool('tk'); held = null;
      U.toast('🏠 The house gun and telekinesis fade with the dream. Beat a MEGA figment (a kaiju) to get them for good.');
    }
  }

  // ---- kaijus drop the gun (and every one makes it stronger)
  function spawnCrate(x, z) {
    const g = new THREE.Group(), y = W.standAt(x, z);
    const tag = W.label('🏠 House gun' + (st().kaiju ? ' +1' : ''), { size: 30, height: 0.45, bg: 'rgba(255,92,200,.95)', fg: '#ffffff', border: '#1f1a3d' }); tag.position.y = 2.2; g.add(tag);
    const em = W.label('🏠', { size: 64, height: 0.9, bg: 'rgba(0,0,0,0)', fg: '#ffffff', border: 'rgba(0,0,0,0)' }); em.position.y = 1.1; g.add(em);
    const beam = new THREE.Mesh(BEAM_GEO, BEAM); g.add(beam);
    g.position.set(x, y, z); W.scene.add(g);
    crates.push({ g, em, x, z, t: 0 });
  }
  H.onKaiju = function (m, x, z) {
    if (!alive || (m && m.intro)) return;
    const q = W.heightAt(x, z) ? W.nearestWalk(x, z, 20) : { x, z };
    spawnCrate(q ? q.x : x, q ? q.z : z);
    U.feed('🏠', 'The kaiju dropped something: a 🏠 crate (pink beam)');
  };
  function crateTick(dt) {
    const p = P();
    for (let i = crates.length - 1; i >= 0; i--) {
      const c = crates[i];
      c.t += dt; c.em.position.y = 1.1 + Math.sin(c.t * 2.5) * 0.15;
      if (Math.hypot(c.x - p.x, c.z - p.z) > 2 || Math.abs(p.y - W.standAt(c.x, c.z)) > 2.5) continue;
      W.scene.remove(c.g); crates.splice(i, 1);
      const h = st(); h.kaiju++;
      W.burst(c.x, W.standAt(c.x, c.z) + 1.2, c.z, '🏠', 8, { spread: 2, up: 4, size: 0.6 });
      if (G.sfx && G.sfx.level) G.sfx.level();
      if (h.kaiju === 1) {
        U.banner('🏠 THE HOUSE GUN!', 'Hold the right mouse button to focus, middle click (or R): a building bursts into chunks and puts itself back in a minute. Telekinesis 🌀 comes with it (middle mouse wheel, left side): hold middle click to lift a chunk or a figment, let go to throw.', 'done');
        A.addTool('house', '🏠 House gun', true); A.addTool('tk', '🌀 Telekinesis');
      } else {
        U.banner('🏠 House gun power ' + Math.min(T.maxPower, h.kaiju) + '!', 'Every round now knocks down ' + Math.min(T.maxPower, h.kaiju) + ' buildings.' + (h.kaiju > T.maxPower ? ' (That\'s its top power.)' : ''), 'done');
      }
      word('HOUSE GUN x' + power(), 'violet', 'tools · key 3', true);
      G.dirty();
    }
  }
  H.markers = function (list) {
    for (const c of crates) list.push({ x: c.x, z: c.z, color: '#ff5cc8', r: 7, emoji: '🏠', ring: '#fff', edge: true });
  };

  // ---- the tick
  H.tick = function (dt, paused) {
    if (!alive) return;
    syncTools();
    weirdTex.offset.x += dt * 0.05; weirdTex.offset.y += dt * 0.03;
    if (cd > 0) { cd -= dt; if (cd <= 0 && !readySaid && has()) { readySaid = true; U.feed('🏠', 'House gun recharged (x' + power() + ')'); } }
    if (tkCd > 0) tkCd -= dt;
    if (held && ((held.aimed && !A.on()) || quiet())) tkThrow();   // let go of the right button: it flies where you aim
    heldTick(dt);
    shotTick(dt);
    for (let i = downs.length - 1; i >= 0; i--) {
      const rec = downs[i];
      rec.t += dt;
      for (const c of rec.chunks) chunkTick(rec, c, dt);
      if (rec.t >= T.rebuild || (rec.t >= T.rebuild - 1 && rec.chunks.every(c => c.state === 'set'))) standUp(rec);
    }
    flyingTick(dt);
    if (!paused) crateTick(dt);
  };
  H.test = { knockDown, standUp, downs, crates, fireHouse, tkGrab, tkThrow, targetBuilding, get held() { return held; }, get cd() { return cd; }, set cd(v) { cd = v; }, st };
  H.power = power; H.has = has;
  H.destroy = function () {
    alive = false;
    for (const rec of downs.slice()) standUp(rec, true);   // a new game or leaving: every building stands again
    for (const s of shots) W.scene.remove(s.m);
    for (const c of crates) W.scene.remove(c.g);
    shots.length = 0; crates.length = 0; held = null;
  };
  return H;
}

window.CFTHouse = { attach };
})();
