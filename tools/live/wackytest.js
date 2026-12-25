// The ten wacky street events (cft-wacky.js), run inside the game page by tools/live/game_test.py (--wacky, and in the
// full run). A simple bot plays every event: it starts, its twist works, it pays, and it ends and leaves nothing behind
// (things in the world, hooks, your size, speeds, the timer). Results in window.__wackyOut, done flag window.__wackyDone.
window.__wackyOut = []; window.__wackyDone = false;
(async () => {
  const out = window.__wackyOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, K = G.wacky, IDS = Object.keys(D.WACKY.secs);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const pl = W.player, p = pl.pos, c = k => s.counters[k] || 0;
  const sim = n => { for (let i = 0; i < n; i++) { U.closeAll(); G.rt.busy = false; W.controls.enabled = true; for (const m of F.monsters.slice()) F.removeMonster(m); G.stepSim(1); } };
  const keys = o => Object.assign(W.input, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false }, o || {});
  const look = (x, z) => { W.cam.yaw = Math.atan2(-(x - p.x), -(z - p.z)); }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const near = l => l.slice().sort((a, b) => far(a, p) - far(b, p))[0], carPos = q => ({ x: q.obj.position.x, z: q.obj.position.z, q });
  try {
    U.closeAll(); G.rt.busy = false; W.controls.enabled = true; s.settings.sound = false;
    for (const id of G.activeMissions()) G.abandon(id);
    s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 13;
    ok(!!K && IDS.length === 10, 'the module is attached, ' + IDS.length + ' events');
    const inList = IDS.filter(id => D.EVENTS.some(e => e.id === id && e.wacky && e.w > 0));
    ok(inList.length === 10, 'all ten are in the random pool');
    ok(IDS.every(id => K.test.EV[id] && D.WACKY.goal[id] > 0 && D.WACKY.secs[id] >= 20 && D.WACKY.secs[id] <= 60), 'each has a goal and lasts 20 to 60 seconds');
    const home = G.homeSpot(); let spot = null;
    for (let i = 0; i < 400 && !spot; i++) { const q = W.randomWalkSpot(home.x, home.z, 60, 400, (x, z, sg) => sg.car && sg.w >= 9); if (q && !W.carAt(q.x, q.z, 1)) spot = q; }
    ok(!!spot, 'a street to play on'); if (!spot) spot = home;
    const go = () => { if (F.event) F.endEvent(); if (G.setRide) G.setRide(null); keys(); W.teleport(spot.x, spot.z, spot.yaw || 0); W.cam.yaw = spot.yaw || 0; W.cam.pitch = 0.25; pl.vel.set(0, 0, 0); pl.vy = 0; sim(60); };
    // what an event made and holds on to: itself, one level of lists and small records
    const made = ev => { const l = new Set(), add = o => { if (o && o.isObject3D) l.add(o); }; for (const k in ev) { const v = ev[k]; add(v); if (Array.isArray(v)) for (const q of v) { add(q); if (q && !q.isObject3D && !q.fig) { add(q.o); add(q.obj && !q.q ? q.obj : null); add(q.ring); } } else if (v && typeof v === 'object' && !v.isObject3D && !v.fig) { add(v.o); } } return l; };
    // a conga line needs four people within 60 m (M.fits): go where the most people are
    const crowd = () => { const l = W.life.peds.map(carPos), n = q => l.filter(o => far(o, q) < 50).length, q = l.sort((a, b) => n(b) - n(a))[0]; if (q) { W.teleport(q.x, q.z, 0); sim(2); } };
    const inScene = o => { for (; o; o = o.parent) if (o === W.scene) return true; return false; };

    // the bots: one frame of playing, for each event
    const BOT = {
      wgiant(ev, i) { const q = near(W.life.cars.filter(q => !K.test.cars.has(q)).map(carPos)); if (q) look(q.x, q.z); keys({ f: 1, sprint: true, jump: i % 70 === 0 }); },
      wlava(ev, i) { const l = ev.rafts.filter(r => !r.hit && r !== ev.on && r.sink < 0.5), q = near(l); if (q) look(q.x, q.z); const on = ev.on && pl.grounded; keys({ f: q ? 1 : 0, jump: !!on || i % 50 === 0 }); },
      wbeat(ev) { const T = 60 / 112, x = ev.t / T, b = Math.round(x); keys(); if (b !== ev.did && Math.abs(x - b) * T < 0.03) K.test.EV.wbeat.hit(ev); },
      wmafia(ev) { const q = near(ev.loaves.filter(l => !l.got)); if (q) look(q.x, q.z); keys({ f: q ? 1 : 0, sprint: true, jump: pl.speed < 1 && ev.t > 2 && Math.random() < 0.05 }); },
      wstrike(ev, i) { const q = near([...ev.cars].filter(([, w]) => !w.over).map(([q]) => carPos(q))); if (q) { look(q.x, q.z); if (i % 150 === 149 && far(q, p) > 6) { W.teleport(q.x + 3, q.z, 0); ev.px0 = p.x; ev.pz0 = p.z; } if (far(q, p) < 1.2 && i % 40 === 0) { p.set(q.x, q.q.obj.position.y + 4, q.z); pl.vy = -4; pl.grounded = false; } } keys({ f: q ? 1 : 0, sprint: true }); },
      wbubble(ev, i) { const l = ev.list.filter(b => !b.off); const q = near(l.filter((b, j) => j % 5 === 0 && far(b, p) > 2)); if (q && i % 12 === 0) look(q.x, q.z); keys({ f: 1, jump: i % 25 === 0 }); },
      whand(ev) { keys(); if (ev.act === 'five' && ev.st === 1 && ev.a > 1.2) { look(ev.h.position.x, ev.h.position.z); keys({ f: far(ev.h.position, p) > 4 ? 1 : 0 }); if (far(ev.h.position, p) < 7) G.attack(); } },
      wkitten(ev, i) { keys(); const l = ev.yarn.filter(y => !y.got), q = l[Math.floor(i / 120) % l.length]; if (q) { look(q.x, q.z); W.cam.pitch = Math.atan2(1.23, Math.max(2, far(q, p))); } },
      wball(ev, i) { if (!ev.on) { const r = K.interaction({ x: ev.b.x, z: ev.b.z }); if (r) r.fn(); } if (i % 15 === 0) { const e = near(ev.food.filter(f => !f.got)); if (e) look(e.x, e.z); } keys({ f: 1, sprint: true }); },
      wconga(ev, i) { const q = near(W.life.peds.filter(q => !q.ctl && q.type !== 'bike' && q.type !== 'skate').map(carPos)); if (q) look(q.x, q.z); keys({ f: 1, sprint: true, jump: pl.speed < 1 && i % 20 === 0 }); },
    };
    // proof that the twist itself is running, seen at least once in the first part
    const TWIST = {
      wgiant: ['you grow to the size of a house', ev => W.bigK > 5 && W.avatar.scale.x > 5],
      wlava: ['the street is lava, donut floats to stand on', ev => ev.sheet.parent && ev.rafts.length > 5 && ev.on && pl.grounded],
      wbeat: ['the buildings sway and people dance', ev => W.sway.x !== 0 && W.life.peds.some(q => q.holdPose === 'dance')],
      wmafia: ['the Don lands and wants bread', ev => ev.birds.length > 3 && ev.birds[0].h < 0.1 && ev.loaves.length === ev.goal],
      wstrike: ['cars stand up on legs', ev => [...ev.cars.values()].some(w => w.up > 0.8)],
      wbubble: ['bubbles cover the street and pop', ev => ev.laid && ev.list.some(b => b.off)],
      whand: ['the hand lifts a car', ev => ev.car && ev.ct && ev.car.obj.position.y > W.groundAt(ev.car.obj.position.x, ev.car.obj.position.z) + 3],
      wkitten: ['the kitten leaps at the dot', ev => ev.c.st === 'leap'],
      wball: ['you ride it and things stick', ev => ev.on && ev.stuck.length + ev.folk.length > 0],
      wconga: ['people line up behind you', ev => ev.line.length > 1],
    };
    if (W.sway.x) info('sway was on before the start');
    for (const id of IDS) {
      let ev = null;
      for (let k = 0; k < 6 && !ev; k++) { go(); if (k) sim(200); if (id === 'wconga') crowd(); if (F.startEvent(id)) ev = F.event; }
      ok(!!ev && ev.wacky && ev.id === id, id + ' starts'); if (!ev) continue;
      const on0 = id === 'wstrike' ? ev.on0 : W.onTraffic, wins = c('wackywins'), xp0 = s.rpg && s.xp, home0 = { x: p.x, z: p.z }; let twist = false, over = 0, all = new Set(), wonAt = 0, bad = 0, wins1 = 0;
      const moneyF = G.addMoney; let paid = 0; G.addMoney = (n, w) => { if (/^from /.test(w || '')) paid += n; return moneyF(n, w); };
      for (let i = 0; i < ev.secs * 30 + 60; i++) {
        if (F.event !== ev) { over = i; break; }
        if (id !== 'wball' && id !== 'wconga' && far(home0, p) > 150) W.teleport(spot.x, spot.z, spot.yaw || 0), ev.px0 = p.x, ev.pz0 = p.z;
        BOT[id](ev, i); sim(1); if (F.event !== ev) { over = i + 1; break; }
        if (!twist && TWIST[id][1](ev)) twist = true; if (i % 30 === 0) for (const o of made(ev)) all.add(o);
        if (ev.won && !wonAt) { wonAt = ev.t; wins1 = c('wackywins') - wins; }
        if (!isFinite(p.x + p.y + p.z) || p.y < W.groundAt(p.x, p.z) - 3) bad++;
      }
      G.addMoney = moneyF; keys();
      ok(twist, id + ': ' + TWIST[id][0]); ok(ev.n > 0 || ev.tips > 0, id + ': playing it scores (' + Math.floor(ev.n) + ' of ' + ev.goal + (wonAt ? ', won after ' + wonAt.toFixed(0) + ' s' : ', not won by the bot') + ')');
      ok(paid > 0 && (!wonAt || wins1 === 1), id + ': it pays (' + paid + ')'); ok(over > 0 && ev.t <= 62, id + ': it ends by itself after ' + ev.t.toFixed(0) + ' s'); ok(!bad, id + ': you never fall out of the world');
      if (F.event === ev) F.endEvent(); sim(220);
      const left = [...all].filter(inScene), why = [];
      if (left.length) why.push(left.length + ' things in the scene'); if (K.test.busy()) why.push('busy ' + K.test.busy()); if (W.bigK) why.push('bigK'); if (Math.abs(W.avatar.scale.x - 1) > 0.01) why.push('size ' + W.avatar.scale.x); if (W.standOn) why.push('standOn');
      if (W.sway.x || W.sway.y || W.sway.w) why.push('sway'); if (W.onTraffic !== on0) why.push('onTraffic'); if (K.speedMul() !== 1) why.push('speed'); if (K.interaction(p)) why.push('prompt'); if (ev.mine.length) why.push('mine');
      const odd = W.life.cars.filter(q => q.max < 3 && ev.cars && ev.cars.has && ev.cars.has(q)); if (odd.length) why.push('slow cars'); const st = W.life.peds.filter(q => q.ctl && !F.event); if (st.length && id !== 'wball') why.push(st.length + ' people still held');
      ok(!why.length, id + ': nothing left behind' + (why.length ? ': ' + why.join(', ') : '')); const g = W.standAt(p.x, p.z); for (let k = 0; k < 12 && !pl.grounded && !pl.climb; k++) sim(40); if (pl.climb) info(id + ': the bot was climbing a wall at the end'); ok(pl.grounded || pl.climb, id + ': you stand on your own feet again' + (pl.grounded ? '' : ' (y ' + (p.y - W.standAt(p.x, p.z)).toFixed(2) + ' over the ground, vy ' + pl.vy.toFixed(1) + ', climb ' + !!pl.climb + ')'));
    }
    // the Don can be faced and paid: he comes to you, looking about never moves him, and he follows when you leave
    {
      let ev = null; for (let k = 0; k < 6 && !ev; k++) { go(); if (k) sim(200); if (F.startEvent('wmafia')) ev = F.event; }
      const b = ev && ev.birds[0], m0 = s.money; if (!ev) ok(false, 'the Don comes back'); else {
        s.money = Math.max(s.money, ev.fee * 3); sim(230); ok(far(b, p) < 4.6 && !!K.interaction(p), 'the Don walks up to you and can be paid (' + far(b, p).toFixed(1) + ' m)');
        const x = b.x, z = b.z; let moved = 0, lost = 0; for (let i = 0; i < 90; i++) { pl.face += 0.14; W.cam.yaw += 0.14; keys(); sim(1); moved = Math.max(moved, Math.hypot(b.x - x, b.z - z)); if (!K.interaction(p)) lost++; }
        ok(moved < 0.6 && !lost, 'turn all the way round: he stays put and payable (moved ' + moved.toFixed(2) + ' m, ' + lost + ' frames out of reach)');
        let q = null; for (let k = 0; k < 40 && !q; k++) q = F.streetSpot(p.x, p.z, 12, 24); if (!q) ok(false, 'a spot to walk off to'); else { W.teleport(q.x, q.z, 0); let best = 1e9; for (let i = 0; i < 180; i++) { sim(1); best = Math.min(best, far(b, p)); } ok(best < 8, 'walk off and he follows (' + best.toFixed(1) + ' m)'); }
        look(b.x, b.z); for (let i = 0; i < 120 && !K.interaction(p); i++) { look(b.x, b.z); keys({ f: 1 }); sim(1); } keys(); pl.face = Math.atan2(-(b.x - p.x), -(b.z - p.z)); ok(!!K.faced(p), 'face him and he comes before shop doors'); pl.face += Math.PI; ok(!K.faced(p), 'turn your back and the shop door wins again'); const pr = K.interaction(p), cash = s.money; ok(!!pr, 'walk at him and he lets you'); if (pr) { pr.fn(); ok(ev.done && s.money < cash, 'slip him cash and the deal is done'); }
        if (F.event === ev) F.endEvent(); sim(220);
      } s.money = Math.max(s.money, m0);
    }
    // stopped half-way, and won for certain: every one pays its prize once
    for (const id of IDS) {
      let ev = null; for (let k = 0; k < 6 && !ev; k++) { go(); if (k) sim(200); if (id === 'wconga') crowd(); if (F.startEvent(id)) ev = F.event; } if (!ev) { ok(false, id + ' starts again'); continue; }
      sim(130); const all = made(ev), w0 = c('wackywins'), m0 = s.money; ev.tips = 1e6; ev.n = ev.goal - 1; K.test.EV[id] && (F.event === ev) && (() => { ev.won = false; })(); const cap = G.addMoney; let most = 0; G.addMoney = (n, w) => { most = Math.max(most, n); return cap(n, w); }; F.endEvent(); G.addMoney = cap; sim(220);
      const left = [...all].filter(inScene).length; ok(!left && !K.test.busy() && !W.standOn && !W.bigK && !F.event && most > 0 && most <= D.WACKY.cap * 12, id + ': stopped half-way, it tidies up and the tips are capped (' + most + (left ? ', left ' + left : '') + ')');
    }
    // it gives way: a car, a dying hero
    go(); const had = s.owned.car; s.owned.car = 1; G.setRide('car'); sim(3); const inCar = K.fits('wlava'); G.setRide(null); if (!had) delete s.owned.car; ok(!inCar, 'no foot events while you drive'); go(); ok(K.fits('wlava'), 'and they are back on foot');
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.__wackyDone = true;
})();
