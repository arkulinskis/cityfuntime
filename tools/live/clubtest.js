// The dance clubs (cft-club.js, 2026-12-31), run inside the game page by tools/live/game_test.py (--club): clubs on the map, the front with its
// queue, the hall in all five kinds, a song by a perfect dancer, by nobody and with real keys, a dance-off, the free dance, the real music
// against the charts, the pay, the way out, and the mission from its first word to its last. Lines: PASS / FAIL count, INFO is only shown.
window.__clubOut = []; window.__clubDone = false;
(async () => {
  const out = window.__clubOut, T0 = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]'), info = m => out.push('INFO ' + m);
  const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await sleep(40); } return !!f(); };
  const G = window.__cft, W = G.W, U = G.ui, D = G.D, s = G.save, C = G.club, X = D.CLUB, I = G.inside, q$ = x => document.querySelector(x), T = () => C.test;
  const T9 = window.CFT_TEST = { norender: true, calm: true, outposts: false, noWhimsy: true, noLuck: true, club: true, clubSpeed: 1 };
  const key = (code, type) => document.dispatchEvent(new KeyboardEvent(type || 'keydown', { code, key: code, bubbles: true, cancelable: true }));
  const inside = () => until(() => I.on && T() && T().state().run, 15000), left = async () => { I.leave(); return until(() => !I.on && !C.on, 8000); };
  const over = ms => until(() => T() && T().result() && T().state().mode === 'result', ms || 60000);
  U.closeAll(); G.debugGod = true;
  try {
    if (G.camp) G.camp.skipIntro(); I.quick = true; await sleep(800);
    // ---------- the charts
    let bad = []; for (const id in X.SONGS) for (let l = 0; l < 3; l++) { const c = X.CHARTS[id], n = CFTClub.parse(c, l), len = c.bars * 240 / c.bpm; if (n.length < 30 || n.some((q, i) => !(q.k >= 0 && q.k < 4) || q.t < 0 || q.t + q.len > len + 0.01 || i && q.t < n[i - 1].t)) bad.push(id + l); for (let k = 0; k < 4; k++) { let end = -1; for (const q of n) if (q.k === k) { if (q.t < end + 0.05) bad.push(id + l + ' overlap ' + q.t.toFixed(2)); end = q.t + q.len; } } }
    ok(!bad.length, '8 songs in 3 levels, every arrow in its lane, in order and inside the song' + (bad.length ? ': ' + bad.slice(0, 5).join() : ''));
    ok(Object.values(X.THEMES).every(t => t.songs.length === 4 && t.songs.every(q => X.SONGS[q])) && X.NAMES.every(n => X.THEMES[n[1]] && X.themeOf(n[0] + ' 31') === n[1]), 'five kinds of club, thirty names, four songs each');
    // ---------- on the map
    const p = W.player.pos; for (let i = 0; i < 3 && G.placesOf('club').length < 3; i++) G.makePlace('club', p.x + i * 200, p.z); const pl = G.placesOf('club')[0], g0 = C.goal();
    ok(G.placesOf('club').length >= 3 && new Set(G.placesOf('club').map(q => q.name)).size >= 3 && !!g0, 'clubs around: ' + G.placesOf('club').map(q => q.name).join(', '));
    const ml = []; C.markers(ml); ok(ml.length > 0 && ml.every(m => m.paint && m.kind === 'keep') && ml.filter(m => m.edge).length <= 1, 'a mirror ball on the maps'); ok(!!C.near(g0.x, g0.z, 60) && C.task()[0].e === '🪩', 'a tap on it finds the door, and it is in the list of the map');
    W.teleport(g0.x, g0.z); await until(() => { G.stepSim(4); return C.shown().length > 0 && C.shown().some(e => e.people.length); }, 20000); const fr = C.shown().find(e => e.people.length); ok(!!fr && fr.people.some(q => q.tiny), 'its front hangs there and the man stands at the door, with ' + (fr ? fr.people.length - 1 : 0) + ' waiting');
    G.stepSim(5); G.rt.busy = false; const it = G.peek(), nm = it ? [it.t].concat((it.all || []).map(q => q.t)) : []; ok(nm.some(q => /Go in and dance/.test(q || '')), 'E at the door: ' + nm.join(' | '));
    // ---------- inside: a perfect dancer, eight times as fast
    const body = W.myBody(), par = body.parent, at = [p.x, p.z]; s.club = { best: {}, duel: {}, moves: {}, made: {}, n: 3, songs: 1 }; const songs0 = s.counters.clubsongs || 0, m0 = s.money; T9.clubSpeed = 8; T9.dance = 'perfect';
    C.enter(pl, { teach: false }); ok(await inside(), 'in we go: ' + pl.name + ', ' + (T() && T().state().th)); await sleep(500); let S = T().state(); ok(S.crowd >= 7 && S.mode === 'walk' && body.parent !== par, S.crowd + ' people dance, you walk around');
    ok(T().go('floor') && await until(() => T().near() && T().near().id === 'floor', 3000), 'on the floor: E to dance'); key('KeyE'); await sleep(120); ok(document.querySelectorAll('[data-song]').length === 4 && !!q$('[data-lv="2"]'), 'the list of songs and levels');
    key('ArrowRight'); key('ArrowDown'); ok(q$('[data-lv="1"]').className === 'on' && q$('[data-song="1"]').className === 'on', 'the keys choose song and level'); key('KeyE'); ok(await over(), 'the song comes to its end'); let r = T().result();
    ok(r && r.s === 3 && r.q.n[0] === r.q.total && r.q.n[3] === 0 && r.q.fevers === 1 && r.q.meter === 100, 'perfect: ' + (r && r.q.n.join('/') + ', ' + r.q.score + ' points, fever, 3 stars')); ok(r.top && s.club.best[r.q.id + ':1'].stars === 3 && r.money > 0, 'a new best, ' + r.money + ' dollars');
    // ---------- nobody dances
    T9.dance = 'miss'; T().act('again'); await until(() => T().state().mode === 'dance', 9000); let fell = false; await until(() => { fell = fell || T().state().fall >= 0; return T().state().mode === 'result'; }, 60000); r = T().result(); ok(r.q.lost && r.s === 0 && r.money === 0 && fell && s.club.best[r.q.id + ':1'].stars === 3, 'without hits the crowd goes for a drink, you end up on your back, no money, the best stays');
    T().set({ lv: 0 }); T().act('again'); await until(() => T().state().mode === 'dance', 9000); await over(); r = T().result(); ok(!r.q.lost && r.q.from === r.q.total, 'Easy is never lost: the song goes on to the end');
    // ---------- real keys: early, late, a hold let go
    T9.dance = null; T9.clubSpeed = 1; T().act('back'); T().start(0, 0); await until(() => T().state().mode === 'dance', 9000); const g = T().game(), CODE = ['ArrowLeft', 'KeyW', 'ArrowDown', 'KeyD']; let done = 0, pressed = new Set();
    await until(() => { const t = T().run().now(); for (const n of g.notes.slice(0, 8)) if (!pressed.has(n) && t >= n.t - 0.012) { pressed.add(n); key(CODE[n.k]); const c = CODE[n.k]; setTimeout(() => key(c, 'keyup'), n.len ? n.len * 1000 + 30 : 60); done++; } return done >= 8 && g.from >= 8; }, 30000);
    ok(g.n[3] === 0 && g.n[0] + g.n[1] + g.n[2] >= 8 && g.combo >= 8, 'with the keys, by the clock: ' + g.n.join('/')); { const h = X.win[0], n = g.notes[g.from]; g.press(n.k, n.t - h[1] - 0.01); ok(n.j === 3 && g.last.late < 0, 'far too early is OK, not Perfect'); }
    key('Escape'); await sleep(80); const p1 = T().run().pos(); await sleep(400); ok(T().state().mode === 'pause' && T().run().pos() === p1 && !!q$('[data-a="resume"]'), 'Esc: a break, the song waits'); key('Escape'); await sleep(300); ok(T().state().mode === 'dance' && T().run().pos() > p1, 'Esc again: on it goes'); T().act('pause'); T().act('back');
    // ---------- the dance-off
    T9.dance = 'perfect'; T9.clubSpeed = 8; ok(T().go('reg') && await until(() => T().near() && T().near().id === 'reg', 3000), 'the regular: ' + (T().near() && T().near().t)); key('KeyE'); await sleep(100); ok(/Dance-off/.test(q$('[data-pan] h3').textContent), 'takes you on'); T().act('go'); await over(); r = T().result(); ok(r.duel && r.won && r.his > 0 && r.q.score > r.his, 'you win it, ' + r.q.score + ' to ' + r.his);
    // ---------- the free dance, the bar, the sofa, the toaster
    T().act('back'); T().freeDance(); for (const m of X.MOVES) { s.club.moves[m.id] = 1; T().doMove(m.id); await sleep(140); } ok(!G.parts.broken.some(b => b.part === 'club') && T().state().st === 'show', 'eight moves in the free dance'); T().act('back');
    s.money = 500; T().go('bar'); await until(() => T().near() && T().near().id === 'bar', 2000); key('KeyE'); await sleep(100); ok(s.money === 500 - X.DRINKS[0][2], 'a drink with three umbrellas: ' + (500 - s.money)); T().go('sofa'); await until(() => T().near() && T().near().id === 'sofa', 2000); key('KeyE'); await sleep(150); ok(T().state().sit, 'a sofa'); key('KeyE'); T().go('dj'); await until(() => T().near() && T().near().id === 'dj', 2000); key('KeyE'); await sleep(60); ok(/toast/i.test(q$('[data-say]').textContent), 'the DJ is a toaster');
    s.money = m0; ok(await left(), 'out again'); await sleep(200); ok(body.parent === par && Math.hypot(p.x - at[0], p.z - at[1]) < 3 && !G.rt.busy && body.rotation.order === 'XYZ' && !body.userData.dn, 'your body is back in the street as it was'); ok((s.counters.clubsongs || 0) - songs0 === 3 && (s.counters.danceoffs || 0) >= 1 && s.money > m0, 'three finished songs counted (the lost one not), a dance-off, paid ' + (s.money - m0));
    // ---------- every kind of club builds
    for (const th in X.THEMES) { C.enter({ name: X.NAMES.find(q => q[1] === th)[0] }, { teach: false }); const y = await inside(); await sleep(350); ok(y && T().state().th === th && T().spots().every(q => q === 'door' || T().go(q)), X.THEMES[th].n + ': every place in it can be reached'); await left(); }
    ok(!G.parts.broken.some(b => b.part === 'club'), 'nothing broke');
    // ---------- the real music against the charts: louder at the arrows than next to them
    try {
      const id = 'stress', c = X.CHARTS[id], b = await C.sound.load(id, c.t0 + 34), d = b.getChannelData(0), sr = b.sampleRate, h = Math.round(sr * 0.004), env = []; for (let i = 0; i + h < d.length; i += h) { let e = 0; for (let k = 0; k < h; k++) e += Math.abs(d[i + k]); env.push(Math.log(1e-4 + e / h)); }
      const on = CFTClub.parse(c, 0).filter(n => n.t < 30), at1 = t => { const i = Math.round(t / 0.004); return Math.max(0, (env[i + 1] + env[i + 2] + env[i + 3] - env[i - 1] - env[i - 2] - env[i - 3]) / 3 || 0); }; let best = -9, bs = 0; for (let ms = -80; ms <= 80; ms += 4) { const v = on.reduce((a, n) => a + at1(c.t0 + n.t + ms / 1000), 0) / on.length; if (v > best) { best = v; bs = ms; } }
      ok(Math.abs(bs) <= 16, 'the music as this browser plays it: arrows ' + bs + ' ms from the beat');
    } catch (e) { info('no music here: ' + (e.message || e)); }
    // ---------- the mission, from its first word to its last
    for (const k of G.activeMissions()) delete s.m[k]; s.m['c1-couch'] = { s: 'done', done: 1 }; s.club = { best: {}, duel: {}, moves: {}, made: {}, n: 0, songs: 0 }; s.xp = Math.max(s.xp, G.xpAt ? G.xpAt(5) : 2000); const M = D.MISSIONS.find(m => m.id === 's-club'); ok(!!M && M.req.lvl === 3 && M.giver === 'max', 'the mission: ' + M.title);
    const near = C.goal(); W.teleport(near.x + 6, near.z); s.m['s-club'] = { s: 'active', st: 0 }; s.track = 's-club'; G.beginStep('s-club'); G.stepSim(40); const tg = s.m['s-club'].tg; ok(!!tg && G.placesOf('club').some(q => Math.hypot(q.pin.x - G.xz(tg).x, q.pin.z - G.xz(tg).z) < 60), 'the arrow leads to a club');
    { const a = G.xz(tg); W.teleport(a.x, a.z); let tn = null; await until(() => { G.stepSim(10); tn = [...G.rt.actors.values()].find(q => q.who === 'tiny'); return tn; }, 9000); ok(!!tn, 'Tiny is there'); if (tn) { W.teleport(tn.x + 1, tn.z); G.stepSim(20); const e = G.peek(), l = e ? [e].concat(e.all || []) : [], y = l.find(q => /Tiny/.test(q.t || '')); ok(!!y, 'E: ' + (y && y.t)); if (y) y.fn(); for (let i = 0; i < 40 && (s.m['s-club'].st || 0) < 1; i++) { await sleep(200); const b = q$('.cft-dlg [data-next], .cft-dlg button, .cft-choose [data-k]'); if (b) b.click(); else key('KeyE'); } } }
    ok(s.m['s-club'].st === 1, 'he lets you in: step ' + s.m['s-club'].st); U.closeAll(); G.rt.busy = false; if (s.m['s-club'].st !== 1) { s.m['s-club'].st = 1; G.beginStep('s-club'); }
    T9.dance = 'miss'; T9.clubSpeed = 8; C.enter(G.placesOf('club')[0]); ok(await inside() && await until(() => T().state().mode === 'scene' && /Arrows fall/.test(q$('[data-say]').textContent), 8000), 'the toaster explains'); ok(await until(() => T().state().mode === 'dance', 30000) && T().game().id === 'stress' && T().game().lv === 0, 'then an easy song starts by itself');
    let worm = false; ok(await until(() => { const q = T().state(); worm = worm || q.worm > 1; return q.mode === 'result'; }, 120000) && worm && !!s.club.moves.worm, 'even without a single hit: Tiny does the worm, and you learn it'); ok(await left(), 'back to the street'); await sleep(300); G.stepSim(20);
    for (let i = 0; i < 60 && s.m['s-club'].s !== 'done'; i++) { await sleep(150); G.stepSim(4); const b = q$('.cft-dlg [data-next], .cft-dlg button'); if (b) b.click(); else key('KeyE'); } ok(s.m['s-club'].s === 'done', 'the mission is done');
    ok(!G.parts.broken.some(b => b.part === 'club'), 'and nothing broke on the way');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  G.debugGod = false; window.__clubDone = true;
})();
