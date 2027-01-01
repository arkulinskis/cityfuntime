// Cars and room (2026-12-31), run inside the game page by tools/live/game_test.py (--traffic). The user: "the cars in traffic are all
// overlapping and clipping into each other". Four minutes of traffic at three places: how often does a drawn car stand in another one, in a
// parked one or in a house, does the traffic still flow, and how deep does YOUR car get into a wall, a parked car and the traffic?
window.__trafficOut = []; window.__trafficDone = false;
(async () => {
  const out = window.__trafficOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, F = G.fun, p = W.player.pos, inp = W.input;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, mute: true }); delete window.CFT_TEST.campaign;
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.settings.sound = false; U.closeAll(); G.debugGod = true;
  const K = 0.8, HL = { car: 3.95, suv: 4.6, sports: 4.35, taxi: 4.6, police: 4.6, van: 4.85, truck: 4.85, bus: 7.6 }, HW = { car: 1.74, suv: 1.88, sports: 1.86, taxi: 1.8, police: 1.8, van: 1.95, truck: 1.95, bus: 2.3 };   // CAR_SPEC, the drawn size
  const P4 = [3.95, 4.6, 4.6, 4.85], P4w = [1.74, 1.8, 1.88, 1.95];
  const box = (x, z, ry, L, w) => ({ x, z, ux: -Math.sin(ry), uz: -Math.cos(ry), hl: L * K / 2, hw: w * K / 2 });
  const moving = c => box(c.obj.position.x, c.obj.position.z, c.obj.rotation.y, HL[c.kind] || 4, HW[c.kind] || 1.75);
  const parked = c => { const i = c.van ? 3 : c.sp || 0; return box(c.x, c.z, c.yaw, P4[i], P4w[i]); };
  const depth = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z; let m = 9; for (const [x, z] of [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]]) { const r = q => q.hl * Math.abs(q.ux * x + q.uz * z) + q.hw * Math.abs(-q.uz * x + q.ux * z), g = r(a) + r(b) - Math.abs(dx * x + dz * z); if (g <= 0) return 0; if (g < m) m = g; } return m; };   // how deep two boxes are in each other
  const inH = (x, z) => { if (!W.heightAt(x, z)) return 0; const e = { x, z }; W.collide(e, 0.01); return Math.hypot(e.x - x, e.z - z); };
  const inWall = b => { let m = 0; for (const i of [-1, 0, 1]) for (const j of [-1, 1]) m = Math.max(m, inH(b.x + b.ux * b.hl * i - b.uz * b.hw * j, b.z + b.uz * b.hl * i + b.ux * b.hw * j)); return m; };
  const around = b => { const l = new Set(); for (let i = -1; i <= 1; i += 0.5) { const q = W.carAt(b.x + b.ux * b.hl * i, b.z + b.uz * b.hl * i, 2.6); if (q) l.add(q); } return l; };
  const pc = (a, b) => (b ? a / b * 100 : 0).toFixed(2) + ' %';
  const C = { car: 0, cars: 0, parked: 0, house: 0, deep: 0, sp: 0, stop: 0, gone: 0, frames: 0, jump: 0, ex: [] }, stuck = new Map(), was = new Map(); let longest = 0;
  function count() {
    const L = W.life.cars.map(c => [c, moving(c)]); C.frames++;
    for (let i = 0; i < L.length; i++) { const [c, b] = L[i]; C.car++; C.sp += c.speed; if (c.speed < 0.3) { C.stop++; stuck.set(c, (stuck.get(c) || 0) + 0.2); longest = Math.max(longest, stuck.get(c)); } else stuck.delete(c);
      let hit = 0; for (let j = 0; j < L.length; j++) if (j !== i && Math.abs(L[j][0].obj.position.y - c.obj.position.y) < 1.5) hit = Math.max(hit, depth(b, L[j][1])); if (hit > 0.08) { C.cars++; C.deep = Math.max(C.deep, hit); if (C.ex.length < 6 && hit > 0.3) C.ex.push(c.kind + ' ' + hit.toFixed(1) + ' m at ' + b.x.toFixed(0) + ',' + b.z.toFixed(0)); }
      if (!(c.a.sg.br || c.a.sg.lv)) { let pk = 0; for (const q of around(b)) pk = Math.max(pk, depth(b, parked(q))); if (pk > 0.08) C.parked++; if (inWall(b) > 0.15) C.house++; }
      const e = was.get(c); if (e && Math.hypot(e[0] - b.x, e[1] - b.z) > 5) C.jump++; was.set(c, [b.x, b.z]); }
  }
  const sp = (r0, r1) => W.randomWalkSpot(p.x, p.z, r0, r1, (x, z, sg) => sg.car && sg.w >= 7 && !sg.br);
  try {
    await sleep(1200);
    for (let k = 0; k < 3; k++) {
      was.clear(); stuck.clear(); if (k) { const q = sp(150, 420); if (q) W.teleport(q.x, q.z, q.yaw); } { const a = W.agentOn(p.x, p.z, true); a.off = a.sg.w / 2 + 1.2; const q = W.agentPoint(a); W.teleport(q.x, q.z); }   // on the pavement: in nobody's way
      for (let i = 0; i < 40; i++) { G.stepSim(6); if (i % 8 === 0) await sleep(20); }
      for (let i = 0; i < 400; i++) { if (U.isOpen()) U.closeAll(); G.stepSim(6); count(); if (i % 10 === 0) await sleep(0); }
      for (const m of F.monsters.slice()) F.removeMonster(m);
    }
    out.push('INFO ' + (C.car / C.frames).toFixed(1) + ' cars on average, ' + (C.sp / C.car).toFixed(1) + ' m/s, standing ' + pc(C.stop, C.car) + ', longest stop ' + longest.toFixed(0) + ' s; deepest ' + C.deep.toFixed(2) + ' m; ' + C.ex.join(' | '));
    ok(C.cars < C.car * 0.002, 'no car stands in another one: ' + pc(C.cars, C.car) + ' of the time'); ok(C.parked < C.car * 0.01, 'none drives through a parked one: ' + pc(C.parked, C.car)); ok(C.house < C.car * 0.01, 'none sticks in a house: ' + pc(C.house, C.car));
    ok(C.car / C.frames > 8 && C.sp / C.car > 3, 'and the traffic flows'); ok(longest < 45, 'nobody waits for ever (' + longest.toFixed(0) + ' s)'); ok(C.jump === 0, 'no car jumps (' + C.jump + ')');

    // parked cars: every pair in reach
    { const { list: Q, leftOut } = W.parkedNear(p.x, p.z, 900); let bad = 0, deep = 0; const ex = [];
      for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { if (Math.abs(Q[i].x - Q[j].x) > 6 || Math.abs(Q[i].z - Q[j].z) > 6) continue; const d = depth(parked(Q[i]), parked(Q[j])); if (d > 0.02) { bad++; deep = Math.max(deep, d); if (ex.length < 4) ex.push(Q[i].x.toFixed(0) + ',' + Q[i].z.toFixed(0) + (Q[i].loose || Q[j].loose ? ' loose' : '')); } }
      ok(Q.length > 40 && !bad, 'no parked car stands in another one: ' + bad + ' pairs of ' + Q.length + ' cars, deepest ' + deep.toFixed(2) + ' m ' + ex.join(' | ') + ' (' + leftOut + ' spots left empty)'); }

    // your own car: a driver who holds the gas and steers badly
    s.owned.car = true; const q0 = sp(0, 200); W.teleport(q0.x, q0.z, q0.yaw); G.stepSim(5); G.setRide('car'); G.stepSim(5);
    const Y = { f: 0, wall: 0, parked: 0, cars: 0, dw: 0, dp: 0, dc: 0, m: 0, lx: p.x, lz: p.z, sw: 0 };
    for (let i = 0; i < 2400; i++) {
      if (U.isOpen()) U.closeAll(); const t = i / 30, r = Math.sin(t * 0.7) + Math.sin(t * 1.9) * 0.8; inp.f = i % 300 < 262 ? 1 : 0; inp.b = inp.f ? 0 : 1; inp.r = r > 0.7 ? 1 : 0; inp.l = r < -0.7 ? 1 : 0;
      G.stepSim(1); if (W.ride().mode !== 'drive') { G.setRide('car'); G.stepSim(3); }
      if (i % 600 === 599) { const q = sp(40, 200); if (q) { W.teleport(q.x, q.z, q.yaw); G.stepSim(2); Y.lx = p.x; Y.lz = p.z; } }
      const b = box(p.x, p.z, W.player.heading, 3.95, 1.74); Y.f++; Y.m += Math.min(3, Math.hypot(p.x - Y.lx, p.z - Y.lz)); Y.lx = p.x; Y.lz = p.z;
      if (!W.carAir() && !W.player.loop) { const w = inWall(b); if (w > 0.2) Y.wall++; Y.dw = Math.max(Y.dw, w); let d = 0; for (const q of around(b)) if (!(q.prop && W.isSmashed(q.prop.key)))   /* a flattened one: you drive over it */ d = Math.max(d, depth(b, parked(q))); if (d > 0.2) Y.parked++; Y.dp = Math.max(Y.dp, d); d = 0; for (const c of W.life.cars) if (Math.abs(c.obj.position.y - p.y) < 1.5) d = Math.max(d, depth(b, moving(c))); if (d > 0.2) Y.cars++; Y.dc = Math.max(Y.dc, d); }
      if (i % 40 === 0) await sleep(0);
    }
    inp.f = inp.b = inp.l = inp.r = 0;
    out.push('INFO you drove ' + Y.m.toFixed(0) + ' m in 80 s; deepest: wall ' + Y.dw.toFixed(2) + ', parked ' + Y.dp.toFixed(2) + ', traffic ' + Y.dc.toFixed(2) + ' m');
    ok(Y.wall < Y.f * 0.01, 'your car stays out of the walls: ' + pc(Y.wall, Y.f)); ok(Y.parked < Y.f * 0.02, 'out of parked cars: ' + pc(Y.parked, Y.f)); ok(Y.cars < Y.f * 0.01, 'and out of the traffic: ' + pc(Y.cars, Y.f)); ok(Y.m > 500, 'and still gets around (' + Y.m.toFixed(0) + ' m)');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__trafficDone = true;
})();
