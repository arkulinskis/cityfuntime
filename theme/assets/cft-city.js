/* City Fun Time: the sounds of the city (2026-12-28, the user: "i would like to add some sfx to things happening around the city").
   Everything you hear is something you can walk up to: it comes from its side, gets louder as you get near, and stops when it is gone.
     all the time   a far-off city by day, crickets at night, birds near trees by day, rain, wind on the rooftops
     places         fountains and broken hydrants, water, fires, food trucks sizzling, voices on café terraces, road works, the metro below
     what moves     cars, buses and skaters going by, your own engine, dogs, pigeons (cooing, and a clatter of wings when they go up)
     now and then   the church bell at 8, noon and 6, a car horn, a siren far away, the walk signal at crossings, thunder in a storm
     what you do    whatever you smash sounds like what it is made of (glass, metal, wood, leaves, a piano); a shop bell when you walk in
   The rule from the same day still stands: no hit sound unless it is yours. Things a fire or a storm breaks far away stay silent here too.
   It steps back when somebody talks, in scenes and menus, and while a voice from above tells a joke.
     G.city = CFTCity.attach(G)   .tick(dt, paused)  .play(id, {x, z, vol, rate})  .want (loop -> loudness now)  .log (what was played)  .destroy()
   Knobs: D.TUNE.city. Setting: settings.city ("City sounds"). Clips: tools/city_sounds.py (vo/cftcity1/, licences in docs/dev/city-sounds.md).
   Test: tools/live/citytest.js (game_test.py --city). */
