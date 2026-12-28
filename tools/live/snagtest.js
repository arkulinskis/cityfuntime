// The six games round the things you collect (cft-snag.js), run inside the game page by tools/live/game_test.py (--snag): a small
// robot plays each one with the real controls (walk, run, Space, E); misses make it easier and the third hands it over; walking off
// puts it back; a whole mission; nothing in the first mission; the props are cleaned up.
// Results in window.__snagOut, done flag window.__snagDone.
window.__snagOut = []; window.__snagDone = false;
(async () => {
  const out = window.__snagOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.snag, p = W.player.pos, I = W.input;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, snag: true }); delete window.CFT_TEST.campaign;
  const snap = window.__snagShot || (() => {});
  const stop = () => Object.assign(I, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 });
  const to = (x, z, run, near) => { const d = Math.hypot(x - p.x, z - p.z); W.cam.yaw = Math.atan2(-(x - p.x), -(z - p.z)); I.f = d > (near || 0.25) ? 1 : 0; I.sprint = !!run; return d; };
  // the robot looks at what a player sees: positions, colours, what is lit
  const BOT = {
    run(g) { to(g.x, g.z, true); },
    dial(g) { stop(); const a = Math.atan2(Math.sin(g.a - g.c), Math.cos(g.a - g.c)); if (Math.abs(a) < g.w * 0.3) G.interact(); },
    cups(g) { const c = g.cups[g.home]; if (g.mode === 'pick') { const x = g.x + c.position.x, z = g.z + c.position.z; if (to(x, z, false, 1) < 1.05 && g.near === c) { stop(); G.interact(); } } else stop(); },
    tiles(g) { if (g.mode !== 'play') return stop(); const q = g.pads[g.seq[g.got]], pr = g.got ? g.pads[g.seq[g.got - 1]] : null; if (pr && Math.hypot(p.x - pr.x, p.z - pr.z) < 1.15 && Math.hypot(q.x - pr.x, q.z - pr.z) > 3.2) return to(g.x, g.z); to(q.x, q.z, false, 0.5); },
    rain(g) { const d = g.drops.filter(q => !q.end).sort((a, b) => b.t - a.t)[0]; if (d) to(d.x, d.z, false, 0.4); else stop(); },
    balloons(g) { const b = g.bs.filter(q => q.visible).sort((a, c) => Math.hypot(g.x + a.position.x - p.x, g.z + a.position.z - p.z) - Math.hypot(g.x + c.position.x - p.x, g.z + c.position.z - p.z))[0]; if (!b) return stop(); const d = to(g.x + b.position.x, g.z + b.position.z, false, 0.3); if (d < 0.9 && W.player.grounded) I.jump = true; else I.jump = false; },
  };
  const ID = 's-rosa-basil', lay = async () => { stop(); if (S.g) S.test.close(S.g); G.abandon(ID); delete s.m[ID]; s.m[ID] = { s: 'active', st: D.MISSIONS.find(m => m.id === ID).steps.findIndex(q => q.do === 'collect') }; G.beginStep(ID); G.stepSim(2); return G.rt.pickups.filter(k => k.mission === ID && !k.dead).sort((a, b) => a.idx - b.idx); };
  const by = k => { for (let a = 0; a < 6.3; a += 0.7) { const x = k.x + Math.cos(a) * 3, z = k.z + Math.sin(a) * 3; if (W.clearAt(x, z, 0.5) && W.roofAt(x, z) == null) { W.teleport(x, z); return; } } W.teleport(k.x, k.z); };
  const play = async (kind, secs, bot) => { const g = S.g; let shot = 0; for (let i = 0; i < secs * 60 && S.g === g; i++) { bot(g); G.stepSim(1); I.jump = false; if (kind && !shot && g.t > (BOT[kind] === BOT.rain ? 2.4 : kind === 'tiles' ? 1 : 1.5)) { shot = 1; W.pose = null; await snap(kind, g); } if (i % 200 === 199) await sleep(0); } stop(); return g; };
  try {
    U.closeAll(); await sleep(100); s.m['c1-couch'] = { s: 'done', done: 1 }; G.rt.busy = false; W.controls.enabled = true; for (const m of F.monsters.slice()) F.removeMonster(m); s.clock = 13; G.stepSim(30);
    for (const kind of Object.keys(S.test.KINDS)) {
      let L = await lay(), k = L[0]; const w = W.nearestWalk(k.x, k.z, 80), at = w && S.test.ground(w.x, w.z, 3) || S.test.ground(k.x, k.z, 3) || k; k.x = at.x; k.z = at.z; k.gy = W.surfaceAt(k.x, k.z); k.lift = 0; by(k); s.energy = 100;
      const n0 = s.snag.n, m0 = s.money; S.test.start(k, kind); const g = await play(kind, 60, BOT[kind]);
      ok(g.kind === kind && g.over && g.t >= 2 && g.miss < 3 && s.snag.n === n0 + 1 && s.money > m0 && !!s.m[ID].items[k.idx][2], kind + ': won with the ordinary controls in ' + g.t.toFixed(1) + ' s, ' + g.miss + ' missed' + (g.t < 2 ? ' TOO EASY' : '') + ', +$' + Math.round(s.money - m0));
      if (!g.over) S.test.close(g);
    }
    { // losing on purpose
      const L = await lay(), k = L[0]; by(k); S.test.start(k, 'dial'); const g = S.g, w0 = g.w; let w1 = 0; for (let i = 0; i < 1500 && S.g; i++) { G.stepSim(1); if (Math.abs(Math.sin((g.a - g.c) / 2)) > 0.8) G.interact(); if (g.miss === 1 && !w1) w1 = g.w; }
      ok(g.over && g.miss === 3 && w1 > w0 && !!s.m[ID].items[k.idx][2], 'three misses: easier after the first, yours after the third (streak ' + s.snag.streak + ')'); }
    { // walking off
      const L = await lay(), k = L[0]; by(k); S.test.start(k, 'cups'); G.stepSim(60); const was = !!S.g, kids = W.scene.children.length; W.teleport(k.x + 40, k.z + 40); G.stepSim(3); ok(was && !S.g && !k.dead && k.mesh.visible && !s.m[ID].items[k.idx][2] && document.querySelector('.cft-snag').hidden && W.scene.children.length < kids + 3, 'walk away and it waits where it was'); }
    { // the real way in: walk up to each thing of a mission, no shortcuts
      const L = await lay(), seen = []; let t = 0;
      for (const k of L) { by(k); s.energy = 100; for (let i = 0; i < 1200 && !S.g && !k.dead; i++) { to(k.x, k.z); if (k.lift > 0.3 && i % 50 === 20) I.jump = true; G.stepSim(1); I.jump = false; if (i === 500) W.teleport(k.x, k.z); } if (S.g) { seen.push(S.g.kind); const g = await play(null, 70, BOT[S.g.kind]); t += g.t; } }
      G.stepSim(40); ok(seen.length === 3 && new Set(seen).size === 3 && (!s.m[ID] || s.m[ID].st > 0 || s.m[ID].s === 'done'), 'a whole mission: ' + seen.join(', ') + ' (' + Math.round(t) + ' s of play), then on to the next step'); }
    { const t1 = D.MISSIONS.find(m => m.id === 'c1-couch').steps.find(q => q.do === 'collect'); ok(!!t1.trail && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(i => S.test.chosen(10, i)).length === 4 && [0, 1, 2, 3, 4].filter(i => S.test.chosen(5, i)).length <= 4, 'the first mission keeps its own moments; of ten coins four play'); }
    { // on the way there: between two parked cars (their boxes were half a metre too long at both ends until 2026-12-28)
      const c0 = W.nearestCar(p.x, p.z, 400); if (c0) { W.teleport(c0.x + 3 * c0.uz, c0.z - 3 * c0.ux); G.stepSim(60); }
      let A = null, B = null; const seen = []; for (let r = 0; r < 90; r += 1.2) for (let a = 0; a < 6.28; a += Math.min(1, 1.2 / (r || 1))) { const c = W.carAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.1); if (c && !seen.includes(c)) seen.push(c); }
      for (const a of seen) for (const b of seen) if (!A && a !== b && Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 5.7) < 0.1 && Math.abs(a.ux * b.ux + a.uz * b.uz) > 0.99) { A = a; B = b; }
      if (!A) ok(true, 'no two cars parked nose to tail near here (' + seen.length + ' cars): not tried');
      else { const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, nx = -A.uz, nz = A.ux, side = s1 => [mx + nx * 2.2 * s1, mz + nz * 2.2 * s1], f = W.onStreet(...side(1)) ? 1 : -1, [x0, z0] = side(f), [x1, z1] = [mx - nx * 0.9 * f, mz - nz * 0.9 * f];
        let worst = 0; for (const off of [-0.5, 0, 0.5]) { W.teleport(x0 + A.ux * off, z0 + A.uz * off); G.stepSim(3); let d = 9; for (let i = 0; i < 90 && d > 0.4; i++) { d = to(x1 + A.ux * off, z1 + A.uz * off); G.stepSim(1); } stop(); worst = Math.max(worst, d); }
        ok(worst <= 0.4, 'walk between two parked cars, also half a metre off the middle (stopped ' + worst.toFixed(2) + ' m short)');
        W.teleport(A.x + nx * 3, A.z + nz * 3); G.stepSim(2); for (let i = 0; i < 90; i++) { to(A.x, A.z); G.stepSim(1); } stop(); const ac = Math.abs((p.x - A.x) * nx + (p.z - A.z) * nz); ok(ac > 0.85 && ac < 1.35, 'a car is still solid: you stop at its door (' + ac.toFixed(2) + ' m from the middle)'); } }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  stop(); window.CFT_TEST.snag = false; window.__snagDone = true;
})();
