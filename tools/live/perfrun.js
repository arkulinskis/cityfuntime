// Stall finder (2026-12-18): plays the game for a while on the real graphics card and reports every long frame.
//   CFT_GPU=1 python -I tools/live/game_test.py --perf [OUTDIR]      (CFT_PERF_SECS=90 by default; CFT_PERF_DRIVE=1 drives a car)
// Holds W (forward) + sprint and turns every few seconds, so new streets stream in like when you play. Per frame: the
// whole frame (requestAnimationFrame to requestAnimationFrame), the engine's W.frame (simulation + tile building + drawing),
// the drawing alone (renderer.render / post), and anything new the GPU had to compile or upload (programs, textures,
// geometries). Long frames (> 50 ms) come back with that breakdown; a CPU profile of the run lands in the log.
(async () => {
  const G = window.__cft, W = G.W, R = W.renderer, secs = +(window.CFT_PERF_SECS || 90);
  if (window.CFT_PERF_DRIVE && G.toggleRide) { try { G.toggleRide(); } catch (e) { /* no ride */ } }
  const info = () => ({ prog: R.info.programs ? R.info.programs.length : 0, tex: R.info.memory.textures, geo: R.info.memory.geometries });
  let cur = null;
  const wrap = (obj, key, slot) => { const f = obj[key]; if (typeof f !== 'function') return; obj[key] = function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { if (cur) cur[slot] += performance.now() - t; } }; };
  wrap(W, 'frame', 'world');
  wrap(R, 'render', 'render');
  if (W.post && W.post.render) wrap(W.post, 'render', 'post');
  const marks = {};   // optional per-function timers the engine exposes for tests (W.__perfMarks)
  W.__perfMark = (k, ms) => { if (cur) cur['m_' + k] = (cur['m_' + k] || 0) + ms; marks[k] = (marks[k] || 0) + ms; };
  // which GPU programs get made during play, and how long the driver blocks on them
  const gl = R.getContext(), progSeen = new Set((R.info.programs || []).map(x => x)), newProgs = [];
  for (const k of ['getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'linkProgram', 'compileShader', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getAttribLocation', 'useProgram']) {
    const f = gl[k].bind(gl); gl[k] = function () { const t = performance.now(); try { return f.apply(null, arguments); } finally { if (cur) cur.glCompile = (cur.glCompile || 0) + performance.now() - t; } };
  }
  for (const k of ['texImage2D', 'texSubImage2D', 'bufferData', 'bufferSubData', 'generateMipmap', 'texStorage2D']) {   // uploads to the GPU
    if (typeof gl[k] !== 'function') continue;
    const f = gl[k].bind(gl); gl[k] = function () { const t = performance.now(); try { return f.apply(null, arguments); } finally { if (cur) { const ms = performance.now() - t; cur.glUpload = (cur.glUpload || 0) + ms; if (ms > 20) { const a = [...arguments], d = a.find(v => v && (v.byteLength || v.width)), sz = d ? (d.byteLength ? Math.round(d.byteLength / 1024) + 'KB' : d.width + 'x' + d.height) : a.slice(1, 6).join(','); (cur.bigUp = cur.bigUp || []).push(k + ' ' + sz + ' ' + Math.round(ms)); } } } };
  }
  const frames = [], long = [];
  let last = performance.now(), before = info(), t0 = last, turnT = 0, yawDir = 1;
  const p0 = { x: W.player.pos.x, z: W.player.pos.z };
  W.input.f = 1; W.input.sprint = true;
  // steering: keep to open ground (street or pavement) ahead, turn at corners, and turn round when stuck against something;
  // every so often a random turn so new streets keep streaming in
  let stuckP = { x: p0.x, z: p0.z, t: performance.now() };
  const open = (yaw, d) => { const P = W.player.pos, x = P.x - Math.sin(yaw) * d, z = P.z - Math.cos(yaw) * d; return W.onStreet(x, z) || W.paveAt(x, z); };
  function steer(now) {
    turnT = now; const P = W.player.pos;
    if (now - stuckP.t > 1500) { if (Math.hypot(P.x - stuckP.x, P.z - stuckP.z) < 2) W.cam.yaw += Math.PI * (0.6 + Math.random() * 0.8); stuckP = { x: P.x, z: P.z, t: now }; }
    const y = W.cam.yaw;
    if (open(y, 6) && open(y, 3) && Math.random() > 0.04) return;
    const tries = [y + Math.PI / 2 * yawDir, y - Math.PI / 2 * yawDir, y + Math.PI / 4, y - Math.PI / 4, y + Math.PI];
    yawDir = Math.random() < 0.5 ? 1 : -1;
    for (const t of tries) if (open(t, 6) && open(t, 3)) { W.cam.yaw = t; return; }
  }
  await new Promise(done => {
    function tick() {
      // performance.now(), not rAF's timestamp (the frame's start): the game's callback runs before this one, so its work
      // belongs to the interval ending now
      const now = performance.now(), dt = now - last; last = now;
      if (cur) {
        const after = info();
        cur.dt = dt; cur.newProg = after.prog - before.prog; cur.newTex = after.tex - before.tex; cur.newGeo = after.geo - before.geo; before = after;
        frames.push(dt);
        for (const pr of R.info.programs || []) if (!progSeen.has(pr)) { progSeen.add(pr); newProgs.push({ t: +((now - t0) / 1000).toFixed(1), name: pr.name, key: String(pr.cacheKey).slice(0, 160), frameMs: Math.round(dt) }); }
        if (dt > 50) { const ri = W.renderInfo ? W.renderInfo() : {}; cur.calls = ri.calls; cur.tris = ri.triangles; }
        if (dt > 50) long.push(Object.assign({ t: +((now - t0) / 1000).toFixed(1) }, Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v]))));
      }
      cur = { world: 0, render: 0, post: 0 };
      if (G.ui.isOpen()) { G.ui.closeAll(); cur.closed = 1; }   // welcome cards, dialogs: they pause the game
      G.rt.busy = false;
      if ((now - turnT) > 400) steer(now);
      if (now - t0 > secs * 1000) { done(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  W.input.f = 0; W.input.sprint = false;
  const s = frames.slice().sort((a, b) => a - b), q = p => +s[Math.floor(p * (s.length - 1))].toFixed(1);
  const sum = frames.reduce((a, b) => a + b, 0);
  const P = W.player.pos;
  return JSON.stringify({ moved: Math.round(Math.hypot(P.x - p0.x, P.z - p0.z)), warmMs: W.warmMs, warm: W.warmInfo, frames: frames.length, fps: +(frames.length / (sum / 1000)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: q(1),
    over50: frames.filter(f => f > 50).length, over100: frames.filter(f => f > 100).length, over250: frames.filter(f => f > 250).length,
    programs: info().prog, textures: info().tex, geometries: info().geo, calls: R.info.render.calls, tris: R.info.render.triangles, perf: W.perf ? W.perf() : null,
    split: (() => { const L = long.filter(l => l.dt > 100); const work = L.reduce((a, l) => a + l.world, 0), all = L.reduce((a, l) => a + l.dt, 0); return { frames: L.length, ms: Math.round(all), jsWork: Math.round(work), outside: Math.round(all - work) }; })(),
    newProgs, marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, Math.round(v)])), long: long.filter(l => l.dt > 90).sort((a, b) => b.dt - a.dt).slice(0, 30) });
})()
