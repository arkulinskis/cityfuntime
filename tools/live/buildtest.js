// Building (2026-12-24, cft-build.js), run inside the game page by tools/live/game_test.py --build: scrap from smashing, build
// mode by key, placing / stacking / taking back, what isn't allowed, climbing on pieces, every gadget, figments chewing through
// a wall and going for the decoy, street pieces expiring, traffic waiting, the rooftop base (saved, back after a reload, never
// knocked down), the storm siren. window.__buildOut / __buildDone.
window.__buildOut = []; window.__buildDone = false;
(async () => {
  const out = window.__buildOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, B = G.build, X = B.test, T = D.TUNE.build;
  const sim = n => G.stepSim(n), pl = W.player, pp = pl.pos, cnt = k => s.counters[k] || 0, inp = W.input;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const ready = async () => { U.closeAll(); for (let i = 0; i < 40; i++) { await sleep(60); const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'); if (c) { c.querySelector('[data-k]').click(); continue; } if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; } if (!document.querySelector('.cft-ov')) break; } G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const rich = () => { for (const k in X.st().mats) X.st().mats[k] = 200; s.money = 9000; };
  const wipe = () => { for (const q of X.pieces.slice()) if (!q.base) X.gone(q); };
  const key = c => document.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true }));
  const put = (k, dx, dz) => { const x = pp.x + dx, z = pp.z + dz; return X.make(k, x, W.standAt(x, z), z, 0, 0, false, true); };
  let spot = null;
  const home = () => { W.teleport(spot.x, spot.z); pl.vel.set(0, 0, 0); pl.vy = 0; pl.climb = null; sim(3); };
  const fall = (x, z, y) => { pp.x = x; pp.z = z; pp.y = y; pl.vy = -4; pl.vel.set(0, 0, 0); pl.grounded = false; };
  try {
    ok(!!B, 'the building module is attached (G.build)'); await ready(); clear(); s.clock = 12;
    let bd = 0; for (let i = 0; i < 300; i++) { const w = W.randomWalkSpot(pp.x, pp.z, 2, 140); if (!w || W.places.some(o => Math.hypot(o.x - w.x, o.z - w.z) < 12)) continue; const n = W.standingNear(w.x, w.z, 20)[0], d = n ? G.wreck.wallPoint(n, w.x, w.z).d : 20; if (d > bd) { bd = d; spot = w; } } info('open spot, walls ' + bd.toFixed(1) + ' m away'); home();
    // scrap
    { const e = W.nearestSmash(pp.x, pp.z, 200), m0 = Object.values(X.st().mats).reduce((a, b) => a + b, 0); W.teleport(e.x + 2, e.z); W.hitProp(e, 99, { x: 1, z: 0 }); ok(Object.values(X.st().mats).reduce((a, b) => a + b, 0) > m0 && cnt('scrap') > 0, 'smashing a ' + e.k + ' gives material'); home(); }
    // build mode
    key('KeyC'); ok(B.on() && !document.querySelector('.cft-build').hidden, 'C starts build mode, the piece bar shows');
    rich(); B.choose('block'); W.cam.pitch = 0.25; let placed = 0; for (let i = 0; i < 12 && !placed; i++) { W.cam.yaw = i * 0.52; sim(2); if (X.aim && !X.aim.why) { const w0 = X.st().mats.wood; if (B.place()) placed = w0 - X.st().mats.wood; } } ok(placed === 2 && X.pieces.length === 1, 'a click places a block and takes 2 wood');
    sim(12); ok(X.aim && X.aim.y > X.pieces[0].y + 1.5, 'the next one goes on top (' + (X.aim ? (X.aim.y - X.pieces[0].y).toFixed(1) : '?') + ' m up)'); B.place(); ok(X.pieces.length === 2, 'they stack');
    X.st().mats.wood = 1; sim(2); ok(/Not enough/.test(X.aim.why || ''), 'too poor: ' + X.aim.why); ok(!B.place(), 'and it won\'t place'); rich();
    ok(B.remove() && X.pieces.length === 1, 'right click takes one back'); key('KeyT'); ok(document.querySelector('.cft-bd-tabs .on').dataset.tab === '1', 'T changes the tab'); key('Digit2'); ok(document.querySelector('.cft-bd-p.on').dataset.p === 'fan', '2 chooses the second piece');
    B.choose('flag'); sim(2); ok(!!X.aim.why, 'no base flag on the street: ' + X.aim.why); key('Escape'); ok(!B.on(), 'Esc stops'); wipe();
    // solid, climbable, walkable
    { const q = put('block', 4, 0); fall(q.x, q.z, q.y + 4); sim(30); ok(Math.abs(pp.y - q.y - 2) < 0.15 && pl.grounded, 'you stand on a block'); home(); const e = { x: q.x - 1.2, z: q.z }; W.collide(e, 0.5); ok(e.x < q.x - 1.4, 'a wall of blocks is solid'); wipe();
      const r = put('ramp', 0, -5); pl.climb = null; W.cam.yaw = pl.face = 0; let top = 0; inp.f = 1; for (let i = 0; i < 70; i++) { sim(1); top = Math.max(top, pp.y - r.y); } inp.f = 0; ok(top > 1.7, 'you walk up a ramp (' + top.toFixed(1) + ' m)'); wipe(); home(); }
    // the gadgets
    { let q = put('tramp', 3, 0); fall(q.x, q.z, q.y + 4); let up = 0; for (let i = 0; i < 40; i++) { sim(1); up = Math.max(up, pl.vy); } ok(up > 14, 'the trampoline throws you (' + up.toFixed(1) + ' m/s)'); wipe(); home();
      q = put('fan', 3, 0); fall(q.x, q.z, q.y + 1.2); let hi = 0; for (let i = 0; i < 60; i++) { sim(1); pp.x = q.x; pp.z = q.z; hi = Math.max(hi, pp.y - q.y); } ok(hi > 8 && hi < T.fanH + 5, 'the fan lifts you (' + hi.toFixed(1) + ' m)'); wipe(); home();
      q = put('cannon', 3, 0); fall(q.x, q.z, q.y + 1.6); const x0 = q.x, z0 = q.z; let far = 0; for (let i = 0; i < 110; i++) { sim(1); far = Math.max(far, Math.hypot(pp.x - x0, pp.z - z0)); } ok(cnt('cannoned') > 0 && far > 10, 'the cannon fires you (' + far.toFixed(0) + ' m)'); wipe(); home();
      clear(); q = put('zapper', 3, 0); let m = F.spawnMonster('slime', q.x + 6, q.z, { hp: 400 }), h = m.hp; m.aggro = 0; sim(60); ok(m.hp < h, 'the zapper zaps'); wipe(); clear();
      q = put('pie', 3, 0); m = F.spawnMonster('slime', q.x + 9, q.z, { hp: 400 }); h = m.hp; m.aggro = 0; let hit = false; for (let i = 0; i < 200 && !hit; i++) { sim(1); hit = m.hp < h; } ok(hit, 'the pie thrower hits'); wipe(); clear();
      F.fallback; q = put('fire', 1.5, 0); F.hurt && (s.fun.hp = 20); const hp0 = F.hp(); sim(60); ok(F.hp() > hp0 + 4, 'the campfire heals (' + hp0.toFixed(0) + ' -> ' + F.hp().toFixed(0) + ')'); wipe();
      q = put('decoy', 9, 0); m = F.spawnMonster('slime', q.x + 6, q.z, { hp: 400 }); const hq = q.hp; sim(300); ok(q.hp < hq || !X.pieces.includes(q), 'figments go for the inflatable you'); wipe(); clear();
      q = put('glue', 9, 0); m = F.spawnMonster('slime', q.x, q.z, { hp: 400 }); m.stun = 0; sim(20); ok(!!m.glueAt, 'sticky goo holds them'); wipe(); clear(); }
    { const q = put('wall', 3, 0), m = F.spawnMonster('slime', q.x, q.z + 1.0, { hp: 400 }); m.aggro = 30; pp.x = q.x; pp.z = q.z - 6; const h = q.hp; for (let i = 0; i < 150; i++) { sim(1); pp.x = q.x; pp.z = q.z - 6; } info('wall ' + h + ' -> ' + q.hp.toFixed(1) + ', figment ' + (m.z - q.z).toFixed(1) + ' m behind it'); ok(q.hp < h || m.z < q.z - 0.5, 'a wall in the way: they chew it or walk round it'); wipe(); clear(); home(); }
    { const q = put('block', 3, 0), c = { obj: null }; ok(W.trafficBlock(q.x, q.z, c, 0.1) === true, 'a car waits in front of it'); W.say = (o => (...a) => (a[0] ? o(...a) : null))(W.say); let i = 0; while (W.trafficBlock(q.x, q.z, c, 0.1) && i < 200) i++; ok(i > 20 && i < 100, 'and squeezes past after ' + (i / 10).toFixed(0) + ' s'); q.left = 0.05; sim(3); ok(!X.pieces.includes(q), 'street pieces crumble when their time is up'); }
    // the base
    { const b = W.standingNear(pp.x, pp.z, 160).find(q => q.m <= 0.5 && !q.g && q.h > 5 && q.h < 20 && Math.min(q.x1 - q.x0, q.z1 - q.z0) > 9 && W.buildingAt(q.cx, q.cz) === q);
      if (b) { rich(); pp.x = b.cx; pp.z = b.cz; pp.y = b.base + b.h + 0.1; sim(4); B.toggle(true); B.choose('flag'); W.cam.pitch = 0.5; let done = false; for (let i = 0; i < 12 && !done; i++) { W.cam.yaw = i * 0.52; sim(2); if (X.aim && !X.aim.why) done = B.place(); } ok(done && X.st().base && B.isBase(b), 'the flag claims a roof'); if (!done) info('why: ' + (X.aim && X.aim.why));
        B.choose('block'); done = false; for (let i = 0; i < 12 && !done; i++) { W.cam.yaw = i * 0.52; sim(2); if (X.aim && !X.aim.why && X.aim.base) done = B.place(); } ok(done && X.st().base.p.length === 2, 'what you build there is saved (' + X.st().base.p.length + ' pieces)'); B.toggle(false);
        const was = X.pieces.filter(q => q.base).map(q => [q.k, q.x, q.y, q.z]); X.forget(); sim(40); const now = X.pieces.filter(q => q.base).map(q => [q.k, q.x, q.y, q.z]); ok(now.length === was.length && now.every((q, i) => q[0] === was[i][0] && Math.hypot(q[1] - was[i][1], q[2] - was[i][2], q[3] - was[i][3]) < 0.1), 'it is all back after a reload, in the same place');
        ok(!G.wreck.knock(b, {}) && G.wreck.crack(b, 99, { x: b.cx, y: b.base + 2, z: b.cz }, 'mega') === null && !b.gone, 'nothing knocks your base down'); const m0 = s.money; s.day++; sim(40); ok(s.money > m0, 'visitors leave money in the morning (+' + (s.money - m0) + ')'); U.phone('build'); await sleep(80); ok(/Your base/.test(document.querySelector('[data-pbody]').textContent), 'the phone has a Build page'); await ready(); }
      else info('no flat roof here'); home(); }
    // the storm siren
    { T.raidDelay = 1; T.raidGap = 4; const q = put('siren', 4, 0); X.startRaid(q); sim(40); ok(X.raid && X.raid.wave === 1 && X.raid.live.length > 2, 'the siren calls a first wave (' + (X.raid ? X.raid.live.length : 0) + ')'); const a = X.raid.live[0], d0 = Math.hypot(a.x - q.x, a.z - q.z); sim(60); info('one figment: ' + d0.toFixed(0) + ' -> ' + Math.hypot(a.x - q.x, a.z - q.z).toFixed(0) + ' m from the siren'); ok(Math.hypot(a.x - q.x, a.z - q.z) < d0 || a.dead, 'they come for it');
      for (let i = 0; i < 60 && X.raid; i++) { for (const m of X.raid.live.slice()) if (!m.dead) F.hitMonster(m, { dmg: 1e6, type: 'bonk', word: 'X' }, { x: 1, z: 0 }); sim(20); } ok(!X.raid && cnt('raids') === 1 && X.st().best === 1, 'three waves beaten: a reward and the next level'); }
    wipe(); clear(); ok(!X.pieces.some(q => !q.base), 'the street is empty again');
  } catch (e) { ok(false, 'EXCEPTION ' + (e && e.stack || e)); }
  window.__buildDone = true;
})();
