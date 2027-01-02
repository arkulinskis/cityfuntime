// Second helpings of the six villains and the quiet last chapter (cft-encore.js), run inside the game page by tools/live/game_test.py (--encore).
// A bot plays all 19 missions, their acts the way a player does them. CFT_ONLY='["f7","z-knob"]' plays only those.
window.__encoreOut = []; window.__encoreDone = false;
(async () => {
  const out = window.__encoreOut, T0 = Date.now(), ONLY = window.CFT_ONLY || null, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]'), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.story, E = G.encore, p = W.player.pos, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false }); delete window.CFT_TEST.campaign;
  const errs = [], ce = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 400)); ce(...a); };
  let want = 0;
  async function drain() {
    for (let i = 0; i < 200; i++) {
      await sleep(12); const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (c) { const l = [...c.querySelectorAll('[data-k]:not(.off)')]; (l[Math.min(want, l.length - 1)] || l[0]).click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(25); if (!document.querySelector('.cft-ov')) return; } else U.closeAll();
    }
  }
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const sim = n => { for (let i = 0; i < n; i++) { if (!G.rt.busy) W.controls.enabled = true; G.stepSim(1); } };
  const go = q => { if (G.setRide) G.setRide(null); const st = W.standAt; W.teleport(q.x, q.z, 0); W.player.vel.set(0, 0, 0); W.player.vy = 0; };
  const put = (x, z) => { p.x = x; p.z = z; };   // a step of the feet, not a jump through the city
  try {
    const NEW = E ? D.MISSIONS.filter(m => m.steps.some(q => q.do === 'story' && E.acts.includes(q.act))) : [];
    ok(!!E && NEW.length === 19 && E.acts.length === 19, 'attached: ' + NEW.length + ' missions, ' + (E ? E.acts.length : 0) + ' things to do');
    await ready(); for (const id of G.activeMissions()) G.abandon(id);
    s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.settings.sound = false; s.xp = 60000; s.hp = 1e9; S.state(); F.heal(1e9);
    const home = G.homeSpot(), sp = W.randomWalkSpot(home.x, home.z, 40, 160) || W.nearestWalk(home.x + 60, home.z, 200); go(sp); sim(10); clear();
    const all = new Set();
    async function act(id, step) {
      const ms = s.m[id], R = S.kit.R(id), i0 = ms.st, a = step.act, moved = () => !s.m[id] || s.m[id].s !== 'active' || s.m[id].st !== i0; let n = 0, lost = 0;
      for (let k = 0; k < 9000 && !moved(); k++) {
        if (k % 60 === 0) { F.heal(1e9); clear(); if (G.rt.busy || document.querySelector('.cft-ov')) await ready(); await sleep(0); } if (errs.length) break; n = k;
        const g = S.goal(id, step, ms), e = () => { const it = S.interaction(p); if (it) it.fn(); return !!it; };
        if (!R.c) { if (g && k % 20 === 0) go(g); sim(1); continue; }
        if (R.fin != null) { sim(1); continue; }
        if (a === 'takes') { const q = R.q; if (q && k % 8 === 0) { if (q[0] === 'jump') { W.player.vy = 8; W.player.grounded = false; } else if (q[0] === 'toot') s.counters.farts = (s.counters.farts || 0) + 1; else if (q[0] === 'dodge') { W.player.dodge = { t: 0.1 }; sim(1); W.player.dodge = null; } else if (q[0] === 'photo') s.counters.photos = (s.counters.photos || 0) + 1; else if (q[0] === 'away') go({ x: R.d.x + 16, z: R.d.z }); } }
        else if (a === 'queue') { if (R.up > 0) { e(); } const q = R.slot(R.list.length); if (far(q, p) > 0.6) put(q.x, q.z); }
        else if (a === 'dial') { const I = W.input; if (!R.held) { if (!R.seen) { R.seen = 1; const v = R.val; put(R.c.x + 3, R.c.z); sim(20); put(R.c.x, R.c.z + 3); sim(20); ok(R.val === v, 'walking about does not turn the knob'); const w = s.partner; s.partner = s.partner || 'sam'; G.refreshFollowers(); sim(5); for (const f of G.rt.followers) f.obj.position.set(p.x + 1, p.y, p.z); ok(/Grab/.test((G.peek() || {}).t) && !(G.peek() || {}).all, 'E grabs the handle, also with your partner beside you: ' + (G.peek() || {}).t); if (!w) { s.partner = null; G.refreshFollowers(); } } G.interact(); sim(2); continue; } I.f = I.b = 0; const c = document.querySelector('.cft-snag:not([hidden])'), t = c ? c.textContent : ''; if (/Hold W/.test(t)) I.f = 1; else if (/Hold S/.test(t)) I.b = 1; }   // does what the card says
        else if (a === 'tame') { if (!R.b && g && far(g, p) > 1) { go(g); } else if (!R.b) { e(); const x = R.c.x - Math.sin(R.yaw) * 5, z = R.c.z - Math.cos(R.yaw) * 5; go({ x, z }); sim(20); } }
        else if (a === 'newone') { if (far(R.q, p) > 6 || far(R.q, p) < 2.4) put(R.q.x + 4, R.q.z); }
        else if (a === 'noises') { if (g && k % 6 === 0) { const d = far(g, p) || 1; if (d > 12) go({ x: g.x + 10, z: g.z }); else go({ x: g.x + 2, z: g.z }); } else if (k % 600 === 599) out.push('INFO noises: ' + JSON.stringify({ g, b: R.b && [R.b.t, R.b.sh], cd: R.cd, at: [p.x, p.z] })); }
        else if (a === 'fronts') { if (g && k % 10 === 0) { go(g); if (k % 20 === 0) e(); else { const f = W.player.face; S.meleeHit(p, { x: -Math.sin(f), z: -Math.cos(f) }, { reach: 1.8 }); } } }
        else if (a === 'plants') { if (g && k % 6 === 0) { go({ x: g.x + 1, z: g.z }); e(); } }
        else if (a === 'pairs') { if (g && k % 10 === 0) { if (R.on) { go({ x: g.x + 1.2, z: g.z }); R.on.x = g.x + 2; R.on.z = g.z; } else { go({ x: g.x + 1, z: g.z }); e(); } } }
        else if (a === 'gifts') { if (g && k % 25 === 0) { put(g.x + 0.8, g.z); if (k % 50 === 0) S.meleeHit(p, { x: -1, z: 0 }, { reach: 1.6 }); } }
        else if (a === 'circle' || a === 'chores' || a === 'badday' || a === 'whatif') { if (g && far(g, p) > 3 && k % 10 === 0) go({ x: g.x + 1.5, z: g.z }); if (k % 15 === 0) e(); if (a === 'badday' && k === 60) S.meleeHit(p, { x: 1, z: 0 }, { reach: 1.6 }); }
        else if (g && k % 10 === 0) { if (far(g, p) > 1.2) go({ x: g.x + 0.9, z: g.z }); e(); }
        sim(1);
        for (const o of R.objs || []) all.add(o); for (const o of R.objs || []) if (!isFinite(o.position.x + o.position.y + o.position.z + o.scale.x + o.rotation.y)) { errs.push(a + ': a thing without a place'); break; }
      }
      const r = moved(); if (r) secs[id] = Math.round(n / 30); await drain(); await sleep(20); return r;
    }
    const secs = {};
    async function play(id) {
      const m = G.getM(id); let bad = ''; errs.length = 0; for (const o of G.activeMissions()) G.abandon(o); await ready(); go(sp); clear(); s.m[id] = { s: 'open' }; G.accept(id);
      for (let guard = 0; guard < 14 && s.m[id].s === 'active'; guard++) {
        const i = s.m[id].st, step = m.steps[i]; if (!step) break;
        if (step.do === 'story') { if (!await act(id, step)) { bad += ' stuck in ' + step.act + ' (' + G.stepText(id) + ', k ' + s.m[id].k + ')'; const t = G.completeStep(id); await drain(); await t; } }
        else { const g = G.stepGoal(id); if (step.do === 'choice') { if (g) go(g); else sim(2); await ready(); const t = G.triggerStep(id); await drain(); await Promise.race([t, sleep(3000)]); if (step.key && S.state().ch[step.key] === undefined) bad += ' no answer kept for ' + step.key; } else { const t = G.completeStep(id); await drain(); await Promise.race([t, sleep(3000)]); } }
        await ready(); if (s.m[id].s === 'active' && s.m[id].st === i) { bad += ' step ' + (i + 1) + ' (' + step.do + ') did not finish'; break; }
      }
      sim(5); if (errs.length) bad += ' ERROR ' + errs[0];
      ok(!bad && s.m[id].s === 'done', id + ' "' + m.title + '" plays from start to end (' + (secs[id] || 0) + ' s in the act)' + (bad ? ':' + bad : ''));
    }
    S.state().end = { fine: 'street', club: 'club' };
    for (const m of NEW) if (!ONLY || ONLY.includes(m.id)) { want = NEW.indexOf(m) % 3; await play(m.id); }
    sim(200); ok(!Object.keys(S.run).length && !W.pose, 'nothing is left running ' + JSON.stringify([Object.keys(S.run), W.pose]));
    const left = [...all].filter(o => o.parent).length; ok(!left && all.size > 100, 'and of ' + all.size + ' people and things none is left standing in the street (' + left + ')');
    ok(!G.parts.broken.some(b => b.part === 'encore'), 'the part ticks');
  } catch (e) { ok(false, 'encoretest crashed: ' + (e && e.stack || e)); }
  console.error = ce; window.__encoreDone = true;
})();
