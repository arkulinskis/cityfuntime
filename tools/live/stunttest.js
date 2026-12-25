// The stunt update (2026-11-19), run inside the game page by tools/live/game_test.py (--stunt, and last in the full run):
// stunt courses pop up when you get in a car and go when you get out, boost arrows, launching off a ramp, flying through
// the ring of fire it was built for, a clean landing that scores, a flip, a barrel roll with Space, a wipeout that
// settles upright, a hop, a fire alley, the feel round (2026-12-24: gas held off a ramp lands, a loop, a corkscrew, a spring
// pad, a drift you steer with its burst, a wall scrape, lining up with a ramp, a close call, the dashboard), the minimap, the Stunts phone app, the missions.
// Results in window.__stuntOut, done flag window.__stuntDone.
window.__stuntOut = []; window.__stuntDone = false;
(async () => {
  const out = window.__stuntOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, St = G.stunt, TS = D.TUNE.stunt, TAU = Math.PI * 2;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  delete window.CFT_TEST.campaign;
  async function drain() {
    for (let i = 0; i < 60; i++) {
      await sleep(70);
      const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (c) { c.querySelector('[data-k]').click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(120); if (!document.querySelector('.cft-ov')) return; }
    }
  }
  const pp = W.player.pos, c = k => s.counters[k] || 0, inp = W.input;
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const keys0 = () => { inp.f = inp.b = inp.l = inp.r = 0; inp.jx = inp.jy = 0; inp.jump = false; inp.sprint = false; };
  const wipeCourses = () => { for (const cc of St.courses.slice()) St.test.drop(cc); };
  try {
    ok(!!St, 'the stunt module is attached (G.stunt)');
    await ready(); clear();
    for (const id of G.activeMissions()) G.abandon(id);
    if (!s.m['c1-couch'] || s.m['c1-couch'].s !== 'done') s.m['c1-couch'] = { s: 'done', done: 1 };
    s.clock = 12; s.money = 5000;
    const home = G.homeSpot();
    G.setRide(null); sim(20);
    ok(St.courses.filter(q => !q.out).length === 0 && W.ramps.length === 0, 'on foot: no stunt courses');

    // ---------- getting in a car makes them pop up
    s.owned.car = true;
    const sp0 = W.randomWalkSpot(home.x, home.z, 20, 160, (x, z, sg) => sg.car && sg.w >= 7) || { x: home.x, z: home.z, yaw: 0 };
    W.teleport(sp0.x, sp0.z, sp0.yaw); sim(10);
    G.setRide('car'); sim(2);
    const n1 = St.courses.filter(q => !q.out).length;
    ok(n1 >= 3, 'getting in a car pops up stunt courses around you (' + n1 + ': ' + St.courses.map(q => q.kind).join(', ') + ')');
    sim(50);
    ok(W.ramps.length > 0 && W.ramps.every(r => r.k >= 0.999), 'their ramps have risen out of the road and carry cars (' + W.ramps.length + ' ramps)');
    ok(St.courses.some(q => q.rings.length), 'at least one has a ring of fire');
    const mk = []; St.markers(mk);
    ok(mk.length === St.courses.filter(q => !q.out).length, 'they show on the minimap (' + mk.length + ' markers)');

    // ---------- a controlled ramp: boost, launch, through the ring, land
    const cnt0 = TS.count, cntL = TS.countLow; TS.count = 0; TS.countLow = 0;   // no new random courses during the checks
    W.life.maxCars = 0; for (const c of W.life.cars.splice(0)) W.removeObj(c.obj);   // an empty road: traffic is solid since 2026-12-24
    wipeCourses();
    let course = null;
    for (let i = 0; i < 400 && !course; i++) {
      const q = W.randomWalkSpot(pp.x, pp.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && !sg.br && sg.L >= 30);
      if (!q) continue;
      const ux = -Math.sin(q.yaw), uz = -Math.cos(q.yaw);
      course = St.spawn('ramp', q.x, q.z, ux, uz) || St.spawn('ramp', q.x, q.z, -ux, -uz);
    }
    ok(!!course, 'a ramp with a ring of fire fits on a street here');
    if (course) {
      sim(25);
      const r = course.ramp, yaw = Math.atan2(-course.ux, -course.uz);
      info('ramp ' + r.L + ' m long, ' + r.H + ' m high, built for ' + r.ref.toFixed(1) + ' m/s; ring at ' + course.rings.map(q => q.y.toFixed(1) + ' m').join(', ') + '; lands ' + (course.eye ? 'on a bullseye' : 'somewhere'));
      const run = async (onAir) => {
        W.teleport(r.x - course.ux * 32, r.z - course.uz * 32, yaw); sim(3);
        keys0(); inp.f = 1;
        let boosted = false, launched = null;
        for (let i = 0; i < 160 && !launched; i++) { sim(1); if (W.player.boostT > 0) boosted = true; if (W.carAir()) launched = W.carAir(); }
        inp.f = 0;
        let landed = false;
        if (launched && onAir) onAir(launched);
        for (let i = 0; i < 260 && W.carAir(); i++) sim(1);
        landed = !W.carAir();
        return { boosted, launched, landed };
      };
      const fr0 = c('firerings'), st0 = c('stunts'), $0 = s.money;
      const a = await run();
      ok(a.boosted, 'the blue arrows boost you (boostT)');
      ok(!!a.launched && a.launched.why === 'ramp', 'off the lip you fly (vy ' + (a.launched ? a.launched.vy0.toFixed(1) : '-') + ' m/s)');
      ok(a.landed, 'and come back down');
      ok(c('firerings') > fr0, 'straight off the ramp at the boosted speed goes THROUGH the ring of fire (firerings ' + c('firerings') + ')');
      ok(c('stunts') > st0 && s.money > $0, 'the landing counts as a stunt and pays (' + (s.money - $0) + ' coins)');
      ok(s.stunt.best.pts > 0 && /FIRE/.test(s.stunt.best.name), 'best stunt saved: ' + s.stunt.best.name + ' (' + s.stunt.best.pts + ' pts)');
      ok(Math.abs(W.player.pitch) < 0.3 && W.player.grounded, 'wheels down, level again');

      // a flip (set mid-air, then the assist levels the car out)
      sim(20);
      const fl0 = c('flips');
      const b = await run(air => { sim(4); air.pitch = -TAU + 0.15; });
      ok(b.landed && c('flips') === fl0 + 1, 'a front flip in the air lands and counts (flips ' + c('flips') + ')');

      // a barrel roll with Space
      sim(20);
      const rl0 = c('rolls');
      const d = await run(() => { sim(3); inp.jump = true; sim(1); });
      ok(d.landed && c('rolls') === rl0 + 1, 'Space in the air = a barrel roll that counts (rolls ' + c('rolls') + ')');

      // a wipeout: land on the roof
      sim(20);
      const wp0 = c('wipeouts'), st1 = c('stunts');
      let settled = false;
      W.onCarSettle = (orig => function (x) { settled = true; if (orig) orig(x); })(W.onCarSettle);
      const e = await run(air => { sim(4); air.roll = Math.PI; air.rollTo = Math.PI; });
      for (let i = 0; i < 200 && W.carAir(); i++) sim(1);
      ok(c('wipeouts') === wp0 + 1 && c('stunts') === st1, 'landing on the roof = WIPEOUT, not a stunt');
      ok(settled && !W.carAir() && W.player.grounded && Math.abs(W.player.pitch) < 0.05, 'the car tumbles, then settles upright');
    }

    // ---------- a hop with Space
    sim(10); keys0();
    const hp0 = c('carhops');
    { const q = W.randomWalkSpot(pp.x, pp.z, 5, 200, (x, z, sg) => sg.car && sg.w >= 7 && sg.L >= 30); if (q) W.teleport(q.x, q.z, q.yaw); sim(3); }
    inp.f = 1; sim(30); info('speed before the hop ' + W.player.speed.toFixed(1) + ' m/s'); inp.sprint = true; inp.jump = true; sim(1); inp.sprint = false;
    ok(!!W.carAir() && W.carAir().why === 'hop' && c('carhops') === hp0 + 1, 'Shift + Space on the road = a little hop');
    inp.f = 0; for (let i = 0; i < 120 && W.carAir(); i++) sim(1);
    ok(!W.carAir(), 'and you land');

    // ---------- a fire alley: rings standing on the road
    wipeCourses();
    let alley = null;
    for (let i = 0; i < 400 && !alley; i++) {
      const q = W.randomWalkSpot(pp.x, pp.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && !sg.br && sg.L >= 50);
      if (!q) continue;
      const ux = -Math.sin(q.yaw), uz = -Math.cos(q.yaw);
      alley = St.spawn('alley', q.x, q.z, ux, uz) || St.spawn('alley', q.x, q.z, -ux, -uz);
    }
    if (alley) {
      sim(25);
      const fr1 = c('firerings');
      W.teleport(alley.x - alley.ux * 20, alley.z - alley.uz * 20, Math.atan2(-alley.ux, -alley.uz)); sim(3);
      keys0(); inp.f = 1;
      for (let i = 0; i < 160 && c('firerings') < fr1 + 3; i++) sim(1);
      keys0();
      ok(c('firerings') >= fr1 + 2, 'driving down a fire alley goes through its rings (' + (c('firerings') - fr1) + ' of 3)');
    } else info('no straight street long enough for a fire alley here: skipped');

    // ---------- the feel round (2026-12-24): "part of fun is control"
    const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), P = W.player;
    const put = kind => { wipeCourses(); let k = null; for (let i = 0; i < 500 && !k; i++) { const q = W.randomWalkSpot(pp.x, pp.z, 10, 370, (x, z, sg) => sg.car && sg.w >= 7 && !sg.br && sg.L >= 34); if (!q) continue; const ux = -Math.sin(q.yaw), uz = -Math.cos(q.yaw); k = St.spawn(kind, q.x, q.z, ux, uz) || St.spawn(kind, q.x, q.z, -ux, -uz); } if (k) sim(25); return k; };
    const from = (k, back, side, turn) => { keys0(); const nx = -k.uz, nz = k.ux; W.teleport(k.x - k.ux * back + nx * side, k.z - k.uz * back + nz * side, Math.atan2(-k.ux, -k.uz) + turn); W.controls.enabled = true; sim(2); };
    { const k = put('ramp'); if (k) { // the gas stays down the whole way: no accidental flip; and a run-up that starts crooked and off to the side still gets there
      let good = 0; const w0 = c('wipeouts');
      for (const [sd, tn] of [[0, 0], [1.6, 0.1], [-1.6, -0.1], [1.2, -0.12]]) { from(k, 34, sd, tn); inp.f = 1; const f0 = c('firerings'); let up = false; for (let i = 0; i < 300; i++) { sim(1); if (W.carAir()) up = true; else if (up) break; } if (up && c('firerings') > f0) good++; }
      keys0(); ok(good >= 3 && c('wipeouts') === w0, 'gas held all the way, starting crooked: ' + good + ' of 4 runs line up, go through the ring and land (wipeouts ' + (c('wipeouts') - w0) + ')'); } else info('no room for a ramp here'); }
    { const k = put('loop'); if (k) {
      from(k, 30, -1.7, 0); inp.f = 1; const l0 = c('loops'); let top = 0, upside = 0;
      for (let i = 0; i < 240 && c('loops') === l0; i++) { sim(1); if (P.loop) { top = Math.max(top, pp.y - k.loop.y0); upside = Math.max(upside, P.loop.th); } }
      ok(c('loops') === l0 + 1 && top > k.loop.R * 1.9 && upside > 5, 'the loop: up ' + top.toFixed(1) + ' m, over the top and out the other side');
      sim(6); ok(!P.loop && P.grounded && P.speed > 15 && Math.abs(angd(P.heading, Math.atan2(-k.ux, -k.uz))) < 0.4, 'out of the loop: on the road at ' + P.speed.toFixed(0) + ' m/s, pointing down the street'); keys0(); } else info('no flat street wide enough for a loop here'); }
    for (const [kind, key] of [['corkscrew', 'rolls'], ['spring', 'stunts']]) { const k = put(kind); if (!k) { info('no room for a ' + kind + ' here'); continue; }
      from(k, 32, 0, 0); inp.f = 1; const n0 = c(key), w0 = c('wipeouts'), f0 = c('firerings'); let up = null; for (let i = 0; i < 300; i++) { sim(1); if (W.carAir()) up = up || W.carAir(); else if (up) break; }
      keys0(); ok(!!up && c(key) > n0 && c('firerings') > f0 && c('wipeouts') === w0, kind + ': ' + (up ? 'launched (' + up.why + ')' : 'no launch') + ', through its ring, landed (' + key + ' +' + (c(key) - n0) + ')'); }
    wipeCourses();
    { const q = W.randomWalkSpot(pp.x, pp.z, 5, 300, (x, z, sg) => sg.car && sg.w >= 7 && W.clearAt(x, z, 2.5)) || { x: pp.x, z: pp.z, yaw: 0 }; W.teleport(q.x, q.z, q.yaw); sim(2);
      const X = pp.x, Z = pp.z, hold = n => { for (let i = 0; i < n; i++) { pp.x = X; pp.z = Z; sim(1); } }, turn = steer => { P.speed = 18; P.heading = P.moveYaw = q.yaw; P.drift = null; P.yawRate = P.steer = 0; inp.f = 1; inp.r = 1; inp.hold = true; hold(8); inp.r = steer > 0 ? 1 : 0; inp.l = steer < 0 ? 1 : 0; const h = P.moveYaw; hold(20); const w = Math.abs(angd(P.moveYaw, h)); return w; };
      const wide = turn(-1); inp.hold = false; inp.l = inp.r = 0; hold(20); const tight = turn(1);
      ok(!!P.drift && tight > wide * 2 && wide < 0.6, 'a drift is steered: in = ' + tight.toFixed(2) + ' rad, out = ' + wide.toFixed(2) + ' rad in the same time');
      hold(45); const tier = P.drift ? P.drift.tier : 0, d0 = c('drifts'); inp.hold = false; inp.r = 0; hold(3);
      ok(tier >= 1 && c('drifts') === d0 + 1 && P.boostT > 0, 'letting go of a charged drift (level ' + tier + ') gives a burst of speed'); hold(20);
      ok(Math.abs(angd(P.heading, P.moveYaw)) < 0.06 && P.speed > 14, 'and the car grips again at ' + P.speed.toFixed(0) + ' m/s'); keys0(); inp.hold = false; }
    { // scraping along a wall keeps most of the speed
      let best = 0; for (let i = 0; i < 40 && best < 10; i++) { const q = W.randomWalkSpot(pp.x, pp.z, 10, 400, (x, z, sg) => sg.car && sg.L >= 30); if (!q) continue; W.teleport(q.x, q.z, q.yaw + 0.4); P.speed = 20; inp.f = 1; const t0 = W.lastHit || 0; let hit = false; for (let j = 0; j < 45; j++) { sim(1); if ((W.lastHit || 0) !== t0) hit = true; } if (hit) best = Math.max(best, P.speed); }
      keys0(); ok(best > 10, 'scraping along a house keeps you going (' + best.toFixed(0) + ' m/s after it, it was 1)'); }
    { // a parked car standing across the road never holds you there
      const q = W.randomWalkSpot(pp.x, pp.z, 10, 300, (x, z, sg) => W.borrowable(x, z, 25)), k = q && W.borrowable(q.x, q.z, 25);
      if (k) { const d = 9; W.teleport(k.x - k.uz * d, k.z + k.ux * d, 0); P.heading = P.moveYaw = Math.atan2(-(k.x - pp.x), -(k.z - pp.z)); P.speed = 8; inp.f = 1; let still = 0, worst = 0; for (let i = 0; i < 150; i++) { const x = pp.x, z = pp.z; sim(1); still = Math.hypot(pp.x - x, pp.z - z) < 0.02 ? still + 1 : 0; worst = Math.max(worst, still); }
        keys0(); ok(worst < 55, 'head-on into the side of a parked car: never stuck for long (at most ' + (worst / 30).toFixed(1) + ' s)'); } else info('no parked car near'); }
    { // nose-on into a wall at speed: a crash (toxic round 3), and no praise for a drift that ends in one
      let hit = null; const why = [0, 0, 0, 0]; for (let i = 0; i < 3000 && !hit; i++) { why[0]++; const q = W.randomWalkSpot(pp.x, pp.z, 10, 400, (x, z, sg) => sg.car && sg.w >= 7); if (!q) continue; why[1]++;
        for (const e of [1, -1]) { const a = q.yaw + e * Math.PI / 2, fx = -Math.sin(a), fz = -Math.cos(a); let d = 0; while (d < 24 && !W.heightAt(q.x + fx * d, q.z + fz * d)) d += 0.25; if (d < 24) why[2]++; let free = d > 5 && d < 20 && !!W.buildingAt(q.x + fx * (d + 0.5), q.z + fz * (d + 0.5), 0.5); if (free) why[3]++; for (let k = 0; k < d && free; k++) if (W.propNear(q.x + fx * k, q.z + fz * k, 2.2, { cars: true })) free = false; if (free) { hit = { x: q.x, z: q.z, a }; break; } } }
      if (hit) {
        W.teleport(hit.x, hit.z, hit.a); sim(2); W.teleport(hit.x, hit.z, hit.a); P.heading = P.moveYaw = hit.a; P.speed = 28; inp.f = 1; G.rt.hitstop = 0;
        const said = [], pop0 = W.pop, d1 = c('drifts'), old = W.onCarCrash; let crashed = 0; W.onCarCrash = function (v) { crashed = v; return old.apply(this, arguments); }; W.pop = function (x, y, z, t) { const f = pop0.apply(this, arguments); said.push([t, f]); return f; };
        P.drift = { dir: 1, t: 1, ch: 1.2, tier: 1 }; inp.hold = true; let low = 0, stop = 0; for (let i = 0; i < 40; i++) { sim(1); if (P.drift) P.moveYaw = P.heading = hit.a; low = Math.min(low, P.speed); stop = Math.max(stop, G.rt.hitstop || 0); } inp.hold = false;
        ok(crashed > D.TUNE.drive.crashV && low < -3 && stop > 0, 'into a wall at ' + Math.round(crashed * 3.6) + ' km/h: a short freeze, and it bounces back (' + low.toFixed(1) + ' m/s)');
        ok(!said.some(q => D.STUNT.DRIFT.includes(q[0])) && c('drifts') === d1, 'no praise for a drift into a wall (' + said.map(q => q[0]).join(', ') + ')');
        sim(60); ok(Math.abs(P.speed) > 3, 'and it drives on: ' + P.speed.toFixed(0) + ' m/s two seconds later'); keys0();
        // praise that was already on the screen goes when the speed halves right after it
        const q = W.randomWalkSpot(pp.x, pp.z, 10, 300, (x, z, sg) => sg.car && sg.w >= 7 && sg.L > 40); if (q) W.teleport(q.x, q.z, q.yaw); inp.f = 1; P.speed = 20; sim(20); said.length = 0; W.onDrift(1);
        const f = (said.find(q => D.STUNT.DRIFT.includes(q[0])) || [])[1], v = P.speed; if (f) { P.speed = 0; inp.f = 0; sim(2); ok(f.t >= f.life, 'a full stop right after a drift takes the words back (' + v.toFixed(0) + ' m/s -> ' + P.speed.toFixed(0) + ')'); } else info('the drift words had no room on the screen: not checked');
        W.pop = pop0; W.onCarCrash = old; keys0();
      } else info('no free wall near: the crash was not checked (' + why.join(' ') + ')'); }
    { // nitro and the dashboard
      const q = W.randomWalkSpot(pp.x, pp.z, 5, 300, (x, z, sg) => sg.car && sg.w >= 7) || { x: pp.x, z: pp.z, yaw: 0 }; W.teleport(q.x, q.z, q.yaw); sim(2); const X = pp.x, Z = pp.z; P.nitro = 1; inp.f = 1; inp.sprint = true;
      for (let i = 0; i < 60; i++) { pp.x = X; pp.z = Z; sim(1); } const fast = P.speed, left = P.nitro, box = document.querySelector('[data-drive]');
      ok(left < 0.6 && fast > W.ride().run * 1.05, 'Shift = nitro: ' + fast.toFixed(0) + ' m/s, gauge down to ' + left.toFixed(2)); ok(!!box && !box.hidden && +document.querySelector('[data-dkmh]').textContent > 60, 'the dashboard shows ' + (box ? box.textContent.trim() : '-')); keys0(); }
    sim(30);

    // ---------- getting out: they shrink away
    TS.count = cnt0; TS.countLow = cntL;
    G.setRide(null); sim(20);
    ok(St.courses.length === 0 && W.ramps.length === 0 && W.loops.length === 0 && W.stuntLanes.length === 0 && document.querySelector('[data-drive]').hidden, 'getting out of the car: the courses shrink away');
    G.setRide('car'); sim(3);
    ok(St.courses.filter(q => !q.out).length > 0, 'back in: new ones pop up');
    G.setRide(null); sim(20);

    // ---------- phone app, missions, achievements
    U.phone('stunt'); await sleep(200);
    const body = document.querySelector('.cft-phone-body');
    ok(!!body && /Best stunt/.test(body.textContent) && /barrel roll/i.test(body.textContent), 'phone -> 🏁 Stunts shows your best stunt and how to do tricks');
    U.closeAll(); await drain();
    ok(D.MISSIONS.some(m => m.id === 's-stunts') && D.MISSIONS.some(m => m.id === 's-mega'), 'two stunt missions from Kai (s-stunts, s-mega)');
    ok(D.RPG.ACH.filter(a => a.cat === 'Stunts').length >= 6, 'stunt achievements exist');
    U.clearBanners();
  } catch (e) {
    ok(false, 'stunttest crashed: ' + (e && e.stack || e));
  }
  keys0();
  window.__stuntDone = true;
})();
