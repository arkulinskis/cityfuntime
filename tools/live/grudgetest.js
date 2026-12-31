// Eight more bosses you call by smashing things, and what they give you (cft-grudge.js), run inside the game page by tools/live/game_test.py
// (--grudge). A bot fights all eight with the real controls and only what a player sees: the shapes on the ground, the bin that giggles, the
// lamp to stand behind. CFT_ONLY = '"meter"' … '"mayor"' (one fight), a list, or '"rest"' (the presents). Lines: PASS / FAIL count, INFO is shown.
window.__grudgeOut = []; window.__grudgeDone = false;
(async () => {
  const out = window.__grudgeOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, p = W.player.pos, I = W.input, Y = G.payback, Q = G.grudge, T = D.GRUDGE, only = window.CFT_ONLY;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, payback: true }); delete window.CFT_TEST.campaign;
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.xp = G.xpAt(5); U.closeAll();
  const want = q => !only || [].concat(only).includes(q), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let simT = 0; const step = n => { for (let i = 0; i < n; i++) { G.stepSim(1); simT += 1 / 30; } };
  const stop = () => Object.assign(I, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 });
  const go = (dx, dz, run) => { W.cam.yaw = Math.atan2(-dx, -dz); I.f = 1; I.sprint = !!run; }, face = q => { W.cam.yaw = W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); };
  const calm = () => { for (const m of F.monsters.slice()) F.shoo(m); };
  const hitIt = q => { const d = dist(q, p); if (d > 2.2) go(q.x - p.x, q.z - p.z, true); else face(q); if (d < 3.6) G.attack(); };
  function bot() {
    const b = Y.boss, M = G.moves; stop(); if (!b || b.leaving) return; const a = b.act;
    for (const w of M.waves) { const d = dist(p, w); if (d > w.r && d - w.r < w.v * 0.22 && W.player.grounded) { I.jump = true; return; } }
    if (a && a.id === 'sweep') { if (a.t > a.T - 0.18 && !W.player.dodge && M.inside(b.tl[0], p.x, p.z, 0.3)) { I.r = 1; I.sprint = true; W.dodgeNow(); } return; }
    if (a && b.tl.some(q => q.hue === 'jump')) { const q = b.tl[0]; if (M.inside(q, p.x, p.z, 0.3) && (1 - q.k) * (a.id === 'whip' ? 1.25 : 1.35) < 0.2 && W.player.grounded) I.jump = true; return; }
    if (a && a.id === 'bolt') { const l = b.pads.slice().sort((x, y) => dist(x, p) - dist(y, p))[0]; if (l) { const d = dist(l, b) || 1, x = l.x + (l.x - b.x) / d * 1.5, z = l.z + (l.z - b.z) / d * 1.5; if (Math.hypot(x - p.x, z - p.z) > 0.35) go(x - p.x, z - p.z, true); } return; }
    if (a) {
      let best = null, bd = 1e9; const bad = (x, z) => b.tl.some(q => M.inside(q, x, z, 0.7)); if (!bad(p.x, p.z)) return;
      for (let i = 0; i < 24; i++) for (const r of [1.2, 2.4, 3.6, 4.8, 6, 7.4]) { const an = i * Math.PI / 12, x = p.x + Math.cos(an) * r, z = p.z + Math.sin(an) * r; if (r < bd && !bad(x, z) && !W.heightAt(x, z)) { bd = r; best = { x, z }; } }
      if (best) go(best.x - p.x, best.z - p.z, true); return;
    }
    if (b.open > 0) return hitIt(b);
    if (!b.win) return;
    if (b.id === 'bin') { const e = b.bins.find(q => q.me); if (e) hitIt(e); return; }
    if (b.id === 'mayor') { W.cam.yaw = Math.atan2(b.x - p.x, b.z - p.z); return; }
    if (b.id === 'duck') { const an = b.obj.rotation.y, q = { x: b.x - Math.sin(an) * 2.7, z: b.z - Math.cos(an) * 2.7 }, d = dist(q, p); if (d > 0.7) go(q.x - p.x, q.z - p.z, d > 3); if (d < 2.2 && W.player.grounded) I.jump = true; return; }
    hitIt(b);
  }
  async function battle(max) { const t0 = simT, seen = new Set(), hurt0 = s.counters.hurt || 0; let opens = 0, was = 0, wins = 0, w0 = null, hu = hurt0, by = {}; while (simT - t0 < max && Y.boss && !Y.boss.leaving) { bot(); const b = Y.boss; if (b.act) seen.add(b.act.id); if (b.win && b.win !== w0) { wins++; w0 = b.win; } if (b.open > 0 && !was) opens++; was = b.open > 0; if (F.hp() < F.maxHp() * 0.35) F.heal(9999); step(1); if ((s.counters.hurt || 0) > hu) { hu = s.counters.hurt; const q = b.act ? b.act.id : b.win ? 'win' : b.open > 0 ? 'open' : 'rest'; by[q] = (by[q] || 0) + 1; } if (F.dying) by.out = (by.out || 0) + 1; if (Math.floor(simT * 30) % 60 === 0) await sleep(0); } return { secs: Math.round(simT - t0), opens, wins, hurt: (s.counters.hurt || 0) - hurt0, by, seen: [...seen] }; }
  try {
    calm(); await sleep(200); step(30);
    for (const id of Object.keys(T.BOSS)) {
      if (!want(id)) continue; const t = T.BOSS[id], R = Q.test.BOSS[id]; calm(); Y.leave(); Y.test.wait = null; step(5); const c = s.counters, keys = { meter: 'smash_meter', loo: 'smash_potty', watts: 'smash_lamp', duck: 'smash_duckbig', bin: 'smash_bin', vend: 'smash_vend', press: 'smash_hydrant', mayor: 'smash_statue' }, k = keys[id];
      s.clock = 12; c[k] = t.after; step(40); ok(!Y.boss, t.n + ': ' + t.after + ' are fine'); c[k]++; ok(R.count() > t.after, 'one more counts');
      if (R.when) { step(120); ok(!Y.boss && Y.save()[id] === 'due', 'by day he only sends word'); s.clock = 21; }
      for (let i = 0; i < 70 && !Y.boss; i++) { step(30); await sleep(0); }   // 45 s of peace between two of them ok(Y.boss && Y.boss.id === id, 'and there is ' + t.n); if (!Y.boss) { const say = t => out.push('INFO ' + t + ': state ' + G.state() + ', busy ' + G.rt.busy + ', dying ' + F.dying + ', inside ' + !!(G.inside && G.inside.on) + ', cine ' + !!W.cine + ', event ' + (F.event && F.event.id) + ', up ' + (p.y - W.groundAt(p.x, p.z)).toFixed(1) + ', at ' + p.x.toFixed(0) + ' ' + p.z.toFixed(0) + ', wait ' + JSON.stringify(Y.test.wait) + ', boss ' + (Y.boss ? Y.boss.x.toFixed(0) + ' ' + Y.boss.z.toFixed(0) : 'none')); say('no boss'); calm(); const o = W.nearestWalk(p.x, p.z, 60); if (o) W.teleport(o.x, o.z); step(2); Y.start(id); say('started'); step(20); if (!Y.boss) { say('gone'); continue; } }
      const h0 = Y.boss.hp; Y.test.hurt({ word: '' }); ok(Y.boss.hp === h0 || Y.boss.win, 'covered: a hit does nothing');
      const r = await battle(280); out.push('INFO ' + id + ' ' + JSON.stringify(r)); ok(Y.save()[id] === 'done', 'the bot beats ' + t.n + ' by the rules (' + r.secs + ' s, ' + r.opens + ' openings)'); const all = new Set([].concat(...t.SEQ)); if (id === 'watts') all.delete('stomp');   // a short circuit can come before it ok([...all].every(q => r.seen.includes(q)), 'every trick came up ' + [...all].filter(q => !r.seen.includes(q))); ok(r.secs > 20, 'not over in a blink');
      step(330); ok(!Y.boss && !document.querySelector('.cft-err'), 'and leaves'); if (Y.boss) Y.leave();
      const miss = []; for (const g in t.LINES) for (const l of t.LINES[g]) if (!G.cine.clip(t.say || id, l, '') && !G.cine.clip(id, l, '')) miss.push(l.slice(0, 30)); ok(!miss.length, 'every line is recorded ' + miss.slice(0, 3));
      s.clock = 12;
    }
    if (want('rest')) {
      Y.leave(); calm(); for (const id of Object.keys(T.BOSS)) Y.save()[id] = 'done'; Y.test.wait = null; G.debugGod = true; step(10); const sh = U.canvas.parentElement, key = c => { document.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true })); };
      const spot = () => { calm(); const o = W.nearestWalk(p.x + 5, p.z + 5, 60); W.teleport(o.x, o.z); step(5); return o; }, foe = (dx, dz) => { const m = F.spawnMonster(D.CFG && 'cone' || 'cone', p.x + dx, p.z + dz); m.hp = m.mhp = 200; return m; };
      ok(!sh.querySelector('[data-flushhb]').hidden && !sh.querySelector('[data-duckhb]').hidden, 'two new buttons on the bar'); ok(Q.extraOpen() === T.extra, 'the meter: figments stay open longer');
      spot(); const n0 = [foe(3, 0), foe(0, 4), foe(-5, 1)]; step(3); ok(Q.flush() === true, 'the flush runs'); step(70); ok(n0.every(m => m.dead || !F.monsters.includes(m)), 'three small figments are gone'); ok(Q.flush() === false, 'then the cistern fills up');
      spot(); s.clock = 23; const a = foe(2, 0), b = foe(4, 1), c = foe(5, -2); step(3); const hp = b.hp + c.hp; F.hitMonster(a, { dmg: 20, knock: 0, type: 'bonk' }, { x: 1, z: 0 }); ok(b.hp + c.hp < hp, 'at night a hit jumps on (' + hp + ' -> ' + Math.round(b.hp + c.hp) + ')'); s.clock = 12; const h1 = b.hp + c.hp; F.hitMonster(a, { dmg: 20, knock: 0, type: 'bonk' }, { x: 1, z: 0 }); ok(b.hp + c.hp === h1, 'not by day');
      spot(); ok(Q.taxi() && s.equip.ride === 'duck', 'U: on the duck'); step(20); const x0 = { x: p.x, z: p.z }; I.f = 1; step(60); stop(); ok(dist(x0, p) > 8, 'it runs (' + dist(x0, p).toFixed(0) + ' m in 2 s)'); let m = null; for (let q = 0; q < 12 && !m; q++) { spot(); for (let a = 0; a < 6.28 && !m; a += 0.4) { let n = 1; const X = () => p.x - Math.sin(a) * n, Z = () => p.z - Math.cos(a) * n; while (n < 12 && W.clearAt(X(), Z(), 0.8) && !W.carAt(X(), Z(), 0.8)) n++; if (n < 12) continue; n = 5; if (F.spawnMonster && (m = F.spawnMonster('cone', X(), Z()))) { m.hp = m.mhp = 200; W.cam.yaw = a; W.player.speed = 0; } } }   /* an open way ahead, not the wall it ran into */ if (!m) throw new Error('no open street for the duck'); const mh = m.hp; I.f = 1; step(45); stop(); ok(m.dead || m.hp < mh, 'and over a figment'); Q.taxi(); ok(s.equip.ride !== 'duck', 'and off');
      spot(); step(20); ok(Q.test.crew.length === T.crew.n, 'three raccoons come along'); W.player.pos.x += 0; foe(6, 0).hp = 5000; const r0 = s.counters.raccoons || 0; Q.test.steal(); for (let i = 0; i < 8 && (s.counters.raccoons || 0) === r0; i++) step(30); ok((s.counters.raccoons || 0) > r0, 'one steals a figment’s coins'); ok(Q.test.crew.every(q => dist(q, p) < 25), 'and they stay near you');
      spot(); const v = { k: 'vend', key: 'tst', x: p.x + 1, z: p.z }; s.fun.hp = 5; ok(Q.refill(v) === true && F.hp() > F.maxHp() * 0.9, 'a vending machine fills you up'); s.fun.hp = 5; Q.refill(v); ok(F.hp() < 20, 'once in a while');
      const hy = W.nearestKind(p.x, p.z, 400, 'hydrant'); if (hy) { W.teleport(hy.x + 3, hy.z); step(3); F.smashProp(hy, 99, { x: 1, z: 0 }, false); step(150); Q.test.look(); step(15); ok(!!Q.test.spout, 'a broken hydrant spouts'); if (Q.test.spout) { p.x = Q.test.spout.x; p.z = Q.test.spout.z; p.y = W.standAt(p.x, p.z); W.player.grounded = true; let top = 0; for (let i = 0; i < 60; i++) { step(1); top = Math.max(top, p.y - W.heightAt(p.x, p.z)); } ok(top > 6, 'and throws you ' + top.toFixed(1) + ' m up'); } } else out.push('INFO no hydrant near');
      let st = null; for (let i = 0; i < 60 && !st; i++) { const w = W.randomWalkSpot(p.x, p.z, 10, 400); st = w && W.statuesNear(w.x, w.z, 60).find(q => { const n = W.nearestWalk(q.x + 3, q.z, 30); return n && Math.hypot(n.x - q.x, n.z - q.z) < 7; }); } if (st) { calm(); const o = W.nearestWalk(st.x + 3, st.z, 30); W.teleport(o.x, o.z); step(5); const f = foe(4, 0), fh = f.hp = f.mhp = 5000; Q.test.look(); step(25); ok(Q.test.guards.length >= 1, 'a statue steps down'); step(240); ok(f.dead || f.hp < fh, 'and hits it (' + Math.round(f.hp) + ')'); step(30 * 24); ok(!Q.test.guards.length, 'and goes back'); } else out.push('INFO no statue near');
      ok(!G.parts.broken.length, 'nothing broke ' + G.parts.broken.map(x => x.part + ' ' + x.err)); calm();
    }
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  stop(); G.debugGod = false; window.__grudgeDone = true;
})();
