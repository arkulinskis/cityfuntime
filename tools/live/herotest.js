// The main character update (2026-11-17), run inside the game page by tools/live/game_test.py (in the full run, or alone
// with --hero): faster walking, the wind-up / block / perfect parry / dodge combat, smashing things (session only),
// borrowing and parking cars, Tom Hearton's + grocery outposts, the hype (words, ticker, swagger, main character mode,
// fans, gifts), GTA mission blips, shields, mystery missions. Results in window.__heroOut, done flag window.__heroDone.
window.__heroOut = []; window.__heroDone = false;
(async () => {
  const out = window.__heroOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, R = G.rpg, H = G.hero;
  const sim = n => G.stepSim(n);
  const T = window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: true });
  async function drain() {
    for (let i = 0; i < 60; i++) {
      await sleep(70);
      const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (c) { c.querySelector('[data-k]').click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(120); if (!document.querySelector('.cft-ov')) return; }
    }
  }
  const pp = W.player.pos, c = k => s.counters[k] || 0;
  const face = (x, z) => { W.player.face = W.player.heading = Math.atan2(-(x - pp.x), -(z - pp.z)); };
  const clear = () => { for (const m of F.monsters.slice()) { m.t = 1e9; m.event = 1; } sim(3); };
  // the nearest smashable thing / borrowable car, searching a grid around the player
  const findNear = (fn, R0) => { for (let r = 2; r < (R0 || 120); r += 3) for (let a = 0; a < 6.28; a += 0.35) { const e = fn(pp.x + Math.cos(a) * r, pp.z + Math.sin(a) * r); if (e) return e; } return null; };
  try {
    U.closeAll(); await drain(); G.rt.busy = false;
    for (const id of G.activeMissions()) G.abandon(id);
    if (!s.m['c1-couch'] || s.m['c1-couch'].s !== 'done') s.m['c1-couch'] = { s: 'done', done: 1 };
    s.clock = 12; s.happy = 60; W.controls.enabled = true;
    const home = G.homeSpot();
    const out1 = W.randomWalkSpot(home.x, home.z, 150, 240) || { x: home.x + 180, z: home.z }; W.teleport(out1.x, out1.z); sim(40);
    G.setRide(null);

    // ---------- faster by default
    ok(D.WALK.walk >= 8 && W.ride().walk === D.WALK.walk && W.ride().run >= 15, 'walking ' + W.ride().walk + ' m/s, sprinting ' + W.ride().run + ' m/s (was 6.2 / 12.5)');

    // ---------- combat: the wind-up, a perfect parry, a block, a dodge, a clean hit, the counter
    clear(); s.fun.hp = F.maxHp();
    const f0 = { x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) };
    let m = F.spawnMonster('brute', pp.x + f0.x * 1.8, pp.z + f0.z * 1.8, { event: 600, lvl: 1 });
    F.windUp(m);
    ok(m.wind > 0.4 && !!m.tele && !!m.ring, 'a figment in reach winds up first: a red ❗ and a ring (' + m.wind.toFixed(2) + ' s)');
    // tough until you dodged it, then wide open (2026-12-26): the same swing on the same figment
    m.hp = m.mhp = 999; m.event = 600; const L0 = s.xp; s.xp = G.xpAt(6); const swing = () => { m.stun = 5; m.x = pp.x + f0.x * 1.8; m.z = pp.z + f0.z * 1.8; face(m.x, m.z); sim(30); s.fun.combo = 0; const a = m.hp; G.attack(); sim(2); return a - m.hp; };
    let hp0 = F.hp(), r; const shut = swing(); F.crack(m, 'dodge'); const open = swing();
    ok(shut > 0 && F.isOpen(m) && open > shut * 2, 'a guarded figment shrugs most of it off (' + shut.toFixed(2) + '), after a dodge the same swing does ' + open.toFixed(2));
    sim(60 * 5); ok(!F.isOpen(m), 'it closes up again'); s.xp = L0;
    m.wind = m.recover = m.stun = m.grab = 0; F.windUp(m); { let to = null; for (let a = 0; a < 6.28 && !to; a += 0.4) { const q = { x: m.x + Math.cos(a) * 9, z: m.z + Math.sin(a) * 9 }; if (W.clearAt(q.x, q.z, 0.6)) { W.teleport(q.x, q.z); if (!F.walled(m)) to = q; } } }   // 9 m away in the open: behind a house it would not strike at all
    hp0 = F.hp(); const dg0 = c('dodges');
    const mk = m.from || m.mark; r = F.strike(m);
    if (r !== 'dodge') info('strike said ' + r + ', walled ' + F.walled(m) + ', wind ' + (m.wind || 0).toFixed(2) + ', awake ' + F.awake() + ', from ' + JSON.stringify(mk || null) + ', me ' + pp.x.toFixed(1) + ' ' + pp.z.toFixed(1) + ', t ' + G.rt.t.toFixed(2) + ', dodges +' + (c('dodges') - dg0));
    ok(r === 'dodge' && c('dodges') === dg0 + 1 && F.hp() === hp0, 'stepping out of reach before the strike = DODGED');
    W.teleport(m.x + f0.x * -1.5, m.z + f0.z * -1.5); hp0 = F.hp();
    r = F.strike(m);
    ok(r === 'hit' && F.hp() < hp0, 'no dodge: it hits (-' + (hp0 - F.hp()).toFixed(1) + ')');
    // left alone, it really winds up and strikes by itself
    clear(); s.fun.hp = F.maxHp(); m = F.spawnMonster('slime', pp.x + 1.5, pp.z + 1.5, { event: 600, lvl: 1 });
    let sawWind = false; hp0 = F.hp();
    for (let i = 0; i < 120 && F.hp() >= hp0; i++) { sim(2); if (m.wind > 0) sawWind = true; }
    ok(sawWind && F.hp() < hp0, 'a figment walks up, winds up and strikes on its own');
    ok(!!document.querySelector('[data-dodge]') && !document.querySelector('[data-block]'), 'a 🤸 dodge button for thumbs, no shield button');
    clear(); s.fun.hp = F.maxHp();

    // ---------- shields (the new off-hand slot)
    const sh = R.add(R.makeGear(3, 6, 'hand', { base: 'pan' }), 'test'); R.equip(sh.id); R.mark();
    const av = W.avatar.children.find(o => o.userData && o.userData.kind === 'person');
    ok(sh.slot === 'hand' && sh.blk > 0 && R.bonus('block') > 0 && F.dodgeBonus() > 0 && !(av && av.userData.shield && sh.base !== 'umbrella'), 'an off-hand thing, no shield on your arm (' + sh.n + ', block +' + Math.round(sh.blk * 100) + '%) is worn on the arm and makes the perfect dodge easier');

    // ---------- smashing things: it stays smashed (until a new visit builds a new world)
    G.setRide(null);
    let e = findNear((x, z) => W.propNear(x, z, 1.4));
    if (e) {
      W.teleport(e.x + 1.2, e.z + 0.4); face(e.x, e.z);
      const sm0 = c('smash'), n0 = W.smashCount();
      let res = null; for (let i = 0; i < 6 && res !== 'smashed'; i++) res = F.smashProp(e, 99, { x: 0, z: 1 }, false);
      ok(res === 'smashed' && W.isSmashed(e.key) && c('smash') === sm0 + 1 && W.smashCount() === n0 + 1, 'smashed a ' + e.k + ' (it stays broken this session)');
      ok(W.propNear(e.x, e.z, 0.5) !== e, 'a smashed thing is gone from the street');
      sim(60);
      ok(W.isSmashed(e.key), 'still smashed a while later');
    } else ok(false, 'no street furniture near the test spot');
    // F swings smash things too
    e = findNear((x, z) => W.propNear(x, z, 1.4));
    if (e) { W.teleport(e.x + 1.0, e.z); face(e.x, e.z); const sm1 = c('smash'); for (let i = 0; i < 8 && c('smash') === sm1; i++) { G.fun.attack(); sim(15); } ok(c('smash') > sm1, 'bonking a ' + e.k + ' with F smashes it'); }

    // ---------- borrowing a parked car, smashing things with it, parking it again
    const pc = findNear((x, z) => W.borrowable(x, z, 1.5), 200);
    if (pc) {
      W.teleport(pc.x + 1.8 * pc.uz, pc.z - 1.8 * pc.ux); sim(2);
      const it = G.peek();
      ok(!!it && /Borrow/.test(it.t), 'E next to a parked car: "' + (it && it.t) + '"');
      const b0 = c('borrowed');
      H.borrow(pc);
      ok(W.ride().mode === 'drive' && !!H.borrowed && c('borrowed') === b0 + 1 && !W.carAt(pc.x, pc.z, 0.2), 'borrowed it: driving, and its parking spot is empty');
      // the drift (2026-12-02 play-test 23, steerable since 2026-12-24): Space + a direction slides the car, letting go grips again, no hop
      { const slip = () => Math.abs(Math.atan2(Math.sin(W.player.heading - W.player.moveYaw), Math.cos(W.player.heading - W.player.moveYaw)));
        W.controls.enabled = true; W.player.speed = 16; W.input.hold = true; W.input.jump = true; W.input.r = 1;
        let mx = 0; for (let i = 0; i < 20; i++) { sim(1); mx = Math.max(mx, slip()); }
        const hopped = !!W.carAir(); if (mx <= 0.2) info('drift: speed ' + W.player.speed.toFixed(1) + ', busy ' + G.rt.busy + ', state ' + G.state() + ', ride ' + W.ride().mode + ', moved ' + Math.hypot(W.player.pos.x - pc.x, W.player.pos.z - pc.z).toFixed(1) + ', on ' + (W.roadAt ? W.roadAt(W.player.pos.x, W.player.pos.z) : '?') + ', cine ' + !!W.cine + ', overlays ' + document.querySelectorAll('.cft-ov').length);
        W.input.hold = false; W.input.r = 0; sim(40);
        ok(mx > 0.2 && slip() < 0.06 && !hopped && !W.carAir(), 'Space held on the road drifts (slide ' + mx.toFixed(2) + ' rad, then ' + slip().toFixed(2) + '), no hop');
        W.player.speed = 0; sim(2); }
      // smooth steering (2026-12-16): a tap nudges, a held key builds up, letting go straightens; no more than about 1 rad/s at speed
      { const P = W.player, run = n => { for (let i = 0; i < n; i++) { P.speed = 20; sim(1); } };
        W.controls.enabled = true; W.input.r = 0; P.steer = 0; P.yawRate = 0; run(5);
        W.input.r = 1; run(2); const tap = Math.abs(P.yawRate); run(40); const held = Math.abs(P.yawRate);
        W.input.r = 0; run(45); const after = Math.abs(P.yawRate);
        ok(tap < held * 0.45 && held > 0.3 && held < 1.3 && after < 0.05, 'steering eases in and out: tap ' + tap.toFixed(2) + ', held ' + held.toFixed(2) + ', let go ' + after.toFixed(2) + ' rad/s at 20 m/s');
        P.speed = 0; sim(2); }
      // a corner (2026-12-16, "i can't seem to turn on time at intersections"): 90 degrees from town speed within about a street's width
      { const back = { x: pp.x, z: pp.z }, q = W.randomWalkSpot(pp.x, pp.z, 5, 200, (x, z, sg) => sg.car && W.clearAt(x, z, 2.5) && !W.carAt(x, z, 2) && !W.propNear(x, z, 4)) || back; W.teleport(q.x, q.z); sim(1);
        const P = W.player, X = pp.x, Z = pp.z, h0 = P.heading; P.speed = 16; P.steer = P.yawRate = 0; P.moveYaw = null; P.sliding = false; W.input.f = W.input.r = 1;
        let fwd = 0, n = 0; while (Math.abs(P.heading - h0) < Math.PI / 2 && n++ < 150) { pp.x = X; pp.z = Z; sim(1); fwd += (P.vel.x * -Math.sin(h0) + P.vel.z * -Math.cos(h0)) / 30; }
        W.input.f = W.input.r = 0; P.speed = 0; sim(10);
        ok(fwd < 19 && n < 60, 'a right-angle turn from 16 m/s takes ' + fwd.toFixed(1) + ' m of road and ' + (n / 30).toFixed(1) + ' s'); W.teleport(back.x, back.z); sim(2); }
      // drive into something
      // up to three tries: a wall or a parked car can stop the run-up
      const cs0 = c('carsmash'); let t = null;
      for (let tr = 0; tr < 3 && c('carsmash') === cs0; tr++) {
        t = findNear((x, z) => W.propNear(x, z, 1.4));
        if (!t) break;
        const ang = tr * 2.1 + Math.random(), sx = t.x + Math.cos(ang) * 9, sz = t.z + Math.sin(ang) * 9;
        W.teleport(sx, sz); W.player.heading = W.player.face = Math.atan2(-(t.x - sx), -(t.z - sz)); W.player.speed = 18; W.controls.enabled = true; W.input.f = 1;
        for (let i = 0; i < 40 && c('carsmash') === cs0; i++) { W.player.heading = Math.atan2(-(t.x - pp.x), -(t.z - pp.z)); sim(1); }
        W.input.f = 0;
      }
      ok(c('carsmash') > cs0, 'drove into ' + (t ? 'a ' + t.k : 'something') + ' and smashed it');
      W.player.speed = 0;
      G.toggleRide();
      ok(W.ride().mode === 'foot' && !H.borrowed && !!W.borrowable(pp.x, pp.z, 4), 'V parks it: on foot, and the car waits at the kerb to be borrowed again');
      // E gets you out as it got you in (2026-12-02, play-test 24)
      const pc2 = W.borrowable(pp.x, pp.z, 4);
      if (pc2) { H.borrow(pc2); sim(2); G.rt.busy = false; G.interact(); const did = G.rt.interact && G.rt.interact.t; sim(2);   // (read now: two frames later the prompt is about the parked car)
        ok(W.ride().mode === 'foot' && !H.borrowed && did === '🚪 Get out', 'E in the car: "🚪 Get out", on foot, car parked (' + W.ride().mode + ', ' + !!H.borrowed + ', ' + did + ')'); }
      else ok(false, 'no parked car to try E with');
    } else ok(false, 'no parked car near the test spot');

    // ---------- the full-screen map: tap = a marker you head to, it outranks the tracked mission (2026-12-02, play-test 25-26)
    { U.closeAll(); const m = G.marks(); m.list.length = 0; m.nav = null;
      const ov = U.fullMap(); await sleep(150);
      const cv = document.querySelector('.cft-fmap canvas');
      ok(!!ov && !!cv && cv.width > 100, 'the full-screen map opens (M / minimap click)');
      if (cv) {
        const r = cv.getBoundingClientRect();
        U.fullMap.tap(r.width / 2 + 120, r.height / 2);
        ok(m.list.length === 1 && m.nav === 0, 'tapping the map drops marker 1 and heads there');
        ov.close(); G.rt.goalDirty = true; sim(3);
        const goal = G.currentGoal();
        ok(!!goal && goal.mark && goal.label === 'Marker 1', 'the gold arrow points at the marker before any mission (' + (goal && goal.label) + ')');
        const ov2 = U.fullMap(); await sleep(100); U.fullMap.tap(r.width / 2 + 120, r.height / 2);
        ok(m.list.length === 0 && m.nav === null, 'tapping the marker you head to removes it');
        ov2.close();
      }
    }

    // ---------- Tom Hearton's: the name, the chain, the made-up ones
    const tim = { name: 'Tim Hortons', kind: 'cafe' }; W.placeFix(tim);
    ok(tim.name === 'Tom Hearton\'s' && tim.kind === 'hearton' && D.shopName('hearton', 0.42) === 'Tom Hearton\'s', 'every Tim Hortons on the map shows as "Tom Hearton\'s" (and made-up ones open too)');
    ok(D.SHOP_MIX.some(x => x[0] === 'hearton') && D.KINDS.hearton.sells.includes('doubledouble'), 'Tom Hearton\'s sells double-doubles and Tom-Bits');

    // ---------- outposts: occupied, cleared, liberated (+max energy / health), a free treat
    const outs = W.places.filter(q => D.OUTPOSTS[q.kind] && !s.hero.out[q.id] && Math.hypot(q.pin.x - home.x, q.pin.z - home.z) > 100).sort((a, b) => Math.hypot(a.pin.x - pp.x, a.pin.z - pp.z) - Math.hypot(b.pin.x - pp.x, b.pin.z - pp.z));
    info(outs.length + ' outposts loaded (' + outs.filter(q => q.kind === 'hearton').length + ' Tom Hearton\'s, ' + outs.filter(q => q.kind === 'grocery').length + ' groceries)');
    const op = outs[0];
    if (op) {
      clear();
      const w = W.nearestWalk(op.pin.x + 20, op.pin.z + 12, 40) || { x: op.pin.x + 20, z: op.pin.z };
      W.teleport(w.x, w.z); T.calm = false; for (let i = 0; i < 10 && !H.test.packs.has(op.id); i++) sim(35); T.calm = true;
      const pack = H.test.packs.get(op.id);
      ok(!!pack && pack.mons.length >= 4 && pack.mons.some(x => x.champ), (op.name || op.kind) + ' is occupied: ' + (pack ? pack.mons.length : 0) + ' figments with a captain');
      ok(!!pack && /😈/.test((W.signInfo(op) || {}).e || ''), 'its sign shows who holds it (😈)');
      const gate = H.placeGate(op);
      ok(!!gate && /figments/.test(gate.t), 'E at an occupied outpost: "' + (gate && gate.t) + '"');
      const e0 = H.energyBonus(), h0b = H.hpBonus(), l0 = c('liberated');
      if (pack) for (const x of pack.mons.slice()) F.hitMonster(x, { dmg: 9999, word: 'TEST!' }, { x: 0, z: 1 });
      ok(!!s.hero.out[op.id] && c('liberated') === l0 + 1 && c('lib_' + op.kind) >= 1, 'all cleared: ' + (op.name || op.kind) + ' is liberated');
      if (op.kind === 'hearton') ok(H.energyBonus() === e0 + D.OUTPOSTS.hearton.bonus, 'Tom Hearton\'s gives +' + D.OUTPOSTS.hearton.bonus + ' max energy for good (max energy now ' + G.maxEnergy() + ')');
      else ok(H.hpBonus() === h0b + D.OUTPOSTS.grocery.bonus, 'a grocery gives +' + D.OUTPOSTS.grocery.bonus + ' max health for good (max health now ' + F.maxHp() + ')');
      ok(H.test.packs.size <= 2, 'never more than two outpost fights at once');
      const treat = H.placeGate(op);
      ok(!!treat && /Free/.test(treat.t), 'a liberated outpost offers "' + (treat && treat.t) + '"');
      if (treat) { treat.fn(); ok(s.hero.free[op.id] === s.day && !H.placeGate(op), 'once a day'); }
    } else ok(false, 'no Tom Hearton\'s or grocery loaded near the test spot');

    // ---------- the hype: words, the ticker, swagger, main character mode
    s.settings.hype = 'max';
    sim(30 * 26);  // let any streak and main character mode run out, and the party at the outpost end
    const away = W.randomWalkSpot(pp.x, pp.z, 150, 260) || { x: pp.x + 150, z: pp.z }; W.teleport(away.x, away.z); sim(60);
    // the director counts real seconds, sim() doesn't: let the words, the ticker and the fight before this end first
    const still = async () => { const t = U.words.test; U.clearBanners(); for (let i = 0; i < 100 && (t.cur.word || t.cur.banner || document.querySelector('.cft-tk') || U.words.level()); i++) await sleep(100); };
    await still();
    H.event('kill', { m: {} }); H.event('kill', { m: {} });
    await sleep(60);
    ok([...document.querySelectorAll('.cft-hw b')].some(b => /DOUBLE BONK/.test(b.textContent)), 'two quick bonks: DOUBLE BONK! across the screen');
    H.ticker('You look amazing today, {name}!', 'Maya', '💬');
    await sleep(60);
    ok([...document.querySelectorAll('.cft-tk span')].some(x => x.textContent.includes(s.name)), 'compliments slide across the screen, by name ("' + ((document.querySelector('.cft-tk span') || {}).textContent || '') + '")');
    s.settings.hype = 'off'; const nw = document.querySelectorAll('.cft-hw').length; H.word('TEST', 'gold'); ok(document.querySelectorAll('.cft-hw').length === nw, 'Settings → hype Off: no words'); s.settings.hype = 'max';
    // a new level is one calm sequence (toxic round 3): the word, then one card, then what waited; an answer gets its turn
    { await still(); const q = z => document.querySelectorAll(z).length, wd = U.words.test, note = () => !!wd.note(); let most = 0, seq = [];
      U.banner('Level 9!', '1 talent point: a or b · new colour: Spicy · now for sale: a hat', 'level'); H.word('LEVEL UP!', 'violet', 'Level 9', true); U.toast('An answer'); U.tip('A long tip that can wait'); H.ticker('You look sharp!', 'Maya');
      for (let i = 0; i < 160 && !(seq.includes('card') && !q('.cft-banner') && !wd.queue.length && !q('.cft-hw')); i++) { const on = [q('.cft-hw') && 'word', q('.cft-banner') && 'card', wd.note() && (wd.note().tip ? 'tip' : 'answer')].filter(Boolean); most = Math.max(most, on.filter(x => x !== 'answer').length, on.includes('card') ? on.length : 0); for (const x of on) if (!seq.includes(x)) seq.push(x); await sleep(100); }
      ok(most === 1 && seq.indexOf('word') < seq.indexOf('card') && seq.includes('card'), 'a new level: ' + seq.join(', then ') + ', never two at once (' + most + ')'); }
    // the director (cft-ui.js, 2026-12-25): in a fight one headline at a time, dangers first, late jokes dropped, tips wait, no repeats
    { const wd = U.words, q = z => document.querySelectorAll(z), clear = still;
      await clear();
      const ms = [0, 1, 2, 3].map(i => F.spawnMonster('slime', pp.x + 5 + i, pp.z + 5, { hp: 1e5, atkMul: 0, event: 300 })), calm0 = G.state() === 'play';
      await sleep(200);
      ok(!calm0 || wd.level() === 2, 'four figments around you = a busy fight (' + wd.level() + ')');
      H.word('JOKE ONE!', 'pink'); H.word('JOKE TWO!', 'pink'); U.banner('News', 'x', 'done'); U.banner('⚠️ Danger', 'x', 'fail'); H.word('JOKE THREE!', 'pink'); H.ticker('psst', 'Maya');
      ok(q('.cft-hw').length + q('.cft-banner').length === 1 && /Danger/.test(q('.cft-banner')[0].textContent) && !q('.cft-tk').length, 'two jokes, news, a danger, a joke and a compliment at once: only the danger shows');
      let undone = 0; U.tip('A tip in a fight', () => { undone++; }); ok(!/A tip in a fight/.test(document.querySelector('.cft-toast.show') ? document.querySelector('.cft-toast').textContent : ''), 'no tip in the first seconds of a fight');
      U.toast('You need $5.'); ok(/You need/.test(document.querySelector('.cft-toast.show').textContent), 'an answer to a key press shows at once');
      let back = false; for (let i = 0; i < 60 && !back; i++) { await sleep(100); back = [...q('.cft-banner')].some(b => /News/.test(b.textContent)); } ok(!back, 'no news box in the middle of a fight (toxic round 4)');
      const flying = () => W.scene.children.filter(o => (o.isSprite || o.material && o.material.isBits) && o.renderOrder === 20).length, n0 = flying();
      for (let i = 0; i < 5; i++) W.pop(pp.x, pp.y + 2.4, pp.z, 'RESISTS', '#ffffff', 0.7); const n1 = flying() - n0;
      for (const t of ['ONE!', 'TWO!', 'THREE!', 'FOUR!']) W.pop(pp.x, pp.y + 2.4, pp.z, t, '#ffffff', 0.7); const n2 = flying() - n0;
      ok(n1 <= 1 && n2 <= 2, 'the same comic word five times = ' + n1 + ', five different ones at once = ' + n2);
      for (const m of ms) F.removeMonster(m, true); wd.test.tips.length = 0; await clear();
      U.banner('Later news', 'x', 'done'); await sleep(60); U.toast('An answer'); ok(!q('.cft-banner').length, 'an answer makes the news step aside: one box'); await clear();
      // every tip once per save
      const txt = 'Only once ' + Math.random(); let shown = 0, on = false; wd.test.tips.length = 0; if (wd.test.note()) for (let i = 0; i < 80 && wd.test.note(); i++) await sleep(100);
      U.tip(txt); for (let i = 0; i < 90; i++) { const n = wd.test.note(), v = !!n && n.text === txt; if (v && !on) shown++; on = v; if (i === 30) U.toast('Cut off'); if (i === 40) U.tip(txt); await sleep(100); } ok(shown === 1 && !!s.said, 'a tip you have seen never comes back, cut off or asked for again (shown ' + shown + ' time)'); }
    const cp0 = c('compliments');
    for (let i = 0; i < 12 && c('compliments') === cp0; i++) { // stand near someone first
      const ped = W.life.peds.filter(q => !q.ctl).sort((a, b) => Math.hypot(a.obj.position.x - pp.x, a.obj.position.z - pp.z) - Math.hypot(b.obj.position.x - pp.x, b.obj.position.z - pp.z))[0];
      if (ped) { ped.hold = 0; W.teleport(ped.obj.position.x + 4, ped.obj.position.z + 3); }
      H.did('help'); H.test.compliment(); sim(20);
    }
    ok(c('compliments') > cp0, 'a passer-by says out loud what you did right');
    { const n = c('compliments'); for (let i = 0; i < 6; i++) { H.test.praise('Nice!'); sim(30); } ok(c('compliments') === n && !document.querySelector('.cft-tk'), 'no second kind word within a minute, and none in a bar on top'); }
    { // the click that takes the mouse does nothing else (toxic round 4, N7)
      const cv = document.querySelector('.cft-canvas'), il = W.isLocked, at = G.attack, lk = W.lock; let n = 0; G.attack = () => { n++; }; W.lock = () => {}; const click = () => { for (const t of ['mousedown', 'mouseup']) cv.dispatchEvent(new MouseEvent(t, { button: 0, bubbles: true, cancelable: true })); };
      U.closeAll(); await sleep(450); W.isLocked = () => false; click(); const a = n; W.isLocked = () => true; const ask = U.words.asked; U.words.asked = () => true; click(); const b = n; U.words.asked = ask; await sleep(700); click(); const d = n; U.phone(); U.closeAll(); click(); const e = n; document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF', bubbles: true })); const f = n; document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF', bubbles: true }));
      W.isLocked = il; G.attack = at; W.lock = lk; ok(a === 0 && b === 0 && d === 1 && e === 1 && f === 2, 'the click that takes the mouse does not punch, the next one and F do (' + [a, b, d, e, f] + ')'); }
    ok(!!document.querySelector('.cft-swag'), 'a ✨ swagger meter in the HUD');
    for (let i = 0; i < 30 && H.mainOn(); i++) sim(30);
    const mc0 = c('maincharacter'); H.test.swag(120);
    ok(H.mainOn() && c('maincharacter') === mc0 + 1 && H.speedMul() > 1.2 && H.dmgMul() > 1.4 && s.hero.swag === 0, 'full swagger = MAIN CHARACTER MODE (faster, stronger)');
    sim(30 * 26);
    ok(!H.mainOn(), 'main character mode lasts about 25 seconds');

    // ---------- fans and gifts
    let fans0 = s.hero.fans, tries = 0;
    while (s.hero.fans === fans0 && tries++ < 6) { H.test.fan(false); for (let i = 0; i < 40 && s.hero.fans === fans0; i++) sim(4); }
    ok(s.hero.fans > fans0, 'a fan ran over for a selfie (' + s.hero.fans + ' fans)');
    const g0 = s.hero.gifts || 0, loot0 = s.rpg.loot.length; tries = 0;
    while ((s.hero.gifts || 0) === g0 && tries++ < 6) { sim(60); H.test.fan(true); for (let i = 0; i < 40 && (s.hero.gifts || 0) === g0; i++) sim(4); }
    ok((s.hero.gifts || 0) > g0, 'an admirer brought a present (gear: ' + ((s.rpg.loot[s.rpg.loot.length - 1] || {}).n || '?') + (s.rpg.loot.length > loot0 ? '' : ', bag was full') + ')');

    // ---------- the way over the streets, races in plain sight, arrow and pin aside in a fight and while building (toxic round 3, M3 + M7)
    { const T = D.TUNE.way, Y = G.way, p = W.player.pos, m = G.marks(), was = Object.assign({}, W.player.pos), track = s.track, q = W.nearestWalk(p.x, p.z, 100, true) || p, idle = window.CFT_TEST && window.CFT_TEST.idle;
      W.teleport(q.x, q.z); let slow = 0, n = 0; while (!W.wayStep(3) && n++ < 3000);
      const net = W.wayNet(), D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      let t = null; for (let i = 0; i < 40 && !t; i++) { const c = W.randomWalkSpot(p.x, p.z, 200, 320, (x, z, sg) => sg.car); if (c && W.houseBetween(p.x, p.z, c.x, c.z) > 20) t = c; }
      Y.onMs = v => { n++; if (v > 2) slow++; }; n = 0; s.track = null; if (t) G.markAt(t.x, t.z); for (let i = 0; i < 60 && !(Y.line && G.rt.goal && G.rt.goal.mark && Y.to && Y.to.label === G.rt.goal.label); i++) sim(3); sim(6);   // not the way to the last goal; the arrow looks ten times a second
     
      const L = Y.line || [], g = G.rt.goal, mid = L.slice(1, -1).filter(v => net.near(v.x, v.z, 14, false, 1).length).length;
      ok(L.length > 2 && mid === L.length - 2 && !Y.straight && g.d >= D2(p, g) - 1 && Math.abs(g.d - Y.left) < 1, 'behind the houses: the way follows the streets round ' + (L.length - 2) + ' corners, ' + Math.round(g ? g.d : 0) + ' m on the card, ' + Math.round(g ? D2(p, g) : 0) + ' m through the air, to ' + (g && g.label) + (t ? '' : ' (no spot found)') + ' ' + JSON.stringify({ n: L.length, mid, straight: Y.straight, sight: Y.sight, left: Math.round(Y.left), gd: Math.round(g.d), aim: Y.aim && Math.round(D2(Y.aim, g)), hide: Y.hide, y: +(p.y - W.groundAt(p.x, p.z)).toFixed(1), climb: !!W.player.climb, roof: W.roofAt(p.x, p.z), map: Y.map() && Y.map().pts.length }));
      ok(L.length > 2 && Y.aim && D2(Y.aim, g) > 1 && Y.map() && Y.map().pts.length > 2, 'the way knows the next corner and the maps get the line');
      if (Y.line) { const k = Y.line[Y.line.length - 2]; W.teleport(k.x, k.z); sim(20); ok(m.nav == null || Y.straight || Y.aim && D2(Y.aim, g) < 40, 'near the end it points at the goal' + (m.nav == null ? ' (you are there)' : ': ' + JSON.stringify({ d: Math.round(D2(p, G.rt.goal || p)), aim: Y.aim && Math.round(D2(Y.aim, G.rt.goal || g)), k: Y.k, n: Y.line && Y.line.length, to: Y.to && Y.to.label, goal: G.rt.goal && G.rt.goal.label, same: G.rt.goal ? Math.round(D2(g, G.rt.goal)) : -1, line: (Y.line || []).slice(-4).map(v => [Math.round(v.x - g.x), Math.round(v.z - g.z)]) }))); }
      ok(slow <= Math.max(1, n * 0.02), 'looking for the way: ' + slow + ' of ' + n + ' frames over 2 ms');
      // toxic round 4 (N10): getting into a car doesn't change the number, and it falls all the way there
      { const own = s.owned.car, ride = s.equip.ride; s.owned.car = true; G.setRide(null); W.teleport(q.x, q.z); let c = null; for (let i = 0; i < 40 && !c; i++) { const v = W.randomWalkSpot(p.x, p.z, 250, 350, (x, z, sg) => sg.car); if (v && W.houseBetween(p.x, p.z, v.x, v.z) > 20) c = v; }
        m.list.length = 0; m.nav = null; if (c) { G.markAt(c.x, c.z); sim(60); const d0 = G.rt.goal.d; G.setRide('car'); sim(45); const d1 = G.rt.goal.d; let up = 0, last = d1, ways = Y.found;   // drives where the arrow points now, also when it has found a shorter way
          for (let k = 0; k < 900 && G.rt.goal && G.rt.goal.mark && G.rt.goal.d > 25; k++) { const v = Y.straight || !Y.line ? G.rt.goal : Y.line[Math.min(Y.k, Y.line.length - 1)], L = D2(p, v) || 1, st = Math.min(1.2, L); p.x += (v.x - p.x) / L * st; p.z += (v.z - p.z) / L * st; W.player.vel.set(0, 0, 0); W.player.speed = 0; sim(3); if (G.rt.goal && G.rt.goal.mark) { const e = G.rt.goal.d - last; if (e > up) { up = e; info('up ' + e.toFixed(1) + ' at ' + Math.round(last) + ' m, way ' + (Y.found - ways) + ', off ' + (Y.off || 0).toFixed(1)); } last = Math.min(last, G.rt.goal.d); } }
          ok(Math.abs(d1 - d0) < 12 && up < (Y.found > ways ? 40 : 15), 'the distance: ' + Math.round(d0) + ' m on foot, ' + Math.round(d1) + ' m in the car, and on the way it never rose by more than ' + Math.round(up) + ' m (at ' + Math.round(last) + ' m)'); }
        G.setRide(ride || null); if (!own) delete s.owned.car; }
      m.list.length = 0; m.nav = null; W.teleport(q.x, q.z);
      let hid = 0, all = 0, few = 0; for (let i = 0; i < 12; i++) { const a = W.randomWalkSpot(p.x, p.z, 0, 150, (x, z, sg) => sg.car && sg.w >= 7); if (!a) continue; const c = net.course(a.x, a.z, { n: 3, min: 50, max: 110, see: (x, z, u, v) => !W.houseBetween(x, z, u, v), ok: (x, z) => W.clearAt(x, z, 1.6) }); if (c.length < 2) few++; let f = a; for (const v of c) { all++; if (W.houseBetween(f.x, f.z, v.x, v.z)) hid++; f = v; } }
      ok(all > 20 && !hid && few < 3, 'race checkpoints: each in sight of the one before (' + hid + ' of ' + all + ' hidden, ' + few + ' of 12 without a course)');
      // aside
      for (const x of F.monsters.slice()) { x.dead = true; W.removeObj(x.obj); } F.monsters.length = 0; sim(150);
      G.markAt(p.x + 60, p.z + 10); sim(30); const pin = () => [...document.querySelectorAll('.cft-blip.goal')].some(x => !x.hidden), before = [G.rt.arrow.visible, pin()];
      const foe = F.spawnMonster('slime', p.x + 6, p.z + 2); sim(40); const during = [G.rt.arrow.visible, pin()];
      foe.dead = true; F.monsters.splice(F.monsters.indexOf(foe), 1); W.removeObj(foe.obj); sim(60); const soon = pin(); sim(110); const after = [G.rt.arrow.visible, pin()];
      ok(before.every(Boolean) && !during.some(Boolean) && !soon && after.every(Boolean), 'a fight: the arrow and the pin step aside and are back after 2 s (' + JSON.stringify([before, during, soon, after]) + ')');
      if (G.build && G.build.toggle) { G.build.toggle(true); sim(30); const b = [G.rt.arrow.visible, pin()], on = G.build.on(); G.build.toggle(false); sim(170); ok(on && !b.some(Boolean) && pin(), 'building: gone while the cards are open, back after'); }
      Y.onMs = null; m.list.length = 0; m.nav = null; s.track = track; W.teleport(was.x, was.z); G.rt.goalDirty = true; sim(5); }
    // ---------- GTA mission blips
    G.rt.actorTimer = 0; G.rt.goalT = 0; sim(12);
    const spots = [...(G.rt.spots || new Map()).values()].filter(x => x.open && x.open.length);
    info(spots.length + ' people with missions');
    if (spots.length) {
      ok(H.test.blips.size > 0 && [...H.test.blips.values()].every(b => /^[A-Z⚔][a-z]?$/.test(b.letter)), 'a light pillar and a big letter over everyone with a mission (' + [...H.test.blips.values()].map(b => b.letter).join(' ') + ')');
      H.test.updatePointers();
      const shown = [...document.querySelectorAll('.cft-blip')].filter(x => !x.hidden);
      ok(shown.length > 0, 'on-screen pointers with the distance (' + shown.map(x => x.textContent).join(', ') + ')');
      { // 2026-12-25: a target behind you sits on the lower edge, on the side the gold arrow and the card's arrow show
        const g0 = G.rt.goal, yaw0 = W.cam.yaw, bad = [], over = []; let edge = 0;
        for (const a of [1.9, 2.6, 3.1, -2.6, -1.9]) {   // how far round to the right (radians) the target is
          const w = W.cam.yaw - a, el = () => document.querySelector('.cft-blip.goal');
          G.rt.goal = { x: pp.x - Math.sin(w) * 60, z: pp.z - Math.cos(w) * 60, label: 'x', e: '★' }; W.render(); H.test.updatePointers();
          const m = el() && !el().hidden && el().style.transform.match(/-?\d+/g), an = m && parseFloat(el().style.getPropertyValue('--a')) + Math.PI / 2, df = m ? Math.abs(Math.atan2(Math.sin(an - a), Math.cos(an - a))) : 9;
          if (m) { // the arrow never lies on the distance, and nobody else hugs the edge
            const n = el().querySelector('small').getBoundingClientRect(), r = el().querySelector('.cft-blip-arrow').getBoundingClientRect();
            if (n.left < r.right - 2 && r.left < n.right - 2 && n.top < r.bottom - 2 && r.top < n.bottom - 2) over.push(a);
            edge += [...document.querySelectorAll('.cft-blip.off')].filter(x => !x.hidden && !/goal|mega/.test(x.className)).length;
          }
          if (df > 0.15 || !/off/.test(el().className)) bad.push(a + ': off by ' + df.toFixed(2));
        }
        G.rt.goal = g0; W.cam.yaw = yaw0;
        ok(!bad.length, 'a target behind you is shown behind you' + (bad.length ? ' (' + bad.join(', ') + ')' : ''));
        ok(!over.length && !edge, 'its distance is never under its arrow, and only the followed mission hugs the edge ' + over.join(', ') + ' ' + edge); }
    }
    { // the goal card (2026-12-25): the hint for what you play on, the counter in its own place
      const sh = G.ui.canvas.parentElement, was = sh.classList.contains('touch'), L = 'Low roll: hold Shift and A or D, press Space (phone: push all the way sideways + ⤒)', A = 'Hold right mouse and left click: shoot 4 times (phone: tap your shooter)';
      sh.classList.remove('touch'); const k = [G.hintText(L), G.hintText(A)]; sh.classList.add('touch'); const t = [G.hintText(L), G.hintText(A)]; sh.classList.toggle('touch', was);
      ok(k[0] === 'Low roll: hold Shift and A or D, press Space' && k[1] === 'Hold right mouse and left click: shoot 4 times' && t[0] === 'Low roll: push all the way sideways + ⤒' && t[1] === 'Shoot 4 times: tap your shooter', 'hints fit the device: ' + k.concat(t).join(' | ')); }
    { // no label is ever bigger on screen than D.TUNE.labels says, and its scale is put back
      const c = W.camera, d = new THREE.Vector3(); W.render(); c.getWorldDirection(d); const res = [], X = G.D.TUNE.labels;
      for (const [far, sign] of [[4, false], [1.2, true], [1.2, false]]) {
        const l = W.label('A very long line that somebody walking past says to you', { size: 34, height: 0.55, sign, wrap: 24 }); l.position.copy(c.position).addScaledVector(d, far); W.scene.add(l);
        const s0 = l.scale.x; let op = 1; const f = l.onAfterRender; l.onAfterRender = function () { op = this.material.opacity; f.call(this); }; W.render();
        const e = c.projectionMatrix.elements, px = s0 * l.userData.k * e[0] / far * innerWidth / W.uiK / 2; res.push([Math.round(px), +op.toFixed(2), l.scale.x === s0 && l.material.opacity === 1]); W.scene.remove(l);
      }
      ok(res.every(r => r[0] <= X.px + 2 && r[2]) && res[0][1] === 1 && res[1][1] === 1 && res[2][1] < 0.05, 'labels stay small at the lens, only signs stay visible there (px, opacity): ' + JSON.stringify(res)); }
    const cv = document.createElement('canvas'); cv.width = cv.height = 210;
    let drew = true; try { W.drawMinimap(cv, { radius: 150, markers: [{ x: pp.x + 900, z: pp.z, letter: 'M', edge: true, color: '#ffc21f' }, { x: pp.x + 20, z: pp.z, letter: 'B', color: '#ffc21f' }] }); } catch (err) { drew = false; info(String(err)); }
    ok(drew, 'the minimap draws letter blips (and edge arrows for far ones)');

    // ---------- missions that reveal themselves as you go
    const board = window.CFTGame.missionBoard(s), all = [].concat(...board.map(x => x.missions));
    ok(D.MISSIONS.some(x => x.id === 's-morning-rush') && D.MISSIONS.some(x => x.id === 's-hold-line'), 'new missions: Hold the Line, Morning Rush, Aisle Hero, Wrecking Ball, Keys in the Ignition, Main Character Energy, The Liberator');
    info(all.filter(x => x.status === 'locked').length + ' missions still locked');
    // ---------- the wardrobe (2026-11-17): one thing per slot, from a shop or from loot
    {
      const old = { home: s.home, name: 'Old', equip: { outfit: 'suit', hat: 'helmet', acc: 'watch', phone: 'phone2', bag: 'laptop', shoes: 'sneakers1' },
        rpg: { eq: { head: 'Lx' }, loot: [{ id: 'Lx', slot: 'head', q: 2 }] }, stats: {}, settings: {} };
      const mg = window.CFTGame.migrate(old).equip;
      ok(mg.body === 'suit' && mg.wrist === 'watch' && mg.pocket === 'phone2' && mg.back === 'laptop' && mg.feet === 'sneakers1' && !mg.head && !('outfit' in mg) && !('acc' in mg),
        'old saves move to body-part slots, and a loot hat beats the shop helmet on the same head: ' + JSON.stringify(mg));
      s.money = 100000; s.xp = Math.max(s.xp, G.xpAt(8));
      ok(G.buy('helmet') && G.buy('snapback') && s.equip.head === 'snapback', 'buying a snapback swaps it onto your head (the helmet goes to the wardrobe)');
      const credS = G.stat('cred');
      const head = G.slotOptions('head');
      ok(head.length >= 2 && head[0].on && head[0].id === 'snapback' && head.some(o => o.id === 'helmet' && !o.on), 'the head slot offers both: ' + head.map(o => o.n).join(' / '));
      G.wearShop('helmet');
      ok(s.equip.head === 'helmet' && Math.abs(G.stat('cred') - credS - 1) < 0.01, 'wearing the helmet instead: +1 street cred, the snapback\'s style gone');
      const credH = G.stat('cred');
      const bean = R.add(R.makeGear(3, 6, 'head', { base: 'beanie' }), 'test');
      ok(s.rpg.eq.head !== bean.id && s.equip.head === 'helmet', 'a loot beanie does not push the helmet off by itself');
      R.equip(bean.id); R.mark();
      ok(s.rpg.eq.head === bean.id && !s.equip.head && G.wornIn('head').src === 'loot' && Math.abs(G.stat('cred') - (credH - 1 + (bean.st.cred || 0))) < 0.01, 'wearing the loot beanie takes the helmet off: one thing per slot');
      G.wearShop('helmet');
      ok(s.equip.head === 'helmet' && !s.rpg.eq.head && G.slotOptions('head').some(o => o.id === bean.id), 'and back: the beanie returns to the spare loot');
      const sh = R.add(R.makeGear(3, 6, 'hand', { base: 'lid' }), 'test'); R.equip(sh.id); R.mark();
      const blk = F.dodgeBonus();
      ok(G.buy('camera') && s.equip.hand === 'camera' && !s.rpg.eq.hand && F.dodgeBonus() < blk, 'the free hand: a camera OR a shield (block ' + Math.round(blk * 100) + '% -> ' + Math.round(F.dodgeBonus() * 100) + '%)');
      // the screen: your character with slots
      U.closeAll(); U.wardrobe('head'); await sleep(120);
      const slots = document.querySelectorAll('.cft-wslot'), opts = document.querySelectorAll('.cft-wopt');
      ok(slots.length === D.WEAR_SLOTS.length + 3 && W.showOff && opts.length >= 3, 'the wardrobe shows ' + slots.length + ' slots around your character; the head lists ' + opts.length + ' choices');
      ok(!!document.querySelector('[data-wslot="head"] em') && !!document.querySelector('.cft-fx.up, .cft-fx.down'), 'a choice badge on the head slot, green/red numbers for each swap');
      const sw = document.querySelector('[data-wact="loot"][data-wid="' + bean.id + '"]');
      if (sw) { sw.click(); await sleep(80); }
      ok(!!sw && s.rpg.eq.head === bean.id && !s.equip.head, 'tapping Swap in the wardrobe puts the beanie on');
      document.querySelector('[data-wslot="hand"]').click(); await sleep(60);
      const ls = document.querySelector('[data-wact="loot"][data-wid="' + sh.id + '"]');
      if (ls) { ls.click(); await sleep(60); }
      ok(s.rpg.eq.hand === sh.id && !s.equip.hand, 'and the shield back in the free hand');
      document.querySelector('[data-wspare]').click(); await sleep(60);
      ok(!!document.querySelector('.cft-ward-sheet.open') && /Spare loot/.test(document.querySelector('[data-wsheet]').textContent), 'the spare-loot list opens from the wardrobe');
      ok(![...document.querySelectorAll('[data-wsheet] [data-wid]')].some(b => (s.rpg.loot.find(x => x.id === b.dataset.wid) || {}).q > 0), 'and shows nothing a slot already offers');
      document.querySelector('[data-wx]').click(); await sleep(60);
      ok(!document.querySelector('.cft-wardwrap:not(.cft-leaving)') && !W.showOff, 'closing the wardrobe brings the normal camera back');
      U.phone('me'); await sleep(80);
      ok(document.querySelectorAll('.cft-slots [data-act="wardrobe"]').length === D.WEAR_SLOTS.length, 'the Me app shows every slot, each opens the wardrobe');
      U.closeAll();
    }

    // ---------- the play-test panel (?debug=1)
    try { localStorage.setItem('cityfuntime.debug', '1'); } catch (err) { /* ignore */ }
    const dbg = window.CFTDebug && window.CFTDebug.attach(G);
    ok(!!dbg && !!document.querySelector('.cft-dbg-btn'), 'the 🐞 play-test panel appears with ?debug=1');
    if (dbg) {
      dbg.open();
      const btns = [...document.querySelectorAll('.cft-dbg [data-a]')];
      let errs = 0, now = ''; const bad = []; const toast0 = U.toast; U.toast = t => { if (/Cannot|undefined|is not|Error/.test(t)) { errs++; bad.push(now + ': ' + t); } };
      for (const b of btns) { now = b.textContent.trim(); b.click(); sim(2); }
      U.toast = toast0; G.debugGod = false;
      const txt = dbg.info();
      ok(btns.length >= 20 && errs === 0, 'every panel button runs (' + btns.length + ')' + (bad.length ? ': ' + bad.join(' / ') : ''));
      ok(/CFT note info/.test(txt) && /where: /.test(txt) && /missions: /.test(txt), 'Copy note info: ' + txt.split(String.fromCharCode(10))[1]);
      dbg.destroy(); try { localStorage.removeItem('cityfuntime.debug'); } catch (err) { /* ignore */ }
    }
  } catch (err) {
    ok(false, 'hero test crashed: ' + (err && err.stack || err));
  }
  T.noLuck = false;
  window.__heroDone = true;
})();