(function () {
'use strict';
const MADE = { glass: ['booth', 'terrace', 'arcade', 'vend', 'news', 'lamp', 'aframe'], metal: ['meter', 'barrier', 'bollards', 'cabinet', 'cart', 'bikes', 'hydrant', 'box'], bin: ['bin', 'potty', 'cones'], leaf: ['tree', 'sunflower', 'planter', 'boxplanter'],
  wood: ['bench', 'crates', 'picnic', 'stand', 'couch', 'cafe', 'mushroom'], stone: ['fountain', 'statue', 'gnome', 'mural', 'crystal'], soft: ['donut', 'duckbig', 'bigcat', 'flamingo', 'bags'], crash: ['car', 'van', 'truck'], piano: ['piano'] };
const OF = {}; for (const m in MADE) for (const k of MADE[m]) OF[k] = m;
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, T = D.TUNE.city, N = D.CITY_CLIPS, P = () => W.player.pos;
  const S = { want: {}, log: [], playing: 0 }, bufs = new Map(), loops = new Map(), undo = [];
  let alive = true, ax = null, bus = null, scanT = 0, slowT = 0, hourWas = null, spots = {}, water = null, warned = false;
  const t = { horn: 25, siren: 70, dog: 6, coo: 4, bell: 0, bellN: 0, metro: 8, walk: 0, bike: 0, thunder: 3, beep: 40 };
  const root = () => window.CFT_VO_BASE || ((window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '');
  const rnd = (a, b) => a + Math.random() * (b - a), dist = q => Math.hypot(q.x - P().x, q.z - P().z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  S.on = () => alive && G.save.settings.sound && G.save.settings.city !== false;
  const loud = () => S.on() && !(window.CFT_TEST && window.CFT_TEST.mute !== false);
  function audio() {
    if (!ax) { ax = new (window.AudioContext || window.webkitAudioContext)(); const c = ax.createDynamicsCompressor(); c.threshold.value = -20; c.ratio.value = 3; bus = ax.createGain(); bus.gain.value = 0; bus.connect(c); c.connect(ax.destination); }
    if (ax.state === 'suspended') ax.resume(); return ax;
  }
  function load(id) {   // one file per name, fetched the first time it is needed
    if (!bufs.has(id)) { const p = fetch(root() + 'vo/cftcity1/' + id + '.mp3').then(r => { if (!r.ok) throw new Error('city sound ' + id + ' ' + r.status); return r.arrayBuffer(); }).then(b => audio().decodeAudioData(b)); bufs.set(id, p); p.catch(() => {}); }
    return bufs.get(id);
  }
  // from which side, and dull when it is behind you or far away
  function where(q) {
    const c = W.camera.position, dx = q.x - c.x, dz = q.z - c.z, L = Math.hypot(dx, dz) || 1, y = W.cam.yaw, near = Math.min(1, dist(q) / 5);
    return { pan: clamp((dx * Math.cos(y) - dz * Math.sin(y)) / L, -1, 1) * 0.8 * near, front: -(dx * Math.sin(y) + dz * Math.cos(y)) / L };
  }
  const fall = (d, R) => d >= R ? 0 : Math.pow(1 - d / R, 2);
  function chain(rate) {
    const g = ax.createGain(), f = ax.createBiquadFilter(), pan = ax.createStereoPanner ? ax.createStereoPanner() : null; f.type = 'lowpass'; f.frequency.value = 9000;
    f.connect(g); if (pan) { g.connect(pan); pan.connect(bus); } else g.connect(bus); return { g, f, pan, rate };
  }
  // ---- something that lasts: call it every scan with how loud it should be; it fades in, follows, and is let go at 0
  function hold(key, id, vol, q, rate) { S.want[key] = { id, vol: vol * (N.loops[id] ? N.loops[id][1] : 1), q, rate: rate || 1, seen: true }; }
  function runLoops() {
    for (const key in S.want) if (!S.want[key].seen) S.want[key].vol = 0;
    if (!loud()) return;
    const now = audio().currentTime;
    for (const key in S.want) {
      const w = S.want[key]; let L = loops.get(key);
      if (!L) { if (w.vol < 0.004) { delete S.want[key]; continue; } L = { id: w.id, idle: 0 }; loops.set(key, L);
        load(w.id).then(b => { if (loops.get(key) !== L || !alive) return; const len = N.loops[w.id][0], s = L.s = ax.createBufferSource(); Object.assign(L, chain()); L.g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = 0.25; s.loopEnd = Math.min(b.duration, 0.25 + len); s.connect(L.f); s.start(0, 0.25 + Math.random() * (len - 0.1)); }).catch(() => { L.dead = true; }); }
      if (!L.s) continue;
      L.g.gain.setTargetAtTime(w.vol, now, w.q ? 0.18 : 0.7); L.s.playbackRate.setTargetAtTime(w.rate, now, 0.15);
      if (w.q) { const a = where(w.q); if (L.pan) L.pan.pan.setTargetAtTime(a.pan, now, 0.1); L.f.frequency.setTargetAtTime(a.front > -0.2 ? 9000 : 3200, now, 0.2); }
      L.idle = w.vol < 0.004 ? L.idle + T.scan : 0; if (L.idle > 3) { drop(key); delete S.want[key]; }
    }
  }
  function drop(key) { const L = loops.get(key); loops.delete(key); if (L && L.s) try { L.s.stop(); L.g.disconnect(); if (L.pan) L.pan.disconnect(); } catch (e) { /* it had stopped */ } }
  // ---- something that happens once. id: a clip, or a family (one of its takes)
  S.play = function (id, o) {
    o = o || {}; if (!S.on()) return false; const R = o.range || 60, v = (o.vol == null ? 1 : o.vol) * (o.x == null ? 1 : fall(dist(o), R)) * ((N.shots[id] || [1, 1])[1]);
    if (v < 0.006) return false; S.log.push(id); if (S.log.length > 80) S.log.shift(); if (!loud() || S.playing > T.most) return true;
    const n = (N.shots[id] || [1])[0], file = n > 1 ? id + (Math.random() * n | 0) : id + '0';
    try { audio(); } catch (e) { return false; }
    const at = performance.now(); S.playing++;
    load(file).then(b => { if (!alive || performance.now() - at > (o.late || 700)) { S.playing--; return; }   // a hit heard a second later is worse than none
      const s = ax.createBufferSource(), c = chain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (o.same ? 1 : rnd(0.94, 1.06)); c.g.gain.value = v; if (o.x != null) { const a = where(o); if (c.pan) c.pan.pan.value = a.pan; c.f.frequency.value = o.dull || (a.front > -0.2 ? 9000 : 3500); } else if (o.dull) c.f.frequency.value = o.dull;
      s.connect(c.f); s.onended = () => { S.playing--; c.g.disconnect(); if (c.pan) c.pan.disconnect(); }; s.start(); }).catch(() => { S.playing--; });
    return true;
  };
  const far = (id, d, o) => { const a = Math.random() * 6.283; return S.play(id, Object.assign({ x: P().x + Math.cos(a) * d, z: P().z + Math.sin(a) * d, range: d * 2.2, dull: 1800, late: 4000 }, o)); };

  // ---- what is around you (4 times a second; the slow part every 2 s)
  function scan(dt) {
    const p = P(), night = W.night || 0, day = 1 - night, up = clamp((p.y - W.groundAt(p.x, p.z) - 6) / 30, 0, 1), rain = Math.max(W.rain || 0, W.raining ? +W.raining() || 0 : 0), ride = W.ride();
    for (const k in S.want) S.want[k].seen = false;
    slowT -= dt; if (slowT <= 0) { slowT = 2; spots = {};
      for (const k of ['tree', 'fountain', 'truck', 'terrace', 'cafe', 'barrier']) spots[k] = W.nearestKind(p.x, p.z, T.reach[k] || 26, k);
      water = W.nearestWater ? W.nearestWater(p.x, p.z, 40) : null;
      const pl = W.places.find(q => q.pin && /^(cafe|restaurant|bar|pub|fastfood|lounge)$/.test(q.kind) && dist(q.pin) < 16); spots.eat = pl ? pl.pin : null;
      const m = W.places.find(q => q.kind === 'metro' && q.pin && dist(q.pin) < 26); spots.metro = m ? m.pin : null; }
    // the air
    hold('far', 'day', (0.35 + 0.65 * day) * (1 - 0.35 * rain) * (0.75 + 0.45 * up)); if (night > 0.45) hold('cricket', 'cricket', (night - 0.45) * 1.5 * (1 - rain) * (spots.tree ? 1 : 0.45) * (1 - up));
    if (spots.tree && day > 0.4) hold('birds', 'birds', day * (1 - rain) * (0.35 + 0.65 * fall(dist(spots.tree), 30)), spots.tree);
    if (rain > 0.05) hold('rain', 'rain', rain); if (up > 0.02) hold('wind', 'wind', up);
    // places
    if (spots.fountain) hold('fountain', 'fountain', fall(dist(spots.fountain), 26), spots.fountain);
    if (S.gush) hold('gush', 'fountain', fall(dist(S.gush), 40) * 1.3, S.gush, 1.2);
    if (water) hold('water', 'river', fall(dist(water), 40) * 0.8, water);
    if (spots.truck) hold('truck', 'sizzle', fall(dist(spots.truck), 18), spots.truck);
    const eat = spots.terrace || spots.cafe || spots.eat; if (eat && day > 0.15) hold('crowd', 'crowd', fall(dist(eat), 22), eat);
    if (spots.barrier && day > 0.5) hold('works', 'works', fall(dist(spots.barrier), 34), spots.barrier);
    const fires = (G.camp && G.camp.fires) || []; let fire = null, fd = 28; for (const f of fires) { const d = dist(f); if (d < fd) { fd = d; fire = f; } } if (fire) hold('fire', 'fire', fall(fd, 28), fire);
    // what goes by: the nearest few, each with its own voice, a little higher coming and lower going
    const movers = []; for (const c of W.life.cars) { const o = c.obj.position, d = dist(o); if (d < 38) movers.push([d, c, o]); } movers.sort((a, b) => a[0] - b[0]);
    movers.slice(0, T.cars).forEach(([d, c, o]) => { const big = c.kind === 'bus' || c.kind === 'truck', was = c.sndD, v = was == null ? 0 : clamp((was - d) / dt, -14, 14); c.sndD = d; if (!c.sndK) c.sndK = 'car' + (c.obj.id);
      hold(c.sndK, 'car', fall(d, 38) * (0.25 + 0.75 * Math.min(1, Math.abs(c.speed) / 7)) * (big ? 1.35 : 1), o, (big ? 0.68 : c.kind === 'sports' ? 1.2 : 0.95) * (0.72 + 0.045 * Math.abs(c.speed)) * (1 + v * 0.008)); });
    for (const q of W.life.peds) if (q.type === 'skate' && !q.ctl && dist(q.obj.position) < 14) { hold('skate', 'car', fall(dist(q.obj.position), 14) * 0.6, q.obj.position, 1.75); break; }
    if (ride.mode === 'drive') { const v = Math.abs(W.player.speed || 0); hold('mine', 'engine', 0.55 + Math.min(0.45, v / 40), null, 0.8 + Math.min(1.5, v * 0.045)); }
    if (F && F.event && F.event.id === 'wkitten') hold('purr', 'purr', 1, null, 0.7);
    now(dt, p, day, night, rain);
    runLoops();
  }
  // ---- what happens by itself
  function now(dt, p, day, night, rain) {
    for (const k in t) t[k] -= dt;
    const h = Math.floor(G.save.clock);
    if (hourWas != null && h !== hourWas && T.bells[h]) { t.bellN = 0; S.ring = T.bells[h]; t.bell = 0; S.bellA = Math.random() * 6.283; } hourWas = h;
    if (S.ring > 0 && t.bell <= 0) { S.ring--; t.bell = 2.4; S.play('bell', { x: p.x + Math.cos(S.bellA) * 60, z: p.z + Math.sin(S.bellA) * 60, range: 180, dull: 3000, same: true, late: 4000 }); }
    if (t.horn <= 0) { t.horn = rnd(35, 80) * (1 + night); far('horn', rnd(50, 90), { vol: 0.5 }); }
    if (t.siren <= 0) { t.siren = rnd(120, 240); far('siren', rnd(80, 120), { vol: 0.5 }); }
    if (t.dog <= 0) { const q = W.life.peds.find(x => x.dog && dist(x.dog.position) < 24), ev = F && F.event && F.event.id === 'dogs' && F.event.dogs && F.event.dogs[0]; t.dog = rnd(9, 22); if (q) S.play('dog', { x: q.dog.position.x, z: q.dog.position.z, range: 26 }); else if (ev) { t.dog = rnd(1.2, 3); S.play('dog', { x: ev.obj.position.x, z: ev.obj.position.z, range: 40 }); } else t.dog = 2; }
    if (t.coo <= 0) { const f = W.life.birds.find(x => !x.gone && dist(x) < 18); t.coo = f ? rnd(4, 11) : 1.5; if (f) S.play('coo', { x: f.x, z: f.z, range: 20 }); }
    if (t.bike <= 0) { t.bike = 0.5; const q = W.life.peds.find(x => x.type === 'bike' && !x.ctl && dist(x.obj.position) < 8); if (q) { t.bike = rnd(12, 25); S.play('bikebell', { x: q.obj.position.x, z: q.obj.position.z, range: 18 }); } }
    if (spots.metro && t.metro <= 0) { t.metro = rnd(35, 60); S.play('metro', { x: spots.metro.x, z: spots.metro.z, range: 30, dull: 1400, late: 4000 }); }
    if (t.walk <= 0) { t.walk = 1.6; let n = null, bd = 11; for (const s of W.signals ? W.signals() : []) { const d = dist(s); if (d < bd) { bd = d; n = s; } } if (n && n.sig && (W.signalState(n, 0) === 0) !== (W.signalState(n, 1) === 0)) S.play('walk', { x: n.x, z: n.z, range: 15, same: true }); }
    const K = G.camp && G.camp.storm; if (K) { if (warned && !K.warn) { S.play('thunder', { vol: 1, late: 1500 }); t.thunder = rnd(6, 11); } warned = !!K.warn; if (t.thunder <= 0) { t.thunder = rnd(7, 14); far('thunder', 90, { vol: 0.8, dull: 1100 }); } } else warned = false;
    if (!K && rain > 0.6 && t.thunder <= -30) { t.thunder = rnd(10, 40); far('thunder', 120, { vol: 0.5, dull: 800 }); }
  }
  // ---- hooks: each keeps whoever was there before, and is taken off again at the end
  function wrap(o, k, fn) { const was = o[k], f = fn(was); o[k] = f; undo.push(() => { if (o[k] === f) o[k] = was; }); }
  wrap(W, 'hitProp', was => function (e, dmg, dir) {
    const r = was.apply(this, arguments); if (!r || !e || !F || !F.mine()) return r;   // only yours
    const m = OF[e.k] || 'wood', o = { x: e.x, z: e.z, range: 50 };
    if (r === 'hit') S.play(m === 'glass' || m === 'crash' ? 'metal' : m === 'piano' ? 'wood' : m, Object.assign(o, { vol: 0.5, rate: 1.15 })); else { S.play(m, o); if (r === 'wreck') S.play('boom', o); if (e.k === 'terrace' || e.k === 'cafe') S.play('dishes', o); if (e.k === 'hydrant') S.gush = { x: e.x, z: e.z, t: 7 }; }
    return r; });
  wrap(W, 'onBirds', was => function (f) { if (was) was(f); S.play('wings', { x: f.x, z: f.z, range: 30 }); });
  wrap(W, 'onHonk', was => function (c) { if (was) was(c); S.play(c.kind === 'bus' || c.kind === 'truck' ? 'bushorn' : 'horn', { x: c.obj.position.x, z: c.obj.position.z, range: 45 }); });
  wrap(W, 'onTraffic', was => function (c, what, n) { if (was) was(c, what, n); if (what === 'crash') S.play('crash', { x: c.obj.position.x, z: c.obj.position.z }); });
  wrap(W, 'onCarCrash', was => function (v) { if (was) was.apply(this, arguments); if (v > 5) S.play('crash', { vol: clamp(v / 18, 0.4, 1) }); });
  wrap(U, 'shopPanel', was => function () { S.play('shop', { same: true }); return was.apply(this, arguments); });
  S.tick = function (dt, paused) {
    if (!alive) return;
    if (!S.on()) { if (loops.size) for (const k of [...loops.keys()]) drop(k); S.want = {}; return; }
    const talk = U.talking() || W.cine, vol = document.hidden ? 0 : talk ? T.duck : U.menuOpen() || paused ? T.menu : G.jokes && G.jokes.now ? T.joke : 1; S.vol = vol;
    if (ax && bus) bus.gain.setTargetAtTime(T.vol * vol, ax.currentTime, 0.35);
    if (paused || document.hidden) return;
    if (S.gush && (S.gush.t -= dt) <= 0) S.gush = null;
    scanT += dt; if (scanT >= T.scan) { const s = scanT; scanT = 0; scan(s); }
  };
  S.OF = OF; S.clips = () => { const a = Object.keys(N.loops); for (const k in N.shots) for (let i = 0; i < N.shots[k][0]; i++) a.push(k + i); return a; };
  S.destroy = () => { alive = false; for (const k of [...loops.keys()]) drop(k); while (undo.length) undo.pop()(); if (ax) ax.close().catch(() => {}); };
  return S;
}
window.CFTCity = { attach };
})();
