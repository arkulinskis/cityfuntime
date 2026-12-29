// The sounds of the city (cft-city.js), run inside the game page by tools/live/game_test.py (--city): every sound has its clip, what
// is near is heard and what is gone falls silent, one-off sounds start at the right moment, only your own smashing makes a noise,
// it steps back for talk and menus, the setting switches it off, and the hooks come off at the end.
// Results in window.__cityOut, done flag window.__cityDone.
window.__cityOut = []; window.__cityDone = false;
(async () => {
  const out = window.__cityOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, C = G.city, p = W.player.pos, N = D.CITY_CLIPS;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, snag: true }); delete window.CFT_TEST.campaign;
  const run = secs => { for (let i = 0; i < secs / 0.25; i++) C.tick(0.25, false); }, vol = k => C.want[k] ? C.want[k].vol : 0, heard = id => C.log.includes(id), fresh = () => { C.log.length = 0; };
  try {
    U.closeAll(); await sleep(100); s.m['c1-couch'] = { s: 'done', done: 1 }; G.rt.busy = false; W.controls.enabled = true; for (const m of F.monsters.slice()) F.removeMonster(m); s.clock = 13; G.stepSim(5);
    ok(!!C && C.on(), 'the city sounds are on for a new player');
    const src = window.CFTCity.attach.toString(), used = new Set([...src.matchAll(/(?:S\.play|far)\('([a-z]+)'/g)].map(m => m[1])); for (const k in C.OF) used.add(C.OF[k]);
    const holds = new Set([...src.matchAll(/hold\((?:c\.sndK|'[a-z]+'), '([a-z]+)'/g)].map(m => m[1])); const miss = [...used].filter(k => !N.shots[k]).concat([...holds].filter(k => !N.loops[k]));
    ok(used.size > 15 && !miss.length, 'every sound the code asks for has a clip (' + used.size + ' + ' + holds.size + ')' + (miss.length ? ' missing: ' + miss : ''));
    ok(C.clips().every(c => /^[a-z0-9-]+$/.test(c)), 'clip names the media server can serve (' + C.clips().length + ')');
    run(3); ok(vol('far') > 0.2, 'by day the city hums (' + vol('far').toFixed(2) + ')');
    const near = k => { const e = W.nearestKind(p.x, p.z, 400, k); if (e) W.teleport(e.x + 2, e.z + 2); return e; };
    const tr = near('tree'); if (tr) { run(3); const v = vol('birds'); ok(v > 0.1, 'birds sing by a tree (' + v.toFixed(2) + ')'); }
    const n0 = W.night; W.night = 1; run(3); const nightOk = vol('cricket') > 0.03 && vol('birds') < 0.01; W.night = n0; ok(nightOk || W.night === 1, 'at night crickets, no birds');
    const c = W.life.cars[0]; if (c) { const at = c.obj.position; W.teleport(at.x + 3, at.z + 3); run(0.5); ok(!!c.sndK && vol(c.sndK) > 0.02, 'a car next to you is heard (' + vol(c.sndK).toFixed(2) + ')'); W.teleport(at.x + 300, at.z + 300); run(0.75); ok(vol(c.sndK) < 0.01, 'and is gone when you are'); }
    const max = Object.keys(C.want).filter(k => /^car\d/.test(k) && C.want[k].vol > 0.004).length; ok(max <= D.TUNE.city.cars, 'never more than ' + D.TUNE.city.cars + ' engines at once');
    fresh(); s.clock = 11.99; run(0.5); s.clock = 12.01; run(12); ok(C.log.filter(x => x === 'bell').length === D.TUNE.city.bells[12], 'the church bell strikes noon'); s.clock = 13;
    fresh(); if (c) { W.teleport(c.obj.position.x + 4, c.obj.position.z); W.onHonk(c); ok(heard('horn') || heard('bushorn'), 'a driver who honks is heard'); }
    fresh(); W.onBirds({ x: p.x + 3, z: p.z, birds: [] }); ok(heard('wings'), 'pigeons clatter up');
    const e = W.propNear(p.x, p.z, 400, {}); if (e) {
      W.teleport(e.x + 1.5, e.z + 1.5); fresh(); F.byWorld(() => W.hitProp(e, 0.1, { x: 1, z: 0 })); ok(!C.log.length, 'what a storm or a fire hits makes no hit sound');
      G.rt.t += 60; for (let i = 0; i < 12 && !C.log.length; i++) W.hitProp(e, 99, { x: 1, z: 0 }); ok(!!C.log.length, 'what you smash sounds like what it is (' + e.k + ': ' + C.log + ')'); }
    fresh(); U.shopPanel({ kind: 'bakery', name: 'Test', id: 'x', pin: { x: p.x, z: p.z } }); ok(heard('shop'), 'a bell over the shop door'); C.tick(0.1, false); ok(C.vol < 1, 'quieter while a menu is open (' + C.vol + ')'); U.closeAll();
    s.settings.city = false; run(0.5); fresh(); C.play('horn', { x: p.x, z: p.z }); ok(!Object.keys(C.want).length && !C.log.length, 'the setting switches all of it off'); delete s.settings.city; run(0.5); ok(vol('far') > 0, 'and on again');
    // the volume sliders (cft-volume.js): on this device, never in the save
    const V = window.CFTVolume, kept = localStorage.getItem(V.KEY), ax = new AudioContext(), a = new Audio(); V.set('speech', 1); V.play(a, 0.8); const before = JSON.stringify(s.settings);
    U.phone('settings'); await sleep(200); const el = k => document.querySelector('[data-vol="' + k + '"]'), slide = (k, v) => { el(k).value = v; el(k).dispatchEvent(new Event('input', { bubbles: true })); };
    ok(V.KINDS.every(el), 'three volume sliders in the settings'); for (const k of V.KINDS) slide(k, 50); const node = V.out(ax, 'sfx');
    ok(V.KINDS.every(k => V.get(k) === 0.5) && Math.abs(a.volume - 0.2) < 0.01 && Math.abs(node.gain.value - 0.25) < 0.01 && el('music').nextElementSibling.textContent === '50%', 'they turn down voices and effects at once (' + a.volume.toFixed(2) + ')');
    if (window.ArkMusic) ok(Math.abs(window.ArkMusic.volume() - 0.1) < 0.01, 'and the music (' + window.ArkMusic.volume().toFixed(2) + ')');
    slide('speech', 0); ok(a.muted, 'speech at 0 is silent on iPhones too'); ok(JSON.parse(localStorage.getItem(V.KEY)).sfx === 0.5 && JSON.stringify(s.settings) === before, 'kept on this device, not in the save');
    if (kept) localStorage.setItem(V.KEY, kept); else localStorage.removeItem(V.KEY); for (const k of V.KINDS) V.set(k, 1); ax.close(); U.closeAll();
    const h = W.hitProp, b = W.onBirds; C.destroy(); ok(W.hitProp !== h && W.onBirds !== b, 'the hooks come off at the end');
  } catch (err) { ok(false, 'crashed: ' + err.stack); }
  window.__cityDone = true;
})();
