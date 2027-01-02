// The three villains (cft-story.js + cft-story-data.js), run inside the game page by tools/live/game_test.py (--story, and in
// the full run). Takeovers: the picture really changes colour and comes back, three props are enough, your own colour levels are
// untouched. The snail: it walks, warns, bites, never ends the day, asks its question. Then a bot plays every mission of
// chapters 11-13 through its real steps, and the endings change the numbers. Results in window.__storyOut, done: __storyDone.
window.__storyOut = []; window.__storyDone = false;
(async () => {
  const out = window.__storyOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, S = G.story, T = D.STORY, SN = T.SNAIL;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  delete window.CFT_TEST.campaign;
  const p = W.player.pos, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), hpFull = () => F.heal(1e9);
  let want = 0;   // which answer the bot gives
  async function drain() {
    for (let i = 0; i < 200; i++) {
      await sleep(15);
      const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'), a = document.querySelector('.cft-askf');
      if (a) { a.querySelector('input').value = 'Testing'; a.dispatchEvent(new Event('submit', { cancelable: true })); continue; }
      if (c) { const l = [...c.querySelectorAll('[data-k]:not(.off)')]; (l[Math.min(want, l.length - 1)] || l[0]).click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(30); if (!document.querySelector('.cft-ov')) return; } else U.closeAll();
    }
  }
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const sim = n => { for (let i = 0; i < n; i++) { if (!G.rt.busy) W.controls.enabled = true; G.stepSim(1); } };
  const reset = () => { for (const k of Object.keys(S.state().blocks)) S.freeBlock(k, true); s.story = undefined; S.state(); };
  try {
    ok(!!S && D.MISSIONS.filter(m => m.vil && !m.tale && m.ch < 14).length === 25, 'the story module is attached with its 25 missions');
    await ready();
    for (const id of G.activeMissions()) G.abandon(id);
    s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12; s.money = 5000; s.settings.colour = true; s.settings.sound = false; s.xp = 0;
    reset(); clear();
    const home = G.homeSpot(), sp = W.randomWalkSpot(home.x, home.z, 60, 220, (x, z, sg) => sg.car) || W.nearestWalk(home.x + 80, home.z, 200);
    const go = q => { if (G.setRide) G.setRide(null); W.teleport(q.x, q.z, 0); W.player.vel.set(0, 0, 0); };
    go(sp); sim(10);

    // ---------- a takeover changes the colours of the picture, and nothing you earned
    sim(240);   // the bit of green for the mission marked done above fades in first
    const key = W.blockOf(p.x, p.z).key, [bx, bz] = key.split('_').map(Number), lv0 = JSON.stringify(W.blockColor(bx, bz));
    function rgb() {
      W.render(); const src = U.canvas, cv = document.createElement('canvas'); cv.width = 64; cv.height = 40; const g = cv.getContext('2d');
      g.drawImage(src, src.width * 0.1, src.height * 0.35, src.width * 0.8, src.height * 0.6, 0, 0, 64, 40); const px = g.getImageData(0, 0, 64, 40).data, c = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) for (let k = 0; k < 3; k++) c[k] += px[i + k] / (px.length / 4); return c;
    }
    window.CFT_TEST.norender = false; W.cam.pitch = 0.5; W.setAura(0); W.setClock(12); const c0 = rgb();
    const b = S.takeOver('fine', p.x, p.z);
    ok(b && b.props.length >= 4, 'Fine, Inc. takes the block: ' + (b && b.props.length) + ' beige sheets near ' + (b && b.street));
    sim(120); const c1 = rgb(); W.setAura(1); window.CFT_TEST.norender = true;
    const warm = c => (c[0] - c[2]) / (c[0] + c[1] + c[2]);
    ok(warm(c1) > warm(c0) + 0.02, 'the rendered street turns beige (' + warm(c0).toFixed(3) + ' -> ' + warm(c1).toFixed(3) + ')');
    ok(JSON.stringify(W.blockColor(bx, bz)) === lv0, 'the colour you earned is untouched underneath: ' + lv0 + ' -> ' + JSON.stringify(W.blockColor(bx, bz)));
    const L = S.test.live[key];
    ok(L && L.props.length === b.props.length, 'the sheets stand in the street');
    { const h = document.querySelector('[data-taken]'), pins = []; S.markers(pins); sim(12); ok(!h.hidden && /3 beige sheets/.test(h.textContent) && /\d m|here/.test(h.textContent), 'a hint says who took the block and what to do: ' + h.textContent.trim());
      const own = pins.filter(m => m.emoji === T.SIDES.fine.e); ok(own.length === b.props.length && own.filter(m => m.edge).length === 1 && own.every(m => m.kind === 'keep' && m.top && m.r > 4), 'every sheet is a pin on the map, the nearest one on its rim'); }
    const q0 = L.props[0]; go({ x: q0.x + 1.6, z: q0.z }); sim(3);
    const it = S.interaction(p); ok(it && /beige/i.test(it.t), 'E offers to pull one down: ' + (it && it.t));
    const m0 = s.money; it.fn(); sim(3);
    ok(b.props.filter(x => x[2]).length === 1, 'E pulls it down');
    { const q = L.props.find(x => !x.fall); go({ x: q.x, z: q.z + 1.6 }); W.player.face = 0; sim(2); clear(); let hit = 0; for (let i = 0; i < 30 && !hit; i++) { W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); F.attack(); sim(3); hit = b.props.filter(x => x[2]).length > 1; } ok(hit, 'a swing of your weapon works too'); }
    S.pull(key, b.props.findIndex(x => !x[2])); sim(40);
    sim(12); ok(document.querySelector('[data-taken]').hidden, 'and the hint goes away when it is over');
    ok(!s.story.blocks[key] && s.money > m0, 'three of ' + b.props.length + ' are enough: the block is yours again, paid, no fights');
    sim(90); ok(!S.test.tints[key], 'the beige rolls away');
    { S.takeOver('fine', p.x, p.z, { quiet: true }); sim(90); const t0 = S.test.tints[key] && S.test.tints[key].t; S.takeOver('club', p.x, p.z, { quiet: true }); sim(90); const t1 = S.test.tints[key]; ok(t0 && t1 && t1.t === G.D.STORY.SIDES.club.tint && t1.t !== t0 && t1.k > 0.9, 'another villain taking the same block brings their own colours'); delete s.story.blocks[key]; sim(150); }
    ok(D.STORY.NEED <= 3, 'never more than three things to pull down');
    for (const side of ['star', 'club']) { const x = S.takeOver(side, p.x, p.z); sim(30); ok(x && S.test.live[key] && S.test.live[key].props.length > 2, T.SIDES[side].n + ' can take a block'); S.freeBlock(key, true); sim(70); }

    // ---------- one move a day, a limit, a night off
    s.m.f1 = { s: 'done', done: 1 }; S.force = true;
    S.newDay([]); sim(10); ok(Object.keys(s.story.blocks).length === 1 && s.story.today, 'after chapter 11 starts, a new day brings one move: ' + s.story.today);
    for (let i = 0; i < 9; i++) { S.newDay([]); sim(8); } const n1 = Object.keys(s.story.blocks).length; ok(n1 >= 1 && n1 <= T.MAX_BLOCKS, 'never more than ' + T.MAX_BLOCKS + ' blocks at once (' + n1 + ')');
    reset(); s.story.quiet = true; S.newDay([]); sim(8); ok(!Object.keys(s.story.blocks).length, '"Not tonight" stops the moves'); s.story.quiet = false;
    s.story.ch = {}; S.force = false;

    // ---------- the snail
    s.m.s1 = { s: 'done', done: 1 }; s.xp = 0; go(sp); clear(); hpFull(); sim(2);
    ok(S.snail.obj, 'the snail is in the world after its first mission');
    const away = home.x === p.x ? 1 : 1; void away;
    S.putSnail(p.x + 40, p.z); const d0 = far(S.snail, p); sim(60); const d1 = far(S.snail, p);
    ok(d1 < d0 - 0.8 && d1 > d0 - 3, 'it always walks to you, slowly (' + d0.toFixed(1) + ' -> ' + d1.toFixed(1) + ' m in 2 s)');
    ok(S.snail.lvl === 1 && !S.snail.chip.hidden && /m/.test(S.snail.chip.textContent), 'you are warned at a distance: "' + S.snail.chip.textContent + '"');
    S.putSnail(p.x + 20, p.z); sim(3); ok(S.snail.lvl === 2, 'a second warning when it is near');
    S.putSnail(p.x + 7, p.z); sim(3); ok(S.snail.lvl === 3 && S.snail.chip.dataset.lvl === '3', 'a loud one when it is right there');
    const h0 = F.hp(); s.story.snail.asked = s.day; S.putSnail(p.x + 0.8, p.z); sim(3);
    ok(F.hp() < h0 && Math.abs((h0 - F.hp()) / F.maxHp() - SN.bite) < 0.04, 'its touch eats a big part of your health (' + Math.round(h0) + ' -> ' + Math.round(F.hp()) + ' of ' + F.maxHp() + ')');
    const day0 = s.day; for (let i = 0; i < 5; i++) { S.bite(); sim(2); }
    ok(F.hp() > 0 && !F.dying && s.day === day0, 'five bites in a row never knock you out or end the day (' + F.hp().toFixed(1) + ' hp left)');
    sim(120); ok(far(S.snail, p) > 150, 'afterwards it goes a long way off (' + Math.round(far(S.snail, p)) + ' m)');
    hpFull(); S.putSnail(p.x + 1500, p.z); sim(2); ok(far(S.snail, p) < 400, 'left far behind, it takes the metro');
    go(home); sim(2); const h1 = F.hp(); S.putSnail(p.x + 0.8, p.z); sim(5); ok(F.hp() >= h1, 'it never bites you at home'); go(sp);
    { S.putSnail(p.x + 200, p.z); const pr = S.question(); await drain(); await pr; ok(s.story.diary.length === 1 && s.story.diary[0].t, 'the answer is kept: "' + (s.story.diary[0] || {}).t + '"'); ok(S.test.lines(['{diary}'])[0].includes(s.story.diary[0].t), 'and read back later'); }
    ok(S.test.lines(['?kiosk=bonk|x', 'y']).length === 1, 'a line about a choice you did not make is not said');

    // ---------- on the map
    { for (const m of D.MISSIONS) if (m.vil) delete s.m[m.id]; reset(); s.xp = 1e6; for (const r of G.getM('f1').req.m) s.m[r] = { s: 'done', done: 1 }; G.refreshAvailability(); const open = G.openMissions(); ok(open.includes('f1'), 'the first villain mission is on the map even when the cap is full'); }

    // ---------- every mission, played
    const place = async id => { const g = G.stepGoal(id); if (g) { const w = W.nearestWalk(g.x, g.z, 60) || g; go(w); sim(2); } };
    async function act(id, step) {
      const ms = s.m[id], st0 = ms.st, t0 = Date.now(), run = () => S.run[id] || {};
      const live = () => s.m[id].s === 'active' && s.m[id].st === st0;
      if (step.when) s.clock = 23;
      for (let i = 0; i < 5200 && live() && Date.now() - t0 < 60000; i++) {
        hpFull(); await 0; if (i % 20 === 0 && document.querySelector('.cft-ov')) await drain();
        const g = G.stepGoal(id);
        switch (step.act) {
          case 'unfine': { const k = ms.key, b = s.story.blocks[k]; if (b && i % 5 === 0) S.pull(k, b.props.findIndex(x => !x[2])); break; }
          case 'basement': { const m = (run().list || [])[0]; if (m) F.hitMonster(m, { dmg: 9999, word: 'TEST' }, { x: 0, z: 1 }); else if (i % 30 === 0 && g) go(g); break; }
          case 'review': { const q = (run().crew || []).find(x => !x.used); if (q) { go({ x: q.x + 1.5, z: q.z }); sim(1); const it = S.interaction(p); if (it) it.fn(); sim(20); } else if (!run().crew && g) { go(W.nearestWalk(g.x, g.z, 40) || g); } break; }
          case 'tail': if (g && i % 10 === 0) { const w = W.randomWalkSpot(g.x, g.z, 14, 30); if (w) go(w); } break;
          case 'duel': if (run().obj) { const r = run(); S.meleeHit({ x: r.x, z: r.z + 1 }, { x: 0, z: -1 }, { reach: 2 }); } else if (g && i % 20 === 0) go(W.nearestWalk(g.x, g.z, 40) || g); break;
          case 'sit': if (i === 0) go(W.nearestWalk(home.x, home.z, 12) || home); break;
          case 'meet': if (i % 60 === 0) go({ x: S.snail.x + 1.2, z: S.snail.z }); break;
          case 'diary': if (i % 10 === 0) await drain(); break;
          case 'rescue': if (!run().on) { if (i % 20 === 0 && g) go(W.nearestWalk(g.x, g.z, 40) || g); } else if (i % 60 === 0) { const w = W.randomWalkSpot(S.snail.x, S.snail.z, 9, 14); if (w) go(w); } break;
          case 'lastmetre': if (!run().on && i % 20 === 0 && g) go(W.nearestWalk(g.x, g.z, 60) || g); break;
        }
        W.controls.enabled = true; if (!G.rt.busy && !U.isOpen()) sim(1); else await drain();
      }
      return !live();
    }
    async function playMission(id) {
      const m = G.getM(id); if (!s.m[id]) s.m[id] = { s: 'open' };
      go(sp); await ready(); G.accept(id); let bad = '';
      for (let guard = 0; guard < 40 && s.m[id].s === 'active'; guard++) {
        const i = s.m[id].st, step = m.steps[i]; if (!step) break;
        if (step.do === 'choice') { if (step.at !== 'here') await place(id); else sim(2); await ready(); if (s.m[id].st === i && s.m[id].s === 'active') { const t = G.triggerStep(id); await drain(); await Promise.race([t, sleep(4000)]); } if (step.key && s.story.ch[step.key] === undefined) bad += ' no answer kept for ' + step.key; }
        else if (step.do === 'story') { const r = await act(id, step); await drain(); if (!r) { bad += ' stuck in ' + step.act + ' (' + G.stepText(id) + ')'; const t = G.completeStep(id); await drain(); await t; } }
        else { const g = G.stepGoal(id); if (step.do !== 'buy' && step.do !== 'walk' && step.do !== 'have' && !g) bad += ' no arrow for ' + step.do; const t = G.completeStep(id); await drain(); await Promise.race([t, sleep(4000)]); }
        await ready(); if (s.m[id].s === 'active' && s.m[id].st === i) { bad += ' step ' + (i + 1) + ' (' + step.do + ') did not finish'; break; }
      }
      ok(!bad && s.m[id].s === 'done', id + ' "' + m.title + '" plays from start to end' + (bad ? ':' + bad : ''));
    }
    for (const id of T.LINES.fine.concat(T.LINES.star, T.LINES.club, ['end'])) { want = id === 'f6' ? 2 : id === 'h6' ? 0 : id === 's6' ? 0 : D.MISSIONS.findIndex(m => m.id === id) % 3; await playMission(id); if (id === 'f3') info('forms: ' + s.story.ch.forms); }
    ok(!Object.keys(S.run).length && !S.snailAct, 'nothing is left running after the missions');
    ok(!(G.camp.megas || []).length, 'the head office is gone');

    // ---------- the endings
    const E = s.story.end; info('endings: ' + JSON.stringify(E));
    ok(E.fine === 'keep' && E.star === 'home' && E.club === 'still', 'each line keeps its ending');
    reset(); s.story.end = { fine: 'keep', star: 'home', club: 'still' };
    S.act('knob:-1'); const quiet = S.figMul(true); S.act('knob:1'); const loud = S.figMul(true); ok(quiet < 0.5 && loud > 1.4, 'the volume knob turns the city down and up (' + quiet + ' / ' + loud + ')');
    ok(S.dmgMul() > 1, 'the other you helps when you fight');
    s.day++; S.force = true; for (let i = 0; i < 5; i++) { S.newDay([]); sim(6); } ok(!Object.keys(s.story.blocks).length, 'beaten villains never take a block again'); S.force = false;
    go(sp); hpFull(); const h2 = F.hp(); S.putSnail(p.x + 0.8, p.z); sim(20); ok(F.hp() >= h2 && S.snail.obj, 'the snail walks beside you now and does not bite');
    s.story.end = { fine: 'smash', star: 'swap', club: 'run' }; ok(S.xpMul() > 1.3 && S.speedMul() > 1, 'the other endings: more XP, faster feet');
    s.story.end.club = 'club'; sim(3); ok(!S.snail.obj, 'in the jar: no snail'); S.act('jar'); sim(3); ok(S.snail.obj && s.story.end.club === 'run', 'the jar can be opened again');

    // ---------- the phone page
    s.story.end = {}; S.takeOver('club', p.x, p.z, { quiet: true }); U.phone('story'); await sleep(60);
    const pg = document.querySelector('.cft-phone-body'); ok(pg && /Fine, Inc\./.test(pg.textContent) && /Taken streets/.test(pg.textContent) && !/undefined|NaN|\{\w+\}/.test(pg.textContent), 'the phone shows the three villains and the taken streets'); U.closeAll(); await ready();
    { const md = []; S.rects(md); ok(md.length === 1 && md[0].x1 - md[0].x0 === W.BLOCK, 'the taken block is coloured on the map'); }
    // the real clock: a new day through the game itself, with the helper on
    reset(); s.m.h1 = { s: 'done', done: 1 }; s.story.helper = true; const side = D.MISSIONS.find(m => m.ch === 10); s.m[side.id] = { s: 'open' }; S.test.help([]);
    const id = s.story.helped[0]; ok(id && s.m[id].by === 'star', 'the helper finishes a side story for you: ' + (id && G.getM(id).title)); S.act('redo:' + id); ok(!s.m[id] || s.m[id].s === 'open', 'and you can take it back');
    reset();
  } catch (e) { ok(false, 'storytest crashed: ' + (e && e.stack || e)); }
  window.__storyDone = true;
})();
