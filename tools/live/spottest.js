// The stage a boss stands on (cft-spot.js, 2027-01-02), run inside the game page by tools/live/game_test.py (--spot): the city goes grey, a light comes on under it, it
// says what it thinks of you and attacks nobody while it does; a hit cuts it short; everything goes back. And what a dodged figment wears: stars round its head, no gold
// (cft-fun.js openLook). Lines: PASS / FAIL count, INFO is only shown.
window.__spotOut = []; window.__spotDone = false;
(async () => {
  const out = window.__spotOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, D = G.D, F = G.fun, Y = G.payback, S = G.spot, T = D.SPOT, s = G.save, p = W.player.pos, L = G.hero.light;
  window.CFT_TEST = { norender: true, calm: true, outposts: false, payback: true }; U.closeAll(); G.debugGod = true; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
  const step = n => { for (let i = 0; i < n; i++) G.stepSim(1); }, shoo = () => { for (const m of F.monsters.slice()) F.shoo(m); }, face = q => { W.cam.yaw = W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); W.cam.pitch = 0.1; };
  const until = async (c, secs) => { for (let i = 0; i < secs * 30; i++) { if (c()) return i / 30; step(1); if (i % 60 === 59) await sleep(0); } return -1; };
  try {
    { let q = null; for (let i = 0; i < 300 && !q; i++) { const e = W.randomWalkSpot(p.x, p.z, 10, 200); if (!e) continue; W.teleport(e.x, e.z, 0); step(20); if (Math.hypot(W.camera.position.x - p.x, W.camera.position.z - p.z) > 2.5) q = e; } }
    const ids = Y.ids(), few = ids.filter(id => !(T.SCOLD[id] || []).length || T.SCOLD[id].some(l => /[\u2013\u2014]| - /.test(l) || l.length > 110)); ok(!few.length && ids.length === 22, 'all ' + ids.length + ' bosses have something to say about you' + (few.length ? ', but not ' + few : ''));
    const V = { agent: 'percy', king: 'gnorbert', tree: 'barkimedes' }, mute = []; for (const id of ids) for (const t of T.SCOLD[id]) if (!G.cine.clip(V[id] || id, t, '')) mute.push(id + ': ' + t); ok(!mute.length, 'and every line is recorded' + (mute.length ? ', but not ' + mute.length + ': ' + mute[0] : ''));
    ok(W.gloom() === 0 && !S.on && L.intensity === 0, 'an ordinary day: colours, no light');
    // ---- each of them: comes, talks, attacks nobody, then fights
    const bad = [], secs = []; let first = true;
    for (const id of ids) {
      delete Y.save()[id]; const b = Y.start(id, false, id !== 'taxman'); if (!b) { bad.push(id + ' did not come'); continue; } if (id === 'taxman') { b.wait = 1; Y.lecture(); }   /* he has an entrance of his own (cft-taxman.js arrive) */ face(b); let t = await until(() => !b.intro || b.intro.p === 3, 34); if (!b.intro) { bad.push(id + ' said nothing'); Y.leave(); continue; }
      if (first) { first = false; await until(() => b.intro && b.intro.now, 12); ok(W.gloom() === 1 && S.on && L.intensity > 0.4, 'grey city, light on (' + L.intensity.toFixed(2) + ')'); ok(Math.hypot(L.position.x - b.x, L.position.z - b.z) < b.r + 2 && L.position.y - W.standAt(b.x, b.z) < 1.5, 'under its feet, on your side'); ok(Y.bar() && Y.bar().hint === T.HINT, 'the bar says it is only talking'); ok(G.cine.tellLog.some(q => T.SCOLD[id].includes(q.raw)), 'it said: ' + b.intro.now); }
      const hp = s.fun.hp, x0 = { x: p.x, z: p.z }; let hit = false; t = 0; while (b.intro && t < 40 * 30) { step(1); t++; if (b.act || b.tl.length) hit = true; if (t % 60 === 59) await sleep(0); } secs.push(t / 30); if (b.intro) bad.push(id + ' never stopped'); if (hit || s.fun.hp < hp) bad.push(id + ' attacked while it talked');
      const a = await until(() => b.act || b.win || b.open > 0, 9); if (a < T.after * 0.5) bad.push(id + ' after ' + a.toFixed(1) + ' s'); p.x = x0.x; p.z = x0.z; Y.leave(); Y.save()[id] = 'done'; shoo(); await sleep(0);
    }
    ok(!bad.length, 'each of them talks first (' + Math.min(...secs).toFixed(0) + ' to ' + Math.max(...secs).toFixed(0) + ' s) and only then attacks' + (bad.length ? ': ' + bad.join(' · ') : ''));
    step(60); ok(W.gloom() === 0 && !S.on && L.intensity === 0, 'gone: the colours are back, the light is off');
    { delete Y.save().loo; const b = Y.start('loo', false, true); face(b); await until(() => b.intro && b.intro.p === 3, 34); step(Math.ceil(T.deaf * 30) + 5); const hp = b.hp; Y.shotHit({ w: { dmg: 5 } }, { x: b.x, y: W.standAt(b.x, b.z) + 1, z: b.z }); ok(!b.intro && b.hp === hp, 'a hit cuts it short and costs it nothing yet'); Y.leave(); delete Y.save().loo;
      Y.start('loo', true); step(4); ok(!Y.boss.intro, 'you blacked out and it is back: no second speech'); step(40); ok(W.gloom() === 1, 'grey again'); Y.leave(); delete Y.save().loo; step(60); shoo(); }
    // ---- the colours setting does not matter
    { const was = W.colorIsOff(); W.colorOff(true); S.want({ x: p.x, z: p.z }, 1, 1, 2); step(1); ok(W.gloom() > 0, 'also when all colours are on'); W.colorOff(was); step(60); ok(W.gloom() === 0, 'nobody asks: back by itself'); }
    // ---- a street giant looks at you first
    { s.camp = s.camp || {}; const m = G.camp.spawnMega(p.x + 24, p.z, D.CAMPAIGN.MEGA[1]); face(m); let t = await until(() => m.mock != null, 20), busy = false; for (let i = 0; i < T.mega.secs * 30 - 4 && t >= 0; i++) { step(1); if (m.state !== 'walk') busy = true; } ok(t >= 0 && !busy, 'a street giant only looks at you for ' + T.mega.secs + ' s'); t = await until(() => m.state !== 'walk', 12); ok(t >= 0, 'then it starts'); m.dead = true; m.state = 'dying'; m.t = 4; step(60); ok(W.gloom() === 0, 'and the colours come back'); }
    // ---- stars, not gold
    { shoo(); step(5); const m = F.spawnMonster ? F.spawnMonster('slime', p.x + 3, p.z) : null; if (!m) out.push('INFO no figment to open'); else { m.stun = 9; const mats = []; m.obj.traverse(o => { if (o.isMesh) mats.push(o.material); }); F.crack(m, 'perfect'); step(12); const q = m.openFx; let same = true; { let i = 0; m.obj.traverse(o => { if (o.isMesh && o.material !== mats[i++]) same = false; }); } ok(q && q.stars && q.stars.visible && !q.halo, 'open: stars round its head'); ok(same && !(m.obj.userData.flashMats || []).length, 'its own colours stay'); const r0 = q.stars.rotation.y; step(6); ok(q.stars.rotation.y !== r0 && Math.abs(q.stars.position.y - m.obj.position.y - (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1)) < 0.4, 'they spin, at the height of its head'); m.open = 0; step(3); ok(!m.openFx && !q.stars.parent, 'closed: gone'); F.shoo(m); } }
    ok(!G.parts.broken.length, 'nothing broke' + (G.parts.broken.length ? ': ' + JSON.stringify(G.parts.broken[0]) : ''));
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  Y.leave(); G.debugGod = false; window.__spotDone = true;
})();
