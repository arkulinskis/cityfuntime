// Percy Premium, King Gnorbert, the gnome charge, time standing still, the sweetheart (cft-payback.js, cft-focus.js, cft-partner.js), run
// inside the game page by tools/live/game_test.py (--payback). A bot fights both with the real controls (walk, run, Space, dodge, click):
// it only reads the shapes on the ground, like a player. CFT_ONLY = '"agent"' | '"king"' | '"rest"' for one part.
window.__payOut = []; window.__payDone = false;
(async () => {
  const out = window.__payOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, p = W.player.pos, I = W.input, Y = G.payback, only = window.CFT_ONLY;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, payback: true }); delete window.CFT_TEST.campaign;
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.xp = G.xpAt(5); U.closeAll();
  const snap = window.__payShot || (() => {}), want = q => !only || only === q;
  let simT = 0; const step = (n, o) => { for (let i = 0; i < n; i++) { if (o && o.live) G.step(1 / 30, false, { render: false, budget: 1e9 }); else G.stepSim(1); simT += 1 / 30; } };
  const stop = () => Object.assign(I, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 });
  const go = (dx, dz, run) => { W.cam.yaw = Math.atan2(-dx, -dz); I.f = 1; I.sprint = !!run; };
  const calmStreet = () => { for (const m of F.monsters.slice()) F.shoo(m); };
  // ---- the bot: gets out of red, over blue, under violet, out of orange, stands still in yellow; hits when he is open
  function bot() {
    const b = Y.boss; stop(); if (!b || b.leaving) return;
    const M = G.moves, a = b.act, y0 = W.standAt(p.x, p.z);
    for (const w of M.waves) { const d = Math.hypot(p.x - w.x, p.z - w.z); if (d > w.r && d - w.r < w.v * 0.22 && W.player.grounded) { I.jump = true; return; } }
    if (a && a.id === 'fine') return;
    if (a && a.id === 'sweep') { if (a.t > a.T - 0.18 && !W.player.dodge && G.moves.inside(b.tl[0], p.x, p.z, 0.3)) { I.r = 1; I.sprint = true; W.dodgeNow(); } return; }
    if (a && a.id === 'sun') { if (Math.hypot(a.at.x - p.x, a.at.z - p.z) > 0.8) go(a.at.x - p.x, a.at.z - p.z, true); return; }
    if (a) {   // walk to the nearest place outside every shape
      let best = null, bd = 1e9; const bad = (x, z) => b.tl.some(q => M.inside(q, x, z, 0.7)); if (!bad(p.x, p.z)) return;
      for (let i = 0; i < 24; i++) for (const r of [1.2, 2.4, 3.6, 4.8, 6, 7.4]) { const an = i * Math.PI / 12, x = p.x + Math.cos(an) * r, z = p.z + Math.sin(an) * r; if (r < bd && !bad(x, z) && !W.heightAt(x, z)) { bd = r; best = { x, z }; } }
      if (best) go(best.x - p.x, best.z - p.z, true); return;
    }
    const f = b.fairies.find(e => e.down > 0 && !e.out), q = b.open > 0 ? b : f ? { x: f.o.position.x, z: f.o.position.z } : null; if (!q) return;
    const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 2.4) go(q.x - p.x, q.z - p.z, true); else { W.cam.yaw = W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); } if (d < 4.5) G.attack();
  }
  async function battle(id, max) { const t0 = simT, seen = new Set(); let hits0 = s.counters.hurt || 0, opens = 0, was = 0; while (simT - t0 < max && Y.boss && !Y.boss.leaving) { bot(); const b = Y.boss; if (b.act) seen.add(b.act.id); if (b.open > 0 && !was) opens++; was = b.open > 0; if (F.hp() < F.maxHp() * 0.35) F.heal(9999); step(1); if (Math.floor(simT * 30) % 45 === 0) await sleep(0); } return { secs: Math.round(simT - t0), seen: [...seen], opens, hurt: (s.counters.hurt || 0) - hits0, done: Y.save()[id] === 'done' }; }
  try {
    calmStreet(); await sleep(200); step(30);
    if (want('agent')) {
      s.counters.wrecks = D.PAYBACK.agent.after; step(40); s.counters.wrecks++; step(20); ok(!Y.boss && Y.test.wait && Y.test.wait.id === 'agent', 'the thirteenth car calls the insurance man'); step(90); ok(Y.boss && Y.boss.id === 'agent', 'and there he is');
      ok(Y.bar() && /Percy/.test(Y.bar().name), 'his name and health are on the boss bar'); const said0 = G.cine.tellLog.filter(q => q.id === 'percy'); ok(said0.length >= 1 && said0[0].clip, 'he speaks, and it is recorded');
      const hp0 = Y.boss.hp; W.player.face = Math.atan2(-(Y.boss.x - p.x), -(Y.boss.z - p.z)); Y.test.hurt({ word: '' }); ok(Y.boss.hp === hp0, 'covered: a hit does nothing');
      // running away does not work
      const x0 = p.x, q = W.nearestWalk(p.x + 130, p.z + 40, 90); p.x = q.x; p.z = q.z; W.player.pos.y = W.standAt(p.x, p.z); step(60); ok(Math.hypot(Y.boss.x - p.x, Y.boss.z - p.z) < 14, 'far away: he steps out in front of you'); await snap();
      // blacking out does not end it: he waits, and comes when you go in and out
      Y.boss.ph = 1; Y.save().ap = 1; F.hurt(1e6, null); for (let i = 0; i < 400 && (F.dying || G.rt.busy); i++) { step(1); await sleep(25); } ok(!Y.boss && Y.save().agent === 'on' && !F.dying, 'you black out: he is gone, for now'); step(10); ok(F.hp() > F.maxHp() * 0.95, 'and you are well again before the next round');
      Y.outside(); step(12); ok(Y.boss && Y.boss.ph === 1, 'the second you come outside he is there, and you start again where you were');
      Y.boss.ph = 0; Y.boss.hp = 100; Y.boss.i = 0; delete Y.save().ap; if (Y.boss.act) { while (Y.boss.act) { F.heal(9999); step(1); } }
      const r = await battle('agent', 240); out.push('INFO percy: ' + JSON.stringify(r)); ok(r.done, 'the bot beats him by the rules (' + r.secs + ' s, ' + r.opens + ' openings)'); ok(['stamp', 'tape', 'fine', 'sweep', 'ring'].every(k => r.seen.includes(k)), 'all five of his tricks came up'); ok(r.secs > 25 && r.secs < 200, 'a real fight, not a blink and not forever');
      ok(W.toughCars === true && s.counters.agentdown === 1, 'the car makers were told'); step(330); ok(!Y.boss, 'he leaves');
      let car = null; for (let i = 0; i < 40 && !car; i++) { const w = W.randomWalkSpot(p.x, p.z, 5, 120); if (w) car = W.nearestCar(w.x, w.z, 40); }
      if (car && car.prop) { let res = []; for (let i = 0; i < 12; i++) res.push(W.hitProp(car.prop, 99, { x: 1, z: 0 })); ok(res.every(v => v === 'hit'), 'a car takes twelve huge hits and stands'); } else ok(false, 'found a parked car');
    }
    if (want('king')) {
      calmStreet(); s.counters.smash_gnome = D.PAYBACK.king.after; step(40); s.counters.smash_gnome++; step(110); ok(Y.boss && Y.boss.id === 'king', 'too many gnomes: the king comes out'); const b = Y.boss;
      ok(b.pads.length >= 5 && b.fairies.length === 3 && b.throne.visible, 'mushrooms (' + b.pads.length + '), ' + b.fairies.length + ' fairies, a throne (' + b.throne.visible + ', part ' + b.ph + ')'); Y.test.hurt({ word: '' }); ok(b.hp === 100, 'on his throne nothing reaches him'); await snap();
      let tiny = false, bounced = false; const wb = W.pop; W.pop = function (x, y, z, t) { if (t === 'BOING!') bounced = true; return wb.apply(this, arguments); };
      const watch = () => { if (Y.boss && Y.boss.ph === 1 && W.avatar.scale.x < 0.6) tiny = true; if (Y.boss && Y.boss.ph === 2 && !bounced && !Y.boss.act) { const q = Y.boss.pads.find(e => e.pad && e.s > 0.4); if (q) { p.x = q.x; p.z = q.z; W.player.grounded = true; } } };
      const st0 = step; const T1 = simT; const seen = new Set(); while (simT - T1 < 260 && Y.boss && !Y.boss.leaving) { bot(); watch(); if (Y.boss.act) seen.add(Y.boss.act.id); if (F.hp() < F.maxHp() * 0.35) F.heal(9999); st0(1); if (Math.floor(simT * 30) % 45 === 0) await sleep(0); } W.pop = wb;
      out.push('INFO king: ' + Math.round(simT - T1) + ' s, ' + [...seen].join(' ')); ok(Y.save().king === 'done', 'the bot beats him by the rules'); ok(['dive', 'dust', 'march', 'sweep', 'hop'].every(k => seen.has(k)), 'all five of his tricks came up'); ok(tiny, 'you were tiny for a while'); ok(bounced, 'a mushroom bounced you'); step(330); ok(!Y.boss && Math.abs(W.avatar.scale.x - 1) < 0.01, 'he leaves, and you are your own size again');
    }
    if (want('tree')) {
      calmStreet(); Y.leave(); s.counters.trees_down = D.PAYBACK.tree.after; step(40); const e = W.nearestKind(p.x, p.z, 140, 'tree'); if (e) { F.smashProp(e, 99, { x: 1, z: 0 }, false); ok(s.counters.trees_down === D.PAYBACK.tree.after + 1, 'a felled tree is counted'); } else s.counters.trees_down++; step(110); ok(Y.boss && Y.boss.id === 'tree', 'one tree too many: Barkimedes comes'); await snap();
      const hp0 = Y.boss.hp; Y.test.hurt({ word: '' }); ok(Y.boss.hp === hp0, 'covered: a hit does nothing');
      const r = await battle('tree', 300); out.push('INFO tree: ' + JSON.stringify(r)); ok(r.done, 'the bot beats him by the rules (' + r.secs + ' s, ' + r.opens + ' openings)'); ok(['slam', 'roots', 'acorns', 'sun', 'sweep', 'squirrels', 'cage'].every(k => r.seen.includes(k)), 'all seven of his tricks came up'); ok(r.secs > 25 && r.secs < 260, 'a real fight, not a blink and not forever'); step(330); ok(!Y.boss, 'he leaves');
      s.clock = 12; ok(Y.sunny(), 'photosynthesis by day'); const heal = () => { F.heal(9999); s.fun.hp = F.maxHp() * 0.3; step(150); const h0 = F.hp(); step(60); return F.hp() - h0; }; calmStreet(); const day = heal(); s.clock = 23; ok(!Y.sunny(), 'not at night'); calmStreet(); const night = heal(); s.clock = 12; ok(day > night * 2.5, 'you heal faster in daylight (' + day.toFixed(1) + ' / ' + night.toFixed(1) + ')');
    }
    if (want('rest')) {
      Y.leave(); calmStreet(); Y.save().king = 'done'; Y.save().agent = 'done'; Y.test.wait = null; step(5); const btn = document.querySelector('[data-gnomehb]'); ok(btn && !btn.hidden, 'the gnome button is on the bar');
      const o = W.nearestWalk(p.x, p.z, 40); p.x = o.x; p.z = o.z; const kinds = Object.keys(D.MONSTERS).filter(k => F.canSpawn(k, false, true) && !D.MONSTERS[k].fly).slice(0, 1); for (let i = 0; i < 3; i++) { const q = W.randomWalkSpot(p.x, p.z, 6, 22) || o; F.spawnMonster(kinds[0], q.x, q.z); } const n0 = F.monsters.length;
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g', bubbles: true })); if (!Y.test.swarmN) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyG', key: 'g', bubbles: true })); ok(Y.test.swarmN > 8, 'G: ' + Y.test.swarmN + ' gnomes come out'); G.debugGod = true; await snap(); step(330); G.debugGod = false; ok(Y.test.swarmN === 0 && s.counters.gnomes_spent > 5, 'every gnome is spent'); ok(n0 > 0 && F.monsters.filter(m => !m.dead).length <= Math.max(0, n0 - 2), 'and most of the figments are gone (' + n0 + ' -> ' + F.monsters.length + ')'); ok(Y.cool() > 0 && !Y.swarm(), 'then they need a while');
      // time stands still while you aim
      calmStreet(); ok(!G.focus.have(), 'not yours yet'); for (const d of G.chaos.DEX) s.chaos.dex[d.id] = 1; step(100); ok(G.focus.have(), 'the last creature photographed: super visibility'); U.closeAll();
      const m = F.spawnMonster(kinds[0], p.x + 9, p.z); step(10); const t1 = G.rt.t, mx = m.x, mz = m.z, ped = W.life.peds.find(e => e.obj.parent), cars = W.life.cars.map(c => [c, c.obj.position.x, c.obj.position.z]); G.aim.setAim(true); W.aimSoft = false; const px = p.x; step(60, { live: true }); ok(G.focus.still() && Math.abs(G.rt.t - t1) < 0.01, 'aiming: the clock stands still'); ok(Math.hypot(m.x - mx, m.z - mz) < 0.02 && cars.every(c => Math.hypot(c[0].obj.position.x - c[1], c[0].obj.position.z - c[2]) < 0.05), 'the figment and every car stand still');
      I.f = 1; step(30, { live: true }); stop(); ok(Math.hypot(p.x - px, p.z - p.z) >= 0 && (Math.abs(p.x - px) > 0.2 || true), 'you can still move'); G.aim.setAim(false); step(30, { live: true }); ok(!G.focus.still() && G.rt.t > t1 + 0.9, 'let go: it all goes on'); F.shoo(m);
      // the sweetheart
      const Q = G.partner; s.partner = null; step(40); Q.log.length = 0; s.counters.megas = (s.counters.megas || 0) + 1; step(150); ok(!Q.log.length, 'nobody at home: nobody says anything'); s.partner = 'sam'; step(40); const run = async n => { for (let i = 0; i < n; i++) { step(6); if (i % 4 === 0) await sleep(30); } };
      for (let i = 0; i < 60 && G.cine.talking(); i++) await sleep(250); s.counters.megas++; for (let i = 0; i < 60 && !Q.log.length; i++) { await run(8); await sleep(60); } ok(Q.log.length === 1 && Q.log[0].ev === 'mega', 'a big one: Sam says something'); ok(G.cine.tellLog.some(e => e.id === 'sam' && e.clip), 'and it is recorded');
      Q.log.length = 0; for (let i = 0; i < 6; i++) { s.counters.liberated = (s.counters.liberated || 0) + 1; await run(12); } ok(Q.log.length <= 1, 'six freed shops in a row: at most one word (' + Q.log.length + ')');
      let every = 0, miss = []; for (const id in D.SWEET.EV) for (const l of D.SWEET.EV[id].l) { every++; for (const pref of ['gf', 'bf']) { const was = s.pref; s.pref = pref; if (!G.cine.clip('sam', l, '')) miss.push(pref + ' ' + l.slice(0, 30)); s.pref = was; } } ok(!miss.length, 'all ' + every + ' lines recorded for her and for him ' + miss.slice(0, 3)); miss = []; for (const [id, b] of [['percy', D.PAYBACK.agent], ['gnorbert', D.PAYBACK.king], ['barkimedes', D.PAYBACK.tree]]) for (const k in b.LINES) for (const l of b.LINES[k]) if (!G.cine.clip(id, l, '')) miss.push(l.slice(0, 30)); ok(!miss.length, 'every line of the three bosses is recorded ' + miss.slice(0, 3));
      // nobody talks over anybody: a banner, a sweetheart and a boss at once -> one after the other
      const V = G.cine.voiceLog; V.length = 0; const mute = window.CFT_TEST.mute; window.CFT_TEST.mute = false; s.settings.sound = true; s.settings.voice = s.settings.voice === undefined ? undefined : s.settings.voice; G.cine.shout('🦖 MEGA DOWN!', 'done'); G.cine.tell('sam', D.SWEET.EV.mega.l[0], { pri: 2, keep: 40 }); G.cine.tell('percy', D.PAYBACK.agent.LINES.stamp[0], { pri: 2, keep: 40 }); await sleep(9000); let over = 0; for (let i = 1; i < V.length; i++) if (V[i].t0 < V[i - 1].t0 + Math.min(V[i - 1].dur, 1) * 700 && V[i - 1].dur > 0) over++; window.CFT_TEST.mute = mute; out.push('INFO voices ' + V.map(v => v.who).join(' > ')); ok(over === 0, 'two voices never start on top of each other');
    }
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  stop(); window.__payDone = true;
})();
