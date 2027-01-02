// What missions talk about, seen: what you carry, hand over, eat, push and put down (2026-12-30), run inside the game page by tools/live/game_test.py (--doing). Lines: PASS / FAIL count, INFO is only shown.
window.__doingOut = []; window.__doingDone = false;
(async () => {
  const out = window.__doingOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), G = window.__cft, U = G.ui, W = G.W, s = G.save, p = W.player.pos, X = G.doing, sleep = ms => new Promise(r => setTimeout(r, ms));
  const T = window.CFT_TEST = { norender: true, calm: true, outposts: false, acts: true }; U.closeAll(); G.debugGod = true;
  const step = n => { for (let i = 0; i < n; i++) G.step(1 / 30, false, { render: false, budget: 1e9 }); };
  const start = (id, st) => { for (const k of G.activeMissions()) delete s.m[k]; if (!s.m[id]) s.m[id] = { s: 'open', st: 0 }; Object.assign(s.m[id], { s: 'active', st, tg: null, p: 0 }); for (const k of ['b', 'vis', 'items', 'left', 'end']) delete s.m[id][k]; s.track = id; G.beginStep(id); };
  const until = async (f, secs) => { for (let i = 0; i < secs * 30 && !f(); i++) { step(1); if (i % 3 === 0) await sleep(4); } return !!f(); };
  const away = t => { for (let r = 22; r < 36; r += 2) for (let a = 0; a < 6.3; a += 0.5) { const q = W.nearestWalk(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 8); if (q && Math.hypot(q.x - t.x, q.z - t.z) > 18) return q; } return t; };   // you come walking
  try {
    ok(!!X, 'the part is there'); step(30); s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
    ok(!G.parts.broken.some(b => b.part === 'doing'), 'and ticks ' + JSON.stringify(G.parts.broken).slice(0, 200)); T.calm = false; T.payback = false;
    // flyers: carried in your arm, a mailbox at the address, the flyer goes in, only then the next address counts
    const fl = G.D.MISSIONS.find(m => m.steps.some(q => q.item === 'flyers')); if (fl) {
      const i = fl.steps.findIndex(q => q.item === 'flyers'); start(fl.id, i); step(5); ok(X.state().carry === 'flyers', 'flyers under your arm (' + X.state().carry + ')');
      const t = G.xz(s.m[fl.id].tg), w = away(t); W.teleport(w.x, w.z); step(20); ok(X.state().stage.includes('mail'), 'a mailbox waits at the address ' + JSON.stringify(X.state().stage));
      const p0 = s.m[fl.id].p || 0; W.teleport(t.x, t.z); const began = await until(() => X.now && X.now.block, 3); ok(began, 'you stand at the mailbox: it is acted out'); step(20); ok((s.m[fl.id].p || 0) - p0 <= 1, 'nothing else counts meanwhile'); ok(!!W.cine, 'the camera steps to the side'); await until(() => !X.now, 6); ok(!X.now && !W.cine && !G.rt.busy, 'over: you walk on'); }
    const quiet = async () => { for (let i = 0; i < 80 && (G.rt.busy || U.isOpen() || X.now); i++) { U.closeAll(); if (G.cine.skip) G.cine.skip(); await sleep(60); step(2); } }; await quiet();
    // bread: somebody at the door takes it
    const br = G.D.MISSIONS.find(m => m.steps.some(q => q.item === 'bread')); if (br) { const i = br.steps.findIndex(q => q.item === 'bread'); start(br.id, i); step(3); const t = G.xz(s.m[br.id].tg), w = away(t); W.teleport(w.x, w.z); step(20); ok(X.state().stage.includes('door'), 'somebody waits at the door'); W.teleport(t.x, t.z); await until(() => X.now && X.now.block, 3); await until(() => !X.now, 6); ok(X.state().left > 0, 'they keep it and stay a while'); }
    await quiet();
    // the companion you bring somewhere: one of them, before and after
    for (const k of G.activeMissions()) delete s.m[k]; { const m = G.D.MISSIONS.find(q => q.id === 's-tourist'); start(m.id, 0); step(20); await sleep(400); step(10); const e = G.rt.escorts[m.id]; ok(!!e, 'the tourist walks with you'); if (e) { const o = e.obj, t = G.xz(s.m[m.id].tg); W.teleport(t.x, t.z); o.position.set(t.x + 1.5, W.groundAt(t.x + 1.5, t.z), t.z); e.x = t.x + 1.5; e.z = t.z; await until(() => X.now && X.now.block, 4); step(30); ok(!!o.parent, 'still there while it is acted out'); await until(() => !X.now, 7); ok(!!o.parent, 'and afterwards: nobody vanishes in front of you'); } }
    for (let i = 0; i < 60 && (G.rt.busy || U.isOpen()); i++) { U.closeAll(); await sleep(100); step(2); }
    // the stroller: crying, calm, yawning, asleep
    for (const k of G.activeMissions()) delete s.m[k]; s.partner = 'sam'; s.married = true; s.kids = [{ name: 'Mo', born: s.day }]; if (G.refreshFollowers) G.refreshFollowers(); const wq = W.nearestWalk(p.x, p.z, 60); W.teleport(wq.x, wq.z); start('c8-stroll', 0); step(30); let q = X.state(); ok(q.pram && q.by === 'me', 'you push the stroller ' + JSON.stringify(q)); ok(q.baby && q.baby.mood === 'cry', 'the baby cries');
    const ms = s.m['c8-stroll'], moods = []; for (const f of [0.4, 0.7, 0.9]) { ms.b = W.player.footMoved - 1000 * f; W.player.speed = 3; step(4); moods.push(X.state().baby.mood); } ok(moods.join() === 'calm,yawn,asleep', 'calm, yawning, asleep: ' + moods); ok(X.state().baby.asleep, 'with its eyes closed'); ok(Math.hypot(X.pram().position.x - p.x, X.pram().position.z - p.z) < 1.6, 'the stroller is in front of you');
    const kidF = G.rt.followers.find(f => String(f.who).startsWith('kid')); ok(!kidF || !kidF.obj.visible, 'and the baby is not walking beside it too');
    for (const k of G.activeMissions()) delete s.m[k]; step(20); q = X.state(); ok(!q.pram || q.by === 'them', 'afterwards your partner pushes it ' + q.by);
    // a baby or a toddler (2027-01-01): never both
    { const who = () => G.rt.followers.map(f => f.who).join(), F = k => G.rt.followers.find(f => f.who === k); s.settings.follow.partner = s.settings.follow.kids = true; s.kids = [{ name: 'Mo', born: s.day - 50, seed: 5 }]; G.refreshFollowers(); step(30); ok(G.isBaby(0) && X.pram() && F('kid') && !F('kid').obj.visible, 'one child, whatever its age: a baby in the stroller, nobody beside it'); s.m['c8-school'] = { s: 'done' }; s.m['s-kid-kite'] = { s: 'open' }; G.refreshFollowers(); step(30); ok(G.isBaby(0) && !F('kid').obj.visible && !G.openMissions().includes('s-kid-kite'), 'an older save, the only child already went to school: still a baby, and it asks for no kite');
      s.kids.push({ name: 'Bo', born: s.day, seed: 9 }); G.refreshFollowers(); step(30); ok(!G.isBaby(0) && G.isBaby(1) && F('kid').obj.visible && !F('kid').obj.userData.tucked && X.pram() && F('kid:1') && !F('kid:1').obj.visible, 'the second is born: the first walks, the new one lies in the stroller: ' + who());
      s.settings.follow.partner = false; G.refreshFollowers(); step(300); ok(!X.pram() && !F('kid:1') && F('kid'), 'without your partner the baby stays at home: ' + who()); s.settings.follow.partner = true; G.refreshFollowers(); step(40); ok(X.pram() && F('kid:1'), 'and comes along again'); s.kids.pop(); G.refreshFollowers(); step(20); }
    // married: the card, the squad, the ring
    U.phone('street'); const h = document.querySelector('.cft-phone, .cft-ov, body').innerText; ok(/off the market/i.test(h) && !/Sweethearts \(/.test(h), 'married: the card is about the one you married'); ok(/Baby squad \(1 with you/i.test(h) && /Mo\b/.test(h), 'your own baby counts in the squad'); U.closeAll(); s.fun.crushes = [{ id: 'cx', name: 'Alex', lat: s.lat || 45.5, lon: s.lon || -73.6, love: 50, seen: s.day, met: s.day, look: {} }]; step(60); ok(!s.fun.crushes.length, 'the others wish you well');
    const ped = W.life.peds.find(e => e.obj.parent && e.type === 'walk' && !G.fun.noFlirt(e)); G.debugGod = false; G.fun.heal(9999); const h0 = G.fun.hp(); if (ped && G.fun.flirt) { G.fun.flirt(ped); for (let i = 0; i < 60; i++) { step(2); await sleep(40); if (G.fun.hp() < h0 * 0.8) break; } ok(Math.abs(G.fun.hp() / h0 - 0.5) < 0.12, 'flirting costs half your health (' + Math.round(h0) + ' -> ' + Math.round(G.fun.hp()) + ')'); } G.debugGod = true;
    ok(!G.parts.broken.length, 'nothing broke ' + JSON.stringify(G.parts.broken).slice(0, 300));
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  T.acts = false; T.calm = true; G.debugGod = false; window.__doingDone = true;
})();
