// Three more villains, the odd machines, the super powers and the small surprises (cft-rogues*.js, cft-super.js, cft-surprise.js),
// run inside the game page by tools/live/game_test.py (--rogues). A bot plays every mission of chapters 16-19 and the one-day villains.
// window.CFT_ONLY = 'powers' | 'surprises' | ['k1', ...] plays only that part. Results in __roguesOut, done: __roguesDone.
window.__roguesOut = []; window.__roguesDone = false;
(async () => {
  const out = window.__roguesOut, T0 = Date.now(), ONLY = window.CFT_ONLY || null, part = n => !ONLY || ONLY === n || (Array.isArray(ONLY) && n === 'missions');
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]'), info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.story, T = D.STORY, X = G.super, Q = G.surprise;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false }); delete window.CFT_TEST.campaign;
  const p = W.player.pos, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 300)); ce(...a); };
  let want = 0;
  async function drain() {
    for (let i = 0; i < 200; i++) {
      await sleep(12); const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'), a = document.querySelector('.cft-askf');
      if (a) { a.querySelector('input').value = 'Testing'; a.dispatchEvent(new Event('submit', { cancelable: true })); continue; }
      if (c) { const l = [...c.querySelectorAll('[data-k]:not(.off)')]; (l[Math.min(want, l.length - 1)] || l[0]).click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(25); if (!document.querySelector('.cft-ov')) return; } else U.closeAll();
    }
  }
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const sim = n => { for (let i = 0; i < n; i++) { if (!G.rt.busy) W.controls.enabled = true; G.stepSim(1); } };
  const go = (q, y) => { if (G.setRide) G.setRide(null); W.teleport(q.x, q.z, 0); if (y != null) p.y = y; W.player.vel.set(0, 0, 0); W.player.vy = 0; };
  const lookAt = (q, away) => { const c = W.camera; c.position.set(p.x, p.y + 2, p.z); const k = away ? -1 : 1; c.lookAt(p.x + (q.x - p.x) * k, p.y + 1.5, p.z + (q.z - p.z) * k); c.updateMatrixWorld(); };
  try {
    const NEW = D.MISSIONS.filter(m => m.ch >= 16 && m.ch <= 19 && !m.extra); ok(!!X && !!Q && NEW.length === 33, 'everything is attached: ' + NEW.length + ' missions, ' + D.SUPER.LIST.length + ' cans, ' + Q.ids.length + ' surprises');
    await ready(); for (const id of G.activeMissions()) G.abandon(id);
    s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.money = 5000; s.settings.sound = false; s.xp = 60000; s.hp = 1e9; S.state(); F.heal(1e9);
    const home = G.homeSpot(), sp = W.randomWalkSpot(home.x, home.z, 60, 220, (x, z, sg) => sg.car) || W.nearestWalk(home.x + 80, home.z, 200);
    go(sp); sim(10); clear();

    // ---------- the powers
    if (part('powers')) {
      ok(!X.use(), 'no can, no power'); s.super = undefined;
      for (const d of D.SUPER.LIST) X.unlock(d.id); await ready();
      ok(Object.keys(s.super.own).length === D.SUPER.LIST.length, 'every can can be handed out');
      const pts = G.rpg.points(); X.select('fast'); ok(X.buy('fast') && G.rpg.points() === pts - 1 && X.rank('fast') === 2, 'a character point makes a can better (' + pts + ' -> ' + G.rpg.points() + ')');
      G.setTest && G.setTest(); s.super.own.fast = 1;
      for (const r of [1, 5]) for (const d of D.SUPER.LIST) {
        go(sp); F.heal(1e9); clear(); s.super.own[d.id] = r; X.test.cool(); X.select(d.id); const m = F.spawnMonster('slime', p.x + 2, p.z); const hp0 = m.hp; sim(1);
        const on = X.use(); let sm = X.speedMul(), n = 0, seen = [], w = { dmg: 10, reach: 1.5, knock: 3, cd: 0.4 }; X.hit(w); while (X.on && n < 2400) { sim(1); n++; if (d.id === 'unseen' && n === 5) seen.push(F.unseen, W.avatar.layers.mask); if (d.id === 'ghost' && n === 5) seen.push(W.ghost); if (d.id === 'time' && n === 5) seen.push(G.rt.slowmo > 0); }
        sim(60); const clean = !F.unseen && !W.ghost && !W.bigK && X.speedMul() === 1;
        ok(on && n > 60 && n < 2400 && clean && W.avatar.layers.mask === 1, d.e + ' ' + d.n + ' rank ' + r + ': ' + (n / 30).toFixed(1) + ' s of game time, speed x' + sm.toFixed(1) + ', hit ' + w.dmg.toFixed(0) + ', slime ' + hp0.toFixed(0) + ' -> ' + (m.dead ? 'gone' : m.hp.toFixed(0)) + ' ' + JSON.stringify(seen) + (clean ? '' : ' NOT put back'));
      }
      { s.super.own.strong = 2; X.test.cool(); X.select('strong'); X.use(); const e = W.propNear(p.x, p.z, 60, { cars: true }); if (e) { go({ x: e.x + 1.4, z: e.z }); clear(); W.player.face = Math.atan2(1, 0); let r = W.propNear(e.x, e.z, 0.5, { cars: true }); for (let i = 0; i < 60 && r && X.on; i++) { W.player.face = Math.atan2(-(e.x - p.x), -(e.z - p.z)); F.attack(); sim(3); r = W.propNear(e.x, e.z, 0.5, { cars: true }); } ok(!r, 'Big Feelings rank 2 flattens a ' + e.k + ' at once'); } X.stop(); sim(60); }
      ok(!X.use() || (X.stop(), false), 'an empty can has to fill up first'); X.test.cool();
      U.phone('hero'); await sleep(60); const pg = document.querySelector('.cft-phone-body'); ok(pg && /Super powers/.test(pg.textContent) && !/undefined|NaN/.test(pg.textContent), 'the Character page shows the cans'); U.closeAll(); await ready();
    }

    // ---------- one clock for everything weird (2026-12-31: "increase frequency of weird stuff happening")
    const god0 = G.debugGod; if (part('surprises')) {
      G.debugGod = true;   // a MEGA walking by would knock the bot out, and a blackout can't end while time is stepped by hand
      const CT = window.CFT_TEST, calm0 = CT.calm, names = [], T0w = D.TUNE.whimsy, whales = () => G.chaos.sky.filter(q => q.kind === 'whale').length;
      const now = () => (F.event ? F.event.id : Q.now ? Q.now.id : null), stop = () => { if (F.event) F.endEvent(); if (Q.now) Q.stop(); };
      stop(); let early = 0, late = 0, short = 0; const why = {};
      for (let round = 0; round < 3; round++) {
        go(sp); clear(); await ready(); CT.calm = false; F.whim.set(600); const w0 = whales(); for (let i = 0; i < 60 && !now(); i++) sim(30); if (now() || whales() > w0) early++;   // a minute of play before it is time: nothing
        clear(); F.whim.set(0); let got = null; for (let i = 0; i < 90 && !got; i++) { sim(30); clear(); got = now() || (whales() > w0 ? 'whale' : null); const b = F.whimBlock() || 'free'; why[b] = (why[b] || 0) + 1; } CT.calm = calm0; if (got) names.push(got); else late++;
        stop(); if (F.whim.left() < T0w.every[0] * T0w.short - 1) short++; await ready();
      }
      ok(!early && !late && !short, 'silly things share one clock: nothing early (' + early + '), each came when due (' + names.join(', ') + '), then ' + Math.round(F.whim.left()) + ' s of peace' + (late || short ? ' LATE ' + late + ' SHORT ' + short + ' ' + JSON.stringify(why) : ''));
    }
    // twelve minutes of ordinary walking: something weird at least every four minutes, the first within 100 s, most of it to play with, all of it in view, never two at once
    if (part('surprises')) {
      const CT = window.CFT_TEST, calm0 = CT.calm, at = [], ids = [], held = {}, talks = []; let was = null, two = 0, seen = 0, vis = false; go(sp); clear(); await ready(); CT.calm = false; F.whim.set(60); let goal = null, gt = 0; const pp = W.player.pos;
      const plain = ['goose', 'slimes', 'pigeonzilla', 'crate'];
      for (let i = 0; i < 12 * 60 * 30; i++) {
        if (!goal || i > gt || Math.hypot(goal.x - pp.x, goal.z - pp.z) < 3) { goal = F.streetSpot(pp.x, pp.z, 30, 70); gt = i + 420; } if (goal) W.cam.yaw = Math.atan2(-(goal.x - pp.x), -(goal.z - pp.z)); Object.assign(W.input, { f: goal ? 1 : 0, jump: W.player.speed < 1 && i % 40 === 0 }); sim(1); if (i % 30 === 0) clear();
        if (i % 30 === 0 && (F.event || Q.now) && (G.rt.busy || U.isOpen())) { talks.push(Math.round(i / 30) + ' s: a talk during ' + (F.event ? F.event.id : Q.now.id)); await ready(); }   // somebody talks to you in the middle of it: time stands still until you answer
        if (i % 30 === 0 && !F.event && !Q.now) { const w = F.whimBlock(); if (w) held[w] = (held[w] || 0) + 1; if (w === 'busy' || w === 'scene') { const o = [...document.querySelectorAll('.cft-dialog, .cft-modal, .cft-talk, .cft-card, [role=dialog]')].filter(x => x.offsetParent).map(x => x.textContent.trim().slice(0, 70)); talks.push(Math.round(i / 30) + ' s: ' + (o[0] || 'busy ' + G.rt.busy + ', open ' + U.isOpen() + ', cine ' + !!W.cine + ', dying ' + F.dying)); await ready(); } }
        const e = F.event && !plain.includes(F.event.id) ? F.event : null, q = Q.now, id = e ? e.id : q ? q.id : null; if (F.event && q) two++; if (id !== was) { was = id; vis = false; if (id) { at.push(i / 30); ids.push(id); } }
        if (id && !vis) { const o = e ? (e.x != null && !e.wacky ? e : null) : Q.at(), c = W.camera.position; if (e && !o || o && Math.hypot(o.x - c.x, o.z - c.z) < 60 && (-Math.sin(W.cam.yaw) * (o.x - c.x) - Math.cos(W.cam.yaw) * (o.z - c.z)) / (Math.hypot(o.x - c.x, o.z - c.z) || 1) > 0.6) { vis = true; seen++; } } if (i % 1500 === 0) await new Promise(r => setTimeout(r, 0));
      }
      const end = (F.event ? F.event.id + ' ' + Math.round(F.event.t) + '/' + F.event.secs + ' s' : Q.now ? 'small ' + Q.now.id : 'nothing') + ', dying ' + F.dying + ', at ' + at.map(Math.round).join(' ');
      Object.assign(W.input, { f: 0, jump: false }); CT.calm = calm0; if (F.event) F.endEvent(); if (Q.now) Q.stop(); await ready(); const gaps = at.slice(1).map((t, i) => t - at[i]);
      ok(at.length >= 4 && at[0] < 100 && Math.max(...gaps) < 260 && !two, 'twelve minutes of walking: ' + at.length + ' weird things (' + ids.join(', ') + '), first after ' + Math.round(at[0]) + ' s, longest wait ' + Math.round(Math.max(...gaps)) + ' s' + (two ? ', TWO AT ONCE' : '') + '; seconds held back: ' + JSON.stringify(held) + ', clock ' + Math.round(F.whim.left()) + ', at the end: ' + end + (talks.length ? '; talks: ' + talks.slice(0, 5).join(' | ') : ''));
      ok(seen >= at.length - 1, 'and you see them: ' + seen + ' of ' + at.length + ' in front of you');
    }
    // ---------- the surprises
    if (part('surprises')) for (const id of Q.ids) {
      go(sp); sim(3); clear(); X.stop(); let on = false; for (let i = 0; i < 20 && !on; i++) { on = Q.start(id); if (!on) { const q = W.randomWalkSpot(home.x, home.z, 30, 300); if (q) go(q); } }
      const n0 = W.scene.children.length; let n = 0, it = null, used = false; const x0 = { x: p.x, z: p.z }; errs.length = 0;
      while (Q.now && n < 3000) { sim(1); n++; const e = Q.now; if (!e) break; if (n === 90 && ['phone', 'manhole', 'door', 'can', 'statue', 'cheese', 'hat', 'button', 'postbox', 'echo', 'dandelion'].includes(id)) { const t = e.x != null ? e : e.c; if (t) go({ x: t.x, z: t.z }); } if (n > 90 && ['cheese', 'hat'].includes(id) && e.c && !e.got && !e.stop && n % 20 === 0) go(e.c); it = Q.interaction(p) || it; if (it && !used) { used = true; it.fn(); } }
      ok(on && n > 60 && n < 3000 && !errs.length, 'surprise "' + id + '" runs ' + (n / 30).toFixed(0) + ' s' + (it ? ', E: ' + it.t : '') + (errs.length ? ' ERROR ' + errs[0] : '')); X.stop(); await ready();
    }

    G.debugGod = god0;
    // ---------- the missions
    const side = (id, step) => ({ care: 'care' }[id]);
    async function act(id, step) {
      const a0 = step.act, ms = s.m[id], R = S.kit.R(id), i0 = ms.st, moved = () => !s.m[id] || s.m[id].s !== 'active' || s.m[id].st !== i0; let jig = 0; if (step.when) s.clock = 23;
      for (let k = 0; k < 6000 && !moved(); k++) {
        if (k % 60 === 0) { F.heal(1e9); for (const m of F.monsters.slice()) if (!m.mega && !(G.camp.megas || []).includes(m)) F.removeMonster(m); if (G.rt.busy || document.querySelector('.cft-ov')) await ready(); await sleep(0); }
        const g = S.goal(id, step, ms), e = () => { const it = S.interaction(p); if (it) it.fn(); return !!it; };
        const a = step.act;
        if (a === 'unwrap') { if (g && k % 12 === 0) { go({ x: g.x + 1, z: g.z }); S.meleeHit(p, { x: -1, z: 0 }, { reach: 1.6 }); } }
        else if (a === 'slow') { if (k % 200 === 199) { if ((ms.k || 0) - jig < 8) go(W.randomWalkSpot(p.x, p.z, 10, 60) || sp); jig = ms.k || 0; } else if (R.px != null) { const nx = p.x + Math.cos(Math.floor(k / 200) * 1.7) * 0.09, nz = p.z + Math.sin(Math.floor(k / 200) * 1.7) * 0.09; p.x = nx; p.z = nz; p.y = W.standAt(nx, nz); W.player.grounded = true; } }   // against a wall: somewhere else

        else if (a === 'heist') { F.unseen = true; if (g && k % 8 === 0) { if (R.held) { const c = G.xz(ms.tg); const q = W.randomWalkSpot(c.x, c.z, 29, 60); go(q || g); } else go(g); } }
        else if (a === 'reckless') { if (!R.m) { if (g && k % 30 === 0) go(g); } else { if (far(R.m, p) > 25) go({ x: R.m.x + 9, z: R.m.z }); if (k % 40 === 0) S.ACTS.reckless.did(id, ['jump', 'dodge', 'hit', 'fart'][(k / 40) % 4]); } }
        else if (a === 'greener' || a === 'streak') { if (g && k % 10 === 0) go(g); else if (!g && k % 60 === 59) go(W.randomWalkSpot(p.x, p.z, 20, 90) || sp); }
        else if (a === 'boxes') { if (g && k % 10 === 0) go(g); else if (!g && k % 60 === 59) go(W.randomWalkSpot(p.x, p.z, 20, 90) || sp); }
        else if (a === 'hedge') { if (!R.m) { if (g && k % 30 === 0) go(g); } else { if (far(R.m, p) > 26 || far(R.m, p) < 6) go({ x: R.m.x + 14, z: R.m.z }); lookAt(R.m, true); W.cam.yaw = Math.atan2(R.m.x - p.x, R.m.z - p.z); } }
        else if (a === 'heads') { if (g) { if (k % 6 === 0) go({ x: g.x + 0.8, z: g.z }); e(); } else if (k % 120 === 119) go(W.randomWalkSpot(p.x, p.z, 30, 120) || sp); }
        else if (a === 'hold') { if (g && far(g, p) > 2.6) go({ x: g.x + 1.2, z: g.z + 1.2 }); }
        else if (a === 'plugs') { if (g && k % 10 === 0) go(g); if (R.m) e(); }
        else if (a === 'odd') {
          const w = step.way; if (w === 'prints' || w === 'notes') { if (R.mach) go(R.at); else if (R.path && k % 6 === 0) go(R.path[Math.min(R.i, R.path.length - 1)]); }
          else if (w === 'shy') { if (R.at && k > 20) { lookAt(R.at, true); W.cam.yaw = Math.atan2(R.at.x - p.x, R.at.z - p.z); if (k % 30 === 0) go({ x: R.at.x + 1, z: R.at.z }); } }
          else if (w === 'cat') { if (R.mach) go(R.at); else if (R.c && k % 20 === 0) go(W.randomWalkSpot(R.c.x, R.c.z, 8, 20) || R.c); }
          else if (w === 'roof') { if (R.at && k > 5) go({ x: R.at.x + 1, z: R.at.z }, R.at.y + 0.1); }
          else if (w === 'trio') { const q = (R.all || []).find(q => q.real); if (q && k % 10 === 0) { go(q); e(); } }
          else if (w === 'doors') { if (R.mach) go(R.at); else if (R.door && R.lock <= 0) go(R.door); }
        }
        else if (a === 'tail') { if (g && k % 10 === 0) { const w = W.randomWalkSpot(g.x, g.z, 14, 30); if (w) go(w); } }
        else if (g && k % 10 === 0) { go(g); e(); }
        sim(1);
      }
      if (!moved() && R.m) info(a0 + ': boss ' + JSON.stringify({ d: far(R.m, p).toFixed(0), dead: !!R.m.dead, look: S.look(R.m).toFixed(2), k: ms.k, y: p.y.toFixed(1), busy: G.rt.busy, same: S.kit.R(id) === R }));
      F.unseen = false; if (step.when) s.clock = 12; await drain(); await sleep(20); return moved();
    }
    async function playMission(id) {
      const m = G.getM(id); let bad = ''; errs.length = 0; for (const o of G.activeMissions()) G.abandon(o); await ready(); go(sp); clear(); s.m[id] = { s: 'open' }; G.accept(id);
      for (let guard = 0; guard < 14 && s.m[id].s === 'active'; guard++) {
        const i = s.m[id].st, step = m.steps[i]; if (!step) break;
        if (step.do === 'story') { if (!await act(id, step)) { bad += ' stuck in ' + step.act + (step.way ? '/' + step.way : '') + ' (' + G.stepText(id) + ')'; const t = G.completeStep(id); await drain(); await t; } }
        else { const g = G.stepGoal(id); if (!['buy', 'walk', 'have', 'count'].includes(step.do) && !g && step.at !== 'here' && step.do !== 'collect') bad += ' no arrow for ' + step.do; if (step.do === 'choice') { if (g) go(g); else sim(2); await ready(); const t = G.triggerStep(id); await drain(); await Promise.race([t, sleep(3000)]); if (step.key && S.state().ch[step.key] === undefined) bad += ' no answer kept for ' + step.key; } else { const t = G.completeStep(id); await drain(); await Promise.race([t, sleep(3000)]); } }
        await ready(); if (s.m[id].s === 'active' && s.m[id].st === i) { bad += ' step ' + (i + 1) + ' (' + step.do + ') did not finish'; break; }
      }
      X.stop(); sim(5); if (errs.length) bad += ' ERROR ' + errs[0];
      ok(!bad && s.m[id].s === 'done', id + ' "' + m.title + '" plays from start to end' + (bad ? ':' + bad : ''));
    }
    if (part('missions')) {
      let l = Array.isArray(ONLY) ? ONLY : D.MISSIONS.filter(m => (m.ch >= 16 && m.ch <= 19 && !m.extra)).map(m => m.id).concat(['s-sockbaron', 's-decaf', 's-parking', 's-moon', 's-mime', 's-intern']);
      for (const id of l) { want = D.MISSIONS.findIndex(m => m.id === id) % 3; await playMission(id); }
      sim(240); ok(!Object.keys(S.run).length && !(G.camp.megas || []).length, 'nothing is left running, no boss is left standing ' + JSON.stringify([Object.keys(S.run), (G.camp.megas || []).map(m => [m.def.n, m.dead, m.hp])]));
      if (!ONLY || l.includes('party')) {
        const E = S.state().end; info('endings: ' + JSON.stringify(E)); if (!ONLY) ok(E.care && E.green && E.buzz, 'each new line keeps its ending');
        for (const [k, v] of Object.entries({ care: ['push', 'aid', 'tuesday'], green: ['pot', 'door', 'goat'], buzz: ['one', 'birds', 'steps'] })) for (const q of v) { S.state().end = { [k]: q }; s.day++; const parts = []; S.newDay(parts); S.xpMul(); if (parts.some(x => /undefined|NaN|\{\w+\}/.test(String(x && x.t || x)))) ok(false, 'ending ' + k + '/' + q + ' has a gap in its text'); }
        S.state().end = {}; for (const k of ['care', 'green', 'buzz']) { const key = W.blockOf(p.x, p.z).key; if (S.state().blocks[key]) S.freeBlock(key, true); const b = S.takeOver(k, p.x, p.z, { quiet: true }); sim(3); ok(b && b.props.length >= 4, T.SIDES[k].n + ' takes a street: ' + (b && b.props.length) + ' things in it'); if (b) { for (let i = 0; i < b.props.length; i++) S.pull(key, i); sim(60); await drain(); ok(!S.state().blocks[key], 'and gives it back'); } }
        U.phone('story'); await sleep(60); const pg = document.querySelector('.cft-phone-body'); ok(pg && /Careful/.test(pg.textContent) && !/undefined|NaN|\{\w+\}/.test(pg.textContent), 'the phone knows the new villains'); U.closeAll();
      }
    }
  } catch (e) { ok(false, 'roguestest crashed: ' + (e && e.stack || e)); }
  console.error = ce; window.__roguesDone = true;
})();
