/* City Fun Time: super powers from odd cans (2026-12-29). The user: "I am thinking super powers but they expire fast. To make them
   truly usefull the player needs to spend character points to upgrade those powers so they truly become useful. Like hulk strength,
   invisibility, and so on."

   Eight cans (D.SUPER.LIST in cft-rogues-data.js), each handed out by an Odd Machine (chapter 19, cft-rogues.js act 'odd').
   Z opens the chosen can, J picks the next one, the 🥫 button on the hotbar does the same on a phone. Rank 1 is free, weak and four
   seconds long; ranks 2-5 cost one character point each (the same points as the talents, cft-rpg.js spent()).

   const P = CFTSuper.attach(G, api)   by cft-game.js after G.story (G.super = P). api: {bump, spawnPickup}
   P.use(free) · P.next() · P.select(id) · P.unlock(id) · P.rank(id) · P.buy(id) · P.on (what is open: {d, r, t, secs}) · P.stop()
   P.hit(w) (cft-fun F.attack: changes the weapon of this one hit) · P.speedMul() · P.magnet() · P.view(esc) / P.act(v) (phone) · P.tick
   Flags it sets while a can is open: F.unseen (figments lose you), W.ghost (no walls), G.rt.slowmo (the world slows down),
   W.bigK (your size). Everything is put back in end().
   State: save.super {own: {id: rank}, sel}. Counter: superuse. Tests: tools/live/roguestest.js (--rogues). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, F = G.fun, THREE = W.THREE, SU = D.SUPER, LIST = SU.LIST;
  const LOW = !W.renderer.shadowMap.enabled;
  const save = () => G.save, P = () => W.player.pos;
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const def = id => LIST.find(x => x.id === id);
  const lvlMul = () => D.calc.dmgMul(G.level());
  const X = { on: null, cd: 0, cd0: 1 };
  let alive = true, bigNow = 1, vanished = false, waitT = 0;

  function st() {
    const s = save();
    if (!s.super || typeof s.super !== 'object') s.super = {};
    const q = s.super; if (!q.own || typeof q.own !== 'object') q.own = {};
    if (!q.sel || !q.own[q.sel]) q.sel = LIST.map(x => x.id).find(id => q.own[id]) || null;
    return q;
  }
  const own = () => LIST.filter(x => st().own[x.id]);
  X.rank = id => st().own[id] || 0;
  const secsOf = r => SU.SECS[r - 1] * (G.story && G.story.state().end.care === 'push' ? 1.15 : 1);

  X.unlock = function (id) {
    const q = st(), d = def(id); if (!d) return false;
    const first = !q.own[id];
    q.own[id] = Math.max(1, q.own[id] || 0); q.sel = id; X.cd = 0;
    if (first) { U.banner(d.e + ' New power: ' + d.n, d.d + ' Z opens the can. Character points make it last longer (phone → Character).', 'ach'); G.sfx.level(); G.log('Got an odd can: ' + d.n, d.e); }
    hud(true); G.dirty(true);
    return first;
  };
  X.select = function (id) { if (X.on || !st().own[id]) return false; st().sel = id; hud(true); G.dirty(); return true; };
  X.next = function () {
    const l = own(); if (l.length < 2 || X.on) return false;
    const d = l[(l.findIndex(x => x.id === st().sel) + 1) % l.length]; X.select(d.id);
    U.toast(d.e + ' ' + d.n + ': ' + d.d); G.sfx.tick();
    return true;
  };
  X.canBuy = id => { const r = X.rank(id); return r > 0 && r < SU.MAX && !!G.rpg && G.rpg.points() > 0; };
  X.buy = function (id) {
    if (!X.canBuy(id)) return false;
    const q = st(), d = def(id); q.own[id]++; G.rpg.mark();
    U.feed(d.e, d.n + ' ' + q.own[id] + '/' + SU.MAX + ': ' + d.up[q.own[id] - 1]); G.sfx.pick(); G.dirty(true);
    return true;
  };

  // ------------------------------------------------------------------ opening one
  X.use = function (free) {   // free = seconds of an odd can found in the street (cft-surprise.js): no waiting, no empty can afterwards
    if (X.on || G.rt.busy || U.isOpen() || G.state() !== 'play' || F.dying || G.dreaming()) return false;
    const id = free && !st().sel ? pick(LIST).id : st().sel, d = id && def(id);
    if (!d) { U.toast(SU.NONE); return false; }
    if (!free && X.cd > 0) { if (G.rt.t > waitT) { waitT = G.rt.t + 1; U.toast(d.e + ' ' + pick(SU.WAIT).replace('{s}', Math.ceil(X.cd))); G.sfx.fail(); } return false; }
    if (W.ride().mode === 'drive') { U.toast('Not in the car. The cup holder is full.'); return false; }
    if (W.bigK || F.event && F.event.id === 'wgiant') { U.toast('You are already quite a lot.'); return false; }
    const r = Math.max(1, X.rank(id)), p = P();
    X.on = { d, r, t: 0, secs: free ? secsOf(r) + free : secsOf(r), free: !!free, n: 0, cold: true, objs: [], tk: 0, hits: 0 };
    api.bump('superuse'); G.sfx.level();
    word(d.word, 'gold', d.e + ' ' + d.n, true); if (d.say && Math.random() < 0.7) W.say(W.avatar, pick(d.say), 2.2);
    W.burst(p.x, p.y + 1.2, p.z, d.e, 6, { spread: 2.4, up: 4 }); W.colorWave(p.x, p.z, { max: 60, life: 1.2 });
    DO[id].start(X.on, r);
    hud(true);
    return true;
  };
  function end(quietly) {
    const o = X.on; if (!o) return; X.on = null;
    DO[o.d.id].end(o, o.r);
    for (const q of o.objs) W.removeObj(q);
    if (!o.free) { X.cd = X.cd0 = SU.CD[o.r - 1]; }
    if (!quietly) { const p = P(); W.burst(p.x, p.y + 1.2, p.z, '💨', 5, { spread: 1.6, up: 2 }); G.sfx.slide(); U.feed(o.d.e, pick(SU.ENDED) + (o.r < 2 && G.rpg && G.rpg.points() > 0 ? ' A character point would make it last longer.' : '')); }
    hud(true);
  }
  X.stop = () => end(true);

  const near = r => { const p = P(); return F.monsters.filter(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < r + m.r); };
  const bonk = (m, dmg, knock, w, stun) => { const p = P(), dx = m.x - p.x, dz = m.z - p.z, l = Math.hypot(dx, dz) || 1; F.hitMonster(m, { dmg: dmg * lvlMul(), type: 'bonk', knock, stun: stun || 1, word: w }, { x: dx / l, z: dz / l }); };
  const layer = n => W.avatar.traverse(o => { if (!o.userData.superEyes) o.layers.set(n); });
  const EYE = new THREE.SphereGeometry(0.5, 14, 10), WHITE = new THREE.MeshBasicMaterial({ color: 0xffffff }), BLACK = new THREE.MeshBasicMaterial({ color: 0x1f1a3d });
  if (W.keepGeo) W.keepGeo(EYE);
  const val = (a, r) => a[r - 1];
  const inside = () => { const p = P(); return W.heightAt(p.x, p.z) > p.y - (W.groundAt(p.x, p.z) || 0) + 1.4; };

  const DO = {
    strong: {
      size: [1.35, 1.45, 1.6, 1.7, 1.85], dmg: [2, 2.6, 3.3, 4, 5],
      start(o, r) { o.big = val(this.size, r); o.air = 0; },
      tick(o, r, dt) {
        const pl = W.player, p = pl.pos;
        if (!pl.grounded) { o.air += dt; o.top = Math.max(o.top || -1e9, p.y); return; }
        if (r >= 3 && o.air > 0.35) {
          const R = r >= 5 ? 9 : 6; if (W.strike) W.strike.slam(p.x, p.z, r >= 5 ? 4 : 2.8, o.d.col); W.shake(0.35); G.sfx.bump(1);
          const l = near(R); for (const m of l) bonk(m, 1.5 + r * 0.5, 9, 'BOOM!', 1.4);
          if (r >= 5) for (const q of W.life.peds) { const a = q.obj.position; if (!q.ctl && Math.hypot(a.x - p.x, a.z - p.z) < 12) W.holdPed(q, 1, 'cheer'); }
        }
        o.air = 0;
      },
      end() {},
    },
    fast: {
      sp: [1.6, 1.9, 2.2, 2.5, 2.8],
      start(o, r) { o.g0 = W.gravMul; if (r >= 5) W.gravMul = (W.gravMul || 1) * 0.65; },
      tick(o, r, dt) {
        const p = P(), v = Math.abs(W.player.speed || 0); o.tk -= dt;
        if (v > 6 && o.tk <= 0) { o.tk = 0.07; W.burst(p.x, p.y + 0.3, p.z, '💨', 1, { spread: 0.8, up: 1, size: 0.6, life: 0.5 }); }
        if (r >= 3 && v > 9) for (const m of near(1.4)) if (!(m.ramT > G.rt.t)) { m.ramT = G.rt.t + 0.7; bonk(m, 1.5 + r * 0.4, 11, 'ZOOM!', 1.6); }
      },
      end(o, r) { if (r >= 5) W.gravMul = o.g0; },
    },
    unseen: {
      first: [1.5, 3, 4, 5, 6],
      start(o, r) {
        vanished = true; F.unseen = true; layer(1); if (r >= 5) F.heal(F.maxHp() * 0.2);
        const g = new THREE.Group(); for (const s of [-1, 1]) { const w = new THREE.Mesh(EYE, WHITE), b = new THREE.Mesh(EYE, BLACK); w.scale.set(0.13, 0.16, 0.1); w.position.set(s * 0.09, 0, -0.16); b.scale.set(0.06, 0.08, 0.05); b.position.set(s * 0.09, 0, -0.205); g.add(w, b); }
        g.traverse(q => { q.userData.superEyes = 1; }); g.userData.superEyes = 1; o.eyes = g; W.scene.add(g); o.objs.push(g);
        for (const m of F.monsters) { m.mad = 0; if (Math.hypot(m.x - P().x, m.z - P().z) < 12) W.pop(m.x, m.obj.position.y + 2.2, m.z, '?', '#bfd4ff', 1); }
      },
      tick(o) { const p = P(), f = W.player.face; F.unseen = true; layer(1); o.eyes.position.set(p.x, p.y + W.charH(1.62), p.z); o.eyes.rotation.y = f; o.eyes.scale.y = Math.sin(G.rt.t * 2.1) > 0.97 ? 0.1 : 1; },
      end() { vanished = false; F.unseen = false; layer(0); },
    },
    magnet: {
      r: [14, 20, 27, 34, 45],
      start() {},
      tick(o, r, dt) {
        const p = P(); o.tk -= dt;
        if (r >= 3) for (const m of near(Math.min(22, val(this.r, r)))) { const dx = p.x - m.x, dz = p.z - m.z, l = Math.hypot(dx, dz) || 1; if (l > 2.4) { m.kx = dx / l * 9; m.kz = dz / l * 9; } else m.stun = Math.max(m.stun || 0, 0.6); }
        if (r >= 5 && o.tk <= 0) { o.tk = 0.45; const q = W.randomWalkSpot(p.x, p.z, 4, 18); if (q) { api.spawnPickup('coin', q.x, q.z); W.burst(q.x, W.standAt(q.x, q.z) + 0.3, q.z, '🪙', 2, { spread: 1, up: 3 }); } }
        if (Math.random() < dt * 5) { const a = rnd(0, 6.283); W.burst(p.x + Math.cos(a) * 2, p.y + 1, p.z + Math.sin(a) * 2, '✨', 1, { spread: 0.3, up: 1, size: 0.5, life: 0.5 }); }
      },
      end() {},
    },
    time: {
      k: [0.5, 0.42, 0.35, 0.28, 0.22],
      start() {},
      tick(o, r) { G.rt.slowmo = Math.max(G.rt.slowmo || 0, 0.12); G.rt.slowK = val(this.k, r); },
      end() { G.rt.slowmo = 0; },
    },
    ghost: {
      start(o) { W.ghost = true; o.in = false; o.houses = 0; },
      tick(o, r, dt) {
        const p = P(), now = inside(); W.ghost = true;
        if (now && !o.in) { o.in = true; o.houses++; word(pick(['EXCUSE ME!', 'DON\'T GET UP!', 'LOVELY CURTAINS!']), 'violet'); G.sfx.slide(); W.burst(p.x, p.y + 1.2, p.z, '👻', 3, { spread: 1, up: 2 }); }
        else if (!now && o.in) { o.in = false; if (r >= 3) { for (let i = 0; i < r - 1; i++) api.spawnPickup(i === 0 && Math.random() < 0.25 ? 'gem' : Math.random() < 0.3 ? 'cash' : 'coin', p.x + rnd(-1.2, 1.2), p.z + rnd(-1.2, 1.2)); U.feed('🚪', 'Something shiny came out with you'); } }
        if (now && r >= 5) F.heal(dt * F.maxHp() * 0.06);
        if (o.t >= o.secs - dt * 2 && now && o.over !== 1) { o.over = 1; const q = W.nearestWalk(p.x, p.z, 80); if (q) { W.teleport(q.x, q.z, W.player.face); word('AND OUT YOU GO!', 'mint', 'the house has had enough of you'); } }
      },
      end() { W.ghost = false; },
    },
    stage: {
      r: [9, 12, 15, 19, 24],
      start(o, r) {
        const R = val(this.r, r), n = LOW ? 24 : 48, geo = new THREE.CircleGeometry(R, n).rotateX(-Math.PI / 2);
        o.mat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, R: { value: R }, k: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
          vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: 'uniform float t, R, k; varying vec2 p; vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.66, 0.33)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); } void main() { vec2 c = floor(p / 1.6), f = abs(fract(p / 1.6) - 0.5); float s = fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5), b = step(0.35, fract(s + floor(t * 4.0) * 0.37)), e = smoothstep(0.5, 0.44, max(f.x, f.y)); gl_FragColor = vec4(hue(s + floor(t * 2.0) * 0.13) * (0.45 + 0.75 * b), e * (0.25 + 0.4 * b) * k * smoothstep(R, R - 1.5, length(p))); }' });
        o.floor = new THREE.Mesh(geo, o.mat); o.floor.renderOrder = 2; W.scene.add(o.floor); o.objs.push(o.floor); o.beat = 0;
      },
      tick(o, r, dt) {
        const p = P(), R = val(this.r, r); o.mat.uniforms.t.value = o.t; o.mat.uniforms.k.value = Math.min(1, o.t * 3, Math.max(0, o.secs - o.t) * 2); o.floor.position.set(p.x, W.standAt(p.x, p.z) + 0.07, p.z);
        o.beat -= dt; if (o.beat <= 0) {
          o.beat = 0.46; o.n++; const S = G.chaos && G.chaos.synth; if (S) { S.chirp(o.n % 2 ? 98 : 65, o.n % 2 ? 60 : 45, 0.16, 'triangle', 0.16); if (o.n % 2) S.chirp([330, 392, 440, 494][o.n % 4], [330, 392, 440, 494][o.n % 4], 0.12, 'square', 0.03); }
          for (const m of near(R)) { m.stun = Math.max(m.stun || 0, 0.6); if (o.n % 2) W.burst(m.x, m.obj.position.y + 1.8, m.z, '🎵', 1, { spread: 0.4, up: 2, size: 0.6, life: 0.7 }); if (r >= 3 && o.n % 4 === 0) bonk(m, 0.8 + r * 0.25, 1, 'AND TURN!', 0.8); }
          for (const q of W.life.peds) { const a = q.obj.position; if (!q.ctl && q.type !== 'bike' && Math.hypot(a.x - p.x, a.z - p.z) < R) { W.holdPed(q, 0.7, 'dance'); o.crowd = (o.crowd || 0) + 1; if (r >= 5 && o.crowd % 7 === 0) api.spawnPickup('coin', a.x, a.z); } }
        }
      },
      end(o) { o.floor.geometry.dispose(); o.mat.dispose(); },
    },
    crew: {
      n: [1, 2, 2, 3, 4],
      start(o, r) {
        o.crew = []; const l = G.playerLook(), p = P();
        for (let i = 0; i < val(this.n, r); i++) { const obj = l.model ? W.person(l) : W.realPerson(l, 'player'), a = i / val(this.n, r) * 6.283 + 0.8, c = { obj, x: p.x + Math.cos(a) * 1.8, z: p.z + Math.sin(a) * 1.8, a, cd: 0.4 + i * 0.2, say: 1 + i * 1.5 }; obj.position.set(c.x, W.standAt(c.x, c.z), c.z); W.scene.add(obj); o.objs.push(obj); o.crew.push(c); W.burst(c.x, obj.position.y + 1, c.z, '✨', 5, { spread: 1.4, up: 3 }); }
      },
      tick(o, r, dt) {
        const p = P();
        for (const c of o.crew) {
          c.cd -= dt; c.say -= dt; if (c.say <= 0) { c.say = rnd(4, 7); W.say(c.obj, pick(o.d.say), 2); }
          const m = near(16).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0], tx = m ? m.x : p.x + Math.cos(c.a) * 2, tz = m ? m.z : p.z + Math.sin(c.a) * 2, dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), stop = m ? m.r + 1 : 0.6;
          let sp = 0; if (d > stop) { sp = Math.min(d * 3, 13); const e = { x: c.x + dx / d * sp * dt, z: c.z + dz / d * sp * dt }; W.collide(e, 0.35); c.x = e.x; c.z = e.z; c.obj.rotation.y = Math.atan2(-dx, -dz); }
          else if (m && c.cd <= 0) { c.cd = 0.65; F.hitMonster(m, { dmg: (r >= 3 ? 2.4 : 1.4) * lvlMul(), type: 'bonk', knock: 4, stun: 0.8, word: pick(['BONK!', 'ME TOO!', 'ALSO BONK!']) }, { x: dx / (d || 1), z: dz / (d || 1) }); }
          const y = Math.abs(p.y - W.standAt(c.x, c.z)) > 4 ? W.standAt(c.x, c.z) : W.standAt(c.x, c.z); c.obj.position.set(c.x, y, c.z); W.animate(c.obj, sp, dt, m && d <= stop + 0.3 && c.cd > 0.35 ? 'cheer' : null);
        }
      },
      end(o) { for (const c of o.crew) W.burst(c.x, c.obj.position.y + 1, c.z, '💨', 5, { spread: 1.4, up: 2 }); },
    },
  };

  // ------------------------------------------------------------------ what the others ask
  X.hit = function (w) {
    const o = X.on; if (!o) return;
    if (o.d.id === 'strong') { w.dmg *= val(DO.strong.dmg, o.r); w.knock = (w.knock || 3) * (1.6 + o.r * 0.3); if (!w.ranged) { w.reach += 0.5; w.hits = 8; w.word = pick(['FEELINGS!', 'I CARE!', 'SMASH-ISH!', 'BIG BONK!']); } }
    if (o.d.id === 'unseen' && o.cold) { o.cold = false; w.dmg *= val(DO.unseen.first, o.r); w.stun = (w.stun || 0) + 1.5; if (!w.ranged) w.word = pick(['WHO DID THAT?', 'SURPRISE!', 'NOBODY!']); }
    if (o.d.id === 'time') { w.cd = (w.cd || 0.42) * val(DO.time.k, o.r) * 1.2; if (o.r >= 3) w.stun = (w.stun || 0) + 1; }
    if (o.d.id === 'fast') w.cd = (w.cd || 0.42) * 0.7;
  };
  X.speedMul = function () {
    const o = X.on; if (!o) return 1;
    if (o.d.id === 'fast') return val(DO.fast.sp, o.r);
    if (o.d.id === 'time') return 0.85 / val(DO.time.k, o.r);
    if (o.d.id === 'ghost') return o.r >= 2 ? 1.35 : 1.1;
    if (o.d.id === 'strong') return 1.1;
    return 1;
  };
  X.magnet = () => (X.on && X.on.d.id === 'magnet' ? val(DO.magnet.r, X.on.r) : 0);
  X.is = id => !!X.on && X.on.d.id === id;

  // ------------------------------------------------------------------ the hotbar button
  const shell = U.canvas.parentElement, btn = shell.querySelector('[data-superhb]'), ico = shell.querySelector('[data-supericon]'), num = shell.querySelector('[data-supern]');
  let shown = '';
  function hud(force) {
    if (!btn) return;
    const id = st().sel, d = X.on ? X.on.d : id && def(id), o = X.on;
    const left = o ? Math.ceil(o.secs - o.t) : X.cd > 0 ? Math.ceil(X.cd) : 0, key = (d ? d.id : '') + left + !!o; if (key === shown && !force) return; shown = key;
    btn.hidden = !d; if (!d) return;
    if (ico.textContent !== d.e) ico.textContent = d.e;
    num.textContent = left ? left + '' : '';
    btn.classList.toggle('on', !!o); btn.style.setProperty('--p', o ? 0 : clamp(X.cd / X.cd0, 0, 1).toFixed(3));
    btn.title = d.n + ': ' + d.d + ' (Z). J = the next can';
  }

  // ------------------------------------------------------------------ the phone (inside Character)
  X.view = function (esc) {
    const l = own(), pts = G.rpg ? G.rpg.points() : 0; let h = '<div class="cft-sec"><h4>🥫 Super powers · ' + pts + ' point' + (pts === 1 ? '' : 's') + ' to spend</h4><p class="muted small">Z opens a can, J picks the next one. They wear off fast. Each point makes a can last longer, come back sooner and do more.</p>';
    if (!l.length) return h + '<p class="muted small">' + esc(SU.NONE) + '</p></div>';
    h += '<div class="cft-branch">';
    for (const d of LIST) {
      const r = X.rank(d.id);
      if (!r) { h += '<button type="button" class="cft-tal locked" disabled><span>🔒</span><b>???</b><em>0/' + SU.MAX + '</em><small>Another Odd Machine has this one</small></button>'; continue; }
      const nx = r < SU.MAX ? 'Next: ' + d.up[r] + ' · ' + SU.SECS[r] + ' s, back in ' + SU.CD[r] + ' s' : 'As good as it gets';
      h += '<button type="button" class="cft-tal got' + (X.canBuy(d.id) ? ' can' : '') + '" data-act="super" data-v="up:' + d.id + '"><span>' + d.e + '</span><b>' + esc(d.n) + (st().sel === d.id ? ' <i>On Z</i>' : '') + '</b><em>' + r + '/' + SU.MAX + '</em><small>' + esc(d.d + ' ' + d.up[r - 1]) + ' · ' + SU.SECS[r - 1] + ' s, back in ' + SU.CD[r - 1] + ' s.<br>' + esc(nx) + '</small></button>';
    }
    h += '</div><div class="cft-chips">' + l.map(d => '<button type="button" class="cft-chipb ' + (st().sel === d.id ? 'on' : '') + '" data-act="super" data-v="sel:' + d.id + '">' + d.e + ' ' + esc(d.n) + '</button>').join('') + '</div></div>';
    return h;
  };
  X.act = function (v) {
    const [a, id] = v.split(':');
    if (a === 'sel') X.select(id);
    if (a === 'up' && !X.buy(id)) { X.select(id); U.toast(X.rank(id) >= SU.MAX ? 'This can is as good as it gets.' : 'You get a character point with every level. This can is on Z now.'); }
  };

  // ------------------------------------------------------------------ every frame
  X.tick = function (dt, paused) {
    if (!alive) return;
    const slow = G.rt.slowmo > 0 && X.is('time') ? G.rt.slowK || 1 : 1, real = dt / slow;   // the slow world must not slow the clock of the can
    const o = X.on;
    if (o && !paused) {
      if (F.dying || W.ride().mode === 'drive' || G.dreaming()) { end(true); return; }
      o.t += real; DO[o.d.id].tick(o, o.r, dt);
      if (X.on && o.t >= o.secs) end();
    }
    if (!paused && X.cd > 0) { X.cd = Math.max(0, X.cd - real); if (!X.cd) { const d = def(st().sel); if (d) { U.feed(d.e, d.n + ' is full again (Z)'); G.sfx.pick(); } } }
    const want = X.is('strong') ? X.on.big : 1;   // Big Feelings: you swell up and shrink back
    if (want !== bigNow) { bigNow += (want - bigNow) * Math.min(1, real * 7); if (Math.abs(want - bigNow) < 0.01) bigNow = want; const e = F.event && F.event.id === 'wgiant'; if (!e) { W.bigK = bigNow > 1.01 ? bigNow : 0; W.avatar.scale.setScalar(bigNow > 1.01 ? bigNow : 1); } }
    hud();
  };
  X.destroy = function () { alive = false; end(true); if (vanished) layer(0); W.ghost = false; F.unseen = false; if (btn) btn.hidden = true; };
  X.test = { DO, end, inside, cool: () => { X.cd = 0; } };
  hud(true);
  return X;
}

window.CFTSuper = { attach };
})();
