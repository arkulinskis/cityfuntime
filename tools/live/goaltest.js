// Goals that never get lost (2026-12-25, toxic round 3), run inside the game page by tools/live/game_test.py --goals: every mission
// step that has a place in the city gives the arrow a goal you can walk to, also after its place was wiped; a book is always
// there; a job's clock runs, shows and ends; the followed goal doesn't change by itself.
// Another place: CFT_START="lat,lon" (a small village has none of the shops). Results in window.__goalOut, done flag window.__goalDone.
window.__goalOut = []; window.__goalDone = false;
(async () => {
  const out = window.__goalOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, rt = G.rt, p = W.player.pos;
  const T = window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true });
  const sim = n => G.stepSim(n), far = q => Math.hypot(q.x - p.x, q.z - p.z), text = q => (document.querySelector(q) || { textContent: '' }).textContent;
  const drop = () => { for (const id of G.activeMissions()) G.abandon(id); };
  try {
    U.closeAll(); rt.busy = false; if (G.camp && G.camp.inIntro()) G.camp.skipIntro();
    drop(); s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; if (!s.kids.length) s.kids.push({ name: 'Bo', seed: 3, born: 1 });
    G.setRide(null); G.marks().nav = null; rt.pinGoal = null;
    const home = G.homeSpot(); W.teleport(home.x, home.z); sim(30);
    const keep = JSON.stringify(s.m);

    // ---------- the sweep: every step of every mission and job
    const none = [], bad = [], back = [], free = {}; let placed = 0, i = 0;
    const all = D.MISSIONS.concat(D.JOBS.map((j, k) => ({ id: 'job-test-' + k, title: j.t, giver: 'priya', at: 'home', steps: j.steps, reward: { money: 1 }, job: true })));
    for (const m of all) {
      if (m.job) s.dyn[m.id] = m;
      for (let st = 0; st < m.steps.length; st++) {
        const step = m.steps[st], tag = m.id + '/' + st + ' ' + step.do;
        s.m[m.id] = { s: 'active', st }; s.track = m.id; rt.busy = true;   // busy: "here" steps don't open their dialogue
        try { G.beginStep(m.id); } catch (e) { bad.push(tag + ' ' + e.message); }
        rt.goalDirty = true; sim(2);
        const need = G.needsPlace(step); let g = rt.goal;
        if (!need) { if (!g) free[step.do + (step.key ? ':' + step.key : step.what ? ':' + step.what : '')] = 1; }
        else {
          placed++;
          for (let k = 0; k < 14 && !rt.goal; k++) sim(10);
          g = rt.goal;
          if (!g) none.push(tag); else if (/* the coin on the roof is meant to be up there */ !isFinite(g.x + g.z) || (far(g) < 200 && !W.clearAt(g.x, g.z, 0.2) && !(tag.startsWith('c1-couch/1') && W.roofAt(g.x, g.z) != null))) bad.push(tag + ' in a wall');
          // its place is wiped (a broken save, a bug nobody knows yet): it comes back by itself
          const ms = s.m[m.id];
          if (ms && ms.s === 'active' && ms.tg) { ms.tg = { lat: null, lon: null, name: 'x' }; rt.goalDirty = true; sim(130); if (!rt.goal || !isFinite(rt.goal.x + rt.goal.z)) back.push(tag); }
        }
        if (s.m[m.id] && G.getM(m.id)) G.abandon(m.id); delete s.m[m.id];   // some finish by themselves (you have that already)
        if (m.job) s.dyn[m.id] = m;
        if (++i % 25 === 0) await sleep(0);
      }
      if (m.job) delete s.dyn[m.id];
    }
    rt.busy = false; drop(); s.m = JSON.parse(keep); s.track = null;
    ok(!none.length, 'every step with a place has a goal: ' + placed + ' steps' + (none.length ? ', none for ' + none.join(', ') : ''));
    ok(!bad.length, 'and it is on ground you can walk to' + (bad.length ? ': ' + bad.join(', ') : ''));
    ok(!back.length, 'a wiped place comes back within ' + D.TUNE.goal.again + ' s or so' + (back.length ? ', not for ' + back.join(', ') : ''));
    info('steps without a place, nothing to point at right now: ' + Object.keys(free).join(', '));

    // ---------- books that lie around: never none
    W.teleport(home.x, home.z); s.m['c1-library'] = { s: 'open' }; G.accept('c1-library'); s.track = 'c1-library';
    let lost = 0, worst = 0;
    for (let r = 0; r < 6; r++) {
      const q = W.randomWalkSpot(p.x, p.z, 100, 250); if (q) W.teleport(q.x, q.z);
      for (const k of rt.pickups) if (k.type === 'book') k.dead = 1;   // somebody took them all
      for (let k = 0, run = 0; k < 40; k++) { sim(5); if (rt.goal) run = 0; else { lost++; worst = Math.max(worst, ++run); } }
    }
    ok(worst <= 6, 'Card Carrying: with every book gone there is a new one within a second (longest gap ' + (worst / 6).toFixed(1) + ' s)');
    { const ms = s.m['c1-library'], got = () => (ms.items || []).filter(q => q[2]).length, n0 = got(); for (let k = 0; k < 4 && s.m['c1-library'].s === 'active' && got() < 3; k++) { sim(20); const g = rt.goal; if (!g) break; T.calm = true; W.teleport(g.x, g.z); const at = rt.pickups.find(q => !q.dead && q.mission && Math.hypot(q.x - g.x, q.z - g.z) < 1); if (at) p.y = at.gy; sim(1); sim(20); } ok(ms.s !== 'active' || got() >= n0 + 2, 'and following the arrow picks them up (' + got() + ' of 3)'); }
    U.closeAll(); if (G.cine) G.cine.skip(); await sleep(600); U.closeAll(); rt.busy = false; drop();
    // things made for a mission come back when they are gone
    { const id = all.find(m => MISSIONED(m)).id; s.m[id] = { s: 'active', st: 0 }; G.beginStep(id); sim(2); const n = rt.pickups.filter(k => k.mission === id && !k.dead).length; for (const k of rt.pickups) if (k.mission === id) k.dead = 1; sim(40); const n2 = rt.pickups.filter(k => k.mission === id && !k.dead).length; ok(n > 0 && n2 === n, 'things made for a mission (' + id + ') come back when they are lost: ' + n + ' -> ' + n2); G.abandon(id); }

    // ---------- things to collect: all there at once, in one short line, every one within one jump or a low roof (toxic round 4, N2, L7)
    { const TH = D.TUNE.things, worst = { gap: 0, len: 0 }, odd = []; let perched = 0, n = 0, high = 0;
      for (const m of all) for (let st = 0; st < m.steps.length; st++) { const q = m.steps[st]; if (q.do !== 'collect' || q.trail || q.far || m.job) continue;
        W.teleport(home.x, home.z); s.m[m.id] = { s: 'active', st }; G.beginStep(m.id); sim(2);
        const L = rt.pickups.filter(k => k.mission === m.id && !k.dead).sort((a, b) => a.idx - b.idx); if (L.length !== q.n) odd.push(m.id + ' shows ' + L.length + ' of ' + q.n);
        let len = 0, at = p; for (const k of L) { const d = Math.hypot(k.x - at.x, k.z - at.z); worst.gap = Math.max(worst.gap, d); len += d; at = k; n++; if (k.lift > 0) perched++; if (W.roofAt(k.x, k.z) == null) high = Math.max(high, k.lift || 0); if (k.mesh.scale.x * 1.24 > 0.7) odd.push('big ' + k.type); if (!k.beam) odd.push('no beam ' + k.type); }
        worst.len = Math.max(worst.len, len); G.abandon(m.id); delete s.m[m.id]; }
      ok(!odd.length && worst.gap < 150 && worst.len < 260, 'things to collect: all at once, small with a beam; longest gap ' + Math.round(worst.gap) + ' m, longest line ' + Math.round(worst.len) + ' m' + (odd.length ? ': ' + odd.slice(0, 6).join(', ') : ''));
      ok(perched > 0 && high <= TH.over + 0.1, perched + ' of ' + n + ' lie over something to jump on');
      // one of them, reached with one jump next to it
      s.m['s-busker'] = { s: 'active', st: 0 }; G.beginStep('s-busker'); sim(2); const k = rt.pickups.find(q => q.mission === 's-busker' && q.lift > 0 && W.roofAt(q.x, q.z) == null);
      if (k) { let got = false; for (let a = 0; a < 6.28 && !got; a += 0.8) { const x = k.x + Math.cos(a) * 1.45, z = k.z + Math.sin(a) * 1.45; if (!W.clearAt(x, z, 0.5)) continue; W.teleport(x, z); sim(1); if (k.dead) { got = 'low'; break; } W.input.jump = true; sim(25); W.input.jump = false; got = !!k.dead; } ok(got === true, 'one plain jump beside it reaches it' + (got === 'low' ? ': no, it is taken from the ground' : '')); }
      // a life saved while only the number was kept
      s.m['s-busker'].items = null; s.m['s-busker'].p = 4; sim(40); ok(s.m['s-busker'].items && s.m['s-busker'].items.length === 10 && s.m['s-busker'].items.filter(q => q[2]).length === 4, 'an old save with 4 of 10 coins keeps its 4'); G.abandon('s-busker'); sim(3); }

    // ---------- races: times before the start, medals, the best time, one key back to the start line (toxic round 4, N12)
    { const id = 'job-race', far2 = q => Math.hypot(q.x - p.x, q.z - p.z), T3 = () => rt.race.medals, clock = () => document.querySelector('[data-raceclock]');
      W.teleport(home.x, home.z); drop(); G.setRide(null); { const q = W.nearestWalk(p.x, p.z, 100, true); if (q) W.teleport(q.x, q.z); } while (!W.wayStep(3));
      s.dyn[id] = { id, title: 'Race test', giver: 'priya', at: 'home', intro: [], steps: [{ do: 'race', n: 4, time: 75, ride: 'foot', text: 'x' }], outro: [], reward: { money: 10, xp: 5 }, job: true }; s.m[id] = { s: 'open' }; G.accept(id); sim(4);
      const before = (G.peek() || {}).t || ''; ok(/🥇 0:\d\d/.test(before) && /🥉/.test(before), 'the times to beat are on the start button: "' + before + '"');
      await G.triggerStep(id); const line = { x: p.x, z: p.z }; W.input.f = 1; sim(10); W.input.f = 0; ok(rt.race && far2(line) < 0.5 && !clock().hidden, 'nobody leaves the line before GO, the clock is up');
      const m = T3(); ok(m[3] < m[2] && m[2] < m[1] && m[1] >= 75, 'gold ' + m[3] + ' s, silver ' + m[2] + ' s, bronze ' + m[1] + ' s');
      await sleep(2900); const course = JSON.stringify(rt.race.cps.map(c => [Math.round(c.x), Math.round(c.z)])); { const c = rt.race.cps[0]; W.teleport(c.x, c.z); sim(2); } rt.race.t0 = rt.t - m[1] - 1; sim(1); U.closeAll();
      const again = G.peek(); ok(!rt.race && again && /Try again/.test(again.t), 'too slow: "' + (again && again.t) + '"');
      if (again) { again.fn(); ok(rt.race && far2(rt.race.plan.s) < 0.6 && JSON.stringify(rt.race.cps.map(c => [Math.round(c.x), Math.round(c.z)])) === course, 'one press: back on the start line, the same course'); }
      await sleep(1300); const m0 = s.money, base = G.payOf({ money: 10 }).money; rt.race.t0 = rt.t - m[3] + 5; for (let i = 0; i < 9 && rt.race; i++) { const c = rt.race.cps[rt.race.i]; W.teleport(c.x, c.z); sim(2); }
      await sleep(300); const rec = s.races['job-Race test'], show = clock().textContent; ok(!clock().hidden && /🥇/.test(show), 'the medal stands where the clock was: "' + show + '"'); ok(rec && rec.m === 3 && rec.t < m[3] && s.money - m0 > base * 0.99 + 10, 'gold in ' + (rec && rec.t) + ' s: kept as your best, and paid on top of the job: +$' + Math.round(s.money - m0) + ' (the job alone: $' + base + ')');
      U.closeAll(); rt.busy = false; drop(); delete s.races['job-Race test']; rt.again = null; sim(30 * 7); ok(clock().hidden, 'the race clock is gone afterwards'); }

    // ---------- the hot pizza
    const job = t => { const k = D.JOBS.findIndex(j => j.t === t); drop(); s.jobs = { day: s.day, list: [{ i: 0, t, e: D.JOBS[k].e, steps: D.JOBS[k].steps, w: 1, taken: false }] }; G.takeJob(0); return s.track; };
    const pz = job('Pizza delivery'); sim(3); const tg0 = JSON.stringify(s.m[pz].tg), d0 = far(G.xz(s.m[pz].tg)), m0 = s.money;
    U.hud.frame(1); const shown = text('[data-qtime]');
    ok(/1:5\d|2:00/.test(shown), 'the countdown is in the goal card: "' + shown + '"');
    ok(d0 <= 455, 'the address is one you can reach in time: ' + Math.round(d0) + ' m');
    const c0 = s.m[pz].left; rt.busy = true; sim(60); rt.busy = false; ok(Math.abs(s.m[pz].left - c0) < 0.1, 'the clock waits while a window or a scene is open');
    { const q = W.randomWalkSpot(p.x, p.z, 200, 400, (x, z) => { const a = G.xz(s.m[pz].tg); return Math.hypot(a.x - x, a.z - z) > 60; }); if (q) W.teleport(q.x, q.z); }
    sim(30 * 60); ok(s.m[pz] && JSON.stringify(s.m[pz].tg) === tg0, 'a minute later the address is the same');
    { const a = G.xz(s.m[pz].tg), q = W.nearestWalk(a.x + (home.x - a.x) * 0.3, a.z + (home.z - a.z) * 0.3, 80); if (q && far(a) > d0 * 0.7) W.teleport(a.x + (q.x - a.x) * 0.5, a.z + (q.z - a.z) * 0.5); if (far(a) < 15) W.teleport(q.x, q.z); }   // on your way, not there
    sim(30 * 62); ok(!s.m[pz] && !s.dyn[pz] && !s.bag.pizza, 'at zero the job is over');
    { const full = G.payOf({ job: 1 }).money, got = s.money - m0; ok(Math.abs(got - full / 2) <= 5, 'and paid half: +$' + Math.round(got) + ' of $' + full); }
    { W.teleport(home.x, home.z); sim(10); const id = job('Pizza delivery'); sim(3); const m1 = s.money; s.m[id].left = 0.05; sim(5); ok(!s.m[id] && s.money === m1, 'standing still with the pizza pays nothing'); }

    // ---------- timed mission steps: in reach, and a miss starts a fresh clock
    for (const m of D.MISSIONS) m.steps.forEach((q, st) => {
      if (!q.time || (q.do !== 'visit' && q.do !== 'deliver')) return;
      drop(); s.m[m.id] = { s: 'active', st }; s.track = m.id; G.beginStep(m.id); sim(2);
      let L = 0, at = { x: p.x, z: p.z }; const kinds = (q.kinds || []).slice();
      if (q.do === 'deliver') L = far(G.xz(s.m[m.id].tg)) * q.n;
      while (kinds.length) { let b = null, bd = 1e9; for (const k of kinds) for (const pl of G.placesOf(k)) { const d = Math.hypot(pl.pin.x - at.x, pl.pin.z - at.z); if (d < bd) { bd = d; b = pl; } } L += bd; at = b.pin; kinds.splice(kinds.indexOf(b.kind), 1); }
      ok(L / q.time < 6, m.id + ' (' + q.do + ', ' + q.time + ' s): ' + Math.round(L) + ' m in a straight line, ' + (L / q.time).toFixed(1) + ' m/s (you walk 8, sprint 15)');
      s.m[m.id].left = 0.05; sim(3); ok(s.m[m.id].left > q.time - 1, '  a miss starts a fresh clock');
      s.track = null; s.m[m.id].left = 0.05; sim(3); const w = s.m[m.id].left; sim(60); ok(s.m[m.id].left === w && w > q.time - 1, '  and it waits while you follow something else');
      G.abandon(m.id);
    });

    // ---------- the followed goal stays
    drop(); s.track = null; G.marks().nav = null; T.nocap = true; W.teleport(home.x, home.z);
    for (const id of ['c1-rosa', 'c1-stretch', 'c1-library', 'c1-graffiti', 'c1-sleep']) if (G.MISSION[id]) s.m[id] = { s: 'open' };
    sim(60);
    const sp = [...rt.spots.values()].filter(q => q.open.length); let last = null, at = -99, sw = [], near = 99;
    for (let k = 0; k < 90; k++) { if (k % 3 === 0) { const q = sp[(k / 3) % sp.length]; W.teleport(q.x + 6, q.z); } sim(30); const g = rt.goal; if (g && g.label !== last) { if (last) { if (sw.length) near = Math.min(near, k - at); sw.push(k + ' s'); } last = g.label; at = k; } }
    ok(sp.length > 1 && sw.length <= 3 && near >= 29, 'nothing followed, 90 s past ' + sp.length + ' people: it changes at ' + (sw.join(', ') || 'never') + ' (at most every ' + D.TUNE.goal.swap + ' s)');
    s.m['c1-library'] = { s: 'open' }; G.accept('c1-library'); G.track('c1-library'); let same = true;
    for (let k = 0; k < 12; k++) { const q = sp[k % sp.length]; W.teleport(q.x + 6, q.z); sim(30); if (s.track !== 'c1-library') same = false; }
    ok(same, 'a followed mission stays followed');
    G.markAt(p.x + 60, p.z); sim(5); ok(rt.goal && rt.goal.mark, 'your map marker goes first'); { const q = rt.goal; W.teleport(q.x, q.z); } sim(20);
    ok(s.track === 'c1-library', 'and once you are there it goes back to the mission');
  } catch (e) { ok(false, 'goal test crashed: ' + (e && e.stack || e)); }
  function MISSIONED(m) { const q = m.steps[0]; return q.do === 'collect' && !D.PICKUPS[q.what].w && !q.trail; }
  T.noLuck = false; T.calm = false; window.__goalDone = true;
})();
