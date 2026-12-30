/* City Fun Time: Rex, the sniffer dog you rent (2026-12-29, the user: "i much prefer a mission that fits the game where you can rent a dog to
   search for packages. the dog runs away and you have to chase it to the package. you don't know where the package is, just the dog").
   He took the place of the hot-and-cold beeper. X (or the 🐕 button) rents him, anywhere outside:
     hire    he comes running down the street to you, has a good sniff, and picks a hidden package in a tight gap (cft-camp.js K.spots)
     run     off he goes, over the streets, always a bit ahead of you: he is quicker than you, but he is a dog, and stops to dig, to sniff a
             lamp post, to chase his own tail. Far behind? He waits and barks; after a while he trots on without you
     dig     he found it: he digs and barks until you peek into the gap (E, cft-camp.js openSecret); then a happy dance, and home
   The arrow, the map and the card show the dog, never the package. X again sends him home. Losing him costs nothing: the next one is free.
     G.finder = CFTFinder.attach(G)   .toggle()  .goal() -> the dog, for the arrow  .hunting()  .found(stash)  .markers(list)  .tick(dt, paused)
   His way: the net of streets (G.way.ask: one search at a time) + `flood`, the steps from the package out to the street.
   Knobs and words: D.TUNE.dog, D.DOG. Counter: dogfinds. Mission: s-nosy. Test: tools/live/snagtest.js. */
