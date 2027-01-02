// Ten more bosses you call by wrecking things, and what they give you (cft-rubble.js), run inside the game page by tools/live/game_test.py
// (--rubble). A bot fights all ten with the real controls: dodges the shapes, then does the one thing that opens each of them.
// CFT_ONLY = '"belle"' … '"ogre"' (one fight), a list, or '"rest"' (the presents). Lines: PASS / FAIL count, INFO is shown.
window.__rubbleOut = []; window.__rubbleDone = false;
(async () => {
  const out = window.__rubbleOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, p = W.player.pos, I = W.input, Y = G.payback, Q = G.rubble, T = D.RUBBLE, only = window.CFT_ONLY;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, payback: true }); delete window.CFT_TEST.campaign;
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.xp = G.xpAt(5); U.closeAll();
  const want = q => !only || [].concat(only).includes(q), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let simT = 0; const step = n => { for (let i = 0; i < n; i++) { G.stepSim(1); simT += 1 / 30; } };
  const stop = () => Object.assign(I, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 });
  const go = (dx, dz, run) => { W.cam.yaw = Math.atan2(-dx, -dz); I.f = 1; I.sprint = !!run; }, face = q => { W.cam.yaw = W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); };
  const calm = () => { for (const m of F.monsters.slice()) F.shoo(m); };
  const hitIt = (q, walk) => { const d = dist(q, p); if (d > 2.2) go(q.x - p.x, q.z - p.z, !walk); else face(q); if (d < 3.4) G.attack(); }, to = (q, near) => { if (dist(q, p) > (near || 0.5)) go(q.x - p.x, q.z - p.z, dist(q, p) > 2.5); };
  const OPEN = {
    chair: b => { const q = b.padsAt[b.padI()]; if (q) to(q, 0.4); }, post: b => to(b.fetch || b, b.fetch ? 0.5 : 1.8), judge: b => hitIt(b, true), ogre: b => { const q = b.tokens.filter(e => !e.got).sort((x, y) => dist(x, p) - dist(y, p))[0]; if (q) to(q, 0.3); },
    spoke: b => { face(b); if (dist(b, p) < 3.2) G.attack(); },
    editor: b => { const y = b.obj.rotation.y, d = dist(b, p) || 1, f = ((p.x - b.x) * -Math.sin(y) + (p.z - b.z) * -Math.cos(y)) / d; if (f < -0.1) return hitIt(b); const a = Math.atan2(p.z - b.z, p.x - b.x), s0 = b.side || (b.side = 1), a2 = a + 0.7 * s0; go(b.x + Math.cos(a2) * 2.3 - p.x, b.z + Math.sin(a2) * 2.3 - p.z, true); if (W.player.speed < 1 && simT > (b.turnT || 0)) { b.turnT = simT + 1.5; b.side = -s0; } },
    couch: b => to({ x: b.x + (b.tv.x - b.x) * 0.5, z: b.z + (b.tv.z - b.z) * 0.5 }, 0.3),
    belle: b => { const q = b.tg[0]; if (q) { face(q); if (dist(q, p) < 3.4) G.attack(); } },
  };
  function bot() {
    const b = Y.boss, M = G.moves; stop(); if (!b || b.leaving) return; const a = b.act;
    for (const w of M.waves) { const d = dist(p, w); if (d > w.r && d - w.r < w.v * 0.22 && W.player.grounded) { I.jump = true; return; } }
    if (a && a.id === 'sweep') { if (a.t > a.T - 0.18 && !W.player.dodge && M.inside(b.tl[0], p.x, p.z, 0.3)) { I.r = 1; I.sprint = true; W.dodgeNow(); } return; }
    if (a && b.tl.some(q => q.hue === 'still')) return;
    if (a && b.tl.some(q => q.hue === 'jump')) { const q = b.tl[0]; if (M.inside(q, p.x, p.z, 0.3) && (1 - q.k) * 1.3 < 0.2 && W.player.grounded) I.jump = true; return; }
    if (a && a.id === 'fence') { const q = b.tl[0]; if (q && M.inside(q, p.x, p.z, 0.8)) { const d = dist(p, q) || 1; go((p.x - q.x) / d || 1, (p.z - q.z) / d, true); } return; }
    if (a) {
      let best = null, bd = 1e9; const bad = (x, z) => b.tl.some(q => M.inside(q, x, z, 0.7)); if (!bad(p.x, p.z)) return;
      for (let i = 0; i < 24; i++) for (const r of [1.2, 2.4, 3.6, 4.8, 6, 7.4]) { const an = i * Math.PI / 12, x = p.x + Math.cos(an) * r, z = p.z + Math.sin(an) * r; if (r < bd && !bad(x, z) && !W.heightAt(x, z)) { bd = r; best = { x, z }; } }
      if (best) go(best.x - p.x, best.z - p.z, true); return;
    }
    if (b.open > 0) return hitIt(b);
    if (!b.win) return;
    if (OPEN[b.id]) return OPEN[b.id](b);
    const q = b.tg.slice().sort((x, y) => dist(x, p) - dist(y, p))[0]; if (q) hitIt(q);
  }
  async function battle(max) { const t0 = simT, seen = new Set(), hurt0 = s.counters.hurt || 0; let opens = 0, was = 0, wins = 0, w0 = null, hu = hurt0, by = {}; const mv = { lo: 9, hi: -9, head: 0, blink: 0, poses: new Set() }; while (simT - t0 < max && !G.parts.broken.length && Y.boss && !Y.boss.leaving) { bot(); const b = Y.boss; if (b.act) seen.add(b.act.id); { const u = b.obj.userData; if (u.play) { const x = u.arms[1].rotation.x; mv.lo = Math.min(mv.lo, x); mv.hi = Math.max(mv.hi, x); mv.head = Math.max(mv.head, Math.abs(u.head.rotation.x)); if (u.head.userData.lids.visible) mv.blink++; if (u.play.pose) mv.poses.add(u.play.pose); } } if (b.win && b.win !== w0) { wins++; w0 = b.win; } if (b.open > 0 && !was) opens++; was = b.open > 0; if (F.hp() < F.maxHp() * 0.35) F.heal(9999); step(1); if ((s.counters.hurt || 0) > hu) { hu = s.counters.hurt; const q = b.act ? b.act.id : b.win ? 'win' : b.open > 0 ? 'open' : 'rest'; by[q] = (by[q] || 0) + 1; } if (F.dying) by.out = (by.out || 0) + 1; if (Math.floor(simT * 30) % 60 === 0) await sleep(0); } return { secs: Math.round(simT - t0), opens, wins, hurt: (s.counters.hurt || 0) - hurt0, by, seen: [...seen], arm: [+mv.lo.toFixed(1), +mv.hi.toFixed(1)], blink: mv.blink, poses: [...mv.poses] }; }
  try {
    calm(); await sleep(200); step(30);
    for (const id of Object.keys(T.BOSS)) {
      if (!want(id)) continue; const t = T.BOSS[id], R = Q.test.BOSS[id]; calm(); Y.leave(); Y.test.wait = null; step(5); const c = s.counters;
      s.clock = 12; c['rb_' + id] = t.after; step(40); ok(!Y.boss, t.n + ': ' + t.after + ' are fine'); c['rb_' + id]++; ok(R.count() > t.after, 'one more counts');
      for (let i = 0; i < 70 && !Y.boss; i++) { step(30); await sleep(0); }   // 45 s of peace between two of them
      if (!Y.boss) { calm(); const o = W.nearestWalk(p.x, p.z, 60); if (o) W.teleport(o.x, o.z); step(2); Y.start(id); step(20); }
      ok(Y.boss && Y.boss.id === id, 'and there is ' + t.n); if (!Y.boss) continue;
      const h0 = Y.boss.hp; Y.test.hurt({ word: '' }); ok(Y.boss.hp === h0 || Y.boss.win, 'covered: a hit does nothing');
      const r = await battle(280); out.push('INFO ' + id + ' ' + JSON.stringify(r)); ok(Y.save()[id] === 'done', 'the bot beats ' + t.n + ' by the rules (' + r.secs + ' s, ' + r.opens + ' of ' + r.wins + ' openings)'); const all = new Set([].concat(...t.SEQ));
      ok([...all].every(q => r.seen.includes(q)), 'every trick came up ' + [...all].filter(q => !r.seen.includes(q))); ok(r.secs > 20, 'not over in a blink'); ok(r.arm[1] - r.arm[0] > 1.5 && r.blink > 5 && r.poses.length >= 3, 'arms, lids and ' + r.poses.length + ' kinds of pose move');
      step(330); ok(!Y.boss && !document.querySelector('.cft-err'), 'and leaves'); if (Y.boss) Y.leave();
      const miss = []; for (const g in t.LINES) for (const l of t.LINES[g]) if (!G.cine.clip(id, l, '')) miss.push(l.slice(0, 30)); ok(!miss.length, 'every line is recorded ' + miss.slice(0, 3));
    }
    if (want('rest')) {
      Y.leave(); calm(); const save = Y.save(), give = (...l) => { for (const id of Object.keys(T.BOSS)) save[id] = l.includes(id) ? 'done' : undefined; }; give(); Y.test.wait = null; G.debugGod = true; step(10); const c = s.counters;
      const spot = () => { calm(); const o = W.nearestWalk(p.x + 5, p.z + 5, 60); W.teleport(o.x, o.z); step(5); }, foe = (dx, dz, hp) => { const m = F.spawnMonster('cone', p.x + dx, p.z + dz); m.hp = m.mhp = hp || 2000; return m; }, gone = m => m.dead || !F.monsters.includes(m), bonk = (m, d) => F.hitMonster(m, { dmg: d || 20, knock: 0, type: 'bonk' }, { x: 1, z: 0 });
      // what counts: every kind of thing is called what the city calls it
      const kinds = [...new Set([].concat(...Object.values(T.BOSS).map(t => t.OF)))]; for (const k of kinds.filter(k => k !== 'house')) { const id = Object.keys(T.BOSS).find(i => T.BOSS[i].OF.includes(k)), n = c['rb_' + id] || 0; W.onSmash({ k, x: p.x, z: p.z }); if ((c['rb_' + id] || 0) !== n + 1) ok(false, k + ' does not count'); } 
      const pr = W.nearestKind(p.x, p.z, 400, 'aframe'); if (pr) { W.teleport(pr.x + 3, pr.z); step(3); const n = c.rb_chair || 0; F.smashProp(pr, 99, { x: 1, z: 0 }, false); ok((c.rb_chair || 0) === n + 1, 'a real sandwich board counts'); } for (const k in c) if (/^rb_/.test(k)) c[k] = 0;
      spot(); give('chair'); Q.test.hits0(); let a = foe(2, 0), b = foe(4, 1); step(2); const h = b.hp; for (let i = 0; i < 3; i++) bonk(a); ok(b.hp === h, 'three hits: nothing'); bonk(a); ok(b.hp < h, 'the fourth hits the one next to it');
      spot(); give('judge'); a = foe(2, 0, 100); bonk(a, 1); ok(!gone(a), 'healthy: stays'); a.hp = 24; bonk(a, 1); step(2); ok(gone(a), 'nearly beaten: case closed');
      spot(); give('friar'); a = foe(2, 0); bonk(a, 1); const ha = a.hp; step(30 * 5); ok(a.hp < ha - a.mhp * 0.08, 'hot sauce burns on (' + Math.round(ha) + ' -> ' + Math.round(a.hp) + ')'); ok(!Q.test.burns.size, 'and goes out');
      spot(); give('spoke'); F.boost = 0; W.onSmash({ k: 'bin', x: p.x, z: p.z }); ok(F.boost > 3 && F.boostMul >= 1.3, 'smashing makes you fast'); F.boost = 0;
      { const back = s.equip.back, pl = { grounded: false, vy: 0, pos: { x: p.x, y: p.y + 30, z: p.z } }, X = G.wild, hold = { hold: true };   // his other present: climbing and flying never tire you
        const fly = secs => { let up = 0; for (let t = 0; t < secs; t += 0.1) { pl.vy = 0; W.flyHook(0.1, pl, hold, 25, true); if (pl.vy > 0) up++; } return up / (secs * 10); };
        const wear = on => { X.stam = 100; X.tired = false; give(...(on ? ['spoke'] : [])); s.equip.back = 'jetpack'; const jet = fly(30), fuel = G.chaos.fuel(); s.equip.back = null; for (let i = 0; i < 600; i++) for (const k of ['climb', 'hang', 'glide']) if (W.stam.can(k)) W.stam.use(k, 0.1); const jump = W.stam.can('climbjump') && W.stam.use('climbjump'); return { jet, fuel, stam: X.stam, tired: X.tired, jump }; };
        const a = wear(false), b = wear(true); ok(a.tired && a.stam === 0 && !a.jump && a.fuel === 0 && a.jet < 0.5, 'without him you get tired and the jetpack runs dry: ' + JSON.stringify(a)); ok(!b.tired && b.stam === 100 && b.jump && b.fuel > 0.9 && b.jet > 0.95, 'with his present you climb and fly as long as you like: ' + JSON.stringify(b));
        W.stam.use('airaim', 1); ok(X.stam < 100, 'aiming in slow motion still costs'); X.stam = 100; X.tired = false; s.equip.back = back; }
      give('editor'); ok(Q.coins() === 2, 'double coins'); give('couch'); ok(Math.abs(Q.cushion() - 0.8) < 0.01, 'hits hurt a fifth less'); give(); ok(Q.coins() === 1 && Q.cushion() === 1, 'neither without them');
      G.debugGod = false; spot(); give('ogre'); Q.test.life0(); const was = F.hp(); s.fun.hp = 1; W.player.inv = 0; for (let i = 0; i < 40 && F.hp() === 1; i++) { F.hurt(50, { x: p.x + 1, z: p.z }); step(5); } ok(!F.dying && F.hp() > F.maxHp() * 0.3, 'one more life (' + F.hp() + ' of ' + F.maxHp() + ')'); ok(Q.life() === false, 'but not twice'); G.debugGod = true; F.heal(was);
      spot(); give('post'); s.fun.hp = 5; Q.test.parcelNow(); step(45); const e = Q.test.parcel; ok(!!e, 'a parcel comes down'); if (e) { p.x = e.x; p.z = e.z; step(4); ok(!Q.test.parcel && F.hp() > F.maxHp() * 0.4, 'and fills you up'); }
      spot(); give('duke'); a = foe(6, 0); W.onDodge('late'); ok(Q.test.cones.length === 1, 'a dodge leaves a cone'); const k = Q.test.cones[0]; if (k) { a.x = k.x; a.z = k.z; const h2 = a.hp; step(8); ok(a.hp < h2 && a.stun > 0, 'and it trips a figment'); }
      spot(); give('belle'); a = foe(5, 0, 300); Q.onWreck({ cx: p.x, cz: p.z, area: 100 }); await sleep(900); step(2); ok(gone(a), 'a falling house takes them along');
      give(); ok(!G.parts.broken.length, 'nothing broke ' + G.parts.broken.map(x => x.part + ' ' + x.err)); calm();
    }
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  stop(); G.debugGod = false; window.__rubbleDone = true;
})();
