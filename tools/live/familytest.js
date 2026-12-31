// Your family and pets help you in a fight (2026-12-30), run inside the game page by tools/live/game_test.py (--family). Lines: PASS / FAIL count, INFO is only shown.
window.__familyOut = []; window.__familyDone = false;
(async () => {
  const out = window.__familyOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), G = window.__cft, U = G.ui, W = G.W, F = G.fun, s = G.save, p = W.player.pos, X = G.family, sleep = ms => new Promise(r => setTimeout(r, ms));
  window.CFT_TEST = { norender: true, calm: false, outposts: false, noWhimsy: true }; U.closeAll(); G.debugGod = true;
  const step = async n => { for (let i = 0; i < n; i++) { G.step(1 / 30, false, { render: false, budget: 1e9 }); if (i % 10 === 0) await sleep(2); } };
  try {
    ok(!!X, 'the part is there'); s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.xp = G.xpAt(6);
    s.partner = 'sam'; s.married = true; s.kids = [{ name: 'Mo', born: s.day, seed: 5 }]; s.pets = [{ kind: 'dog', name: 'Biscuit', since: 1 }, { kind: 'cat', name: 'Miso', since: 1 }]; Object.assign(s.settings.follow, { partner: true, kids: true, pets: true }); G.refreshFollowers();
    const w = W.nearestWalk(p.x, p.z, 80); W.teleport(w.x, w.z); for (const m of F.monsters.slice()) F.shoo(m); await step(40); ok(G.rt.followers.length === 4, 'partner, baby, dog and cat walk with you (' + G.rt.followers.length + ')');
    const kind = Object.keys(G.D.MONSTERS).find(k => F.canSpawn(k, false, true) && !G.D.MONSTERS[k].fly), l = [0, 1, 2].map(i => F.spawnMonster(kind, p.x + 4 + i, p.z + 2 - i * 2)); for (const m of l) m.hp = m.mhp = 4000; const hp0 = l.map(m => m.hp); X.log.length = 0;
    await step(480); const who = [...new Set(X.log.map(e => e.who))]; out.push('INFO ' + JSON.stringify(X.log.slice(0, 12))); for (const k of ['partner', 'dog', 'cat', 'baby']) ok(who.includes(k), k + ' helps'); ok(l.some((m, i) => m.hp < hp0[i]), 'and it does something');
    G.debugGod = false; s.fun.hp = F.maxHp() * 0.2; X.log.length = 0; for (let i = 0; i < 30 && !X.log.some(e => e.word === 'kiss'); i++) await step(10); ok(X.log.some(e => e.word === 'kiss'), 'nearly out: a kiss makes it better (' + Math.round(F.hp() / F.maxHp() * 100) + '%)'); G.debugGod = true;
    for (const m of l) if (!m.dead) F.shoo(m); for (const m of F.monsters.slice()) F.shoo(m); await step(60); const left = F.monsters.filter(m => !m.dead).length; if (!left) ok(G.rt.followers.every(f => !f.obj.userData.duty), 'over: they walk behind you again'); 
    let miss = 0; for (const k in G.D.FAMILY.LINES) for (const t of G.D.FAMILY.LINES[k]) for (const pref of ['gf', 'bf']) { const was = s.pref; s.pref = pref; if (!G.cine.clip('sam', t, '')) miss++; s.pref = was; } ok(!miss, 'every line recorded, for her and for him (' + miss + ' missing)');
    ok(!G.parts.broken.length, 'nothing broke ' + JSON.stringify(G.parts.broken).slice(0, 300));
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__familyDone = true;
})();
