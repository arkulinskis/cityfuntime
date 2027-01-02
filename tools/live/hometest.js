// Your homes (cft-game.js homes(), cft-home.js), run inside the game page by tools/live/game_test.py (--home): an old save keeps what it
// bought, a new place is one more, the flag and the door stand at the right house after a taxi ride across town, and all seven rooms work.
// Results in window.__homeOut, done flag window.__homeDone.
window.__homeOut = []; window.__homeDone = false;
(async () => {
  const out = window.__homeOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, p = W.player.pos, until = async (f, ms) => { for (const e = Date.now() + ms; Date.now() < e;) { if (f()) return true; await sleep(100); } return false; };
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { calm: true, noLuck: true, outposts: false }); const errs = []; window.addEventListener('error', e => errs.push(e.message));
  const choose = U.choose; U.choose = async () => 'y';
  try {
    U.closeAll(); G.rt.busy = false; s.m['c1-couch'] = { s: 'done', done: 1 }; s.money = 1e6;
    // ---- an old save: one home, two more only in the diary
    const at = G.ll(p.x + 40, p.z + 10); delete s.homes; delete s.deeds; s.apt = { tier: 2, lat: at.lat, lon: at.lon, label: '5 Rue Vieille', bh: 9 };
    s.log = [{ t: 'Moved to a Basement studio at 3 Rue Basse' }, { t: 'Moved to a Converted loft at 9 Rue Haute' }, { t: 'Moved to a Sunny one-bedroom at 5 Rue Vieille' }];
    ok(G.homes().map(h => h.id + h.tier).join() === 'couch0,h12' && s.apt.id === 'h1', 'an old save keeps its home');
    ok(s.deeds.map(q => q.tier).join() === '1,4', 'the two places it replaced come back as keys');
    // ---- a new one is one more; keys cost nothing
    await G.moveHome(5); ok(G.homes().length === 3 && s.apt.tier === 5 && s.money === 1e6 - D.APARTMENTS[5].cost, 'buying keeps the others: ' + G.homes().map(h => h.id + ':' + h.tier));
    const m = s.money; await G.claimHome(1); ok(G.homes().length === 4 && s.money === m && s.deeds.length === 1 && s.apt.tier === 4, 'keys from before: a loft for nothing');
    ok(G.rt.pinGoal && G.rt.pinGoal.home === s.apt.id, 'the arrow points at the new door');
    G.liveAt('h1'); ok(s.apt.id === 'h1' && G.homes().length === 4, 'live in the first one again');
    // ---- a home far away, where no street is loaded yet
    const far = G.ll(p.x + 900, p.z + 500), h = { id: 'h9', tier: 3, lat: far.lat, lon: far.lon, label: '1 Far Street', bh: 9 }; s.homes.push(h); s.apt = Object.assign({}, h);
    const d0 = G.doorOf(h); await sleep(1500); await G.taxiHome('h9'); await until(() => G.doorOf(h).ok, 25000); await sleep(1300);
    const d = G.doorOf(h), a = G.xz ? G.xz(h) : null; ok(d.ok, 'its streets are loaded (before: ' + d0.ok + ')'); if (a) ok(Math.hypot(d.x - a.x, d.z - a.z) < 90, 'the door is by the address: ' + Math.round(Math.hypot(d.x - a.x, d.z - a.z)) + ' m');
    ok(Math.hypot(p.x - d.wx, p.z - d.wz) < 12, 'the taxi stops in front: ' + Math.round(Math.hypot(p.x - d.wx, p.z - d.wz)) + ' m');
    // ---- E at the door
    G.inside.quick = true; W.teleport(d.fx, d.fz, 0); G.stepSim(3); await sleep(300); const T = () => G.home.test, P0 = [p.x, p.z];
    G.interact(); await sleep(200); ok(await until(() => G.home.on && G.inside.on, 4000), 'E at the door goes in' + (U.isOpen() ? ' (a menu is open)' : ''));
    if (G.inside.on) { await sleep(500); G.inside.leave(); await until(() => !G.home.on, 4000); } ok(!G.inside.on && Math.hypot(p.x - P0[0], p.z - P0[1]) < 3, 'and out again, same spot');
    // ---- all seven rooms, with everything there is to own
    for (const k in D.ITEMS) if (['furniture', 'gear', 'vehicle'].includes(D.ITEMS[k].type)) s.owned[k] = true;
    s.kids = [{ name: 'Mia', seed: 4, born: -20 }]; s.pets = [{ kind: 'dog', name: 'Biscuit' }];
    for (let n = 0; n < 7; n++) {
      G.home.enter({ id: 't', tier: n, label: 'Test' }); await until(() => G.inside.on, 3000); await sleep(350); const t = T(), bad = [], ids = t.spots();
      for (const id of ids) { if (id === 'door' || id === 'bed') continue; if (!t.go(id)) { bad.push(id + ' blocked'); continue; } await sleep(110); const q = t.near(); if (!q || q.id !== id) bad.push(id + ' -> ' + (q && (q.id || q.name))); t.act('use'); await sleep(60); if (t.sit()) { t.act('relax'); } }
      // from the door you can walk to every one of them
      const seen = new Set(), st = [[Math.round((-t.size[0] / 2 + 1) * 5), Math.round((t.size[1] - 1.3) * 5)]]; while (st.length) { const q = st.pop(), k = q[0] + ',' + q[1]; if (seen.has(k) || !t.free(q[0] / 5, q[1] / 5)) continue; seen.add(k); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) st.push([q[0] + x, q[1] + z]); }
      for (const id of ids) { t.go(id); const q = [t.pos.x, t.pos.z]; if (![...seen].some(k => { const v = k.split(',').map(z => z / 5); return Math.hypot(v[0] - q[0], v[1] - q[1]) < 0.45; })) bad.push(id + ' out of reach'); }
      if (n === 2) { const day = s.day; t.go('bed'); await sleep(120); t.act('use'); await until(() => s.day > day, 5000); ok(s.day === day + 1 && G.inside.on, 'a night in your own bed'); }
      ok(!bad.length, D.APARTMENTS[n].n + ': ' + ids.length + ' things to do, ' + t.room.shown + ' in frames' + (bad.length ? ' BAD ' + bad.join(' | ') : '')); G.inside.leave(); await until(() => !G.home.on, 4000);
    }
    // the youngest is a baby: in the crib and nowhere else, crib bought or not; the older one walks about (2027-01-01)
    { s.owned.crib = true; s.m['c8-school'] = { s: 'done' }; s.kids = [{ name: 'Emi', seed: 4, born: -20 }]; G.home.enter({ id: 't', tier: 4, label: 'Test' }); await until(() => G.inside.on, 3000); await sleep(350); { const t = T(); t.go('crib'); await sleep(120); t.act('use'); await sleep(200); ok(t.folk().includes('Emi') && t.spots().includes('crib') && /too big/.test(document.body.innerText), 'went to school: walks about, the crib is empty: ' + t.folk()); } G.inside.leave(); await until(() => !G.home.on, 4000); delete s.m['c8-school'];
      delete s.owned.crib; s.kids = [{ name: 'Mia', seed: 4, born: -20 }, { name: 'Bo', seed: 9, born: -20 }]; for (const n of [1, 3]) { G.home.enter({ id: 't', tier: n, label: 'Test' }); await until(() => G.inside.on, 3000); await sleep(350); const t = T(); ok(t.spots().includes('crib') && t.folk().includes('Mia') && !t.folk().includes('Bo'), D.APARTMENTS[n].n + ': the baby lies in its crib, the toddler walks: ' + t.folk()); G.inside.leave(); await until(() => !G.home.on, 4000); } }
    U.phone('homes'); await sleep(300); ok(/Rue Vieille/.test(document.body.innerText) && /Far Street/.test(document.body.innerText), 'the phone lists them'); U.closeAll();
    ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
  } catch (e) { ok(false, 'broke: ' + e.message + ' ' + String(e.stack).slice(0, 300)); }
  U.choose = choose; window.__homeDone = true;
})();