(function () {
'use strict';
const STEP = 0.7, CAP = 9000;   // the flood: metres between two steps, most steps it looks at
function attach(G) {
  const D = G.D, W = G.W, U = G.ui, T = D.TUNE.dog, L = D.DOG, shell = U.canvas.parentElement, S = { hunt: null, log: [] };
  let alive = true, lookT = 0, turn = 0;
  const el = document.createElement('button'); el.type = 'button'; el.className = 'cft-nose'; el.hidden = true;
  el.innerHTML = '<span aria-hidden="true">🐕</span><b data-nt></b><em data-na aria-hidden="true"></em><kbd>X</kbd>';
  (shell.querySelector('.cft-tc') || shell).appendChild(el); el.addEventListener('click', () => { S.toggle(); el.blur(); });
  const $ = q => el.querySelector(q), set = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const P = () => W.player.pos, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = l => l[turn++ % l.length], rnd = (a, b) => a + Math.random() * (b - a);
  const story = () => !!(G.storyOn && G.storyOn()) && !(G.life && G.life.quiet && G.life.quiet()) && !(G.dreaming && G.dreaming());
  const busy = () => !!(W.cine || U.talking() || G.rt.busy || G.camp && G.camp.inIntro && G.camp.inIntro());
  const spots = () => { const had = (G.save.camp && G.save.camp.secrets) || {}; return G.camp ? G.camp.spots.filter(s => !had[s.id]) : []; };
  const price = S.price = () => G.save.dogFree !== 0 ? 0 : T.price;   // the first one, and the one after a lost one, is on the house
  const say = (t, s) => { const h = S.hunt; S.log.push(t); if (S.log.length > 60) S.log.shift(); if (h) W.say(h.obj, t, s || 2); };
  function bark(vol) { const h = S.hunt; if (!h) return; h.barks++; if (G.city) G.city.play('dog', { x: h.x, z: h.z, range: T.hear, vol: vol || 1, late: 900 }); }

  // ------------------------------------------------------------------ renting him
  // the packages he might smell: not one you stand next to, not one a kilometre off, never the same order
  function choose() {
    const p = P(), l = spots().map(s => ({ s, d: far(s, p) })).filter(q => q.d < T.range);
    for (const q of l) q.v = Math.random() + (q.d < T.near ? 2 : 0);
    return l.sort((a, b) => a.v - b.v).slice(0, 4).map(q => q.s);
  }
  S.hunting = () => !!S.hunt;
  S.toggle = function () {
    if (S.hunt) { if (S.hunt.st !== 'home') { say(pick(L.off)); U.feed('🐕', 'Rex goes home. Good boy, Rex.'); goHome(); } return; }
    if (!story()) { U.toast('Not now.'); return; }
    if (W.ride().mode === 'drive') { U.toast('Rex won\'t race a car. Get out first.'); return; }
    const l = choose(), pay = price(); if (!l.length) { U.toast('Rex smells nothing around here. Try a few streets further on.'); return; }
    if (pay && G.save.money < pay) { U.toast('Rex costs ' + G.fmt$(pay) + ' a hunt. You have ' + G.fmt$(G.save.money) + '.'); return; }
    const p = P(), w = W.randomWalkSpot(p.x, p.z, 9, 26) || W.nearestWalk(p.x, p.z, 60) || p, obj = W.animal('dog', 0xc8894a);
    obj.position.set(w.x, W.standAt(w.x, w.z), w.z); W.scene.add(obj);
    if (pay) G.addMoney(-pay, ''); G.save.dogFree = 0; G.dirty(); G.sfx.cash();
    S.hunt = { obj, st: 'come', t: 0, x: w.x, z: w.z, sp: null, todo: l, way: null, i: 0, v: 0, pay, barks: 0, behind: 0, gone: 0, best: 0, stopAt: rnd(25, 45), run: 0, kept: true, yaw: 0, note: 0 };
    say(L.hello[0]); U.feed('🐕', 'You rented Rex' + (pay ? ' for ' + G.fmt$(pay) : ' (this one is free)') + '. Follow that dog!'); plan(); draw();
  };

  // ------------------------------------------------------------------ his way: worked out while he sniffs, a little a frame
  // from s over open ground to the nearest street (or where `there` says yes), spreading like water -> the steps, s last
  function* flood(s, there, cap) {
    const seen = new Map([['0,0', null]]), q = [[0, 0]], key = (i, j) => i + ',' + j; let n = 0;
    for (let h = 0; h < q.length && h < (cap || CAP); h++) {
      const [i, j] = q[h], x = s.x + i * STEP, z = s.z + j * STEP;
      if (h && (there ? there(x, z) : W.roadAt(x, z) || W.onStreet(x, z))) { const l = []; for (let k = key(i, j); k; k = seen.get(k)) { const c = k.split(','); l.push({ x: s.x + c[0] * STEP, z: s.z + c[1] * STEP }); } return smooth(l); }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const k = key(i + a, j + b); if (seen.has(k) || !W.clearAt(s.x + (i + a) * STEP, s.z + (j + b) * STEP, 0.25)) continue;
        if (a && b && (seen.get(key(i + a, j)) === undefined && !W.clearAt(s.x + (i + a) * STEP, s.z + j * STEP, 0.2) || seen.get(key(i, j + b)) === undefined && !W.clearAt(s.x + i * STEP, s.z + (j + b) * STEP, 0.2))) continue;   // not through the corner of a house
        seen.set(k, key(i, j)); q.push([i + a, j + b]);
      }
      if (!(++n % 60)) yield;
    }
    return null;
  }
  const open = (a, b) => { const n = Math.ceil(far(a, b) / 0.5); for (let i = 1; i < n; i++) if (!W.clearAt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, 0.25)) return false; return true; };
  function smooth(l) { const r = [l[0]]; for (let i = 0; i < l.length - 1;) { let j = Math.min(l.length - 1, i + 24); while (j > i + 1 && !open(l[i], l[j])) j--; r.push(l[j]); i = j; } return r; }
  const wall = (a, b) => { const n = Math.ceil(far(a, b) / 0.3); for (let i = 1; i < n; i++) if (W.heightAt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return true; return false; };
  // a way over the streets may cut the corner of a house: there he goes round it, by the spread of steps between the two ends
  function round(l) {
    const r = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const a = r[r.length - 1], b = l[i]; if (!wall(a, b) || W.heightAt(b.x, b.z)) { if (!W.heightAt(b.x, b.z)) r.push(b); continue; }
      const f = flood(b, (x, z) => Math.hypot(x - a.x, z - a.z) < STEP * 1.5, 3500); let q; do q = f.next(); while (!q.done); if (q.value) r.push(...q.value.slice(1)); r.push(b);
    }
    return r;
  }
  function plan() {
    const h = S.hunt; h.sp = h.todo.shift() || null; h.way = null; h.job = h.sp ? flood(h.sp) : null;
    if (h.sp) return;
    say(L.nothing); U.feed('🐕', 'Rex lost the scent' + (h.pay ? ': you get your ' + G.fmt$(h.pay) + ' back.' : '.')); if (h.pay) G.addMoney(h.pay, ''); G.save.dogFree = h.pay ? 0 : 1; G.dirty(); goHome();
  }
  function planTick() {
    const h = S.hunt; if (!h.job) return;
    const t0 = performance.now(); let r; do r = h.job.next(); while (!r.done && performance.now() - t0 < T.frameMs);
    if (!r.done) return; h.job = null; const tail = r.value; if (!tail) { plan(); return; }
    const me = h, a = { x: h.x, z: h.z };
    G.way.ask(a, tail[0], w => {   // over the streets; none known yet: straight there, if no house is in between
      if (S.hunt !== me || h.st === 'home') return; const line = w ? CFTStreets.wayLine(w.pts, { from: a, foot: true, clear: (x, z) => W.clearAt(x, z, 0.4) }) : open(a, tail[0]) ? [a] : null;
      if (!line) { plan(); return; } h.way = round([a].concat(line, tail)); h.i = 1;
    });
  }

  // ------------------------------------------------------------------ the chase
  function goHome() { const h = S.hunt; if (!h) return; h.st = 'home'; h.t = 0; h.job = null; draw(); }
  function drop() { const h = S.hunt; if (!h) return; S.hunt = null; W.removeObj(h.obj); draw(); }
  // d metres along his way; true at its end
  function along(h, d) {
    while (d > 0 && h.way && h.i < h.way.length) {
      const q = h.way[h.i], l = far(q, h); if (l > 0.01) h.yaw = Math.atan2(-(q.x - h.x), -(q.z - h.z));
      if (l <= d) { h.x = q.x; h.z = q.z; h.i++; d -= l; h.run += l; } else { h.x += (q.x - h.x) * d / l; h.z += (q.z - h.z) * d / l; h.run += d; d = 0; }
    }
    return !h.way || h.i >= h.way.length;
  }
  const face = (h, o) => { h.yaw = Math.atan2(-(o.x - h.x), -(o.z - h.z)); };
  const go = (h, st) => { h.st = st; h.t = 0; };
  function step(h, dt) {
    const p = P(), d = far(h, p); let v = 0, bob = 0; h.t += dt;
    if (h.job) planTick();
    if (h.st === 'come') {   // to you first, then the nose goes down
      if (d > 2.4 && h.t < 4 && W.clearAt(h.x + (p.x - h.x) / d * 0.6, h.z + (p.z - h.z) / d * 0.6, 0.3)) { v = 6; face(h, p); h.x += (p.x - h.x) / d * v * dt; h.z += (p.z - h.z) / d * v * dt; }
      else { go(h, 'sniff'); say(L.sniff[0], 1.6); }
    } else if (h.st === 'sniff') {
      h.yaw += Math.sin(h.t * 3) * dt * 2.2; bob = Math.abs(Math.sin(h.t * 9)) * 0.03;
      if (h.t > T.sniff && h.way) { if (open(h, h.way[1])) h.way[0] = { x: h.x, z: h.z }; else h.i = 0; go(h, 'run'); say(pick(L.go), 1.8); bark(); U.feed('🐕', 'Rex has a scent. After him!'); }
      else if (h.t > 15 && !h.job && !h.way) plan();
    } else if (h.st === 'run') {
      const me = Math.abs(W.player.speed || 0); v = d < T.lead[0] ? Math.min(T.fast, Math.max(T.speed, me + 2.5)) : d < T.lead[1] ? T.speed : T.slow;   // just ahead of you
      if (h.v < v) v = Math.min(v, h.v + dt * 14);
      if (along(h, v * dt)) { go(h, 'dig'); h.v = 0; say(L.here[0], 2.5); bark(); U.feed('🐾', 'Rex is digging! Go and see what he found.'); return; }
      if (d > T.wait) { go(h, 'wait'); h.kept = false; bark(); say(pick(L.wait)); }
      else if (h.run > h.stopAt && d > T.lead[0] * 0.8) { h.stopAt = h.run + rnd(T.stop[0], T.stop[1]); h.what = pick(L.stops); go(h, 'play'); say(h.what[1], 1.8); }
    } else if (h.st === 'play') {   // he is a dog
      if (h.what[0] === 'tail') h.yaw += dt * 11; else if (h.what[0] === 'dig') bob = Math.abs(Math.sin(h.t * 16)) * 0.05; else h.yaw += Math.sin(h.t * 5) * dt * 3;
      if (h.t > T.rest || d < 3) { if (d < 3 && !h.near) { h.near = 1; say(L.near[turn++ % L.near.length], 1.6); bark(0.7); } go(h, 'run'); h.near = 0; }
    } else if (h.st === 'wait') {
      face(h, p); h.note -= dt; if (h.note <= 0) { h.note = 2.6; bark(); say(pick(L.wait), 1.8); }
      if (d < T.lead[1]) go(h, 'run'); else if (h.t > T.patience) { v = 3.2; along(h, v * dt); }
      if (d > T.lose) { h.gone += dt; if (h.gone > T.loseSecs) { G.save.dogFree = 1; G.dirty(); U.banner('🐕 Rex got away!', 'He went home by himself. The next hunt is free: press X.', 'fail'); goHome(); return; } } else h.gone = 0;
    } else if (h.st === 'dig') {
      bob = Math.abs(Math.sin(h.t * 14)) * 0.06; h.note -= dt; if (h.note <= 0) { h.note = 3.4; bark(); if (d < 60) say(pick(L.dig), 1.8); }
      if (Math.random() < dt * 5 && d < 40) W.burst(h.x, h.obj.position.y + 0.15, h.z, '🟤', 1, { spread: 0.8, up: 2, size: 0.16, life: 0.5, grav: 9 });
      if (h.t > T.digSecs) { G.save.dogFree = 1; G.dirty(); U.feed('🐕', 'Rex got tired of digging. The next hunt is free.'); goHome(); return; }
    } else if (h.st === 'joy') { h.yaw += dt * 9; bob = Math.abs(Math.sin(h.t * 10)) * 0.35; if (h.t > 2.6) goHome(); }
    else if (h.st === 'home') {   // back the way he came, until nobody sees him
      v = 8; if (h.way && h.i > 0) { const q = h.way[Math.min(h.i, h.way.length) - 1], l = far(q, h); if (l < v * dt + 0.05) { h.x = q.x; h.z = q.z; h.i--; } else { face(h, q); h.x += (q.x - h.x) / l * v * dt; h.z += (q.z - h.z) / l * v * dt; } } else v = 0;
      if (h.t > 8 || d > 70 || (h.t > 2.5 && !v)) { drop(); return; }
    }
    h.v = v; const o = h.obj, y = W.standAt(h.x, h.z), sp = far(o.position, h) / Math.max(dt, 1e-3);
    o.position.set(h.x, (o.userData.gy = o.userData.gy == null || Math.abs(y - o.userData.gy) > 2 ? y : o.userData.gy + (y - o.userData.gy) * Math.min(1, dt * 12)) + bob, h.z);
    o.rotation.y += Math.atan2(Math.sin(h.yaw - o.rotation.y), Math.cos(h.yaw - o.rotation.y)) * Math.min(1, dt * 10); o.rotation.x = h.st === 'dig' || (h.st === 'play' && h.what[0] === 'dig') ? -0.22 : 0;
    W.animate(o, Math.min(sp, 12), dt);
  }
  // you opened a package (cft-camp.js): the one Rex dug at?
  S.found = function (sp) {
    const h = S.hunt; if (!h || h.st === 'home' || h.st === 'joy') return;
    if (h.sp !== sp) { if (h.todo.includes(sp)) h.todo.splice(h.todo.indexOf(sp), 1); return; }   // another one on the way: well spotted, he goes on
    G.bump('dogfinds'); const n = h.kept ? Math.round(T.bonus + T.bonusLvl * G.level()) : 0; if (n) { G.addMoney(n, ''); U.feed('🦴', 'You never let Rex out of sight: +' + G.fmt$(n)); }
    say(pick(L.good), 2.4); bark(); W.burst(h.x, h.obj.position.y + 0.9, h.z, '❤️', 5, { spread: 1.1, up: 2.2, size: 0.35, life: 1 }); go(h, 'joy');
  };

  // ------------------------------------------------------------------ what the arrow, the maps and the card show: the dog
  S.goal = () => { const h = S.hunt; return h && !['come', 'sniff', 'joy', 'home'].includes(h.st) ? { x: h.x, z: h.z, label: 'Rex', e: '🐕' } : null; };
  S.markers = list => { const h = S.hunt; if (h) list.push({ x: h.x, z: h.z, color: '#ffb52e', r: 8, emoji: '🐕', ring: '#1f1a3d', edge: true }); };
  const WORD = { come: 'Here comes Rex', sniff: 'Rex is sniffing', play: 'Rex is busy', wait: 'Rex is waiting', dig: 'Rex found it!', joy: 'Good boy!', home: 'Bye, Rex' };
  function draw() {
    const h = S.hunt, near = !h && story() && !busy() && (G.dogWanted && G.dogWanted() || spots().some(s => far(s, P()) < T.offer));
    el.hidden = !story() || !(h || near); if (el.hidden) return;
    el.classList.toggle('on', !!h); el.setAttribute('aria-pressed', !!h);
    el.title = h ? 'Rex leads, you follow. X sends him home' : 'Something is hidden around here. X rents Rex, the sniffer dog';
    if (!h) { set($('[data-nt]'), 'Rent Rex' + (price() ? ' · ' + G.fmt$(price()) : ' · free')); set($('[data-na]'), ''); return; }
    const p = P(), dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 0.01, y = W.cam.yaw, side = (dx * Math.cos(y) - dz * Math.sin(y)) / d, front = -(dx * Math.sin(y) + dz * Math.cos(y)) / d;
    set($('[data-nt]'), (WORD[h.st] || 'Chase Rex') + (h.st === 'joy' || h.st === 'home' ? '' : ' · ' + Math.round(d) + ' m')); set($('[data-na]'), d < 4 ? '' : Math.abs(side) < 0.38 ? (front > 0 ? '⬆' : '⬇') : side < 0 ? '⬅' : '➡');
  }
  S.tick = function (dt, paused) {
    if (!alive) return; lookT -= dt; if (lookT <= 0) { lookT = 0.2; draw(); }
    if (S.hunt && !paused && !busy()) { if (!story()) drop(); else step(S.hunt, Math.min(dt, 0.1)); }
  };
  S.destroy = () => { alive = false; drop(); el.remove(); };
  return S;
}
window.CFTFinder = { attach };
})();
