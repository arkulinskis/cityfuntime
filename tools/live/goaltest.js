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
          if (!g) none.push(tag); else if (!isFinite(g.x + g.z) || (far(g) < 200 && !W.clearAt(g.x, g.z, 0.2))) bad.push(tag + ' in a wall');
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
    { const ms = s.m['c1-library'], n0 = ms.p; for (let k = 0; k < 4 && s.m['c1-library'].s === 'active' && ms.p < 3; k++) { sim(20); const g = rt.goal; if (!g) break; T.calm = true; W.teleport(g.x, g.z); sim(20); } ok(ms.p >= n0 + 2, 'and following the arrow picks them up (' + ms.p + ' of 3)'); }
    U.closeAll(); if (G.cine) G.cine.skip(); await sleep(600); U.closeAll(); rt.busy = false; drop();
    // things made for a mission come back when they are gone
    { const id = all.find(m => MISSIONED(m)).id; s.m[id] = { s: 'active', st: 0 }; G.beginStep(id); sim(2); const n = rt.pickups.filter(k => k.mission === id && !k.dead).length; for (const k of rt.pickups) if (k.mission === id) k.dead = 1; sim(40); const n2 = rt.pickups.filter(k => k.mission === id && !k.dead).length; ok(n > 0 && n2 === n, 'things made for a mission (' + id + ') come back when they are lost: ' + n + ' -> ' + n2); G.abandon(id); }

    // ---------- the hot pizza
    const job = t => { const k = D.JOBS.findIndex(j => j.t === t); drop(); s.jobs = { day: s.day, list: [{ i: 0, t, e: D.JOBS[k].e, steps: D.JOBS[k].steps, pay: 50, taken: false }] }; G.takeJob(0); return s.track; };
    const pz = job('Pizza delivery'); sim(3); const tg0 = JSON.stringify(s.m[pz].tg), d0 = far(G.xz(s.m[pz].tg)), m0 = s.money;
    U.hud.frame(1); const shown = text('[data-qtime]');
    ok(/1:5\d|2:00/.test(shown), 'the countdown is in the goal card: "' + shown + '"');
    ok(d0 <= 455, 'the address is one you can reach in time: ' + Math.round(d0) + ' m');
    const c0 = s.m[pz].left; rt.busy = true; sim(60); rt.busy = false; ok(Math.abs(s.m[pz].left - c0) < 0.1, 'the clock waits while a window or a scene is open');
    { const q = W.randomWalkSpot(p.x, p.z, 200, 400, (x, z) => { const a = G.xz(s.m[pz].tg); return Math.hypot(a.x - x, a.z - z) > 60; }); if (q) W.teleport(q.x, q.z); }
    sim(30 * 60); ok(s.m[pz] && JSON.stringify(s.m[pz].tg) === tg0, 'a minute later the address is the same');
    { const a = G.xz(s.m[pz].tg), q = W.nearestWalk(a.x + (home.x - a.x) * 0.3, a.z + (home.z - a.z) * 0.3, 80); if (q && far(a) > d0 * 0.7) W.teleport(a.x + (q.x - a.x) * 0.5, a.z + (q.z - a.z) * 0.5); if (far(a) < 15) W.teleport(q.x, q.z); }   // on your way, not there
    sim(30 * 62); ok(!s.m[pz] && !s.dyn[pz] && !s.bag.pizza, 'at zero the job is over');
    { const full = G.payOf({ money: 50 }).money, got = s.money - m0; ok(Math.abs(got - full / 2) <= 5, 'and paid half: +$' + Math.round(got) + ' of $' + full); }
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
