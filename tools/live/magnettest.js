// The magnet watch (cft-game.js managePickups, G.magnet), its mission s-magnet and the weapon ladder (D.ARSENAL), run inside
// the game page by tools/live/game_test.py (--magnet, and in the full run). Results in window.__magnetOut.
window.__magnetOut = []; window.__magnetDone = false;
(async () => {
  const out = window.__magnetOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, p = W.player.pos, sleep = ms => new Promise(r => setTimeout(r, ms));
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const sim = n => { for (let i = 0; i < n; i++) { for (const m of F.monsters.slice()) F.removeMonster(m); G.stepSim(1); } };
  const click = () => {   // whatever dialog, choice or overlay is open (as gametest.js)
    const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
    if (c) c.querySelector('[data-k]').click(); else if (d) { const o = d.querySelector('[data-k]:not(.lock)'); (o || d).click(); }
  };
  const drain = async (stop, n) => { for (let i = 0; i < (n || 150) && !stop(); i++) { click(); sim(3); await sleep(50); } return stop(); };
  const level = L => { s.xp = G.xpAt(L); }, own0 = Object.assign({}, s.owned), xp0 = s.xp;
  try {
    U.closeAll(); G.rt.busy = false; W.controls.enabled = true; s.settings.sound = false; W.setRide && G.setRide(null);
    for (const id of G.activeMissions()) G.abandon(id);
    for (const id of ['c1-couch', 'c1-sleep', 'c4-jay']) s.m[id] = { s: 'done', done: 1 };
    // ---------- the magnet itself
    const h = G.homeSpot(); W.teleport(h.x, h.z, 0); sim(30);
    const add = (d, a) => { for (const q of G.rt.pickups) { W.scene.remove(q.mesh); if (q.beam) W.scene.remove(q.beam); } G.rt.pickups.length = 0; const k = G.spawnPickup('coin', p.x + Math.cos(a || 0) * d, p.z + Math.sin(a || 0) * d); k.gy = p.y; return k; };
    delete s.equip.wrist; G.rpg.unequip('wrist');
    let k = add(6), x0 = k.x; sim(60); ok(!G.magnet() && !k.dead && k.x === x0, 'without it a coin 6 m away stays put');
    s.owned.magnetwatch = true; G.wearShop('magnetwatch'); ok(G.magnet() === 10 && G.wornIn('wrist').id === 'magnetwatch', 'the watch goes on your wrist: pulls from ' + G.magnet() + ' m');
    const c0 = s.counters.magnetpicks || 0, m0 = s.money; k = add(9); let f = 0; while (!k.dead && f < 200) { sim(1); f++; }
    ok(k.dead && s.money > m0 && s.counters.magnetpicks === c0 + 1, 'a coin 9 m away flies into your pocket (' + f + ' frames, you never moved)');
    k = add(14); x0 = k.x; sim(60); ok(!k.dead && k.x === x0, 'at 14 m it is out of reach');
    k = add(6); k.gy = p.y - 30; sim(40); ok(!k.dead && !k.pull, 'nothing jumps up to you on a roof 30 m above');
    k = add(9); sim(4); ok(k.pull > 0, 'and mid-flight'); W.teleport(p.x + 60, p.z, 0); sim(5); ok(!k.dead && !k.pull, '... if you are suddenly gone it drops back on the street'); W.teleport(h.x, h.z, 0); sim(20);
    { // what a fight drops (toxic round 2): small, low, and it flies to you by itself; a magnet makes it come from further
      const drop = (d, o) => { add(200); const q = G.spawnLoot('coin', p.x + d, p.z, o); q.gy = p.y; return q; };
      s.equip.wrist = 'x'; delete s.equip.wrist; ok(!G.magnet(), 'no magnet on');
      k = drop(6); const sz = k.mesh.scale.x; sim(10); const low = k.mesh.position.y - k.gy; ok(sz < 0.4 && !k.beam && low < 1.5, 'loot is ' + (1.24 * sz).toFixed(2) + ' m tall, ' + low.toFixed(1) + ' m up, no beam');
      ok(!k.dead, 'it lies there for a moment'); f = 10; const c1 = s.counters.magnetpicks || 0; while (!k.dead && f < 200) { sim(1); f++; } ok(k.dead && f < 60, 'then 6 m to you in ' + (f / 30).toFixed(1) + ' s'); ok((s.counters.magnetpicks || 0) === c1, '(not the watch\'s doing)');
      k = drop(12); sim(60); ok(!k.dead, 'at 12 m it waits'); s.owned.magnetwatch = true; G.wearShop('magnetwatch'); sim(60); ok(k.dead, 'with the watch it comes from there too');
      for (const t of ['cash', 'gem', 'ammo', 'elem']) { add(200); const q = G.spawnLoot(t, p.x + 4, p.z); q.gy = p.y; for (let i = 0; i < 90 && !q.dead; i++) sim(1); ok(q.dead, t + ' too'); }
      F.spawnMonster('cone', p.x + 5, p.z, { champ: true }); for (const m of F.monsters.slice()) F.hitMonster(m, { dmg: 1e6, word: 'x' }, { x: 1, z: 0 }); const L0 = G.rt.pickups.filter(q => q.loot && !q.dead); ok(L0.length > 0 && !G.rt.pickups.some(q => !q.loot && Math.hypot(q.x - p.x, q.z - p.z) < 10), 'a champion drops ' + L0.length + ' small ones'); sim(90); ok(L0.every(q => q.dead), 'and 3 s later none hangs around'); U.closeAll(); G.rt.busy = false;
    }
    s.owned.watch = true; G.wearShop('watch'); ok(!G.magnet(), 'a gold watch instead: no magnet (one thing per wrist)');
    ok(G.wearFx({ src: 'shop', it: D.ITEMS.magnetwatch }).magnet === 10 && /Pulls in/.test(U.itemLine(D.ITEMS.magnetwatch)), 'the wardrobe and the shop say what it does');
    delete s.owned.magnetwatch; ok(/Animal Magnetism/.test(G.canBuy('magnetwatch') || ''), 'the jeweller shows it, but points at the mission');
    // ---------- the mission
    s.m['s-magnet'] = { s: 'open' };
    ok(G.openMissions().includes('s-magnet'), 'Jay has the mission'); G.accept('s-magnet'); sim(10);
    const ms = s.m['s-magnet']; ok(ms.items && ms.items.length === 4, 'four parts are out there');
    for (const q of G.rt.pickups.filter(q => q.mission === 's-magnet')) { W.teleport(q.x, q.z, 0); p.y = Math.max(p.y, q.gy); W.player.vy = 0; W.player.grounded = false; sim(12); }   // some hang over a parked car or a bench: you jump for them
    await drain(() => ms.st >= 1); sim(30); ok(ms.st === 1, 'all four found');
    const tg = ms.tg && G.xz(ms.tg); if (tg) W.teleport(tg.x + 1.5, tg.z, 0); sim(40); const jay = [...G.rt.actors.values()].find(a => a.who === 'jay'); if (jay) { W.teleport(jay.x + 1.2, jay.z, 0); G.rt.busy = false; G.talkTo(jay); }
    ok(await drain(() => ms.st >= 2), 'Jay puts it together'); ok(s.owned.magnetwatch && G.magnet() === 10, 'and it is on your wrist, not in a bag'); await drain(() => !G.rt.busy, 60);
    U.closeAll(); G.rt.busy = false; for (let i = 0; i < 8; i++) { const q = add(7, i); for (let j = 0; j < 200 && !q.dead; j++) sim(1); }
    ok(await drain(() => ms.s === 'done'), 'eight things pulled in: done'); U.closeAll(); G.rt.busy = false;
    // ---------- the weapon ladder
    const W0 = D.ARSENAL.map(a => a[0]).filter(id => !D.ITEMS[id].gift); for (const id of W0) delete s.owned[id]; s.money = 1e6;
    const open = () => W0.filter(id => !G.canBuy(id)); level(1); const a1 = open(); level(30); const a30 = open(); level(75); const a75 = open();
    ok(a1.length === 6 && a30.length > a1.length && a75.length === W0.length, 'for sale at level 1 / 30 / 75: ' + [a1.length, a30.length, a75.length].join(' / '));
    level(4); ok(!G.buy('w_gnome') && !s.owned.w_gnome, 'level 4 with a million dollars: still no Gnome bazooka');
    U.shopPanel({ kind: 'hardware', name: 'Test hardware', virtual: true, pin: { x: p.x, z: p.z } });
    const li = [...document.querySelectorAll('.cft-shop-items .cft-li')], lk = li.filter(e => e.classList.contains('lock'));
    ok(lk.length === 5 && lk.every(e => e.querySelector('button').disabled && /Level \d+/.test(e.querySelector('button').textContent)) && li.slice(-5).every(e => lk.includes(e)), 'the shop shows locked weapons with their level, last on the shelf: ' + lk.map(e => e.querySelector('button').textContent).join(', '));
    if (window.CFT_SHOT) { await sleep(window.CFT_SHOT); } U.closeAll();
    s.owned.w_gnome = true; ok(G.canBuy('w_gnome') === 'Owned', 'one you already have stays yours'); delete s.owned.w_gnome;
    let bad = 0; for (let i = 0; i < 300; i++) { const it = G.rpg.make(3, 4, { slot: 'weapon' }); if (D.ITEMS[it.base].req.lvl > 4) bad++; } ok(!bad, 'loot at level 4 is never a weapon from further up');
    ok(/Leaf blower/.test(G.rpg.levelText(25)), 'level 25 tells you what is for sale: ' + G.rpg.levelText(25).slice(-60));
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  s.owned = own0; s.xp = xp0; window.__magnetDone = true;
})();
