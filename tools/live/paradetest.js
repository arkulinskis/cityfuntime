// Parades: ten million turns a beaten villain into a real parade (party planner mission, floats, your partner sees it) (2027-01-01), run inside the game page by tools/live/game_test.py (--parade). Lines: PASS / FAIL count, INFO is only shown.
window.__paradeOut = []; window.__paradeDone = false;
(async () => {
  const out = window.__paradeOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), info = m => out.push('INFO ' + m), G = window.__cft, U = G.ui, W = G.W, D = G.D, R = G.parade, s = G.save, p = W.player.pos, sleep = ms => new Promise(r => setTimeout(r, ms));
  window.CFT_TEST = { norender: true, calm: true, outposts: false }; U.closeAll(); G.debugGod = true;
  const sim = n => { for (let i = 0; i < n; i++) G.stepSim(1); }, go = q => { W.teleport(q.x, q.z, 0); W.player.vel.set(0, 0, 0); }, until = async (f, n) => { for (let i = 0; i < n && !f(); i++) { sim(5); if (i % 20 === 0) await sleep(1); } return !!f(); };
  const drain = async () => { for (let i = 0; i < 600; i++) { const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'); if (c) { const o = c.querySelector('[data-k]:not(.off)'); if (o) o.click(); } else if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); } else { await sleep(25); if (!document.querySelector('.cft-ov')) return; U.closeAll(); } await sleep(4); } };
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  try {
    ok(!!R, 'the part is there'); sim(30); await ready(); for (const id of G.activeMissions()) G.abandon(id); delete s.parade; s.partner = 'sam'; s.clock = 13;
    // ---------- every villain has one, and it can be built
    const l = R.list(); ok(l.length === 28 && l.every(q => q.d.t && q.d.bits.length && q.d.figs.length && q.n && !/undefined/.test(q.n)), 'a parade for every villain: ' + l.length); ok(new Set(l.map(q => q.d.t)).size === l.length, 'each with its own name');
    { const bad = []; let t = performance.now(); for (const q of l) { try { const f = R.float(q.id); f.tick(0.05, 1, 1.5); const b = new THREE.Box3().setFromObject(f.obj), h = b.max.y - b.min.y; if (!(h > 2.4 && h < 14)) bad.push(q.id + ' ' + h.toFixed(1) + ' m'); for (const k of q.d.bits) if (!R.bit(k, 1.2)) bad.push(q.id + ' no ' + k); } catch (e) { bad.push(q.id + ': ' + e.message); } await sleep(1); } ok(!bad.length, 'every float and everything on a stick can be built (' + ((performance.now() - t) / l.length).toFixed(0) + ' ms each)' + (bad.length ? ': ' + bad.join(', ') : '')); }
    { const bad = []; for (const q of l) for (const k of q.d.figs) { try { if (!R.balloon(k, 2).obj) bad.push(k); } catch (e) { bad.push(k + ' ' + e.message); } } ok(!bad.length, 'and every balloon' + (bad.length ? ': ' + [...new Set(bad)].join(', ') : '')); }
    // ---------- nobody beaten, nothing to build; too little money
    for (const q of l) if (q.got) info('beaten already: ' + q.id);
    const lose = l.find(q => !q.got); if (lose) ok(!R.hire(lose.id) && !R.now, 'not one you have not beaten: ' + lose.n);
    (s.payback = s.payback || {}).agent = 'done'; s.payback.duck = 'done';
    // ---------- the mission
    s.xp = Math.max(s.xp, G.xpAt(20)); s.m['c7-plan'] = { s: 'done', done: 1 }; s.m['c7-tower'] = { s: 'done', done: 1 }; delete s.m['c7-parade']; 
    const got = R.list().filter(q => q.got); ok(got.length > 0, 'somebody is beaten: ' + got.map(q => q.id).join(', ')); G.refreshAvailability(); ok(G.openMissions().includes('c7-parade'), 'Coco waits on the map');
    const home = G.homeSpot(); go(W.randomWalkSpot(home.x, home.z, 30, 220, (x, z, sg) => sg.car) || home); sim(10); await ready(); G.accept('c7-parade'); await sleep(60); await drain(); sim(2); await ready();
    { const t = G.triggerStep('c7-parade'); await drain(); await Promise.race([t, sleep(3000)]); await ready(); ok(s.m['c7-parade'].st === 1 && s.story.ch.coco_look !== undefined, 'you tell Coco what they look like'); }
    s.money = 9e6; s.savings = 0; s.invest = 0; sim(5); ok(!R.hire(got[0].id) && s.money === 9e6, 'nine million is not ten'); await ready(); s.money = 2.5e7; ok(R.hire(got[0].id) && s.money === 1.5e7, 'ten million, paid'); await ready();
    ok(await until(() => R.now && R.now.L.length, 400), 'they come round the corner'); const n = R.now; info(n.L.length + ' in the line, ' + n.folk.length + ' watching, street ' + n.R.len.toFixed(0) + ' m'); ok(n.L.some(q => q.float) && n.L.filter(q => q.person).length > 12 && n.L.filter(q => q.bal).length >= 2, 'a float, a band, balloons'); ok(n.folk.some(q => q.love), 'your partner stands next to you');
    const said = []; const tell = G.cine && G.cine.tell; if (tell) G.cine.tell = function (who, t, o) { said.push(who + ': ' + t); return tell.call(G.cine, who, t, o); }; const say = W.say; W.say = function (o, t, a, b) { said.push(t); return say.call(W, o, t, a, b); };
    ok(await until(() => R.seen, 3000), 'you watch it go by'); W.say = say; if (tell) G.cine.tell = tell; ok(D.PARADE.SAY.some(t => said.some(q => q.includes(t))), 'and hear: ' + [...new Set(said)].slice(0, 4).join(' | '));
    for (let i = 0; i < 60 && s.m['c7-parade'].s !== 'done'; i++) { sim(10); await drain(); } ok(s.m['c7-parade'].s === 'done', 'the mission is done'); await ready();
    ok(R.count() === 1 && (s.rpg.ach.parade1 || (sim(200), s.rpg.ach.parade1)), 'one parade, and an achievement'); await until(() => !R.now, 2500); ok(!R.now, 'they all go home'); { const m = s.money; await ready(); ok(R.hire(got[0].id) && s.money === m, 'seeing it again is free'); await until(() => R.now && R.now.L.length, 300); const k = W.scene.children.length; R.stop(); ok(W.scene.children.length < k && !R.now, 'and can be sent home'); }
    U.phone('parade'); await sleep(60); { const t = document.querySelector('.cft-phone-body'); ok(t && /1 of 28 parades/.test(t.textContent) && !/undefined|NaN|\{\w+\}/.test(t.textContent), 'the phone page'); } U.closeAll();
    ok(!G.parts.broken.some(b => b.part === 'parade'), 'the part never stopped');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__paradeDone = true;
})();
