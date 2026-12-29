// The cinemas (cft-cinema.js + cft-inside.js, 2026-12-29), run inside the game page by tools/live/game_test.py --cinema: the icon on the maps,
// the marquee, the ticket window, the hall and its film (the real mp4 from the media server), a friend, a date, the missions, and that the
// street and your body are as they were. Results in window.__cinemaOut, done flag window.__cinemaDone.
window.__cinemaOut = []; window.__cinemaDone = false;
(async () => {
  const out = window.__cinemaOut, T0 = Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms));
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]'), info = m => out.push('INFO ' + m);
  const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await sleep(60); } return !!f(); };
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, C = G.cinema, I = G.inside, q$ = x => document.querySelector(x);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, noWhimsy: true, cinema: true });
  const key = code => document.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
  const answer = async n => { if (!await until(() => q$('.cft-choose [data-k], .cft-dlg [data-k]'), 15000)) return false; const l = [...document.querySelectorAll('.cft-choose [data-k], .cft-dlg [data-k]')]; l[Math.min(n, l.length - 1)].click(); return true; };
  const inHall = () => until(() => I.on && C.room && C.room.test.state().phase === 'film' && C.room.test.vid.currentTime > 0.3, 40000);
  try {
    U.closeAll(); if (G.camp) G.camp.skipIntro(); I.quick = true; D.CINEMA.house = 0.3; await sleep(1500);
    ok(!!C && !!I && D.CINEMA.films.length === 2 && D.CINEMA.films.map(f => f.n).join() === 'Sunday at Nine,Forty Thousand Over', 'two films, one hall');
    // ---------- on the map
    const g0 = C.goal(); ok(!!g0 && G.placesOf('cinema').length > 0, 'there is a cinema: ' + (g0 && g0.label) + ' of ' + G.placesOf('cinema').length);
    const ml = []; C.markers(ml); ok(ml.length > 0 && ml.every(m => m.paint === C.icon && m.kind === 'keep' && m.r >= 12) && ml.filter(m => m.edge).length <= 1, 'its own big icon on the maps, the nearest one also at the edge');
    ok(C.near(g0.x, g0.z, 60) && !C.near(g0.x + 9000, g0.z, 60) && C.task()[0].e === '🎬', 'a tap on it finds the door, and it is in the list of the map');
    W.teleport(g0.x, g0.z); await until(() => { G.stepSim(0.5); return C.shown().length > 0; }, 15000); ok(C.shown().length > 0, 'the marquee hangs over the door');
    const pl = G.placesOf('cinema').sort((a, b) => Math.hypot(a.pin.x - g0.x, a.pin.z - g0.z) - Math.hypot(b.pin.x - g0.x, b.pin.z - g0.z))[0];
    // ---------- two doors in one place (2026-12-29: "i click e because that is where the cinema is, but it doesn't let me watch it")
    { const twin = Object.assign({}, pl, { id: 'twin', kind: 'cafe', name: 'Boly Kan', pin: Object.assign({}, pl.pin) }), all0 = G.allPlaces; W.places.unshift(twin); G.stepSim(0.3); const f = G.frontOf(pl); W.teleport(f.x, f.z); G.stepSim(0.3); G.rt.busy = false; U.closeAll();
      const it = G.peek(), names = it && it.all ? it.all.map(x => x.t) : []; ok(names.some(t => /Boly Kan/.test(t)) && names.some(t => /See a movie/.test(t)), 'two places behind one front: E knows both: ' + (names.join(' | ') || (it && it.t)));
      G.interact(); await sleep(100); const b = [...document.querySelectorAll('.cft-choose [data-k]')]; ok(b.length === names.length && /^E/.test(b[0].textContent), 'E asks which one'); const c = b.find(x => /See a movie/.test(x.textContent)); if (c) c.click(); await sleep(200); ok(!!q$('.cft-tickets'), 'and the cinema opens'); U.closeAll();
      G.interact(); await sleep(100); key('KeyE'); await sleep(150); ok(!q$('.cft-choose'), 'E again takes the first one'); U.closeAll(); G.rt.busy = false; W.places.splice(W.places.indexOf(twin), 1); void all0; }
    // ---------- the ticket window
    s.partner = null; s.friends = {}; s.fun.crushes = []; ok(C.guests().length === 0, 'nobody to ask yet');
    s.friends = { max: 1, jay: 1 }; s.partner = 'sam'; const crush = { id: 'tst1', name: 'Robin', love: 30, seen: 0, look: {} }; s.fun.crushes = [crush];
    ok(C.guests().filter(g => g.love).length === 2 && C.guests().length === 4, 'a partner, a sweetheart, two friends: ' + C.guests().map(g => g.name).join(', '));
    s.money = 0; s.cinema = { n: 0, seen: {}, at: {}, made: {} }; C.interaction(pl).fn(); await sleep(150);
    ok(document.querySelectorAll('.cft-poster').length === 2 && document.querySelectorAll('[data-who]').length === 5 && /on the house/.test(q$('[data-pay]').textContent), 'E at the door: film A, film B, who comes, the first visit free');
    q$('[data-who="sam"]').click(); ok(/date/.test(q$('[data-pay]').textContent) && q$('[data-who="sam"]').getAttribute('aria-pressed') === 'true', 'with Sam it is a date');
    // ---------- film A with Sam
    const body = W.myBody(), par = body.parent, at = { x: W.player.pos.x, z: W.player.pos.z }, dates = s.counters.dates || 0, rel = (s.rel && s.rel.sam) || 0, clock = s.day * 24 + s.clock;
    key('KeyA'); ok(await inHall(), 'A starts Sunday at Nine: the picture is on the screen (' + (C.room && C.room.test.vid.videoWidth) + ' x ' + (C.room && C.room.test.vid.videoHeight) + ')');
    const T = C.room.test; await until(() => T.state().film, 4000); const st = T.state(); ok(st.me && st.pal && st.crowd >= 6 && st.film && !st.broken, 'you, Sam and ' + st.crowd + ' others, seated' + (st.film && st.me && st.pal ? '' : ' ' + JSON.stringify(st))); ok(W.myBody() === body && body.parent !== par, 'it is really you in the chair');
    ok(T.vid.videoHeight === 480, 'the film is the 480p copy');
    key('Space'); await sleep(200); ok(T.vid.paused, 'Space: pause'); key('Space'); await until(() => !T.vid.paused, 3000); ok(!T.vid.paused, 'Space: on it goes');
    const v0 = T.state().view; key('KeyC'); ok(T.state().view !== v0, 'C: another seat (' + v0 + ' > ' + T.state().view + ')'); key('KeyP'); key('KeyH'); await until(() => T.state().cud > 0.5, 6000); ok(T.state().cud > 0.5, 'H: closer together');
    const x1 = W.player.pos.x, h1 = s.clock; key('KeyW'); await sleep(700); ok(W.player.pos.x === x1 && s.clock === h1, 'the city waits outside');
    G.setVolume ? 0 : 0; const fv = q$('[data-loud]'); fv.value = 40; fv.dispatchEvent(new Event('input', { bubbles: true })); ok(Math.abs(T.vid.volume - 0.4) < 0.25, 'the loudness slider is the film\'s own'); fv.value = 100; fv.dispatchEvent(new Event('input', { bubbles: true }));
    T.add(400); T.vid.currentTime = T.vid.duration - 0.6; ok(await until(() => T.state().phase === 'end', 20000), 'the film ends, the lights come up'); ok(await answer(0), 'Sam asks what you liked');
    await until(() => !C.on && !I.on && !(C.room && C.room.test && I.on), 12000); await sleep(400); await until(() => s.cinema.seen.nine, 5000);
    ok(!I.on && G.state() === 'play' && W.myBody() === body && body.parent === par, 'back on the street in your own body'); ok(Math.hypot(W.player.pos.x - at.x, W.player.pos.z - at.z) < 6, 'at the door you came in by');
    ok(s.cinema.n === 1 && s.cinema.seen.nine === 1 && s.counters.films === 1 && s.counters.samfilm === 1 && s.counters.filmdates === 1 && s.counters.buy_movie >= 1 && s.counters.dates === dates + 1, 'counted: a film, a date, the movie missions'); ok(((s.rel && s.rel.sam) || 0) > rel, 'Sam liked it: ' + rel + ' > ' + ((s.rel && s.rel.sam) || 0)); ok(s.day * 24 + s.clock > clock + 1, 'two hours went by');
    // ---------- film B with a sweetheart, out early
    U.closeAll(); s.money = 5; C.menu(pl); await sleep(100); q$('[data-who="crush:tst1"]').click(); key('KeyB'); await sleep(200); ok(!I.on && !!q$('.cft-tickets'), 'no money, no ticket'); s.money = 500; key('KeyB'); ok(await inHall(), 'B starts Forty Thousand Over'); ok(s.money < 500, 'two tickets: ' + (500 - s.money));
    C.room.test.add(120); C.room.test.vid.currentTime = 200; await until(() => C.room.test.vid.currentTime > 200.2, 12000); key('Escape'); ok(await answer(1), 'Robin asks too'); await until(() => crush.love > 30, 5000); ok(crush.love > 30 && s.cinema.at.forty >= 199 && !s.cinema.seen.forty, 'Robin is fonder of you (' + crush.love + ') and the film remembers its place (' + s.cinema.at.forty + ' s)');
    U.closeAll(); C.menu(pl); await sleep(100); ok(/carries on at 3:2/.test(q$('.cft-tickets').textContent), 'the poster says where it carries on'); U.closeAll();
    // ---------- no film at all
    window.CFT_FILM_BASE = location.origin + '/nothing-here/'; const m0 = s.money; C.watch('nine', null, pl); ok(await until(() => I.on, 8000) && await until(() => !I.on && !C.on, 45000), 'a film that does not load lets you out'); ok(s.money === m0, 'and gives the money back'); delete window.CFT_FILM_BASE;
    ok(!q$('.cft-hall') && !q$('.cft-in') && G.state() === 'play', 'nothing left on the screen'); G.stepSim(1);
  } catch (e) { ok(false, 'cinematest crashed: ' + (e && e.stack || e)); }
  window.__cinemaDone = true;
})();
