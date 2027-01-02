// The Tower: every achievement you earned is a floor you can buy (mission, free placing, lift) (2027-01-01), run inside the game page by tools/live/game_test.py (--tower). Lines: PASS / FAIL count, INFO is only shown.
window.__towerOut = []; window.__towerDone = false;
(async () => {
  const out = window.__towerOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), info = m => out.push('INFO ' + m), G = window.__cft, U = G.ui, W = G.W, D = G.D, T = G.tower, s = G.save, p = W.player.pos, sleep = ms => new Promise(r => setTimeout(r, ms));
  window.CFT_TEST = { norender: true, calm: true, outposts: false }; U.closeAll(); G.debugGod = true;
  const sim = n => { for (let i = 0; i < n; i++) G.stepSim(1); }, go = q => { W.teleport(q.x, q.z, 0); W.player.vel.set(0, 0, 0); }, until = (f, n) => { for (let i = 0; i < n && !f(); i++) sim(1); return !!f(); };
  // talks and choices answer themselves
  const drain = async () => { for (let i = 0; i < 600; i++) { const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'); if (c) { const o = c.querySelector('[data-k]:not(.off)'); if (o) o.click(); } else if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); } else { await sleep(25); if (!document.querySelector('.cft-ov')) return; U.closeAll(); } await sleep(4); } };
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  try {
    ok(!!T, 'the part is there'); sim(30); await ready(); for (const id of G.activeMissions()) G.abandon(id);
    // ---------- prices and looks
    ok([[1, 1], [10, 1], [11, 2], [20, 2], [21, 3], [109, 11]].every(q => T.price(q[0]) === q[1] * 1e6), 'ten floors for a million each, ten for two, ten for three: ' + [1, 10, 11, 21, 109].map(n => G.fmt$(T.price(n))).join(', '));
    const keys = T.keys(); ok(keys.length === D.RPG.ACH.length && new Set(keys.map(q => q.key)).size === keys.length, 'every achievement is one floor: ' + keys.length); let all = 0; for (let n = 1; n <= keys.length; n++) all += T.price(n); info('the whole tower costs ' + G.fmt$(all));
    { const bad = keys.filter(q => { const l = T.test.lookOf(q.key); return l.length !== 6 - (l.length === 5 ? 1 : 0) || !T.test.PAT[l[0]]; }); ok(!bad.length, 'every floor has a wall of its own' + (bad.length ? ', not: ' + bad.map(q => q.key + ' ' + JSON.stringify(T.test.lookOf(q.key))).slice(0, 3) : '')); }
    // ---------- the mission, from start to end
    Object.assign(s.rpg, { ach: {} }); delete s.tower; s.money = 5e6; s.savings = 0; s.invest = 0; s.xp = Math.max(s.xp, G.xpAt(20)); const ids = keys.map(q => q.a.id).filter(i => !/^(floor|parade)/.test(i)); for (const i of ids.slice(0, 30)) s.rpg.ach[i] = 1;
    { const m = G.getM('c7-tower'); ok(!!m && m.giver === 'vera' && !!D.CAST.vera && m.req.lvl === 12, 'Vera waits from level 12, after the chapter before it'); s.m['c7-plan'] = { s: 'done', done: 1 }; delete s.m['c7-tower']; G.refreshAvailability(); ok(G.openMissions().includes('c7-tower'), 'her mission is on the map'); }
    const home = G.homeSpot(); go(W.randomWalkSpot(home.x, home.z, 60, 220, (x, z, sg) => sg.car) || home); sim(10); await ready(); G.accept('c7-tower'); await sleep(60); await drain(); sim(2); await ready(); ok(!T.stands(), 'nothing stands yet');
    { const t = G.triggerStep('c7-tower'); await drain(); await Promise.race([t, sleep(3000)]); await ready(); ok(s.m['c7-tower'].st === 1, 'you hear what it costs'); }
    ok(until(() => T.test.ghost, 400), 'you see where it will stand before you pay'); { const q = T.test.ghost.userData.q; ok(Math.hypot(q.x - p.x, q.z - p.z) > 14, 'it is not on top of you'); }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })); ok(!T.test.ghost && !T.stands(), 'Esc puts the drawing away, nothing is paid'); await ready(); T.placing(); sim(5);
    const m0 = T.funds(), it = T.interaction(p); ok(it && it.only, 'E: ' + (it && it.t)); it.fn(); ok(T.stands() && T.funds() === m0 - T.price(1), 'the first floor and the land: ' + G.fmt$(m0 - T.funds()));
    ok(until(() => s.tower.up === 1, 900), 'the first floor falls out of the sky and lands'); until(() => !T.cineOn, 600); await ready(); sim(30); ok(s.m['c7-tower'].st === 2 || s.m['c7-tower'].s === 'done', 'next: the lift');
    { const q = T.site(); p.set(q.stop.x, q.stop.y, q.stop.z); sim(2); const i = T.interaction(p); ok(i && /roof/.test(i.t), 'E at the lift: ' + (i && i.t)); i.fn(); ok(until(() => !T.riding(), 1200) && Math.abs(p.y - T.top()) < 1.2, 'it takes you to the roof, ' + (p.y - q.y).toFixed(1) + ' m up'); sim(40); ok(Math.abs(p.y - T.top()) < 1.2, 'and you stand on it'); }
    await Promise.race([(async () => { for (let i = 0; i < 60 && s.m['c7-tower'].s !== 'done'; i++) { sim(10); await drain(); } })(), sleep(9000)]); ok(s.m['c7-tower'].s === 'done', 'the mission is done'); await ready();
    { const i = T.interaction(p); ok(i && /street/.test(i.t), 'and down again: ' + (i && i.t)); i.fn(); until(() => !T.riding(), 1200); sim(20); ok(Math.abs(p.y - T.site().stop.y) < 1.5, 'back in the street'); }
    // ---------- buying
    { const before = T.funds(), want = T.price(2), q = T.sale()[0]; ok(T.buy(q.key) && before - T.funds() === want && !T.buy(q.key), 'the second floor costs ' + G.fmt$(want) + ', once'); const no = T.keys().find(k => !k.got); ok(no && !T.buy(no.key), 'a floor you did not earn is not for sale: ' + no.a.n); }
    { s.money = 500000; s.savings = 400000; s.invest = 2000000; const c = T.price(3); ok(T.buy(T.sale()[0].key) && s.money === 0 && s.savings === 0 && s.invest === 2900000 - c, 'it takes the pocket first, then the savings, then the investments'); s.money = 10; s.invest = 0; const n = s.tower.fl.length; ok(!T.buy(T.sale()[0].key) && s.money === 10 && s.tower.fl.length === n, 'too little money: nothing happens'); }
    s.money = 2e9; const n1 = T.buyAll(); ok(n1 > 20 && !T.sale().length, 'buy all: ' + n1 + ' floors'); T.test.finish(); ok(s.tower.up === s.tower.fl.length, 'they stand: ' + s.tower.up); await ready(); ok(s.rpg.ach.floor25 || (sim(200), s.rpg.ach.floor25), 'twenty five floors is an achievement, and so a floor');
    // ---------- solid, back from a save, somewhere else
    { const q = T.site(), y = q.y + 20, h = W.rayCast(q.x + 40, y, q.z, -1, 0, 0, 60, 0.2); ok(h && h.d > 20 && h.d < 36, 'it is a solid building: ' + (h && h.d.toFixed(1)) + ' m away'); p.set(q.x + 3, T.top() + 2, q.z + 3); W.player.vel.set(0, 0, 0); sim(90); ok(Math.abs(p.y - T.top()) < 1, 'with a roof to stand on: ' + (p.y - T.top()).toFixed(2)); }
    { const a = JSON.stringify(s.tower), q = T.site(), top = T.top(); T.test.raise(); ok(JSON.stringify(s.tower) === a && Math.hypot(T.site().x - q.x, T.site().z - q.z) < 0.05 && Math.abs(T.top() - top) < 0.05, 'it comes back from a save at the same place'); }
    { const q = T.site(), paid = s.tower.paid, money = T.funds(), n = s.tower.up; go({ x: q.x + 120, z: q.z + 30 }); sim(20); T.act('place'); sim(5); ok(!!T.test.ghost, 'you can move it'); const g = T.test.ghost && T.test.ghost.userData.q; if (g) T.put(g, g.a); ok(Math.hypot(T.site().x - q.x, T.site().z - q.z) > 40 && T.funds() === money && s.tower.paid === paid && s.tower.up === n, 'for nothing, with all its floors'); ok(!W.rayCast(q.x + 12, q.y + 25, q.z, -1, 0, 0, 20, 0.2), 'and where it stood there is air'); }
    { const b = W.blockOf(p.x, p.z); void b; U.phone('tower'); await sleep(60); const t = document.querySelector('.cft-phone-body'); ok(t && / floors/.test(t.textContent) && !/undefined|NaN|\{\w+\}/.test(t.textContent), 'the phone page'); U.closeAll(); }
    ok(!G.parts.broken.some(b => b.part === 'tower'), 'the part never stopped');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__towerDone = true;
})();
