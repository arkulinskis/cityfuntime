/* City Fun Time: attack patterns (2026-12-24). The user: "each monster should have multiple attack types, not just getting
   close to the person. They should telegraph where they are about to hit with lit up circles or shapes. The player should be
   able to avoid their attacks by dodging... The goal is to make this 3D fighting more dynamic."
   - Every figment kind has its own set of attacks (D.MOVES.kinds -> D.MOVES.list, cft-content.js), picked by distance; never
     the same one twice in a row when it has a choice. Its plain close hit (cft-fun windUp / strike) stays as the filler.
   - THE FLOOR TELLS YOU. Every attack draws its exact shape on the ground first and fills it up; when it is full, it lands.
       red    = get out of the shape (or dodge through the hit)
       blue   = a wave along the ground: JUMP over it
       violet = a swing at head height: ROLL under it (Shift + A or D + Space)
       orange = a ring that shuts on you: DASH out through it
       yellow = red light: DON'T MOVE while it looks
       green  = a doormat: the only safe place inside a big red shape
     The shape follows you, then LOCKS (a flash and a tick) for the last stretch: that is the moment to dodge.
   - Dodge right before a hit = the old perfect dodge (slow motion + flurry, cft-wild.js). (The shield, G, is gone since 2026-12-26: a dodge is the defence, and it opens the figment: cft-fun F.crack.)
   - Only a few figments attack at once (D.MOVES.tokens); the others circle you, so a crowd stays readable.
   - After an attack a figment is open for a moment (m.recover: your hits are OPENINGS). A charge into a wall knocks it dizzy.
     Small ones drop their attack when you hit them; big ones (poise) only for a counter or a stunning hit.

   const M = CFTMoves.attach(G, api)   by cft-game.js after G.wild (G.moves = M). api: {bump}
   M.think(m, d, dt) -> true when it just started an attack · M.run(m, dt) (each frame while m.mv) · M.pose(m, dt) after the
   model was animated · M.cancel(m) · M.poise(m, w, fin) -> true = this hit does not interrupt · M.crowded(m) / M.orbit(m, d, dt)
   M.tick(dt) (bombs, waves, puddles) · M.speedMul() (goo, webs) · M.force(m, id) (tests) · M.sample() (shader warm-up)
   Counters: teledodges (you were in a shape and it missed you). Tests: tools/live/movestest.js (game_test.py --moves). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.MOVES, L = T.list;
  const LOW = !W.renderer.shadowMap.enabled;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const gy = (x, z) => W.standAt(x, z);
  const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const sfx = k => { if (G.chaos && G.chaos.sfx && G.chaos.sfx[k]) G.chaos.sfx[k](); };
  const M = { teles: [], bombs: [], waves: [], puddles: [], walls: [] };
  let alive = true, rootT = 0, slowT = 0, tipT = 0;
  const HUE = { hit: 0xff2e43, jump: 0x28c8ff, roll: 0xb45cff, goo: 0x6fe04a, web: 0xf4f1ff, dash: 0xff8a1a, still: 0xffd21f, safe: 0x2fe07a };

  // ------------------------------------------------------------------ shapes on the ground
  // A 11 x 11 grid laid over the terrain (so it follows hills and kerbs), drawn by one shader: a bright edge, a glow that
  // fills the shape as the hit comes closer, and a pattern per kind. The hit test (inside) uses the same numbers.
  const N = 10, IDX = (() => { const a = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; a.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } return a; })();
  const VS = 'attribute vec2 loc; varying vec2 vL; void main() { vL = loc; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const FS = `varying vec2 vL; uniform vec4 sh; uniform float kind, k, t, a, pat; uniform vec3 col;
    float up(float e0, float e1, float x) { return smoothstep(e0, e1, x); }
    void main() {
      float l = length(vL), sd, along;
      if (kind < 0.5) { sd = sh.x - l; along = l / max(sh.x, 0.01); }                                   // circle: radius
      else if (kind < 1.5) { sd = min(sh.x - l, l - sh.y); along = (l - sh.y) / max(sh.x - sh.y, 0.01); } // ring: outer, inner
      else if (kind < 2.5) { float an = abs(atan(vL.x, vL.y)); sd = min(sh.x - l, (sh.z - an) * l); along = l / max(sh.x, 0.01); }  // cone: radius, -, half angle
      else { sd = min(min(sh.y - abs(vL.x), vL.y), sh.x - vL.y); along = vL.y / max(sh.x, 0.01); }      // lane: length, half width
      if (sd < 0.0) discard;
      float edge = 1.0 - up(0.05, 0.2, sd), full = 1.0 - up(k - 0.03, k + 0.03, along);
      float p = 0.0;
      if (pat < 0.5) p = kind > 2.5 ? up(0.72, 0.8, fract(vL.y * 0.55 + abs(vL.x) * 0.5 - t * 2.4)) : 0.0;           // lanes: chevrons running forward
      else if (pat < 1.5) p = up(0.7, 0.85, fract(l * 0.8 - t * 1.6));                                       // jump: rings running out
      else if (pat < 2.5) p = up(0.5, 0.56, fract((vL.x + vL.y) * 0.6 - t * 0.8));                           // roll: stripes
      else if (pat > 4.5) p = up(0.93, 0.97, abs(sin(vL.x * 1.4))) + up(0.93, 0.97, abs(sin(vL.y * 1.4)));             // still: a grid, nothing moves
      else if (pat > 3.5) p = up(0.7, 0.85, fract(l * 0.8 + t * 1.8));                                       // dash: rings running in
      else p = 0.5 * up(0.2, 0.8, sin(vL.x * 3.1 + t) * sin(vL.y * 2.7 - t * 0.8));                            // goo
      float late = up(0.78, 0.8, k), blink = late * (0.5 + 0.5 * sin(t * 38.0));
      float o = 0.17 + 0.3 * full + 0.22 * p + 0.75 * edge + 0.2 * blink;
      vec3 c = mix(col, vec3(1.0), 0.55 * edge + 0.25 * blink);
      gl_FragColor = vec4(c, clamp(o, 0.0, 0.95) * a);
      #include <encodings_fragment>
    }`;
  const pool = [];
  function newTele() {
    const g = new THREE.BufferGeometry(), n = (N + 1) * (N + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('loc', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setIndex(IDX);
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      uniforms: { sh: { value: new THREE.Vector4() }, kind: { value: 0 }, k: { value: 0 }, t: { value: 0 }, a: { value: 1 }, pat: { value: 0 }, col: { value: new THREE.Color() } } });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 4;
    return { mesh, shape: 'circle' };
  }
  const KIND = { circle: 0, ring: 1, cone: 2, lane: 3 }, PAT = { hit: 0, jump: 1, roll: 2, goo: 3, web: 0, dash: 4, still: 5, safe: 5 };
  // o: {shape, hue, x, z, yaw, r, r0 (ring: inner), arc (cone: degrees), len, w (lane)}; yaw = a figure's facing (-z)
  function tele(o) {
    const q = pool.pop() || newTele();
    Object.assign(q, { r: 1, r0: 0, arc: 90, len: 1, w: 1, yaw: 0, k: 0, a: 1, near: false, dx: null, hue: 'hit', y: null, t0: 0, s: 0 }, o);
    q.mesh.material.uniforms.col.value.setHex(HUE[q.hue] || HUE.hit);
    q.mesh.material.uniforms.kind.value = KIND[q.shape]; q.mesh.material.uniforms.pat.value = PAT[q.hue] || 0; q.mesh.renderOrder = q.hue === 'safe' ? 5 : 4;
    lay(q, true); W.scene.add(q.mesh); M.teles.push(q);
    return q;
  }
  function lay(q, force) {   // drape it: only when it moved, turned or grew enough to see
    if (!force && q.dx != null && Math.abs(q.x - q.dx) + Math.abs(q.z - q.dz) < 0.06 && Math.abs(ang(q.yaw, q.dyaw)) < 0.02 && Math.abs(q.r - q.dr) < 0.05) return;
    q.dx = q.x; q.dz = q.z; q.dyaw = q.yaw; q.dr = q.r;
    const A = q.mesh.geometry.attributes, pos = A.position.array, loc = A.loc.array;
    const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), rx = -fz, rz = fx, lane = q.shape === 'lane';
    let i = 0;
    for (let b = 0; b <= N; b++) for (let c = 0; c <= N; c++, i++) {
      const u = lane ? (c / N * 2 - 1) * q.w / 2 : (c / N * 2 - 1) * q.r, v = lane ? b / N * q.len : (b / N * 2 - 1) * q.r;
      const x = q.x + rx * u + fx * v, z = q.z + rz * u + fz * v;
      pos[i * 3] = x; pos[i * 3 + 1] = (q.y != null ? q.y : W.groundAt(x, z) + 0.2) + 0.07 + Math.min(0.4, Math.max(0, q.r - 8) * 0.012);   // a big ring spans dips between its points: a little higher
      pos[i * 3 + 2] = z;
      loc[i * 2] = u; loc[i * 2 + 1] = v;
    }
    A.position.needsUpdate = true; A.loc.needsUpdate = true;
    q.mesh.material.uniforms.sh.value.set(lane ? q.len : q.r, lane ? q.w / 2 : q.r0, q.arc / 2 * Math.PI / 180, 0);
  }
  function drop(q) { const i = M.teles.indexOf(q); if (i < 0) return; M.teles.splice(i, 1); W.scene.remove(q.mesh); if (pool.length < 24) pool.push(q); else { q.mesh.geometry.dispose(); q.mesh.material.dispose(); } }
  // Is (x, z) inside the shape? pad widens it (metres).
  function inside(q, x, z, pad) {
    pad = pad || 0;
    const dx = x - q.x, dz = z - q.z, fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), v = dx * fx + dz * fz, u = -dx * fz + dz * fx, l = Math.hypot(dx, dz);
    if (q.shape === 'circle') return l < q.r + pad;
    if (q.shape === 'ring') return l < q.r + pad && l > q.r0 - pad;
    if (q.shape === 'cone') return l < q.r + pad && (l < 0.6 || Math.abs(Math.atan2(u, v)) < q.arc / 2 * Math.PI / 180 + pad / Math.max(l, 0.5));
    return v > -pad && v < q.len + pad && Math.abs(u) < q.w / 2 + pad;
  }
  M.inside = inside;

  // ------------------------------------------------------------------ a hit lands (or doesn't)
  const PAD = 0.15;
  const height = () => { const p = P(); return p.y - gy(p.x, p.z); };
  // p0 = where you stood when it began (its own m.mv.p0 when not given). No praise, no count, when you just stood there, lay knocked
  // out or had just woken up (2026-12-26). The statue is the exception; MEGA figments keep their own rules.
  function dodged(how, m, p0) {
    if (!F.awake()) return false;
    if (m && !m.mega && !/^(still|jump|roll|home)$/.test(how) && !F.moved(p0 || (m.mv && m.mv.p0))) return false;
    if (m && G.fun.crack) G.fun.crack(m, how);
    api.bump('teledodges'); api.bump('dodges');
    const p = P();
    W.pop(p.x, p.y + 2.3, p.z, how === 'jump' ? pick(['OVER IT!', 'HOP!', 'SKIPPED IT!']) : how === 'roll' ? pick(['UNDER IT!', 'LIMBO!', 'TOO LOW!']) : how === 'still' ? pick(['STATUE!', 'WHO, ME?', 'NOT A TWITCH!']) : how === 'home' ? pick(['HOME, SWEET HOME!', 'SAFE ON THE MAT!', 'FEET WIPED!']) : how === 'gap' ? pick(['THROUGH THE GAP!', 'THREADED IT!', 'MIND THE GAP!']) : pick(D.HYPE ? D.HYPE.dodge : ['DODGED!']), '#20c997', 0.9);
    if (G.hero) G.hero.event('dodge', {});
    return true;
  }
  // o: {hue, mul (x the figment's hit), push (m/s), from {x, z}, src {x, z, y} (where it comes from: not the figment), steal, root, p0}
  function land(m, hit, o) {
    const p = P(), g = W.dodging && W.dodging();
    if (!F.awake() || W.ride().mode === 'drive' || G.state() !== 'play' || G.rt.busy || U.isOpen()) return 'none';
    if (hit && !m.mega && !(m.def && m.def.fly) && F.walled(o.src || m)) hit = false;   // a standing wall in between: it hits the wall
    if (hit) {
      if (o.hue === 'jump' && height() > 0.45) { dodged('jump', m); return 'dodge'; }
      if (o.hue === 'roll' && g && g.roll) { if (!perfect(m)) dodged('roll', m); return 'dodge'; }
      if (o.hue !== 'roll' && height() > (o.air || 2.4)) return 'miss';   // up on a roof, or high in the air
      if (perfect(m)) return 'dodge';
      if (W.iframe && W.iframe()) { dodged('', m); return 'dodge'; }
      if (M.mercy > G.rt.t) return 'mercy';   // just hit: a crowd can't chain you
      const r = F.takeHit(m, { mul: o.mul, steal: o.steal, far: true });
      
      if (r === 'hit' || r === 'break') {
        M.mercy = G.rt.t + 0.7;
        const f = o.from || m, dx = p.x - f.x, dz = p.z - f.z, dl = Math.hypot(dx, dz) || 1, k = o.push || 0;
        if (k) { W.player.vel.x += dx / dl * k; W.player.vel.z += dz / dl * k; W.player.vy = Math.max(W.player.vy, k * 0.42); W.player.grounded = false; }
        if (o.root) { rootT = o.root; W.pop(p.x, p.y + 2.7, p.z, 'STUCK! DODGE!', '#ffffff', 1); }
      }
      return r;
    }
    return 'miss';
  }
  function perfect(m) { return !!(m && !m.dead && G.wild && G.wild.perfectDodge(m)); }
  // the shape(s) of an attack go off at once
  function strikeTeles(m, list, o) {
    const p = P();
    let hit = false, near = false;
    for (const q of list) { if (inside(q, p.x, p.z, PAD)) hit = true; near = near || q.near; }
    const r = land(m, hit, o);
    if (r === 'miss' && near && height() < 2.4 && (perfect(m) || dodged('', m, o.p0))) return 'dodge';   // you were in it and got out
    return r;
  }

  // ------------------------------------------------------------------ flying things and rolling waves (live on without their owner)
  function bomb(m, K, x1, z1, delay) {
    const x0 = m.x, z0 = m.z, y0 = m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) * 0.8;
    const p = P(), high = p.y - gy(p.x, p.z) > 2.4 && Math.hypot(x1 - p.x, z1 - p.z) < 6, y1 = high ? p.y : gy(x1, z1);
    const sp = W.emojiSprite(K.e || '💥', K.size || 0.85); sp.position.set(x0, y0, z0); sp.visible = !(delay > 0); W.scene.add(sp);
    const q = tele({ shape: 'circle', hue: 'hit', x: x1, z: z1, r: K.r, y: high ? y1 : null });
    M.bombs.push({ m, K, sp, q, p0: F.here(), x0, y0, z0, x1, y1, z1, t: -(delay || 0), T: K.fly || 1 });
  }
  function wave(m, K, x, z, R) {
    M.waves.push({ m, K, x, z, r: 0.6, R: R || K.R, v: K.v || 9, hit: false, q: tele({ shape: 'ring', hue: 'jump', x, z, r: 1.4, r0: 0.2 }) });
    W.shakeAt(x, z, 0.2, 16); sfx('boom');
  }
  function puddle(x, z, r, secs) {
    if (M.puddles.length > 10) { const o = M.puddles.shift(); drop(o.q); }
    M.puddles.push({ x, z, r, t: secs, q: tele({ shape: 'circle', hue: 'goo', x, z, r }) });
  }
  M.tick = function (dt) {
    if (!alive) return;
    const p = P(), now = G.rt.t;
    for (const q of M.teles) { q.mesh.material.uniforms.t.value = now % 1000; q.mesh.material.uniforms.k.value = q.k; q.mesh.material.uniforms.a.value = q.a; }
    if (rootT > 0) { rootT -= dt; if (W.dodging && W.dodging()) { rootT = 0; W.pop(p.x, p.y + 2.4, p.z, 'FREE!', '#20c997', 0.9); } }
    if (slowT > 0) slowT -= dt;
    if (!dt || G.rt.busy) return;
    for (let i = M.bombs.length - 1; i >= 0; i--) {
      const b = M.bombs[i]; b.t += dt;
      if (b.t < 0) continue;
      const k = Math.min(1, b.t / b.T), hgt = b.K.arc || 4;
      b.sp.visible = true;
      b.sp.position.set(b.x0 + (b.x1 - b.x0) * k, b.y0 + (b.y1 + 0.2 - b.y0) * k + Math.sin(k * Math.PI) * hgt, b.z0 + (b.z1 - b.z0) * k);
      b.sp.material.rotation += dt * 7; b.q.k = k; if (inside(b.q, p.x, p.z)) b.q.near = true;
      if (k < 1) continue;
      W.burst(b.x1, b.y1 + 0.3, b.z1, b.K.boom || '💥', LOW ? 3 : 6, { spread: b.K.r * 1.2, up: 3, size: 0.55, life: 0.6 });
      W.shakeAt(b.x1, b.z1, 0.25, 9); sfx(b.K.goo ? 'splash' : 'thump');
      M.bombs.splice(i, 1); W.scene.remove(b.sp); b.sp.material.dispose();
      const up = Math.abs(p.y - b.y1) < 2.4;
      if (up) { const h = height(); strikeTeles(b.m, [b.q], { hue: 'hit', mul: b.K.mul, push: b.K.push || 0, from: { x: b.x1, z: b.z1 }, src: { x: b.x1, z: b.z1, y: b.y1 }, p0: b.p0, air: Math.max(2.4, h + 1) }); }
      drop(b.q);
      if (b.K.goo) puddle(b.x1, b.z1, b.K.r * 0.95, b.K.goo);
      if (b.K.fire && G.camp && G.camp.spawnFire) G.camp.spawnFire(b.x1, b.z1, 0.4);
    }
    for (let i = M.waves.length - 1; i >= 0; i--) {
      const w = M.waves[i]; w.r += w.v * dt;
      w.q.r = w.r + 0.7; w.q.r0 = Math.max(0, w.r - 0.7); w.q.k = 1; w.q.a = clamp((w.R - w.r) / 2, 0, 1); lay(w.q);
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (!w.hit && Math.abs(d - w.r) < 0.7) { const r = land(w.m, true, { hue: 'jump', mul: w.K.mul * 0.8, push: 6, from: w, src: { x: w.x, z: w.z } }); if (r !== 'none') w.hit = true; }
      if (w.r >= w.R) { drop(w.q); M.waves.splice(i, 1); }
    }
    for (let i = M.puddles.length - 1; i >= 0; i--) {
      const q = M.puddles[i]; q.t -= dt; q.q.k = 1; q.q.a = clamp(q.t, 0, 0.8);
      if (Math.hypot(p.x - q.x, p.z - q.z) < q.r && height() < 0.3) slowT = 0.15;
      if (q.t <= 0) { drop(q.q); M.puddles.splice(i, 1); }
    }
    for (const m of F.monsters) if (m.mcd > 0) m.mcd -= dt;
  };
  M.puddle = puddle; M.slow = secs => { slowT = Math.max(slowT, secs); };   // cft-grudge.js
  M.speedMul = () => (rootT > 0 ? 0.08 : slowT > 0 && !(W.dodging && W.dodging()) ? 0.5 : 1);

  // ------------------------------------------------------------------ who attacks, and with what
  const big = m => !!(m.def.boss || m.guard || m.def.rare || m.champ || m.captain || T.heavy.includes(m.kind));
  const angry = m => big(m) && m.hp < m.mhp * 0.5;
  const elite = M.elite = m => !!(m.def.boss || m.guard || m.def.rare || m.champ || m.captain);   // not the heavy ordinary kinds
  const busy = m => !!m.mv || m.wind > 0;
  function tokens(m) {
    const p = P();
    let n = 0;
    for (const o of F.monsters) if (o !== m && !o.dead && busy(o) && Math.hypot(o.x - p.x, o.z - p.z) < 24) n++;
    return n;
  }
  const dream = () => (G.camp && G.camp.inIntro && G.camp.inIntro() ? 1 : 0), solo = () => !dream() && F.rookie();   // solo: a new player fights one at a time (cft-fun F.rookie)
  const limit = () => (solo() ? 1 : T.tokens[dream()]);
  M.crowded = m => (!(m.def.boss || m.guard) || solo()) && tokens(m) >= limit();
  // only a few come right up to you; the others hang back in a loose ring until somebody makes room
  M.full = function (m, d) {
    if (m.def.boss || (m.guard && !solo())) return false;
    const p = P(), one = solo(), lim = one ? 1 : T.close[dream()]; let n = 0;
    for (const o of F.monsters) if (o !== m && !o.dead && (!o.guard || (one && o.up))) { const e = Math.hypot(o.x - p.x, o.z - p.z); if (e < (one ? 9 : 6.5) && (e < d - 0.3 || (e < d + 0.3 && o.born < m.born))) n++; }
    return n >= lim;
  };
  // waiting for a turn: circle at a few metres (small ones nearer, big ones further out), facing you
  M.orbit = function (m, d, dt) {
    const p = P(), want = m.r * 1.6 + 4.2 + (solo() ? 2.2 : 0) + (Math.sin((m.born || 0) * 3.1) + 1) * 0.9, dx = (p.x - m.x) / (d || 1), dz = (p.z - m.z) / (d || 1), side = Math.sin((m.born || 0) * 7.3) > 0 ? 1 : -1, sp = m.def.speed * 0.6;
    const in_ = clamp((d - want) * 0.5, -1, 1), e = { x: m.x + (dx * in_ - dz * side * 0.8) * sp * dt, z: m.z + (dz * in_ + dx * side * 0.8) * sp * dt };
    W.collide(e, m.r); m.x = e.x; m.z = e.z; put(m); turn(m, p.x, p.z, dt * 8);
    return sp;
  };
  function put(m) { m.obj.position.x = m.x; m.obj.position.z = m.z; if (!m.def.fly) m.obj.position.y = gy(m.x, m.z); }
  function turn(m, x, z, k) { const w = Math.atan2(-(x - m.x), -(z - m.z)); m.obj.rotation.y += ang(w, m.obj.rotation.y) * Math.min(1, k); }
  M.think = function (m, d, dt) {
    if (m.mv || m.wind > 0 || m.recover > 0 || m.aim > 0 || (window.CFT_TEST && !window.CFT_TEST.moves)) return false;
    if (m.mcd == null) m.mcd = rnd(0.5, 1.8);
    if (m.mcd > 0 || M.crowded(m) || F.justOpen(m) || (solo() && M.full(m, d))) return false;
    const p = P(), up = p.y - gy(m.x, m.z), ids = T.kinds[m.kind] || T.kinds.other;
    const ok = ids.filter(id => { const K = L[id]; return K && d >= K.d[0] && d <= K.d[1] + m.r && (Math.abs(up) < 2.6 || K.t === 'lob'); });
    if (!ok.length) return false;
    if (!m.def.fly && F.walled(m)) { m.mcd = 0.4; return false; }   // it can't see you: nothing starts through a wall
    const fresh = ok.filter(id => id !== m.lastMv);
    begin(m, pick(fresh.length ? fresh : ok));
    return true;
  };
  M.force = function (m, id) { M.cancel(m); m.stun = 0; m.recover = 0; m.wind = 0; begin(m, id); return m.mv; };
  // a MEGA figment's move (cft-camp.js): K = a row of D.MOVES.mega. m.mega(e) stands in for the walls it would walk through.
  M.start = (m, K) => { begin(m, K.id, K); return m.mv; };
  function begin(m, id, K) {
    K = K || L[id];
    if (K.lamp != null) m.obj.userData.lamp = K.lamp;   // the Stoplight Cyclops says it with its eyes
    m.lastMv = id; m.hitYou = false;
    m.mv = { id, K, B: TYPES[K.t], phase: 'tell', t: 0, p0: F.here(), T: K.tell * (angry(m) ? 0.8 : 1) * (m.champ ? 0.92 : 1), n: (K.n || 1) + (angry(m) && K.n ? 1 : 0), q: [], y: 0, x0: m.x, z0: m.z };
    sign(m, K);
    m.mv.B.tell(m, m.mv);
    if (m.def.voice && !m.mega && G.foes) G.foes.voice(m, 'atk');   // its own sound (cft-foes-mid.js)
    if (K.say) W.say(m.obj, pick(K.say), 1.2);
    cry(m);
    if (tipT < 5 && (!M._tipHue || !M._tipHue[K.hue || 'hit'])) {   // the first of each colour: what it means
      M._tipHue = M._tipHue || {}; M._tipHue[K.hue || 'hit'] = 1; tipT++;
      const s = G.save.fun || (G.save.fun = {}); s.hues = s.hues || {};
      if (!s.hues[K.hue || 'hit'] && U.words.first('hue:' + (K.hue || 'hit'))) { s.hues[K.hue || 'hit'] = 1; U.toast({ hit: '🔴 A red shape on the ground: a hit lands there when it fills up. Get out, or dodge: A or D + Space.', jump: '🔵 A blue wave: jump over it (Space).', roll: '🟣 A violet swing: roll under it (Shift + A or D + Space).', dash: '🟠 A ring is closing on you: dash out through it (A or D + Space) before it shuts.', still: '🟡 Red light! Stand perfectly still until it looks away.', safe: '🟢 Get on a green doormat before the red fills up. Everything else gets hit.' }[K.hue || 'hit']); }
    }
  }
  // the sign over its head: ❗, or what to do
  function sign(m, K) {
    unsign(m); if (m.mega) return;   // it shouts instead (cft-camp.js)
    const c = { jump: ['⤴ JUMP', '#1687c9'], roll: ['⤵ ROLL', '#7a35d6'], dash: ['⇥ DASH OUT', '#d9620e'], still: ['✋ FREEZE', '#b98600'], safe: ['⌂ DOORMAT', '#12804a'] }[K.hue] || ['!', '#ff3b30'], s = m.obj.userData.size || 1;
    m.mvTag = W.label(c[0], { bg: c[1], fg: '#ffffff', size: 54, height: K.hue ? 0.6 : 0.75, border: '#1f1a3d', depthTest: false, sign: true });
    m.mvTag.position.y = ((m.obj.userData.h || 1.6) + 0.9) / s; m.obj.add(m.mvTag);
  }
  function unsign(m) { if (!m.mvTag) return; m.obj.remove(m.mvTag); if (m.mvTag.material.map) m.mvTag.material.map.dispose(); m.mvTag.material.dispose(); m.mvTag = null; }
  function clear(m, v) { if (v.B.off) v.B.off(m, v); for (const q of v.q) drop(q); v.q.length = 0; }
  M.cancel = function (m) {
    const v = m.mv;
    unsign(m);
    if (!v) return;
    if (v.wall) unwall(v.wall);
    m.obj.userData.lamp = null;
    clear(m, v); m.mv = null; m.hidden = false; m.obj.visible = true;
    if (!m.def.fly) m.obj.position.y = gy(m.x, m.z);
    if (m.plate) m.plate.visible = !m.bare;
    m.mcd = rnd(T.rest[0], T.rest[1]) * (m.champ ? T.breath : 1);
  };
  // does this hit leave the attack going? Big figments shrug off ordinary bonks; nobody is knocked out of the air. Champions,
  // guardians and other elites also finish their plain wind-up through them (2026-12-25), and between attacks a light bonk
  // makes them flinch only once every T.grit seconds, so mashing can't keep them from ever starting one. What still stops
  // any of them: a counter, a finisher (fin), a stunning hit, water, lightning, ice.
  M.poise = function (m, w, fin) {
    const v = m.mv, now = G.rt.t;
    if (v && v.phase === 'act' && (v.y > 0.5 || v.K.t === 'burrow')) return true;
    if (fin || /COUNTER/.test(w.word || '') || (w.stun || 0) >= 1.5 || /^(water|volt|ice)$/.test(w.type || '')) return false;
    if (v) return big(m);
    if (!elite(m)) return false;
    if (m.wind > 0 || m.gritT > now) return true;
    m.gritT = now + 0.5 + (w.stun || 0) + T.grit;
    return false;
  };
  function finish(m, rest) {
    const v = m.mv;
    clear(m, v);
    if (v.n > 1 && !(rest > 0) && !F.justOpen(m)) {   // again, quicker (not once you dodged it: now it is your turn)
      v.n--; v.p0 = F.here(); v.phase = 'tell'; v.t = 0; v.locked = false; v.T = v.K.tell * (v.K.again || 0.6); v.y = 0; v.x0 = m.x; v.z0 = m.z; v.hit = false;
      v.B.tell(m, v); return;
    }
    M.cancel(m);
    m.recover = rest > 0 ? 0 : (v.K.rest || 1) * (m.champ ? T.breath : 1);
    if (rest > 0) m.stun = Math.max(m.stun, rest);
  }
  M.run = function (m, dt) {
    const v = m.mv, B = v.B, p = P();
    v.t += dt;
    if (v.phase === 'tell') {
      const k = Math.min(1, v.t / v.T), lock = v.K.lock || 0.62;
      if (k < lock) { if (B.aim) B.aim(m, v, dt); }
      else if (!v.locked) { v.locked = true; if (G.sfx && G.sfx.tick && Math.hypot(p.x - m.x, p.z - m.z) < 30) G.sfx.tick(); }
      for (const q of v.q) { q.k = k; lay(q); if (inside(q, p.x, p.z)) q.near = true; }
      if (m.mvTag) { const s = 0.75 * (1 + 0.3 * Math.abs(Math.sin(G.rt.t * (v.locked ? 28 : 12)))); m.mvTag.scale.set(s * m.mvTag.material.map.userData.aspect, s, 1); }
      if (k >= 1) { v.phase = 'act'; v.t = 0; unsign(m); if (B.go) B.go(m, v); if (m.mv === v && !B.act) finish(m); }
      return 0;
    }
    const sp = B.act(m, v, dt);
    if (m.mv === v && sp < 0) { finish(m); return 0; }
    return Math.max(0, sp || 0);
  };
  // body language, on top of the model's own animation: crouch and tremble while it loads, lean into a charge, spin, fly
  M.pose = function (m, dt) {
    const v = m.mv, o = m.obj, s = o.userData.size || 1;
    if (!v) return;
    if (v.phase === 'tell') {
      const k = Math.min(1, v.t / v.T), c = v.K.t === 'burrow' ? 0.8 * k : 0.24 * Math.min(1, k * 1.6), j = v.locked ? Math.sin(G.rt.t * 70) * 0.04 : 0;
      o.scale.set(s * (1 + c * 0.5 + j), s * (1 - c), s * (1 + c * 0.5 - j));
    } else {
      if (v.K.t === 'spin') o.rotation.y += dt * 19;
      if (v.K.t === 'charge') o.scale.set(s * 0.92, s * 0.9, s * 1.2);
      if (v.K.t === 'leap') { const st = clamp(1 + (v.vy || 0) * 0.02, 0.75, 1.25); o.scale.set(s / Math.sqrt(st), s * st, s / Math.sqrt(st)); }
      if (v.scale != null) o.scale.setScalar(s * Math.max(0.05, v.scale));
    }
    if (m.def.fly) { if (v.y > 0 || v.fall) m.alt = Math.max(0.2, v.y); } else if (v.y > 0) o.position.y = gy(m.x, m.z) + v.y;
  };

  // ------------------------------------------------------------------ the kinds of attack
  // tell(m, v): draw the shapes · aim(m, v, dt): follow you until it locks · go(m, v): the moment it lands or starts ·
  // act(m, v, dt) -> speed for the animation, or -1 when it is over
  const faceYaw = (m, x, z) => Math.atan2(-(x - m.x), -(z - m.z));
  const fwd = yaw => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
  const O = K => ({ hue: K.hue || 'hit', mul: K.mul || 1, push: K.push || 0, steal: K.steal, root: K.root });
  function lead(s) { const p = P(), pv = W.player.vel; return { x: p.x + clamp(pv.x, -9, 9) * s, z: p.z + clamp(pv.z, -9, 9) * s }; }
  const TYPES = {
    // a lane; then it runs down it. Into a wall = dizzy.
    charge: {
      tell(m, v) { const p = P(); v.q.push(tele({ shape: 'lane', x: m.x, z: m.z, yaw: faceYaw(m, p.x, p.z), len: v.K.len, w: (v.K.w || 1.2) + m.r })); },
      aim(m, v, dt) { const p = P(), q = v.q[0]; turn(m, p.x, p.z, dt * 12); q.yaw += ang(faceYaw(m, p.x, p.z), q.yaw) * Math.min(1, dt * 9); },
      go(m, v) { v.yaw = v.q[0].yaw; m.obj.rotation.y = v.yaw; sfx('whoosh'); },
      act(m, v, dt) {
        const f = fwd(v.yaw), sp = v.K.speed, e = { x: m.x + f.x * sp * dt, z: m.z + f.z * sp * dt }, x = e.x, z = e.z, p = P(), q = v.q[0];
        if (m.mega) m.mega(e); else if (!m.def.fly) W.collide(e, m.r * 0.8);
        const lost = Math.hypot(e.x - x, e.z - z);
        m.x = e.x; m.z = e.z; put(m); m.obj.rotation.y = v.yaw;
        if (q) q.a = Math.max(0, 1 - v.t * sp / v.K.len);
        if (v.K.trail && (v.tr = (v.tr || 0) + sp * dt) > 2.8) { v.tr = 0; puddle(m.x - f.x * (m.r + 1), m.z - f.z * (m.r + 1), 1.4, v.K.trail); }
        if (Math.random() < dt * 14) W.burst(m.x, m.obj.position.y + 0.2, m.z, '💨', 1, { spread: 0.8, up: 0.8, size: 0.5, life: 0.4 });
        if (!v.hit && (!q || inside(q, p.x, p.z, 0.5)) && Math.hypot(p.x - m.x, p.z - m.z) < m.r + 0.8 && Math.abs(p.y - m.obj.position.y) < 1.7) { v.hit = true; land(m, true, O(v.K)); if (m.mv !== v) return 0; }
        if (lost > sp * dt * 0.6 && v.t > 0.08) {
          W.pop(m.x, m.obj.position.y + 2.2, m.z, pick(['BONK! WALL!', 'WRONG WAY!', 'SPLAT!']), '#ffc21f', 1); W.shakeAt(m.x, m.z, 0.25, m.mega ? 34 : 9); sfx('thump');
          if (q && q.near && !v.hit) dodged('', m);
          finish(m, 1.8); return 0;
        }
        if (v.t * sp >= v.K.len) { if (q && q.near && !v.hit) dodged('', m); return -1; }
        return sp;
      },
    },
    // a circle where it will come down (it hangs in the air over you when v.K.hang); some send a wave out
    leap: {
      tell(m, v) { const a = this.spot(m, v); v.q.push(tele({ shape: 'circle', x: a.x, z: a.z, r: v.K.r + m.r * 0.5 })); },
      spot(m, v) { const a = lead(0.25), d = Math.hypot(a.x - m.x, a.z - m.z) || 1, k = Math.min(1, (v.K.d[1] + 2) / d); return { x: m.x + (a.x - m.x) * k, z: m.z + (a.z - m.z) * k }; },
      aim(m, v, dt) { const a = this.spot(m, v), q = v.q[0], k = Math.min(1, dt * 7); q.x += (a.x - q.x) * k; q.z += (a.z - q.z) * k; turn(m, a.x, a.z, dt * 12); },
      go(m, v) { v.x0 = m.x; v.z0 = m.z; v.y0 = m.def.fly ? m.alt || m.def.fly : 0; sfx('whoosh'); if (v.K.hang) W.pop(m.x, m.obj.position.y + 2, m.z, 'UP...', '#ffffff', 0.7); },
      act(m, v, dt) {
        const K = v.K, q = v.q[0], hang = K.hang || 0, T0 = K.air || 0.5, tot = T0 + hang, k = Math.min(1, v.t / tot);
        if (hang && v.t < tot - 0.45) { const a = lead(0.1), s = Math.min(1, dt * 3.2); q.x += (a.x - q.x) * s; q.z += (a.z - q.z) * s; lay(q); if (inside(q, P().x, P().z)) q.near = true; }
        const move = hang ? clamp(v.t / (tot - 0.2), 0, 1) : k, h = K.h || 2.4;
        m.x = v.x0 + (q.x - v.x0) * move; m.z = v.z0 + (q.z - v.z0) * move;
        const y = hang ? (v.t < tot - 0.2 ? h * Math.sin(Math.min(1, v.t / 0.35) * Math.PI / 2) : h * Math.pow((tot - v.t) / 0.2, 1)) : Math.sin(k * Math.PI) * h + v.y0 * (1 - k);
        v.vy = (y - v.y) / Math.max(dt, 0.001); v.y = Math.max(0, y); v.fall = true; put(m);
        q.k = k;
        if (k < 1) return 1;
        v.y = 0; m.x = q.x; m.z = q.z; const e = { x: m.x, z: m.z }; if (!m.def.fly && !m.mega) W.collide(e, m.r); m.x = e.x; m.z = e.z; put(m);
        W.burst(m.x, gy(m.x, m.z) + 0.3, m.z, '💨', LOW ? 4 : 8, { spread: K.r * 1.5, up: 1.5, size: 0.7, life: 0.5 }); W.shakeAt(m.x, m.z, 0.4, m.mega ? 34 : 11); sfx('thump');
        strikeTeles(m, v.q, O(K));
        if (m.mv === v && K.wave) wave(m, K, m.x, m.z, K.wave);
        return -1;
      },
    },
    // things thrown onto circles: at you, where you are going, and around you
    lob: {
      tell(m, v) { v.nb = v.K.shots || 1; },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 10); },
      go(m, v) {
        const n = v.K.shots + (angry(m) ? 1 : 0), sp = v.K.spread || 3;
        for (let i = 0; i < n; i++) { const a = i === 0 ? lead(0.1) : i === 1 ? lead(0.75) : lead(0.3), w = i < 2 ? 0 : sp, q = Math.random() * 6.283; bomb(m, v.K, a.x + Math.cos(q) * w, a.z + Math.sin(q) * w, i * (v.K.gap || 0.16)); }
        sfx('pew');
      },
    },
    // a ring round itself that walks after you
    spin: {
      tell(m, v) { v.q.push(tele({ shape: 'circle', x: m.x, z: m.z, r: v.K.r + m.r })); },
      act(m, v, dt) {
        const p = P(), d = Math.hypot(p.x - m.x, p.z - m.z) || 1, sp = v.K.speed, q = v.q[0], e = { x: m.x + (p.x - m.x) / d * sp * dt, z: m.z + (p.z - m.z) / d * sp * dt };
        if (d > 0.8) { if (!m.def.fly) W.collide(e, m.r); m.x = e.x; m.z = e.z; } put(m);
        q.x = m.x; q.z = m.z; q.k = 1; lay(q); if (inside(q, p.x, p.z, 1)) q.near = true;
        v.cd = (v.cd || 0) - dt;
        if (v.cd <= 0 && inside(q, p.x, p.z) && height() < 2) { v.cd = 0.75; v.hit = land(m, true, O(v.K)) === 'hit'; if (m.mv !== v) return 0; }
        if (Math.random() < dt * 10) W.burst(m.x, m.obj.position.y + 0.4, m.z, '💨', 1, { spread: 2.5, up: 0.6, size: 0.5, life: 0.4 });
        if (v.t > v.K.secs) { if (q.near && !v.hit) dodged('', m); W.pop(m.x, m.obj.position.y + 2, m.z, pick(['SO DIZZY...', 'WOOOAH...']), '#ffffff', 0.8); finish(m, 1.5); return 0; }
        return sp;
      },
    },
    // a wedge in front of it
    cone: {
      tell(m, v) { const p = P(); v.q.push(tele({ shape: 'cone', hue: v.K.hue, x: m.x, z: m.z, yaw: faceYaw(m, p.x, p.z), r: v.K.r + m.r, arc: v.K.arc })); },
      aim(m, v, dt) { const p = P(), q = v.q[0]; q.yaw += ang(faceYaw(m, p.x, p.z), q.yaw) * Math.min(1, dt * 7); m.obj.rotation.y = q.yaw; },
      go(m, v) {
        const q = v.q[0], f = fwd(q.yaw);
        for (let i = 1; i <= (LOW ? 2 : 4); i++) W.burst(m.x + f.x * q.r * i / 4, m.obj.position.y + 0.8, m.z + f.z * q.r * i / 4, v.K.e || '💨', 2, { spread: i * 1.2, up: 1, size: 0.6, life: 0.5 });
        sfx(v.K.snd || 'whoosh'); W.shakeAt(m.x, m.z, 0.15, m.mega ? 30 : 9); strikeTeles(m, v.q, O(v.K));
      },
    },
    // everything around it at head height (violet: roll under), or on the ground
    sweep: {
      tell(m, v) { v.q.push(tele({ shape: 'circle', hue: v.K.hue, x: m.x, z: m.z, r: v.K.r + m.r })); },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 8); },
      go(m, v) { sfx('whoosh'); m.obj.userData.phase += 3; for (let a = 0; a < 8; a++) W.burst(m.x + Math.cos(a * 0.785) * v.q[0].r * 0.7, m.obj.position.y + 1.2, m.z + Math.sin(a * 0.785) * v.q[0].r * 0.7, v.K.e || '💫', 1, { spread: 1, up: 0.5, size: 0.6, life: 0.4 }); strikeTeles(m, v.q, O(v.K)); },
    },
    // several lanes at once, like a fan or a star
    rays: {
      tell(m, v) { const p = P(), n = v.K.rays, y0 = faceYaw(m, p.x, p.z); for (let i = 0; i < n; i++) v.q.push(tele({ shape: 'lane', hue: v.K.hue, x: m.x, z: m.z, len: v.K.len, w: v.K.w || 1.3, yaw: y0 + (i - (v.K.star ? 0 : (n - 1) / 2)) * (v.K.gapA || 0.5) })); },
      aim(m, v, dt) { const p = P(), y0 = faceYaw(m, p.x, p.z), a = ang(y0, m.obj.rotation.y) * Math.min(1, dt * 6), n = v.q.length; m.obj.rotation.y += a; v.q.forEach((q, i) => { q.yaw = m.obj.rotation.y + (i - (v.K.star ? 0 : (n - 1) / 2)) * (v.K.gapA || 0.5); }); },
      go(m, v) {
        for (const q of v.q) { const f = fwd(q.yaw); for (let i = 1; i < 5; i++) W.burst(q.x + f.x * q.len * i / 5, gy(q.x, q.z) + 0.8, q.z + f.z * q.len * i / 5, v.K.e || '⚡', 1, { spread: 0.6, up: 1.5, size: 0.6, life: 0.45 }); }
        sfx('boom'); strikeTeles(m, v.q, O(v.K));
      },
    },
    // stamps: a wave rolls out from under it
    stamp: {
      tell(m, v) { v.q.push(tele({ shape: 'circle', hue: 'jump', x: m.x, z: m.z, r: 1.2 + m.r })); },
      go(m, v) { wave(m, v.K, m.x, m.z); },
    },
    // gone... and back behind you
    blink: {
      tell(m, v) { v.scale = null; },
      go(m, v) {
        const p = P(), yaw = W.player.face; let x = p.x + Math.sin(yaw) * 2, z = p.z + Math.cos(yaw) * 2;
        if (W.clearAt && !W.clearAt(x, z, m.r)) { x = p.x - Math.sin(yaw) * 2; z = p.z - Math.cos(yaw) * 2; }
        W.burst(m.x, m.obj.position.y + 1, m.z, '💨', 5, { spread: 1.5, up: 1, size: 0.6 });
        if (!W.clearAt || W.clearAt(x, z, 0.4)) { m.x = x; m.z = z; } put(m); turn(m, p.x, p.z, 1);
        W.pop(m.x, m.obj.position.y + 2.4, m.z, v.K.pop || 'BOO!', '#ffffff', 0.8); sfx('squeak');
        v.q.push(tele({ shape: 'circle', x: m.x, z: m.z, r: v.K.r + m.r }));
      },
      act(m, v, dt) { const k = Math.min(1, v.t / v.K.after), q = v.q[0], p = P(); void dt; v.scale = Math.min(1, 0.2 + k * 1.6); q.k = k; if (inside(q, p.x, p.z)) q.near = true; if (k < 1) return 0.1; W.burst(m.x, m.obj.position.y + 1, m.z, v.K.e || '👻', 5, { spread: 2.5, up: 2, size: 0.6 }); strikeTeles(m, v.q, O(v.K)); return -1; },
    },
    // under the street; the circle hunts you, stops, and up it comes
    burrow: {
      tell() { /* it sinks (M.pose) */ },
      go(m, v) { m.hidden = true; m.obj.visible = false; v.q.push(tele({ shape: 'circle', x: m.x, z: m.z, r: v.K.r + m.r })); W.burst(m.x, m.obj.position.y + 0.2, m.z, '🕳️', 3, { spread: 1, up: 1 }); sfx('thump'); },
      act(m, v, dt) {
        const K = v.K, q = v.q[0], p = P(), k = Math.min(1, v.t / K.secs);
        if (k < 0.68) { const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, K.speed * dt); m.x += dx / d * s; m.z += dz / d * s; put(m); q.x = m.x; q.z = m.z; lay(q); if (Math.random() < dt * 12) W.burst(m.x, gy(m.x, m.z) + 0.1, m.z, '🟤', 1, m.mega ? { spread: 4, up: 6, size: 1.2, life: 0.7 } : { spread: 1, up: 2, size: 0.35, life: 0.4 }); }
        else if (!v.stop) { v.stop = true; if (G.sfx.tick) G.sfx.tick(); }
        q.k = k; if (inside(q, p.x, p.z)) q.near = true;
        if (k < 1) return 0;
        const e = { x: m.x, z: m.z }; if (!m.mega) W.collide(e, m.r); m.x = e.x; m.z = e.z; put(m);
        m.hidden = false; m.obj.visible = true; W.burst(m.x, m.obj.position.y + 0.5, m.z, '🪨', LOW ? 4 : 9, { spread: 3, up: 6, size: 0.5 }); W.shakeAt(m.x, m.z, 0.35, m.mega ? 34 : 11); sfx('boom');
        strikeTeles(m, v.q, O(K));
        return -1;
      },
    },
    // a wall as wide as the street runs at you, with one hole in it: go through the hole (or dash through the wall)
    wall: {
      tell(m, v) {
        const p = P(), K = v.K; v.side = Math.random() < 0.5 ? -1 : 1; v.off = v.side * (K.gap * 0.5 + 1.3 + Math.random() * 1.2);   // never straight ahead of you
        for (const s of [-1, 1]) v.q.push(Object.assign(tele({ shape: 'lane', x: m.x, z: m.z, yaw: faceYaw(m, p.x, p.z), len: K.len, w: 1 }), { s }));
        this.lay(m, v, faceYaw(m, p.x, p.z));
      },
      lay(m, v, yaw) {   // two lanes, left and right of the hole
        const K = v.K, f = fwd(yaw), rx = -f.z, rz = f.x, a = K.w / 2; v.yaw = yaw;
        for (const q of v.q) { const e0 = q.s < 0 ? -a : v.off + K.gap / 2, e1 = q.s < 0 ? v.off - K.gap / 2 : a, c = (e0 + e1) / 2; q.w = Math.max(0.2, e1 - e0); q.yaw = yaw; q.x = m.x + rx * c; q.z = m.z + rz * c; q.dx = null; }
      },
      aim(m, v, dt) { const p = P(), y = v.yaw + ang(faceYaw(m, p.x, p.z), v.yaw) * Math.min(1, dt * 7); turn(m, p.x, p.z, dt * 9); if (Math.abs(ang(y, v.yaw)) > 0.004) this.lay(m, v, y); },
      go(m, v) { v.x0 = m.x; v.z0 = m.z; v.wall = newWall(v); sfx('whoosh'); W.shakeAt(m.x, m.z, 0.15, m.mega ? 30 : 9); },
      act(m, v, dt) {
        const K = v.K, p = P(), f = fwd(v.yaw), rx = -f.z, rz = f.x, a = v.t * K.v, last = v.a || 0; v.a = a;
        layWall(v, a, Math.min(1, v.t * 6, Math.max(0, (K.len - a) / 2)));
        const dx = p.x - v.x0, dz = p.z - v.z0, along = dx * f.x + dz * f.z, u = dx * rx + dz * rz;
        for (const q of v.q) { q.k = 1; q.a = clamp((K.len - a) / 3, 0, 1) * 0.55; }
        if (!v.hit && along > last - 0.5 && along < a + 0.5) {
          if (Math.abs(u) < K.w / 2 + PAD) {
            if (Math.abs(u - v.off) < K.gap / 2 - PAD) { v.hit = true; dodged('gap', m); }
            else { const r = land(m, true, Object.assign(O(K), { from: { x: p.x - f.x, z: p.z - f.z }, air: 2.2 })); if (m.mv !== v) return 0; if (r !== 'none' && r !== 'miss') v.hit = true; }
          }
        }
        if (a < K.len) return 0.1;
        unwall(v.wall); v.wall = null; return -1;
      },
    },
    // a ring round the spot where you stand; it shuts. Get out before it starts, or dash through it as it comes
    closing: {
      tell(m, v) { const p = P(); v.q.push(tele({ shape: 'ring', hue: 'dash', x: p.x, z: p.z, r: v.K.r, r0: v.K.r - 1 }), tele({ shape: 'circle', hue: 'dash', x: p.x, z: p.z, r: v.K.r - 1 })); v.q[1].a = 0.45; },
      aim(m, v, dt) { const p = P(), k = Math.min(1, dt * 6); turn(m, p.x, p.z, dt * 9); for (const q of v.q) { q.x += (p.x - q.x) * k; q.z += (p.z - q.z) * k; } },
      go(m, v) { sfx('whoosh'); const q = v.q[0]; v.cx = q.x; v.cz = q.z; },
      act(m, v, dt) {
        const K = v.K, p = P(), q = v.q[0], c = v.q[1], R = K.r - v.t * K.v, d = Math.hypot(p.x - v.cx, p.z - v.cz);
        void dt;
        if (R > 0.5) {
          q.r = R; q.r0 = Math.max(0, R - 1); q.k = 1; lay(q); c.r = Math.max(0.3, R - 1); c.k = 1 - R / K.r; lay(c);
          if (Math.random() < 0.35) { const a = Math.random() * 6.283; W.burst(v.cx + Math.cos(a) * R, gy(v.cx, v.cz) + 0.5, v.cz + Math.sin(a) * R, K.e || '✨', 1, { spread: 0.3, up: 1, size: 0.5, life: 0.35 }); }
          if (!v.hit && !v.out && d < R + PAD && d > R - 1 - PAD) { const r = land(m, true, Object.assign(O(K), { from: { x: v.cx + (p.x - v.cx) * 3, z: v.cz + (p.z - v.cz) * 3 }, push: 3 })); if (m.mv !== v) return 0; if (r === 'dodge') v.out = true; else if (r !== 'none' && r !== 'miss' && r !== 'mercy') v.hit = true; }
          if (d > R + 0.6) v.out = true;
          return 0.1;
        }
        W.burst(v.cx, gy(v.cx, v.cz) + 0.6, v.cz, '💥', LOW ? 3 : 7, { spread: 3, up: 4, size: 0.7 }); W.shakeAt(v.cx, v.cz, 0.3, 12); sfx('boom');
        if (!v.hit && d < 1.6) land(m, true, O(K)); else if (v.out && !v.hit && (q.near || c.near)) dodged('', m);
        return -1;
      },
    },
    // marks that land where you are, one after the other: keep running, don't stop, don't turn back
    chase: {
      tell(m, v) { const p = P(); v.list = []; v.left = v.K.marks + (angry(m) ? 2 : 0); void p; },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 9); },
      go(m, v) { v.next = 0; sfx('thump'); },
      act(m, v, dt) {
        const K = v.K, p = P(); v.next -= dt; turn(m, p.x, p.z, dt * 6);
        if (v.left > 0 && v.next <= 0) { v.left--; v.next += K.every; const q = tele({ shape: 'circle', x: p.x, z: p.z, r: K.r }); q.t0 = v.t; q.near = true; v.q.push(q); if (G.sfx.tick) G.sfx.tick(); }
        for (let i = v.q.length - 1; i >= 0; i--) {
          const q = v.q[i]; q.k = Math.min(1, (v.t - q.t0) / K.fuse); if (q.k < 1) continue;
          v.q.splice(i, 1); drop(q);
          W.burst(q.x, gy(q.x, q.z) + 0.2, q.z, K.boom || '💥', LOW ? 2 : 4, { spread: 1.6, up: 5, size: 0.55, life: 0.55 }); W.shakeAt(q.x, q.z, 0.12, 8); sfx('thump');
          if (inside(q, p.x, p.z, PAD)) { land(m, true, Object.assign(O(K), { from: q })); if (m.mv !== v) return 0; v.hit = true; }
        }
        if (v.left > 0 || v.q.length) return 0.1;
        if (!v.hit) dodged('', m);
        return -1;
      },
    },
    // it draws you in: run the other way or dash out of the circle. Whoever touches its body, or is still in the circle when it stops, is hit
    pull: {
      tell(m, v) { v.q.push(tele({ shape: 'circle', hue: 'dash', x: m.x, z: m.z, r: v.K.r + m.r })); },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 9); },
      go() { sfx('whoosh'); },
      act(m, v, dt) {
        const K = v.K, p = P(), q = v.q[0], dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1, on = inside(q, p.x, p.z), g = W.dodging && W.dodging();
        q.k = Math.min(1, v.t / K.secs); q.a = 0.9; turn(m, p.x, p.z, dt * 9);
        if (on) q.near = true;
        if (on && !v.hit && !(g || W.iframe && W.iframe()) && F.awake() && W.ride().mode !== 'drive' && !G.rt.busy && height() < 2.4 && !F.walled(m)) {
          const s = Math.min(Math.max(0, d - m.r), K.force * Math.min(1, v.t * 3) * dt), e = { x: p.x + dx / d * s, z: p.z + dz / d * s }; W.collide(e, 0.4); p.x = e.x; p.z = e.z;
        }
        if (Math.random() < dt * 22) { const a = Math.random() * 6.283, r = q.r * (0.5 + Math.random() * 0.5); W.burst(m.x + Math.cos(a) * r, gy(m.x, m.z) + 0.6, m.z + Math.sin(a) * r, K.e || '💨', 1, { spread: 0.3, up: 0.6, size: 0.5, life: 0.45 }); }
        if (on && !v.hit && d < m.r + 1) { const r = land(m, true, O(K)); if (m.mv !== v) return 0; if (r !== 'none' && r !== 'miss' && r !== 'mercy') v.hit = true; }
        if (v.t < K.secs && !v.hit) return 0.1;
        if (!v.hit && on && land(m, true, O(K)) !== 'miss') { v.hit = true; if (m.mv !== v) return 0; }
        if (!v.hit && q.near) dodged('', m);
        return -1;
      },
    },
    // red light: whoever moves inside the circle while it looks gets a ticket
    freeze: {
      tell(m, v) { v.q.push(tele({ shape: 'circle', hue: 'still', x: m.x, z: m.z, r: v.K.r })); v.q[0].a = 0.6; },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 8); },
      go(m, v) { const p = P(); v.px = p.x; v.pz = p.z; v.py = p.y; v.moved = 0; sfx('honk'); W.pop(m.x, m.obj.position.y + 2.6, m.z, v.K.shout || v.K.look || 'RED LIGHT!', '#ff3b30', 1); v.q[0].mesh.material.uniforms.col.value.setHex(HUE.hit); },
      act(m, v, dt) {
        const K = v.K, p = P(), q = v.q[0], sp = Math.hypot(p.x - v.px, p.z - v.pz) / Math.max(dt, 0.001), up = Math.abs(p.y - v.py) / Math.max(dt, 0.001);
        v.px = p.x; v.pz = p.z; v.py = p.y; q.k = v.t / K.secs; q.a = 0.85;
        const in_ = inside(q, p.x, p.z); if (in_) q.near = true;
        if (v.t > 0.22 && !v.hit) { v.moved = in_ && (sp > 1.4 || up > 1.4) ? v.moved + dt : 0; if (v.moved > 0.06) { const r = land(m, true, Object.assign(O(K), { air: 99, push: 4 })); if (m.mv !== v) return 0; if (r === 'hit' || r === 'block' || r === 'parry' || r === 'break') { v.hit = true; if (r === 'hit') W.pop(p.x, p.y + 2.8, p.z, pick(['TICKET!', 'CAUGHT YOU!', 'I SAW THAT!']), '#ff3b30', 1); } } }
        if (v.t < K.secs) return 0.1;
        if (!v.hit && q.near && in_) dodged('still', m);
        return -1;
      },
    },
  };
  // the running wall: emoji shoulder to shoulder over a glowing sheet, with the hole left open
  const WALL_G = new THREE.PlaneGeometry(1, 1), WALL_M = new THREE.MeshBasicMaterial({ color: 0xff3b4e, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, fog: false });
  function newWall(v) {
    const K = v.K, g = { sp: [], pl: [] }, a = K.w / 2;
    for (let u = -a + 0.6; u < a; u += 1.15) if (Math.abs(u - v.off) > K.gap / 2 + 0.25) { const s = W.emojiSprite(K.e || '🧱', 1.7); s.userData.u = u; s.renderOrder = 7; s.material.opacity = 0; W.scene.add(s); g.sp.push(s); }
    for (const s of [-1, 1]) { const e0 = s < 0 ? -a : v.off + K.gap / 2, e1 = s < 0 ? v.off - K.gap / 2 : a; if (e1 - e0 < 0.3) continue; const q = new THREE.Mesh(WALL_G, WALL_M); q.scale.set(e1 - e0, 2, 1); q.userData.u = (e0 + e1) / 2; q.rotation.y = v.yaw; q.renderOrder = 5; W.scene.add(q); g.pl.push(q); }
    M.walls.push(g); return g;
  }
  function layWall(v, a, k) {
    const g = v.wall, f = fwd(v.yaw), rx = -f.z, rz = f.x; if (!g) return;
    for (const s of g.sp) { const x = v.x0 + f.x * a + rx * s.userData.u, z = v.z0 + f.z * a + rz * s.userData.u; s.position.set(x, gy(x, z) + 0.75 + Math.abs(Math.sin(v.t * 11 + s.userData.u)) * 0.25, z); s.material.opacity = k; }
    for (const s of g.pl) { const x = v.x0 + f.x * a + rx * s.userData.u, z = v.z0 + f.z * a + rz * s.userData.u; s.position.set(x, gy(x, z) + 1, z); s.scale.y = 2 * Math.max(0.05, k); }
  }
  function unwall(g) { const i = M.walls.indexOf(g); if (i >= 0) M.walls.splice(i, 1); for (const s of g.sp) { W.scene.remove(s); s.material.dispose(); } for (const s of g.pl) W.scene.remove(s); }
  // ------------------------------------------------------------------ the figments of levels 310 to 400 (cft-foes-late.js, 2026-12-31)
  // what a kind sounds like as it starts an attack (D.KIND_CRY), at most one voice every 0.35 s
  let cryT = -9;
  function cry(m) {
    const l = D.KIND_CRY && D.KIND_CRY[m.kind], S = G.chaos && G.chaos.synth, p = P(), now = G.rt.t; if (!l || !S || (now >= cryT && now - cryT < 0.35)) return;
    const d = Math.hypot(p.x - m.x, p.z - m.z); if (d > 30) return;
    cryT = now; const g = 1 - d / 40;
    for (const c of l) { const go = () => { if (!alive) return; if (c[1] === 'n') S.noise(c[2], c[3] * g, c[4], c[5]); else S.chirp(c[2], c[3], c[4], c[5], c[6] * g); }; if (c[0]) setTimeout(go, c[0] * 1000); else go(); }
  }
  let beamG = null, beamM = null;   // the lamp's beam: one cone, its tip in the lamp, its foot on the circle
  const DOWN = new THREE.Vector3(0, -1, 0), beamD = new THREE.Vector3();
  function newBeam() {
    if (!beamG) { beamG = new THREE.ConeGeometry(1, 1, LOW ? 12 : 24, 1, true); beamG.translate(0, -0.5, 0); beamM = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false }); }
    const b = new THREE.Mesh(beamG, beamM); b.renderOrder = 5; b.frustumCulled = false; W.scene.add(b); return b;
  }
  function layBeam(m, q, b) {
    const h = (m.obj.userData.h || 3) * 0.93, f = fwd(m.obj.rotation.y), x = m.x + f.x * m.r, y = m.obj.position.y + h, z = m.z + f.z * m.r;
    beamD.set(q.x - x, gy(q.x, q.z) + 0.1 - y, q.z - z); const len = beamD.length() || 1; beamD.divideScalar(len);
    b.position.set(x, y, z); b.quaternion.setFromUnitVectors(DOWN, beamD); b.scale.set(q.r, len, q.r);
  }
  Object.assign(TYPES, {
    // a spotlight that hunts you: slower than you run, and it stings while you stand in it
    spot: {
      tell(m, v) { const p = P(); v.q.push(tele({ shape: 'circle', x: p.x, z: p.z, r: v.K.r })); v.beam = newBeam(); layBeam(m, v.q[0], v.beam); },
      aim(m, v, dt) { const p = P(), q = v.q[0], k = Math.min(1, dt * 5); turn(m, p.x, p.z, dt * 8); q.x += (p.x - q.x) * k; q.z += (p.z - q.z) * k; layBeam(m, q, v.beam); },
      act(m, v, dt) {
        const K = v.K, p = P(), q = v.q[0], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, K.speed * dt);
        q.x += dx / d * s; q.z += dz / d * s; q.k = 1; lay(q); turn(m, q.x, q.z, dt * 8); layBeam(m, q, v.beam);
        const in_ = inside(q, p.x, p.z); if (in_) q.near = true;
        v.cd = (v.cd || 0) - dt;
        if (in_ && v.cd <= 0 && height() < 2.4) { v.cd = K.every || 0.7; if (land(m, true, O(K)) === 'hit') v.hit = true; if (m.mv !== v) return 0; }
        if (v.t < K.secs) return 0.1;
        if (q.near && !v.hit) dodged('', m);
        return -1;
      },
      off(m, v) { if (v.beam) { W.scene.remove(v.beam); v.beam = null; } },
    },
    // the two hands of a clock go round it, a long one and a short one: jump over each as it comes by
    hands: {
      tell(m, v) { const p = P(), K = v.K, y = faceYaw(m, p.x, p.z); v.dir = Math.random() < 0.5 ? -1 : 1; for (const [len, a] of [[K.len, 1.1], [K.len2, 1.1 + Math.PI]]) v.q.push(tele({ shape: 'lane', hue: 'jump', x: m.x, z: m.z, len: len + m.r, w: K.w, yaw: y - v.dir * a })); },
      act(m, v, dt) {
        const K = v.K, p = P(), a = v.dir * K.turn * dt * Math.min(1, v.t * 2.5);
        v.cd = (v.cd || 0) - dt; v.turned = (v.turned || 0) + Math.abs(a);
        for (const q of v.q) {
          q.yaw += a; q.k = 1; lay(q);
          if (v.cd <= 0 && inside(q, p.x, p.z, 0.1)) { const r = land(m, true, O(K)); if (r !== 'none') v.cd = 0.55; if (m.mv !== v) return 0; }
        }
        m.obj.rotation.y = v.q[0].yaw;   // the long hand is its sword
        if (Math.random() < dt * 8) { const q = v.q[0], f = fwd(q.yaw); W.burst(m.x + f.x * q.len * 0.9, gy(m.x, m.z) + 0.6, m.z + f.z * q.len * 0.9, '✨', 1, { spread: 0.5, up: 1, size: 0.45, life: 0.35 }); }
        return v.turned < K.turns * Math.PI * 2 ? 0.1 : -1;
      },
    },
    // everything round it is hit, except a few green doormats: get on one
    safe: {
      tell(m, v) {
        const p = P(), K = v.K, n = K.mats, a0 = Math.random() * 6.283; v.sp = [];
        v.q.push(tele({ shape: 'circle', hue: 'hit', x: m.x, z: m.z, r: K.r + m.r })); v.q[0].a = 0.8;
        for (let i = 0; i < n; i++) {
          let x = 0, z = 0, ok = false;
          for (let t = 0; t < 14 && !ok; t++) { const a = a0 + i / n * 6.283 + t * 0.45, d = K.matR + 1.9 + (i + t) % 3 * 0.7; x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; ok = Math.hypot(x - m.x, z - m.z) > m.r + K.matR * 0.6 && (!W.clearAt || W.clearAt(x, z, 0.5)); }
          if (!ok && i) continue;   // no room there: one mat less
          const y = faceYaw(m, x, z), f = fwd(y), l = K.matR * 1.5;   // a mat is a rectangle: green rounds are goo
          v.q.push(tele({ shape: 'lane', hue: 'safe', x: x - f.x * l / 2, z: z - f.z * l / 2, yaw: y, len: l, w: K.matR * 2.1 }));
          const s = W.emojiSprite('🏠', 0.9); s.position.set(x, gy(x, z) + 1.7, z); W.scene.add(s); v.sp.push(s);
        }
      },
      aim(m, v, dt) { const p = P(); turn(m, p.x, p.z, dt * 8); },
      go(m, v) {
        const p = P(), q = v.q[0], home = v.q.some((o, i) => i && inside(o, p.x, p.z, 0.25)), n = LOW ? 5 : 10;
        for (let i = 0; i < n; i++) { const a = i / n * 6.283, r = q.r * (0.35 + 0.5 * (i % 2)); W.burst(q.x + Math.cos(a) * r, gy(q.x, q.z) + 0.4, q.z + Math.sin(a) * r, '🏠', 1, { spread: 1, up: 4, size: 0.7, life: 0.6 }); }
        W.shakeAt(m.x, m.z, 0.35, 14); sfx('boom');
        if (home) { if (inside(q, p.x, p.z)) dodged('home', m); } else strikeTeles(m, [q], Object.assign(O(v.K), { hue: 'hit' }));
      },
      off(m, v) { for (const s of v.sp || []) { W.scene.remove(s); s.material.dispose(); } v.sp = null; },
    },
  });
  M.types = Object.keys(TYPES);

  // something is about to hit you (cft-world: S + Space hops backwards; cft-ui)
  W.threat = () => { const p = P(); return F.monsters.some(m => busy(m) && Math.hypot(m.x - p.x, m.z - p.z) < 14) || M.bombs.length > 0 || M.waves.length > 0 || !!(G.camp && (G.camp.megas || []).some(m => (m.mv || m.state === 'stomp') && Math.hypot(m.x - p.x, m.z - p.z) < 34)); };

  // one of each for the shader warm-up behind the loading screen
  let sampleQ = null;
  M.sample = function () { const q = newTele(); Object.assign(q, { shape: 'circle', x: P().x, z: P().z, yaw: 0, r: 2, r0: 0, arc: 90 }); lay(q, true); sampleQ = q; return q.mesh; };   // never into the pool: the warm-up hides it afterwards
  M.clearAll = function () {
    for (const m of F.monsters) if (m.mv) M.cancel(m);
    for (const b of M.bombs) { W.scene.remove(b.sp); b.sp.material.dispose(); } M.bombs.length = M.waves.length = M.puddles.length = 0;
    for (const q of M.teles.slice()) drop(q);
    rootT = slowT = 0;
  };
  M.thrown = function () {   // you were knocked out: what still flies, rolls or bubbles is gone
    for (const b of M.bombs) { W.scene.remove(b.sp); b.sp.material.dispose(); drop(b.q); } for (const w of M.waves) drop(w.q); for (const q of M.puddles) drop(q.q);
    M.bombs.length = M.waves.length = M.puddles.length = 0; rootT = slowT = 0;
  };
  M.clearOf = function (m) {   // everything of this one stops: its attack, its waves, what it threw
    if (m.mv) M.cancel(m);
    for (let i = M.waves.length - 1; i >= 0; i--) if (M.waves[i].m === m) { drop(M.waves[i].q); M.waves.splice(i, 1); }
    for (let i = M.bombs.length - 1; i >= 0; i--) if (M.bombs[i].m === m) { const b = M.bombs[i]; W.scene.remove(b.sp); b.sp.material.dispose(); drop(b.q); M.bombs.splice(i, 1); }
  };
  M.kit = { tele, drop, lay, land, dodged, wave, puddle, slow: M.slow };   // cft-camp.js draws a MEGA's stomp, boulder and fire with it
  M.test = { tele, drop, land, wave, bomb, puddle, tokens, big };
  M.destroy = function () { M.clearAll(); alive = false; if (sampleQ) pool.push(sampleQ); WALL_G.dispose(); WALL_M.dispose(); if (beamG) { beamG.dispose(); beamM.dispose(); } for (const q of pool) { q.mesh.geometry.dispose(); q.mesh.material.dispose(); } W.threat = null; };
  return M;
}

window.CFTMoves = { attach };
})();
