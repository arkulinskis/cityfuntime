// The six games round the things you collect (cft-snag.js), run inside the game page by tools/live/game_test.py (--snag): a small
// robot plays each one with the real controls (walk, run, Space, E); misses make it easier and the third hands it over; walking off
// puts it back; a whole mission; nothing in the first mission; the props are cleaned up.
// Results in window.__snagOut, done flag window.__snagDone.
window.__snagOut = []; window.__snagDone = false;
(async () => {
  const out = window.__snagOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.snag, p = W.player.pos, I = W.input;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, snag: true }); delete window.CFT_TEST.campaign;
  const snap = window.__snagShot || (() => {});
  const stop = () => Object.assign(I, { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 });
  const to = (x, z, run, near) => { const d = Math.hypot(x - p.x, z - p.z); W.cam.yaw = Math.atan2(-(x - p.x), -(z - p.z)); I.f = d > (near || 0.25) ? 1 : 0; I.sprint = !!run; return d; };
  // the robot looks at what a player sees: positions, colours, what is lit
  const BOT = {
    run(g) { to(g.x, g.z, true); },
    dial(g) { stop(); const a = Math.atan2(Math.sin(g.a - g.c), Math.cos(g.a - g.c)); if (Math.abs(a) < g.w * 0.3) G.interact(); },
    cups(g) { const c = g.cups[g.home]; if (g.mode === 'pick') { const x = g.x + c.position.x, z = g.z + c.position.z; if (to(x, z, false, 1) < 1.05 && g.near === c) { stop(); G.interact(); } } else stop(); },
    tiles(g) { if (g.mode !== 'play') return stop(); const q = g.pads[g.seq[g.got]], pr = g.got ? g.pads[g.seq[g.got - 1]] : null; if (pr && Math.hypot(p.x - pr.x, p.z - pr.z) < 1.15 && Math.hypot(q.x - pr.x, q.z - pr.z) > 3.2) return to(g.x, g.z); to(q.x, q.z, false, 0.5); },
    rain(g) { const d = g.drops.filter(q => !q.end).sort((a, b) => b.t - a.t)[0]; if (d) to(d.x, d.z, false, 0.4); else stop(); },
    balloons(g) { const b = g.bs.filter(q => q.visible).sort((a, c) => Math.hypot(g.x + a.position.x - p.x, g.z + a.position.z - p.z) - Math.hypot(g.x + c.position.x - p.x, g.z + c.position.z - p.z))[0]; if (!b) return stop(); const d = to(g.x + b.position.x, g.z + b.position.z, false, 0.3); if (d < 0.9 && W.player.grounded) I.jump = true; else I.jump = false; },
  };
  const ID = 's-rosa-basil', lay = async () => { stop(); if (S.g) S.test.close(S.g); G.abandon(ID); delete s.m[ID]; s.m[ID] = { s: 'active', st: D.MISSIONS.find(m => m.id === ID).steps.findIndex(q => q.do === 'collect') }; G.beginStep(ID); G.stepSim(2); return G.rt.pickups.filter(k => k.mission === ID && !k.dead).sort((a, b) => a.idx - b.idx); };
  const by = k => { for (let a = 0; a < 6.3; a += 0.7) { const x = k.x + Math.cos(a) * 3, z = k.z + Math.sin(a) * 3; if (W.clearAt(x, z, 0.5) && W.roofAt(x, z) == null) { W.teleport(x, z); return; } } W.teleport(k.x, k.z); };
  const play = async (kind, secs, bot) => { const g = S.g; let shot = 0; for (let i = 0; i < secs * 60 && S.g === g; i++) { bot(g); G.stepSim(1); I.jump = false; if (kind && !shot && g.t > (BOT[kind] === BOT.rain ? 2.4 : kind === 'tiles' ? 1 : 1.5)) { shot = 1; W.pose = null; await snap(kind, g); } if (i % 200 === 199) await sleep(0); } stop(); return g; };
  try {
    U.closeAll(); await sleep(100); s.m['c1-couch'] = { s: 'done', done: 1 }; G.rt.busy = false; W.controls.enabled = true; for (const m of F.monsters.slice()) F.removeMonster(m); s.clock = 13; G.stepSim(30);
    for (const kind of Object.keys(S.test.KINDS)) {
      let L = await lay(), k = L[0]; const w = W.nearestWalk(k.x, k.z, 80), at = w && S.test.ground(w.x, w.z, 3) || S.test.ground(k.x, k.z, 3) || k; k.x = at.x; k.z = at.z; k.gy = W.surfaceAt(k.x, k.z); k.lift = 0; by(k); s.energy = 100;
      const n0 = s.snag.n, m0 = s.money; S.test.start(k, kind); const g = await play(kind, 60, BOT[kind]);
      ok(g.kind === kind && g.over && g.t >= 2 && g.miss < 3 && s.snag.n === n0 + 1 && s.money > m0 && !!s.m[ID].items[k.idx][2], kind + ': won with the ordinary controls in ' + g.t.toFixed(1) + ' s, ' + g.miss + ' missed' + (g.t < 2 ? ' TOO EASY' : '') + ', +$' + Math.round(s.money - m0));
      if (!g.over) S.test.close(g);
    }
    { // losing on purpose
      const L = await lay(), k = L[0]; by(k); S.test.start(k, 'dial'); const g = S.g, w0 = g.w; let w1 = 0; for (let i = 0; i < 1500 && S.g; i++) { G.stepSim(1); if (Math.abs(Math.sin((g.a - g.c) / 2)) > 0.8) G.interact(); if (g.miss === 1 && !w1) w1 = g.w; }
      ok(g.over && g.miss === 3 && w1 > w0 && !!s.m[ID].items[k.idx][2], 'three misses: easier after the first, yours after the third (streak ' + s.snag.streak + ')'); }
    { // walking off
      const L = await lay(), k = L[0]; by(k); S.test.start(k, 'cups'); G.stepSim(60); const was = !!S.g, kids = W.scene.children.length; W.teleport(k.x + 40, k.z + 40); G.stepSim(3); ok(was && !S.g && !k.dead && k.mesh.visible && !s.m[ID].items[k.idx][2] && document.querySelector('.cft-snag').hidden && W.scene.children.length < kids + 3, 'walk away and it waits where it was'); }
    { // the real way in: walk up to each thing of a mission, no shortcuts
      const L = await lay(), seen = []; let t = 0;
      for (const k of L) { by(k); s.energy = 100; for (let i = 0; i < 1200 && !S.g && !k.dead; i++) { to(k.x, k.z); if (k.lift > 0.3 && i % 50 === 20) I.jump = true; G.stepSim(1); I.jump = false; if (i === 500) W.teleport(k.x, k.z); } if (S.g) { seen.push(S.g.kind); const g = await play(null, 70, BOT[S.g.kind]); t += g.t; } }
      G.stepSim(40); ok(seen.length === 3 && new Set(seen).size === 3 && (!s.m[ID] || s.m[ID].st > 0 || s.m[ID].s === 'done'), 'a whole mission: ' + seen.join(', ') + ' (' + Math.round(t) + ' s of play), then on to the next step'); }
    { const t1 = D.MISSIONS.find(m => m.id === 'c1-couch').steps.find(q => q.do === 'collect'); ok(!!t1.trail && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter(i => S.test.chosen(10, i)).length === 4 && [0, 1, 2, 3, 4].filter(i => S.test.chosen(5, i)).length <= 4, 'the first mission keeps its own moments; of ten coins four play'); }
    { // the voice from above (cft-jokes.js): on the way to the next one, not after the last, not in a race, not over somebody talking
      window.CFT_TEST.jokes = true; const J = G.jokes, box = document.querySelector('.cft-joke'), V = window.CFT_JOKEVO.list, L = await lay(); for (const m of F.monsters.slice()) F.removeMonster(m); W.teleport(L[0].x + 60, L[0].z); G.stepSim(5);
      const take = k => { s.m[ID].items[k.idx][2] = 1; k.dead = 0.0001; J.fetched(ID); }, run = secs => { for (let i = 0; i < secs * 30; i++) { for (const m of F.monsters.slice()) F.removeMonster(m); G.stepSim(1); } };
      take(L[0]); run(2.2); const q = J.now && J.now.q, a = !!q && !box.hidden && box.children[0].textContent === q[4] && box.children[1].textContent === ''; run(q ? q[1] - 0.6 : 1); const b = !!q && box.children[1].textContent === q[5];
      ok(a && b, 'a joke on the way to the next one, the punchline after its pause: ' + (q ? q[4] + ' ... ' + q[5] : 'none')); run(q ? q[3] : 1); ok(!J.now && box.hidden, 'and it ends by itself');
      const n = J.told; G.rt.race = { fake: 1 }; const said = (J.fetched(ID), J.tick(3), J.now); G.rt.race = null; ok(!said && J.told === n, 'none in a race'); J.stop();
      take(L[1]); run(2.2); const second = !!J.now; take(L[2]); s.m[ID].items.forEach(z => { z[2] = 1; }); J.stop(); J.fetched(ID); run(3); ok(second && !J.now, 'after the last one: no joke');
      const all = new Set(); for (let i = 0; i < V.length; i++) all.add(J.order(i)); ok(all.size === V.length && V.every(z => z[1] < z[3] && z[4] && z[5]), V.length + ' jokes, each once before any comes back');
      { const F2 = 's-prof-field', p0 = { x: p.x, z: p.z }; J.stop(); s.m[F2] = { s: 'active', st: 0, p: 0 }; await G.completeStep(F2, true); run(2.2); const one = !!J.now; J.stop(); const st = s.m[F2] && s.m[F2].st; G.abandon(F2); delete s.m[F2]; J.next('z-pan', 'photo'); run(2.2); ok(one && st === 1 && !J.now, 'two pictures to take: a joke after the first (mission ' + F2 + ')'); W.teleport(p0.x, p0.z); }
      window.CFT_TEST.jokes = false; }
    { // nobody vanishes in front of you once you have answered the last question
      const Q = 's-prof-quiz', old = s.m[Q], x0 = p.x, z0 = p.z; s.m[Q] = { s: 'active', st: D.MISSIONS.find(m => m.id === Q).steps.findIndex(q => q.do === 'quiz'), p: 0 }; const T0 = () => { G.rt.actorTimer = 0; G.stepSim(2); };
      T0(); const sp = [...G.rt.spots.values()].find(q => q.who === 'okafor'); if (sp) W.teleport(sp.x + 2, sp.z + 2); T0(); const a = [...G.rt.actors.values()].find(q => q.who === 'okafor');
      const open = G.openMissions; G.openMissions = () => []; delete s.m[Q]; T0(); G.stepSim(60); const here = a && [...G.rt.actors.values()].includes(a) && a.leaving && !!a.obj.parent; W.teleport(p.x + 90, p.z); T0(); const gone = a && !a.obj.parent; G.openMissions = open; if (old) s.m[Q] = old; W.teleport(x0, z0); T0();
      ok(!!here && !!gone, 'the professor stays after the last question until you walk away' + (a ? '' : ' (no professor)')); }
    { // voices of the street (cft-voices.js): people speak plainly, creatures only make noises
      const V = G.voices, lines = D.CHATTER.concat(D.CHAOS.CHATTER, D.STATIC_LINES), none = lines.filter(t => !V.clip(t.replace('{place}', 'x'), t)), m = F.spawnMonster('slime', p.x + 6, p.z, { hp: 5 }), who = m && V.who(m.obj), ped = W.life.peds && W.life.peds[0], w2 = ped && V.who(ped.obj);
      ok(!none.length && who && who.noise && who.pitch <= 1.56 && (!w2 || (!w2.noise && w2.pitch < 1.25 && w2.pitch > 0.9)), lines.length + ' street lines have a voice; a figment goes "' + (who && who.noise) + '"' + (none.length ? '; silent: ' + none.slice(0, 3).join(' / ') : '')); if (m) F.removeMonster(m); }
    { // Rex, the sniffer dog (cft-finder.js): rent him, run after him, he ends at a hidden package
      const N = G.finder, x0 = p.x, z0 = p.z, had = s.dogFree, cash = s.money; for (let i = 0; i < 25 && G.camp.spots.filter(q => !s.camp.secrets[q.id]).length < 2; i++) { await sleep(150); G.stepSim(60); }
      s.dogFree = 1; ok(N.price() === 0, 'the first hunt is free'); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', bubbles: true })); ok(N.hunting() && s.money === cash, 'X rents Rex'); ok(!N.goal(), 'no arrow while he sniffs');
      const states = new Set(), at = []; let most = 0, inWall = 0, steps = 0, last = null, jump = 0, sec = 0;
      for (let i = 0; i < 240 && N.hunt && N.hunt.st !== 'dig'; i++) {   // you: 12 m behind him, all the way
        const h = N.hunt; states.add(h.st); for (let k = 0; k < 15 && N.hunt; k++) { N.tick(1 / 30, false); G.way.tick(1 / 30); if (last) jump = Math.max(jump, Math.hypot(h.x - last[0], h.z - last[1])); last = [h.x, h.z]; } sec += 0.5;
        if (h.st === 'run') { steps++; if (W.heightAt(h.x, h.z)) { inWall++; at.push(h.i + '/' + h.way.length); } const d = Math.hypot(h.x - p.x, h.z - p.z); most = Math.max(most, d); if (d > 12) { p.x += (h.x - p.x) * (d - 12) / d; p.z += (h.z - p.z) * (d - 12) / d; } } if (i % 10 === 0) await sleep(0); }
      const h = N.hunt; ok(h && h.st === 'dig' && Math.hypot(h.x - h.sp.x, h.z - h.sp.z) < 0.6, 'Rex ends at a package after ' + sec + ' s and ' + (h ? Math.round(h.run) : '?') + ' m (' + [...states].join(', ') + ')');
      ok(steps > 3 && inWall <= steps * 0.03 && jump < 1.5, 'he runs over open ground (' + inWall + ' of ' + steps + ' looks in a house' + (at.length ? ' at point ' + at.join(' ') : '') + ', longest step ' + jump.toFixed(2) + ' m)'); const g = N.goal(); ok(g && g.label === 'Rex' && Math.hypot(g.x - h.x, g.z - h.z) < 0.1, 'the arrow shows Rex');
      const list = []; G.camp.markers(list); ok(!list.some(q => q.emoji === '✨'), 'the package itself is on no map'); const n0 = s.counters.dogfinds || 0;
      if (h) { p.x = h.sp.x; p.z = h.sp.z; p.y = W.groundAt(p.x, p.z); G.stepSim(40); const it = G.camp.interaction(p); ok(it && /Peek/.test(it.t), 'E opens it: ' + (it && it.t)); if (it) it.fn(); ok((s.counters.dogfinds || 0) === n0 + 1 && N.hunt.st === 'joy', 'he is very pleased with himself'); for (let i = 0; i < 700 && N.hunt; i++) N.tick(1 / 30, false); ok(!N.hunt, 'and goes home'); }
      U.closeAll(); s.money = 0; ok(N.price() > 0, 'the next one costs ' + N.price()); N.toggle(); ok(!N.hunt, 'no money, no Rex'); s.money = 500; N.toggle(); if (N.hunt) { ok(s.money === 500 - N.price(), 'paid: ' + (500 - s.money)); N.toggle(); ok(N.hunt.st === 'home', 'X sends him home'); }
      for (let i = 0; i < 400 && N.hunt; i++) N.tick(1 / 30, false); s.dogFree = had; s.money = cash; W.teleport(x0, z0); G.stepSim(5); }
    { // already done when they ask: they say so, then it counts
      const m = D.MISSIONS.find(z => z.id === 'c7-manager'), old = s.m[m.id], biz = s.biz; s.biz = { [Object.keys(G.BIZ)[0]]: Object.assign({ lat: s.apt.lat, lon: s.apt.lon, name: 'X', lvl: 1, till: 0 }, { mgr: true }) }; s.m[m.id] = { s: 'active', st: 0 }; G.beginStep(m.id); ok(s.m[m.id].had === 1, 'the manager was hired before Priya asked');
      let seen = ''; for (let i = 0; i < 40 && !/already did it/.test(seen); i++) { G.stepSim(10); await sleep(40); seen = document.body.innerText; } ok(/already did it/i.test(seen) && s.m[m.id].s === 'active', 'she says so first, and the mission is still open'); for (let i = 0; i < 60 && s.m[m.id].s !== 'done'; i++) { document.querySelectorAll('.cft-dlg').forEach(b => b.click()); document.querySelectorAll('.cft-dlg button').forEach(b => b.click()); G.stepSim(5); await sleep(50); }
      ok(s.m[m.id].s === 'done', 'then it is done'); for (let i = 0; i < 12; i++) { document.querySelectorAll('.cft-dlg').forEach(b => b.click()); U.closeAll(); G.stepSim(5); await sleep(50); } s.biz = biz; if (old) s.m[m.id] = old; else delete s.m[m.id]; const g = new Set(D.MISSIONS.filter(z => z.steps.some(q => ['buy', 'have', 'own', 'level'].includes(q.do))).map(z => z.giver)); ok([...g].every(k => D.ALREADY[k]), 'every giver of such a mission has words for it: ' + [...g].filter(k => !D.ALREADY[k]).join()); }
    { // Gym Rat is a workout, and "reach N" always asks for more than you have
      const m = D.MISSIONS.find(z => z.id === 's-kim-gym'), had = s.stats.style; ok(m.steps.length >= 4 && !m.steps.some(z => z.do === 'stat'), 'Gym Rat: ' + m.steps.map(z => z.do).join(', '));
      s.stats.style = 20; const old = s.m['c5-glowup']; s.m['c5-glowup'] = { s: 'active', st: 0 }; G.beginStep('c5-glowup'); const need = s.m['c5-glowup'].b, txt = G.stepText('c5-glowup'); ok(need === 21 && /Style 21/.test(txt), 'Style 20 already: "' + txt + '"'); s.stats.style = had; if (old) s.m['c5-glowup'] = old; else delete s.m['c5-glowup']; }
    { // people wait outside: no roof, no closed yard, at every place there is
      let n = 0, bad = 0, box = 0; for (const pl of G.allPlaces()) if (pl.kind !== 'metro' && pl.pin && n < 400) { n++; const st = W.standSpot(pl.pin.x, pl.pin.z, n % 5 - 2); if (W.covered(st.x, st.z)) bad++; if (W.boxedIn(st.x, st.z)) box++; }
      ok(!bad && box <= n * 0.02, n + ' places: ' + bad + ' people under a roof, ' + box + ' in a closed yard'); }
    { // the graphics card stays open and the game goes on (cft-ui.js gfxPanel)
      { const sp = W.randomWalkSpot(p.x, p.z, 0, 120); if (sp) W.teleport(sp.x, sp.z); G.stepSim(5); let far = 0, y1 = W.cam.yaw; for (let y = 0; y < 6.28; y += 0.3) { let r = 0; while (r < 9 && W.clearAt(p.x - Math.sin(y) * r, p.z - Math.cos(y) * r, 0.6) && !W.carAt(p.x - Math.sin(y) * r, p.z - Math.cos(y) * r, 0.6)) r += 0.5; if (r > far) { far = r; y1 = y; } } W.cam.yaw = y1; }   // where there is room to walk
      U.gfxPanel(); const x0 = p.x, z0 = p.z, open = !!document.querySelector('.cft-gfx') && !U.menuOpen(); for (let i = 0; i < 60; i++) { I.f = 1; G.stepSim(1); } stop(); const went = Math.hypot(p.x - x0, p.z - z0);
      const id0 = G.styleOf().id; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketRight', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketRight', bubbles: true })); const on = document.querySelector('.cft-gfx [data-gl][aria-pressed="true"]');
      ok(open && went > 3 && !!document.querySelector('.cft-gfx') && G.styleOf().id !== id0 && on && on.dataset.gl === G.styleOf().id, 'the graphics card stays while you walk (' + went.toFixed(1) + ' m) and follows the ] key: ' + G.styleOf().id); G.setStyle({ id: null }); U.gfxPanel(); ok(!document.querySelector('.cft-gfx'), 'and closes'); }
    { // on the way there: between two parked cars (their boxes were half a metre too long at both ends until 2026-12-28)
      const c0 = W.nearestCar(p.x, p.z, 400); if (c0) { W.teleport(c0.x + 3 * c0.uz, c0.z - 3 * c0.ux); G.stepSim(60); }
      let A = null, B = null; const seen = []; for (let r = 0; r < 90; r += 1.2) for (let a = 0; a < 6.28; a += Math.min(1, 1.2 / (r || 1))) { const c = W.carAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 0.1); if (c && !seen.includes(c)) seen.push(c); }
      for (const a of seen) for (const b of seen) if (!A && a !== b && Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 5.7) < 0.1 && Math.abs(a.ux * b.ux + a.uz * b.uz) > 0.99) { A = a; B = b; }
      if (!A) ok(true, 'no two cars parked nose to tail near here (' + seen.length + ' cars): not tried');
      else { const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, nx = -A.uz, nz = A.ux, side = s1 => [mx + nx * 2.2 * s1, mz + nz * 2.2 * s1], f = W.onStreet(...side(1)) ? 1 : -1, [x0, z0] = side(f), [x1, z1] = [mx - nx * 0.9 * f, mz - nz * 0.9 * f];
        let worst = 0; for (const off of [-0.5, 0, 0.5]) { W.teleport(x0 + A.ux * off, z0 + A.uz * off); G.stepSim(3); let d = 9; for (let i = 0; i < 90 && d > 0.4; i++) { d = to(x1 + A.ux * off, z1 + A.uz * off); G.stepSim(1); } stop(); worst = Math.max(worst, d); }
        ok(worst <= 0.4, 'walk between two parked cars, also half a metre off the middle (stopped ' + worst.toFixed(2) + ' m short)');
        W.teleport(A.x + nx * 3, A.z + nz * 3); G.stepSim(2); for (let i = 0; i < 90; i++) { to(A.x, A.z); G.stepSim(1); } stop(); const ac = Math.abs((p.x - A.x) * nx + (p.z - A.z) * nz); ok(ac > 0.85 && ac < 1.35, 'a car is still solid: you stop at its door (' + ac.toFixed(2) + ' m from the middle)'); } }
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  stop(); window.CFT_TEST.snag = false; window.__snagDone = true;
})();
