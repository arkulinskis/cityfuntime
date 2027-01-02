/* City Fun Time: street life, the wacky half of the game. Monsters and silly weapons, talking to strangers (jokes,
   flirting, sweethearts around town), street folk (help them, be crowned), pranks on made-up shops and the owners who
   chase you, rival shopkeepers, banana peels, trampolines and random street events (money rain, flash mobs, a UFO,
   a furious goose, mystery crates). Data: cft-content.js ("the wacky update"). 3D helpers: cft-world.js.

   const F = CFTFun.attach(G, api)     called by cft-game.js once the world is loaded (G.fun = F)
   F.tick(dt, paused) · F.interaction(p) -> {t, fn} | null · F.pedMenu(ped) · F.attack() · F.newDay(parts)
   F.shopGate(place) -> {t, fn} | null (a shop that banned you) · F.prank(place) · F.markers(list) · F.summary()
   F.speedMul() · F.happyBonus() · F.fortune() · F.destroy()
   Combat (2026-11-11, Diablo-style): health, armour (G.rpg), monster levels by distance from home, champion packs, a foe bar,
   damage numbers, blacking out and coming to at home or the nearest freed metro station (your wallet stays where you fell),
   15 monster types named after your city, and a guardian at every metro entrance: beat it and the station opens.
   F.maxHp() · F.hurt(n) · F.heal(n) · F.quaff() · F.metroOpen(place) · F.localName(kind) · F.cityName()
   Everything it keeps is in save.fun: {hearts, king, folk{}, folkAt{}, crushes[], grudges{}, feats{}, hp, cleared{}, wallet}.
   Combat rework (2026-11-17, "blocks and an ability to anticipate an attack, so there is both chance and skill"): a monster
   in reach winds up (red ❗ + a ring that shrinks to its reach), then strikes. Step out of reach = dodged.
   Dodge first (2026-12-26, the user: "make monster defence high before so they are harder to kill, then if i dodged
   successfully they become vulnerable"; the shield is gone: "it is hard to use"): a figment is on its guard (D.COMBAT.tough of
   every hit gets through) until its attack misses you; then it is WIDE OPEN (F.crack: m.open, x D.COMBAT.open, any weapon) for
   a few seconds: stars spin round its head and it says so (openLook). Hits during a monster's recovery are OPENINGS (x1.35), unless it just hit you.
   Fair fights (2026-12-26): no figment in or through a standing building (keepOut, nookTick, walled); only a dodge you made counts
   (F.moved, F.awake); up to level 3 one against one (F.rookie); a lesson's partner and a night visitor come to you (comeTick). Quick hits build a combo. F swings also smash street
   furniture and parked cars (W.hitProp); driving into a monster knocks it flat. Hype events go to G.hero. */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE;
  const save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const fmt$ = G.fmt$;
  const LOW = !W.renderer.shadowMap.enabled;
  const F = { monsters: [], folk: [], sweet: new Map(), chasers: [], peels: [], pads: [], shots: [], event: null, boost: 0, boostMul: 1 };
  W.foes = () => F.monsters;   // cft-world: whom you look at, who bends the grass
  const CB = D.TUNE.combat, TM = D.TUNE.monsters;  // the knobs: cft-content.js D.TUNE
  const hype = (ev, o) => { if (G.hero) G.hero.event(ev, o || {}); };
  // ------------------------------------------------------------------ whose doing is it? The ONE rule for rewards (2026-12-25)
  // Mayhem points, streaks, praise, coins and XP are for what the player did: their own hit (their gadgets, pets and minions
  // are theirs), or a chain they started in the last D.TUNE.credit.secs. Everything is yours unless the code that does it says
  // otherwise: the world's own doings (storms, MEGA steps, the dream's fires) run inside F.byWorld(fn); a fire or a falling
  // building remembers F.source() and runs its damage inside F.by(source, fn).
  const CR = D.TUNE.credit, WORLD = { t: -1e9 };
  let by = null, inputT = 0;   // by: null = you, else {t: when you started it, own: you lit it yourself}
  F.by = (src, fn) => { const was = by; by = src; try { return fn(); } finally { by = was; } };
  F.byWorld = fn => F.by(WORLD, fn);
  F.ifPlaying = fn => F.by({ t: -1e9, own: true }, fn);   // things you only steer or fall into: yours while you play
  F.source = () => by || { t: G.rt.t, own: true };
  // what you lit yourself stays yours while you play; what it spread to only for secs
  let wokeT = -1;   // what you lit before a blackout isn't yours any more after it
  F.mine = () => !F.dying && !(by && by.t > 0 && by.t < wokeT) && (!by || G.rt.t - by.t < CR.secs || (!!by.own && F.active()));
  // hands on the controls in the last few seconds? (the test suites play without keys, unless they say idle)
  F.active = () => (window.CFT_TEST && !window.CFT_TEST.idle) || G.rt.t - inputT < CR.idle;
  F.earned = ev => ev === 'mission' || ev === 'level' || (F.mine() && (ev === 'kill' || F.active()));   // hype events (cft-chaos.js)
  const onInput = () => { inputT = G.rt.t; };
  F.handsOff = () => G.rt.t - inputT;   // seconds since the last key, click or stick
  for (const ev of ['keydown', 'mousedown', 'pointerdown', 'touchstart']) window.addEventListener(ev, onInput, { capture: true, passive: true });
  function inputTick() { const i = W.input; if (i.f || i.b || i.l || i.r || i.jx || i.jy || i.hold) goT = G.rt.t; if (goT === G.rt.t || (G.aim && G.aim.on())) onInput(); }
  let goT = -99;   // the last moment you pushed a direction (or held Space)
  // a figment that towers over you is close: the camera steps back (cft-world updateCamera, D.TUNE.camera.tall*); seconds left
  function tallTick() { const C = D.TUNE.camera, p = P(); for (const m of F.monsters) if (!m.dead && Math.hypot(m.x - p.x, m.z - p.z) < C.tallR && (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) >= C.tall) { W.tallNear = G.rt.t + C.tallSecs; break; } W.tallOn = W.tallNear > G.rt.t; }
  F.combo = 0; F.counter = 0;
  let lastHitT = -99;
  let alive = true, cool = 0, slow = 0, propT = 0, eventT = 45 + Math.random() * 25, shopT = 0, rivalCool = 0, weaponOn, weaponHeld, lastHurt = -99, foeT = 0, guardT = 0;
  F.guards = new Map();

  // ------------------------------------------------------------------ fair fights (2026-12-26, play-test round): walls, waking up, dodges you earned
  const or = (v, d) => (v == null ? d : v);   // a number from D.TUNE, or what it is when nobody set it there
  // knocked out, and for a second after you come to: nothing counts as a dodge
  F.awake = () => alive && !F.dying && (wokeT < 0 || G.rt.t > wokeT + 1);
  // A standing wall between two spots (ay, by = the feet there)? Ruins don't count, nor a shed you can look over, nor a corner you brush.
  function walled(ax, ay, az, bx, by, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / (L < 14 ? 0.4 : 0.8)); if (L < 0.5) return false;
    for (let i = 0, hit = 0; i <= n; i++) {
      const t = i / n, rf = W.roofAt(ax + (bx - ax) * t, az + (bz - az) * t);
      if (rf == null || rf < ay + (by - ay) * t + 0.9) hit = 0; else if (++hit >= 2) return true;
    }
    return false;
  }
  F.walled = a => { const p = P(); return walled(a.x, a.y == null ? W.standAt(a.x, a.z) : a.y, a.z, p.x, p.y, p.z); };   // from a ({x, z, y?}) to you
  // Free ground near (x, z) that you can walk to from a street; the pavement itself when there is none; null = no street about
  function freeNear(x, z, r) {
    const w = W.nearestWalk(x, z, 45); if (!w) return null;
    const wy = W.standAt(w.x, w.z);
    for (let d = 1; d <= 9; d += 1.3) for (let a = 0; a < 6.28; a += 0.63) {
      const cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d;
      if (W.clearAt(cx, cz, r) && !walled(w.x, wy, w.z, cx, W.standAt(cx, cz), cz)) return { x: cx, z: cz };
    }
    return (W.offLane && W.offLane(w.x, w.z)) || { x: w.x, z: w.z };
  }
  // Did you get out of the way yourself? a = where you stood when it began (F.here()). A dodge or a jump always counts; else your own
  // steps since then, and not after a hit threw you about. (Test suites move you without keys, unless they say idle.)
  F.here = () => { const p = P(); return { x: p.x, z: p.z, t: G.rt.t }; };
  F.moved = function (a) {
    const p = P(), t = G.rt.t;
    if (W.dodging && W.dodging()) return true;
    if (!a || lastHurt >= a.t) return false;
    if (!(window.CFT_TEST && !window.CFT_TEST.idle) && t - goT > Math.max(1, t - a.t)) return false;
    return Math.hypot(p.x - a.x, p.z - a.z) >= or(CB.moved, 0.6) || p.y - W.standAt(p.x, p.z) > 0.6;
  };
  // the first fights are one against one (the others wait their turn, cft-moves): up to this level and this many missions
  let rookT = -9, rook = false;
  F.rookie = function () {
    if (window.CFT_TEST && window.CFT_TEST.crowd) return false;
    if (Math.abs(G.rt.t - rookT) > 1) { rookT = G.rt.t; const m = save().m || {}; let n = 0; for (const k in m) if (m[k] && m[k].s === 'done') n++; rook = G.level() <= or(TM.soloLvl, 3) && n <= or(TM.soloDone, 5); }
    return rook;
  };

  function fun() {
    const s = save();
    if (!s.fun || typeof s.fun !== 'object') s.fun = {};
    const f = s.fun;
    if (typeof f.hearts !== 'number') f.hearts = 0;
    for (const k of ['folk', 'folkAt', 'grudges', 'feats', 'cleared']) if (!f[k] || typeof f[k] !== 'object') f[k] = {};
    if (!Array.isArray(f.crushes)) f.crushes = [];
    return f;
  }
  const later = (ms, fn) => setTimeout(() => { if (alive) fn(); }, ms);
  const sayAt = (obj, text, secs) => { if (obj) W.say(obj, text, secs || 2.6); };
  const feat = id => { const f = fun(); if (f.feats[id]) return; f.feats[id] = save().day; const st = G.giveSticker(id); if (st) U.banner(st.e + ' Feat: ' + st.n, 'A new sticker for the Shenanigans page of your album.', 'level'); };
  const titleOf = (list, n) => { let t = ''; for (const [at, name] of list) if (n >= at) t = name; return t; };
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';
  const onFoot = () => W.ride().mode !== 'drive';
  const calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm); // tests: nothing starts by itself
  const facing = () => ({ x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) });
  function place(obj, x, z, yaw) { obj.position.set(x, W.surfaceAt(x, z), z); if (yaw != null) obj.rotation.y = yaw; }
  // Walks e ({x, z, obj}) towards a point, sliding along walls. Returns the distance left.
  function walk(e, tx, tz, sp, dt, R) {
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const m = Math.min(d, sp * dt);
      e.x += dx / d * m; e.z += dz / d * m;
      W.collide(e, R || 0.4);
      e.obj.position.set(e.x, W.standAt(e.x, e.z), e.z);
      const want = Math.atan2(-dx, -dz), da = Math.atan2(Math.sin(want - e.obj.rotation.y), Math.cos(want - e.obj.rotation.y));
      e.obj.rotation.y += da * Math.min(1, dt * 9);
    }
    return d;
  }
  const nameTag = (text, y) => { const l = W.label(text, { size: 34, height: 0.5, bg: 'rgba(255,255,255,.92)', fg: '#1f1a3d', border: '#1f1a3d' }); l.position.y = y || 2.35; return l; };
  // A spot on a street about a..b metres from (x, z), found by walking the street graph from there (a random pick
  // over the whole loaded map almost never lands in a small ring close to you).
  function streetSpot(x, z, a, b) {
    for (let t = 0; t < 6; t++) {
      const ag = W.agentOn(x, z, false);
      if (!ag) break;
      if (Math.random() < 0.5) { ag.dir = -1; ag.t = ag.sg.L - ag.t; }
      let left = a + Math.random() * (b - a);
      while (left > 0) { W.agentAdvance(ag, Math.min(12, left), false); left -= 12; }
      const q = W.agentPoint(ag), d = Math.hypot(q.x - x, q.z - z);
      if (d >= a * 0.6 && d <= b * 1.2 && !W.heightAt(q.x, q.z)) {
        const o = W.offLane ? W.offLane(q.x, q.z) : q;   // on the pavement, not in a car lane (2026-12-18)
        if (o) return { x: o.x, z: o.z, yaw: Math.atan2(-q.ux, -q.uz) };
      }
    }
    return W.randomWalkSpot(x, z, a * 0.6, b * 1.2);
  }
  // A spot on the pavement beside a street near (x, z): {x, z, yaw} facing the road, or null
  function kerbSpot(x, z, minD, maxD) {
    for (let t = 0; t < 12; t++) {
      const s = W.randomWalkSpot(x, z, minD, maxD);
      if (!s) return null;
      const w = W.nearestWalk(s.x, s.z, 12);
      if (!w || !w.car) continue;
      const dx = -Math.sin(w.yaw), dz = -Math.cos(w.yaw), side = Math.random() < 0.5 ? 1 : -1, off = w.w / 2 + 1.5;
      const kx = w.x - dz * off * side, kz = w.z + dx * off * side;
      if (W.heightAt(kx, kz) || W.roadAt(kx, kz) || W.heightAt(kx + 0.7, kz) || W.heightAt(kx - 0.7, kz) || W.heightAt(kx, kz + 0.7) || W.heightAt(kx, kz - 0.7)) continue;
      return { x: kx, z: kz, yaw: Math.atan2(-(w.x - kx), -(w.z - kz)) };
    }
    return null;
  }

  // ------------------------------------------------------------------ weapons
  function weapon() { if (F.noWeapon > G.rt.t) return Object.assign({ e: '👊', n: 'Fists' }, D.SLAP);   // deducted by the tax man (cft-taxman.js)
    const lw = G.rpg && G.rpg.weapon(); if (lw) return lw; const it = D.ITEMS[save().equip.weapon]; return it && it.weapon ? Object.assign({ e: it.e, n: it.n }, it.weapon) : Object.assign({ e: '👊', n: 'Fists' }, D.SLAP); }
  function syncWeapon() {
    const trying = !!(U.wardrobeOpen && U.wardrobeOpen());   // the wardrobe shows the main hand you pick, not the shooter you carry
    const ov = (!trying && F.handOverride) || null, lw = G.rpg && G.rpg.weapon(), id = (lw ? 'loot:' + G.rpg.weaponId() : save().equip.weapon || null) + (onFoot() ? '' : ':ride') + (ov ? ':ov:' + ov : '') + (F.noWeapon > G.rt.t ? ':gone' : '');
    if (id === weaponOn) return;
    weaponOn = id;
    const it = D.ITEMS[save().equip.weapon];
    W.setWeapon(!onFoot() || F.noWeapon > G.rt.t ? null : ov ? ov : lw ? lw.mesh : it && it.weapon ? it.weapon.mesh : null);
    if (ov || trying || F.noWeapon > G.rt.t) return;   // a shooter in the hand is not a change of your close weapon
    // a new weapon in hand shows how far it reaches: a faint white ring on the ground (gold means "open: hit now")
    const wk = id.replace(':ride', ''), changed = weaponHeld !== undefined && wk !== weaponHeld; weaponHeld = wk;
    if (changed && onFoot() && W.showReach) { const w = weapon(); W.showReach(F.trueReach(w)); if (!w.ranged) W.pop(P().x, P().y + 2.3, P().z, 'REACH ' + F.trueReach(w).toFixed(1) + ' m', '#ffffff', 0.7); }
  }
  // ---- wide open: its attack missed you, so for a few seconds every hit counts double and more
  const OPEN_M = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
  const OPEN_G = (W.keepGeo || (g => g))(new THREE.RingGeometry(0.78, 1, 36).rotateX(-Math.PI / 2));
  F.isOpen = m => m.open > G.rt.t;
  // how much of a hit gets through its guard before you dodged it: new players feel it less
  F.toughOf = () => { const L = G.level(); return CB.toughLow + (CB.tough - CB.toughLow) * clamp((L - 1) / Math.max(1, CB.toughLvl - 1), 0, 1); };
  F.crack = function (m, how) {
    if (!m || m.dead) return;
    if (m.own) return;   // the ones of cft-payback.js open up by their own rules
    if (m.mega) { if (G.camp && G.camp.crackMega) G.camp.crackMega(m, how === 'perfect'); return; }
    if (!F.monsters.includes(m) || !F.awake()) return;
    if (how === 'family') { if (!F.isOpen(m)) { m.openAt = G.rt.t; m.tonk = 0; api.bump('famopen'); } m.open = Math.max(m.open || 0, G.rt.t + 0.8); if (!m.openFx) openLook(m); return; }   // one of your family has its attention (cft-family.js): open for as long as they do
    const was = F.isOpen(m), secs = (how === 'perfect' ? CB.openPerfect : CB.openSecs) + (G.grudge ? G.grudge.extraOpen() : 0);
    m.open = Math.max(m.open || 0, G.rt.t + secs);
    if (!m.openFx) openLook(m);
    if (was) return;
    m.openAt = G.rt.t; m.tonk = 0; m.hitYou = false;
    api.bump('opened');
    if (G.sfx.tick) G.sfx.tick();
    if (!fun().openTip) { fun().openTip = 1; U.tip('💫 You dodged it, and now it is wide open: while the stars spin round its head, hit it with anything you have.', () => { delete fun().openTip; }); }
  };
  // it doesn't start another attack in the first moment of being open (cft-moves asks too)
  F.justOpen = m => F.isOpen(m) && G.rt.t - (m.openAt || 0) < or(CB.openCalm, 1);
  // What "open" looks like (2026-12-26, "I can't tell the two gold rings apart"): the ring under it, WIDE OPEN! over
  // its head, and (2027-01-02, the user: the gold "distracts from their design ... give them a little spinning stars around their head to indicate they are
  // confused") a wreath of small stars that spins round its head. Nothing on its body: it keeps its own colours. All of it goes the moment it closes.
  const OPEN_N = 5, OPEN_STARS = (() => {   // five fat little stars on a ring of radius 1, one mesh
    const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.5 : 1; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
    const one = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 1, steps: 1 }).toNonIndexed(); one.translate(0, 0, -0.11); one.scale(0.33, 0.33, 0.33);
    const pos = [], col = [], n = one.attributes.normal, v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let s = 0; s < OPEN_N; s++) for (let i = 0; i < one.attributes.position.count; i++) {
      const a = s / OPEN_N * Math.PI * 2, l = 0.72 + 0.28 * Math.max(0, n.getY(i) * 0.6 + Math.abs(n.getZ(i)) * 0.7), c = s % 2 ? [1, 0.93, 0.62] : [1, 0.79, 0.16];
      v.fromBufferAttribute(one.attributes.position, i).add({ x: 0, y: s % 2 ? 0.07 : -0.05, z: 1 }).applyAxisAngle(up, a); pos.push(v.x, v.y, v.z); col.push(c[0] * l, c[1] * l, c[2] * l);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); one.dispose(); return (W.keepGeo || (q => q))(g);
  })(), OPEN_SM = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  function openLook(m) {
    const ring = new THREE.Mesh(OPEN_G, OPEN_M), stars = new THREE.Mesh(OPEN_STARS, OPEN_SM), word = W.label('WIDE OPEN!', { bg: 'rgba(31,26,61,.0)', fg: '#ffd23f', stroke: '#1f1a3d', size: 64, height: 0.7, depthTest: false, sign: true });
    ring.renderOrder = 4; ring.frustumCulled = false;
    m.openFx = { ring, stars, word, t: 0 }; W.scene.add(ring, stars, word);
  }
  function shutLook(m) {
    const q = m.openFx; if (!q) return;
    m.openFx = null; W.scene.remove(q.ring, q.stars, q.word); q.word.material.dispose();
  }
  function openTick() {
    const beat = 0.5 + 0.5 * Math.sin(G.rt.t * 8), t = G.rt.t;
    for (const m of F.monsters) {
      const q = m.openFx; if (!q) continue;
      if (!F.isOpen(m)) { shutLook(m); continue; }
      const u = m.obj.userData, h = (u.h || 1.4) * (u.size || 1), left = m.open - t, r = (m.r + 0.55) * (1 + 0.06 * Math.sin(t * 11)) * Math.min(1, 0.4 + left * 0.6), ws = 0.7 * (1 + 0.08 * beat);
      q.t = Math.min(1, q.t + 0.09); const sr = clamp(m.r * 0.95, 0.46, 1.9) * q.t * Math.min(1, 0.35 + left * 1.3);
      q.ring.position.set(m.x, W.standAt(m.x, m.z) + 0.12, m.z); q.ring.scale.set(r, 1, r);
      q.stars.position.set(m.x, m.obj.position.y + h * 1.02, m.z); q.stars.scale.setScalar(sr); q.stars.rotation.set(Math.sin(t * 2.6) * 0.16, t * 4.2, Math.cos(t * 2.6) * 0.16);   // round its head, a little drunk
      q.word.position.set(m.x, m.obj.position.y + h + 1.45, m.z); q.word.scale.set(ws * q.word.material.map.userData.aspect, ws, 1);
      q.ring.visible = q.stars.visible = !m.hidden; q.word.visible = !m.hidden && !(m.held > t);   // held by your family: the stars say it (five words on top of each other said nothing)
    }
  }
  // The real reach (2026-11-21, the user: "a visual indication how far the melee attack reaches... I don't think the end of the
  // weapon is the real distance"): F.attack hits a figment when the distance between your middle and its middle is within
  // reach + its body radius, so the line you see is drawn at reach + an ordinary figment's radius (REACH_BODY). Bigger figments
  // (brutes, blobs, champions, guardians) can be hit from a little further out.
  const REACH_BODY = 0.6;
  F.REACH_BODY = REACH_BODY;
  F.trueReach = w => (w || weapon()).reach + REACH_BODY;
  F.reachInfo = function () {
    const w = weapon(), p = P(), f = facing();
    const arc = w.arc || (w.ranged === 'cone' ? 66 : 160), arcDot = Math.cos(arc / 2 * Math.PI / 180);
    let hot = false, near = !!G.camp && (G.camp.megas || []).some(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < w.reach * 2 + (m.r || 3));   // near: it only shows with something to hit about
    for (const m of F.monsters) {
      if (m.dead || m.obj.position.y - p.y > 2.6) continue;
      const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
      if (d <= w.reach * 2 + REACH_BODY + m.r) near = true;
      if (d <= w.reach + m.r && (d < 0.8 || (dx * f.x + dz * f.z) / d >= arcDot)) { hot = true; break; }
    }
    return { r: w.reach + REACH_BODY, arc: Math.min(360, arc), hot, near, ranged: !!w.ranged && w.ranged !== 'cone' };
  };
  // Fire a shooter that isn't in your hand (cft-aim: the distance group): the same rules as shooting from the hand in F.attack.
  F.shoot = function (w0) {
    if (!alive || quiet() || F.dying) return false;
    if (!onFoot()) return false;
    const w = G.rpg ? G.rpg.modWeapon(Object.assign({}, w0)) : Object.assign({}, w0);
    w.dmg *= D.calc.dmgMul(G.level());
    if (G.hero) w.dmg *= G.hero.dmgMul();
    if (G.camp && !G.camp.useAmmo(w)) return false;   // out of ammo: *click*
    if (w.ranged === 'proj' && G.chaos) return G.chaos.fire(w);
    if (w.ranged === 'shot') {
      // flat direction + climb (2026-11-23): toward the sight's point, else where you face, tilted by how far up you look
      const p = P(), sp = W.emojiSprite(w.puff || '🫧', 0.7), y0 = p.y + W.charH(1.3);
      let f = facing(), up = Math.tan(W.aimEl ? W.aimEl() : 0);
      // no sight: the bubble goes for the figment you face, at its height (gulls and wraiths fly; 2026-12-18)
      if (!(W.aiming && W.aimPoint)) {
        let best = null, bs = -9;
        for (const m of F.monsters) {
          if (m.dead) continue;
          const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
          if (d < 0.6 || d > w.reach + 2) continue;
          const c = (dx * f.x + dz * f.z) / d; if (c < 0.82) continue;
          const sc = c * 2 - d / (w.reach + 2); if (sc > bs) { bs = sc; best = { m, d, dx, dz }; }
        }
        if (best) { const m = best.m, my = m.obj.position.y + (m.obj.userData.h || 1) * (m.obj.userData.size || 1) * 0.55; f = { x: best.dx / best.d, z: best.dz / best.d }; up = (my - y0) / best.d; W.player.face = Math.atan2(-f.x, -f.z); }
      }
      if (W.aiming && W.aimPoint) { const ap = W.aimPoint, dd = Math.hypot(ap.x - p.x, ap.z - p.z); if (dd > 0.6) { f = { x: (ap.x - p.x) / dd, z: (ap.z - p.z) / dd }; up = (ap.y - y0) / dd; } }
      up = Math.max(-1.2, Math.min(4, up));
      const k = 26 / Math.hypot(1, up);
      sp.position.set(p.x + f.x * 0.8, y0, p.z + f.z * 0.8);
      W.scene.add(sp);
      F.shots.push({ sp, x: sp.position.x, y: y0, z: sp.position.z, vx: f.x * k, vy: up * k, vz: f.z * k, left: w.reach, w });
      W.shootPose(w.mesh, 0.4, w.rar); G.sfx.swing();
      return true;
    }
    return false;
  };
  // Melee hits land on the swing's contact frame (2026-12-15, the user: "anticipation, active strike, and recovery beats...
  // brief hit-stop or impact feedback"). The damage counts when you press (as responsive as ever, and the rules and tests
  // see it at once); what you SEE of it (flash, recoil, knockback, words, numbers, the bonk sound, hit-stop, the pop of a
  // beaten figment) waits W.impactIn() seconds, the time cft-world's swing takes to reach its target. Only bonks
  // (meleeNow, set by F.attack); shots and everything else show at once.
  let meleeNow = false, buffered = null;
  const BUFFER = 0.22;   // seconds: how early the next press may come
  const RAR = [0xffc21f, 0x5fe08a, 0x55aaff, 0xc07bff, 0xffa31a];   // ribbon colour by rarity (shop things and fists: gold)
  F.swingCol = w => w.type && w.type !== 'bonk' && { water: 0x58c8ff, volt: 0xffe45c, ice: 0xb4f2ff, fire: 0xff7a2a, earth: 0xd09a56, spirit: 0xb79cff }[w.type] || RAR[w.q || 0] || RAR[0];
  const atImpactQ = [];
  function atImpact(fn) {
    const d = meleeNow && W.impactIn ? W.impactIn() : 0;
    if (d > 0.004) atImpactQ.push({ t: G.rt.t + d, fn }); else fn();
  }
  function impactTick() {
    for (let i = 0; i < atImpactQ.length; i++) if (G.rt.t >= atImpactQ[i].t) { const q = atImpactQ.splice(i--, 1)[0]; try { q.fn(); } catch (e) { console.error('[cft] impact fx', e); } }
  }
  F.atImpact = fn => atImpact(fn);
  // what the old shields and guarding weapons give now: a longer moment in which a dodge counts as perfect (seconds)
  F.dodgeBonus = () => clamp(((G.rpg ? G.rpg.bonus('block') : 0) + (weapon().block || 0)) * 0.6, 0, 0.3);
  F.goldAt = () => (G.wild ? G.wild.dodgeWindow() : D.TUNE.wild.dodgeWindow);   // the ring flashes white this long before the strike: dodge now
  // yaw (a left click, 2026-12-18, the user: "face where I clicked, first face then do the action"): turn that way first,
  // so the aim assist below picks a figment in front of where you clicked, and hold that facing through the swing
  F.attack = function (yaw) {
    if (!alive || quiet()) return false;
    if (cool > 0) { if (cool < BUFFER && onFoot()) buffered = { yaw, t: G.rt.t }; return false; }   // a press a touch early waits its turn
    buffered = null;
    if (!onFoot()) { U.toast('Hop off your ride to bonk things (V), or just drive into them.'); cool = 0.6; return false; }
    if (yaw != null && W.faceFor) W.faceFor(yaw);
    const w = G.rpg ? G.rpg.modWeapon(weapon()) : weapon(), p = P();
    // aim assist: turn to the nearest figment in front of you (or right next to you), with a little lunge. Never when
    // one is already in reach and in front: that's the one you meant.
    let aim = null, ad = w.reach + 2.6;
    // flying figments hover low enough to bonk now (2026-12-18, the user: "birds that fly ... even if the hand weapon hits
    // them, they are still alive"): only one far overhead is out of reach
    const high = m => m.obj.position.y - p.y > (m.def.fly ? 4.8 : 2.6);
    const lined = F.monsters.some(m => { if (m.dead || high(m)) return false; const f0 = facing(), dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); return d < w.reach + m.r && (d < 0.8 || (dx * f0.x + dz * f0.z) / d > 0.5); });
    if (!lined) { const f0 = facing(); for (const m of F.monsters) { if (m.dead || high(m)) continue; const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) - m.r; if (d < ad && (d < w.reach * 0.6 || (dx * f0.x + dz * f0.z) / (d + m.r + 1e-6) > -0.2)) { ad = d; aim = m; } } }
    if (aim) { W.player.face = Math.atan2(-(aim.x - p.x), -(aim.z - p.z)); if (yaw != null && W.faceFor) W.faceFor(W.player.face); if (ad > w.reach * 0.8 && ad < w.reach + 2.6) { const L = Math.max(0, ad - w.reach * 0.7), f1 = facing(); p.x += f1.x * Math.min(L, 1.8); p.z += f1.z * Math.min(L, 1.8); W.collide(p, 0.4); } }
    // no figment about: a piñata close by gets the same help (toxic round 3: 15 clicks past one)
    if (!lined && !aim && !w.ranged && G.chaos) { const q = G.chaos.pinataAim(p, facing()); if (q) { const d = Math.hypot(q.x - p.x, q.z - p.z); W.player.face = Math.atan2(-(q.x - p.x), -(q.z - p.z)); if (yaw != null && W.faceFor) W.faceFor(W.player.face); const L = Math.min(1.8, d - 1), f1 = facing(); if (L > 0) { p.x += f1.x * L; p.z += f1.z * L; W.collide(p, 0.4); } } }
    const f = facing();
    w.dmg *= D.calc.dmgMul(G.level());  // you grow stronger with every level (monsters do too): D.TUNE.player.dmgPerLevel
    if (G.hero) w.dmg *= G.hero.dmgMul();  // main character mode
    if (G.story) w.dmg *= G.story.dmgMul();
    if (G.super) G.super.hit(w);   // an open odd can: Big Feelings, a hit from nowhere (cft-super.js)
    // ranged weapons need ammo (cft-camp.js): crates around town, figment drops, secrets
    if ((w.ranged === 'proj' || w.ranged === 'shot') && G.camp && !G.camp.useAmmo(w)) { cool = 0.45; return false; }
    if (w.ranged === 'proj' && G.chaos) { cool = w.rate || 0.5; return G.chaos.fire(w); }  // real projectiles (cft-chaos.js)
    if (chargeGo && !w.ranged) { const Q = D.TUNE.talents.charge; Object.assign(w, { dmg: w.dmg * Q.dmg, stun: (w.stun || 0) + Q.stun, knock: (w.knock || 3) * 1.8, reach: w.reach + Q.reach, arc: Math.max(w.arc || 160, 200), hits: 6, charged: true, word: 'KABONK!' }); }
    // the villains' things: a beige sheet, a cutout, a lamp, an Adjuster, yourself (cft-story.js)
    if (!w.ranged && G.payback && G.payback.meleeHit(p, f, w)) { cool = 0.34; W.swing(w.reach + REACH_BODY, w.arc, { col: F.swingCol(w) }); G.sfx.swing(); return true; }   // Percy, Gnorbert, his fairies (cft-payback.js)
    if (!w.ranged && !lined && G.story && G.story.meleeHit(p, f, w)) { cool = 0.36; W.swing(w.reach + REACH_BODY, w.arc, { col: F.swingCol(w) }); G.sfx.swing(); return true; }
    // a MEGA figment's weak spot (or its huge body) in reach (cft-camp.js)
    if (!w.ranged && G.camp && G.camp.meleeHit(p, f, w, lined)) { cool = 0.42; W.swing(w.reach + REACH_BODY, w.arc, { col: F.swingCol(w) }); G.sfx.swing(); return true; }
    const flurry = !w.ranged && G.wild && G.wild.flurryOn();   // after a perfect dodge: rapid, harder hits
    if (flurry) { w.flurry = true; w.dmg *= 1.6; w.word = pick(['FLURRY!', 'HIYAA!', 'ORA!', 'BOP BOP BOP!']); w.reach += 1.2; G.wild.flurryHit(); }
    cool = (w.ranged === 'shot' ? 0.32 : (w.cd || 0.42)) * (flurry ? 0.12 : 1);
    const arc = w.arc || (w.ranged === 'cone' ? 66 : 160), arcDot = Math.cos(arc / 2 * Math.PI / 180), spin = arc >= 300, countered0 = F.counter > G.rt.t;
    if (w.ranged) W.shootPose(w.mesh, 0.5); else W.swing(w.reach + REACH_BODY, arc, Object.assign({ fast: flurry, col: countered0 || w.charged ? 0xffd23f : F.swingCol(w) }, w.charged ? { dodge: true } : null));   // charged: the uppercut
    if (w.charged && W.strike) { meleeNow = true; atImpact(() => { W.strike.slam(p.x + f.x * 1.6, p.z + f.z * 1.6, 2.4, 0xffd23f); }); meleeNow = false; }   // it cracks the ground, hit or miss
    G.sfx.swing();
    let hits = 0;
    if (w.ranged === 'shot') {
      const sp = W.emojiSprite(w.puff || '🫧', 0.7);
      sp.position.set(p.x + f.x * 0.8, p.y + W.charH(1.3), p.z + f.z * 0.8);
      W.scene.add(sp);
      F.shots.push({ sp, x: sp.position.x, z: sp.position.z, vx: f.x * 26, vz: f.z * 26, left: w.reach, w });
      return true;
    }
    const cone = w.ranged === 'cone';
    const countered = F.counter > G.rt.t;
    // one award per bonk: a hit that brings a combo word doesn't shout OPENING! or CRIT! as well
    const nth = G.rt.t - lastHitT < CB.comboT ? F.combo + 1 : 1, quietly = !!D.HYPE && D.HYPE.combo.some(k => k[0] === nth);
    meleeNow = !cone;
    try {
      for (const m of F.monsters) {
        const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz);
        if (d > w.reach + m.r || (d > 0.8 && (dx * f.x + dz * f.z) / d < (cone ? 0.55 : arcDot)) || (!cone && high(m))) continue;
        const hw = Object.assign({}, w); if (quietly) hw.quiet = true;
        if (countered) { hw.dmg *= CB.counter; hw.word = 'COUNTER!'; hw.stun = (hw.stun || 0) + 1; }
        else if (m.recover > 0 && !m.hitYou) { hw.dmg *= CB.opening; hw.word = 'OPENING!'; }   // never right after it hit you
        hw.dmg *= 1 + CB.comboStep * Math.min(10, F.combo);
        hitMonster(m, hw, f); hits++;
        if (!cone && !spin && hits >= (w.hits || 3)) break;
      }
    } finally { meleeNow = false; }
    if (hits) {
      if (countered) F.counter = 0;
      F.combo = G.rt.t - lastHitT < CB.comboT ? F.combo + 1 : 1; lastHitT = G.rt.t;
      if (F.combo >= 3) hype('combo', { n: F.combo });
    }
    for (const c of F.chasers) {
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      if (d > w.reach + 0.4 || (d > 0.8 && (dx * f.x + dz * f.z) / d < arcDot)) continue;
      c.stun = 1.6 + (w.stun || 0) * 0.4; hits++;
      W.pop(c.x, c.obj.position.y + 2.5, c.z, w.word, '#ffc21f');
      sayAt(c.obj, pick(['Oof!', 'My dignity!', 'Hey!!', 'Not the apron!']), 1.6);
      G.sfx.bonk();
    }
    if (cone) { W.burst(p.x + f.x * 2, p.y + 1.2, p.z + f.z * 2, w.puff || '💨', 7, { spread: 5, up: 1.5, size: 0.5, life: 0.7 }); for (const k of F.peels) if (dist2(k, p) < 7) { k.x += f.x * 5; k.z += f.z * 5; place(k.obj, k.x, k.z); } }
    if (hits) {
      if (cone) W.shake(0.22); else { meleeNow = true; atImpact(() => W.shake(0.22)); meleeNow = false; }
      if (Math.random() < 0.2) { const by = W.nearestPed(p.x, p.z, 10); if (by) { W.holdPed(by, 2, null); sayAt(by.obj, pick(D.STATIC_LINES), 2.2); } }  // they can't see what you're fighting
      return true;
    }
    // nothing monstrous in reach: a piñata, a beach ball, a tube man (cft-chaos.js), street furniture to smash, a passer-by, or a parked car
    if (G.chaos && G.chaos.meleeHit(p, f, w)) return true;
    const thing = W.propNear && W.propNear(p.x + f.x * 1.3, p.z + f.z * 1.3, w.reach * 0.7 + 0.4);
    if (thing) { smashProp(thing, w.dmg * D.TUNE.smash.weaponMul, f, false); return true; }
    const ped = W.nearestPed(p.x + f.x * 1.2, p.z + f.z * 1.2, 1.9);
    if (ped && !cone) { bonkPed(ped, w); return true; }
    if (!cone && !W.carAt(p.x + f.x * 1.4, p.z + f.z * 1.4, 0.3, p.y) && G.wreck && G.wreck.bonk(p, f, w)) return true;   // a wall: it cracks (cft-wreck.js)
    const car = W.carAt(p.x + f.x * 1.4, p.z + f.z * 1.4, 0.3, p.y);
    if (car) {
      W.pop(car.x, W.groundAt(car.x, car.z) + 2.6, car.z, 'WEE-OO! WEE-OO!', '#ff5c8a'); G.sfx.alarm(); api.bump('alarms'); W.shake(0.1);
      if (car.prop) smashProp(car.prop, w.dmg * 1.6, f, false);
    }
    return true;
  };
  // Charged Punch (a Brawler talent): the bonk button held; let go once it sparkles (cft-ui.js: F, the left click, the 🖐️ button)
  let holdAt = 0, holdFx = 0, chargeGo = false;
  F.hold = function (on) {
    if (on) { holdAt = G.rpg && G.rpg.has('charge') && onFoot() && !quiet() ? G.rt.t : 0; holdFx = 0; return; }
    const full = holdAt && G.rt.t - holdAt >= D.TUNE.talents.charge.secs; holdAt = 0;
    if (!full || quiet()) return;
    chargeGo = true; cool = 0; try { F.attack(W.isLocked && W.isLocked() ? W.cam.yaw : null); } finally { chargeGo = false; }
  };
  F.charging = () => holdAt ? Math.min(1, (G.rt.t - holdAt) / D.TUNE.talents.charge.secs) : 0;
  function holdTick() {
    if (!holdAt) return;
    if (G.rt.t - holdAt > 8) { holdAt = 0; return; }   // let go outside the window
    if (!onFoot() || F.dying || weapon().ranged) { holdAt = 0; return; }
    const k = F.charging(), p = P(); if (k < 0.35 || G.rt.t < holdFx) return;
    holdFx = G.rt.t + (k < 1 ? 0.14 : 0.3);
    if (k >= 1 && holdFx < 1e9 && !F.chargeSaid) { F.chargeSaid = 1; W.pop(p.x, p.y + 2.5, p.z, 'LET GO!', '#ffd23f', 0.9); G.sfx.tick(); }
    if (k < 1) F.chargeSaid = 0;
    W.burst(p.x, p.y + 1.3, p.z, k < 1 ? '✨' : '💥', k < 1 ? 1 : 2, { spread: 1, up: 0.8, size: 0.3 + k * 0.2, life: 0.35 });
  }
  // the same thing again within a minute is worth less (D.TUNE.pay): 1 for the first, x stale for each one after it. For money and XP
  // only: smashing here (kind = the thing), car stunts (cft-stunt.js), houses and their chains (cft-wreck.js)
  const done = {};
  F.worth = function (kind) {
    const PAY = D.TUNE.pay, t = G.rt.t, l = done[kind] = (done[kind] || []).filter(q => t - q < PAY.secs && q <= t);
    const k = Math.max(PAY.staleMin, Math.pow(PAY.stale, l.length)); l.push(t);
    return k;
  };
  // Smashing street furniture, trees and parked cars: it stays broken until the next visit (cft-world.js W.hitProp)
  function smashProp(e, dmg, f, byCar) {
    if (!by && G.grudge && G.grudge.refill(e)) return 'hit';   // Vendetta's present: a kick fills you up and it stands
    if (!by && G.super && G.super.is('strong') && G.super.on.r >= 2) dmg = 99;   // the can of Big Feelings: one bonk is enough
    const r = W.hitProp(e, dmg, f);
    if (!r) return null;
    // only what YOU hit jolts the view and goes bonk (2026-12-28, the user: "an occasional earthquake style jiggle ... just walking
    // through the city ... like the hit on an enemy sound"): a fire three streets away used to do both, every time it singed a bench
    if (!by) { G.sfx.bonk(); W.shake(r === 'hit' ? 0.12 : r === 'wreck' ? 0.55 : 0.3); }
    if (r === 'hit') { if (!by) W.pop(e.x, W.groundAt(e.x, e.z) + 2, e.z, pick(['CLANG!', 'THUNK!', 'DENT!', 'BONG!']), '#ffffff', 0.7); return r; }
    if (!F.mine()) { G.dirty(); return r; }   // a fire or a storm broke it: no words, coins or counters
    const y = W.groundAt(e.x, e.z);
    api.bump('smash'); if (byCar) api.bump('carsmash');
    if (r === 'wreck') api.bump('wrecks');
    W.pop(e.x, y + 2.4, e.z, r === 'wreck' ? 'KABOOM!' : pick(D.HYPE ? D.HYPE.smash : ['SMASH!']), r === 'wreck' ? '#ff8a3d' : '#ffc21f', r === 'wreck' ? 1.4 : 1.0);
    // a little something falls out: coins from bins and mailboxes, more from cars
    const k = F.worth(r === 'wreck' ? 'wreck' : e.k), all = r === 'wreck' ? 4 : e.k === 'couch' || e.k === 'vend' ? 3 : e.k === 'bin' || e.k === 'box' ? (Math.random() < 0.5 ? 2 : 0) : Math.random() < 0.3 ? 1 : 0;
    let coins = 0; for (let i = 0; i < all; i++) if (Math.random() < k) coins++; if (G.rubble) coins *= G.rubble.coins();   // the Editor in Grief's present (cft-rubble.js)
    if (k < 0.2 && !save().counters.smashtip) { save().counters.smashtip = 1; U.tip('🪙 The same thing smashed again and again pays less and less for a minute. Smash something else, or do a mission: those pay best.', () => { delete save().counters.smashtip; }); }
    for (let i = 0; i < coins; i++) { const a = Math.random() * 6.28; G.spawnLoot('coin', e.x + Math.cos(a) * 1.6, e.z + Math.sin(a) * 1.6, { from: e }); }
    if (r === 'wreck') { if (k > 0.1) G.addXp(6 * k, 'explore'); const by = W.nearestPed(e.x, e.z, 25); if (by) { W.holdPed(by, 2.2, 'air'); sayAt(by.obj, pick(['WHOA!', 'That was AWESOME!', 'Do it again!', 'Insurance will cover it!']), 2.2); } }
    hype('smash', { kind: e.k, wreck: r === 'wreck', car: byCar, worth: k });
    G.dirty();
    return r;
  }
  F.smashProp = smashProp;
  F.shoo = m => removeMonster(m, true);
  F.coolTick = dt => { cool -= dt; };   // time stands still, your hands don't (cft-focus.js)
  F.removeMonster = (m, poof) => removeMonster(m, poof);
  F.hitMonster = (m, w, f) => hitMonster(m, w, f || { x: 0, z: 1 });  // outposts + tests
  F.weakMul = (m, type) => { const wk = (m.def && m.def.weak) || (D.MONSTERS[m.kind] || {}).weak; const v = wk && wk[type]; return typeof v === 'number' && v > 0 ? v : 1; };
  const wants = m => { const wk = (m.def && m.def.weak) || (D.MONSTERS[m.kind] || {}).weak || {}, t = D.DMG_TYPES.filter(q => wk[q[0]] > 1).sort((a, b) => wk[b[0]] - wk[a[0]])[0]; return t ? ' · try ' + t[1] : ''; };   // what would work (Kyle, 2027-01-01: "with no hint")
  function bonkPed(ped, w) {
    if (ped.bonked && G.rt.t - ped.bonked < 4) return;
    ped.bonked = G.rt.t;
    api.bump('pedbonks');
    const o = ped.obj.position;
    W.pop(o.x, o.y + 2.6, o.z, w.word, '#ffc21f');
    G.sfx.bonk();
    if (w.mesh === 'pillow') { W.burst(o.x, o.y + 1.5, o.z, '🪶', 8, { spread: 3, up: 3 }); W.holdPed(ped, 1.8, 'dance'); sayAt(ped.obj, pick(D.PILLOW_FIGHT), 2); G.addHappy(1); return; }
    W.holdPed(ped, 1.4, 'air');
    sayAt(ped.obj, pick(D.BONKED), 2.2);
    G.addHappy(-1);
  }
  function updateShots(dt) {
    for (let i = F.shots.length - 1; i >= 0; i--) {
      const s = F.shots[i], stepLen = Math.hypot(s.vx, s.vy || 0, s.vz) * dt;
      s.x += s.vx * dt; s.z += s.vz * dt; s.y += (s.vy || 0) * dt; s.left -= stepLen;
      s.sp.position.set(s.x, s.y + Math.sin(G.rt.t * 20) * 0.05, s.z);
      const g = W.groundAt(s.x, s.z), hb = W.heightAt(s.x, s.z);
      let hit = (hb > 2 && s.y < g + hb) || s.y < g + 0.1;   // a wall at the bubble's height, or the ground
      for (const m of F.monsters) {
        if (hit || Math.hypot(m.x - s.x, m.z - s.z) >= m.r + 0.7) continue;
        const mh = (m.obj.userData.h || 1) * (m.obj.userData.size || 1), my = m.obj.position.y + mh * 0.55;
        if (Math.abs(my - s.y) > mh * 0.6 + 0.7) continue;   // flew over or under it
        const sp2 = Math.hypot(s.vx, s.vz) || 1;
        hitMonster(m, s.w, { x: s.vx / sp2, z: s.vz / sp2 }); hit = true;
      }
      if (hit || s.left <= 0) { W.burst(s.x, s.sp.position.y, s.z, s.w.puff || '🫧', 4, { spread: 1.5, up: 1, size: 0.4, life: 0.5 }); W.scene.remove(s.sp); s.sp.material.dispose(); F.shots.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------ monsters
  // Local names: the same monster is called something else in every city.
  function cityOf() {
    const h = save().home || {};
    return D.CITIES.find(c => h.lat >= c.lat[0] && h.lat <= c.lat[1] && h.lon >= c.lon[0] && h.lon <= c.lon[1]) || null;
  }
  F.localName = function (kind) {
    const c = cityOf(), h = save().home || {};
    if (c && D.CITY_MONSTERS[c.id] && D.CITY_MONSTERS[c.id][kind]) return D.CITY_MONSTERS[c.id][kind];
    const list = D.MONSTER_LOCAL[kind] || [(D.MONSTERS[kind] || {}).n || kind];
    const key = Math.round((h.lat || 0) * 2) * 1000 + Math.round((h.lon || 0) * 2) + kind.length * 7 + kind.charCodeAt(0);
    return list[Math.abs(key) % list.length];
  };
  F.cityName = () => { const c = cityOf(), h = save().home || {}; return c ? c.n : (h.short || h.label || 'the city').split(',').pop().trim(); };
  // A monster's level: yours near home, higher the further you roam (up to yours + 4). Diablo's areas, on your real streets.
  function monsterLevel(x, z) { const home = G.homeSpot(), L = G.level(); return Math.max(1, Math.min(L + 4, L - 1 + Math.floor(Math.hypot(x - home.x, z - home.z) / TM.levelEvery))); }
  F.monsterLevel = monsterLevel;
  // City figments keep up with you (2026-11-19, the user: "remove the level cap and make the city enemies scale with you so
  // they are actually a challenge to kill"). Health follows your damage (your level growth x a share of your weapon and
  // damage bonuses: gear still helps, it just doesn't trivialise them) and their hits follow your health and armour, so the
  // number of hits to win or lose stays about the same at every level. Further from home = stronger (monsterLevel).
  F.gear = () => { const w = weapon(); return clamp((w.dmg + (w.add || 0)) * (1 + (G.rpg ? G.rpg.bonus('dmg') : 0)) / (D.SLAP.dmg + (D.SLAP.add || 0)), 1, 1e4); };   // your weapon x bare hands; D.calc.scale caps it (TUNE.monsters.gearMax)
  F.scaleFor = function (lvl) {
    const L = G.level(), gear = F.gear();
    return D.calc.scale(L, lvl || L, gear, F.maxHp(), F.armor());   // the formula lives in cft-content.js (the Balance wiki shows it)
  };
  // who can turn up now: by night / day, your level (def.lvl), and only once its model is in (the big ones load when you get
  // near their level, so they never pop in as a stand-in or cost a new player a download)
  F.canSpawn = function (k, night, stranger) {   // stranger: also one you haven't been introduced to (cft-foes.js)
    const b = D.MONSTERS[k], L = G.level();
    if (!b || !(b.w > 0) || (b.night && !night)) return false;
    if (b.lvl && L + 1 >= b.lvl && W.needMonster) W.needMonster(k);
    if (!stranger && G.foes && !G.foes.met(k)) return false;
    return (!b.lvl || L >= b.lvl) && (!W.monsterReady || W.monsterReady(k));
  };
  function spawnMonster(kind, x, z, o) {
    if (W.needMonster) W.needMonster(kind);
    const base = D.MONSTERS[kind];
    if (!base) return null;
    o = o || {};
    const dr = G.foes ? G.foes.dress(o.def || Object.assign({}, base, { n: F.localName(kind) }), o) : { def: o.def || Object.assign({}, base, { n: F.localName(kind) }), hp: 1, atk: 1, xp: 1, size: 1 };   // its colour and size
    const def = dr.def;
    const lvl = o.lvl || monsterLevel(x, z) + (o.champ ? 1 : 0);
    const size = (o.size || def.size || 1) * dr.size * (o.champ ? TM.champSize : 1) * (W.CHAR_K || 1);   // figments are characters too: drawn at CHAR_K (2026-11-28)
    if (!def.fly && W.roofAt(x, z) != null) { const q = freeNear(x, z, 0.6); if (q) { x = q.x; z = q.z; } }   // never inside a building (2026-12-26)
    const obj = W.monster(kind);
    obj.userData.size = size; obj.scale.setScalar(size);
    const sc = F.scaleFor(lvl);
    const hp = (o.hp || def.hp) * sc.hp * dr.hp * (o.champ ? TM.champHp : 1);
    const atk = (def.atk || 6) * sc.atk * dr.atk * (o.champ ? TM.champAtk : 1) * (o.atkMul || 1);
    const m = Object.assign({ kind, obj, x, z, carry: 0, state: 'idle', t: 0, stun: 0, kx: 0, kz: 0, grab: 0, wanderA: Math.random() * 6.28,
      r: (def.r || (kind === 'blob' ? 1.6 : kind === 'brute' || kind === 'worm' ? 0.85 : 0.6)) * size, born: G.rt.t, say: 2 + Math.random() * 6 }, o,
      { def, hp, mhp: hp, atk, atkK: sc.atk * dr.atk, lvl, xpv: D.calc.xpFor(def, lvl, o.champ) * dr.xp });
    place(obj, x, z, Math.random() * 6.28);
    W.scene.add(obj);
    // the name plate (name, level, health bar) floats over its head; champions, guardians, rares, captains and King Blob get its colour
    if (def.ranged && !o.aggro) m.aggro = def.ranged.r + 4;   // shooters notice you from further away
    m.plate = W.foePlate(); placePlate(m); obj.add(m.plate); plateTick(m, 0);
    foeGlow(m);
    if (G.foes) G.foes.onSpawn(m);
    F.monsters.push(m);
    W.burst(x, obj.position.y + 0.8, z, '💨', 4, { spread: 1.5, up: 1.5, size: 0.5, life: 0.5 });
    return m;
  }
  F.spawnMonster = spawnMonster;
  F.streetSpot = (x, z, a, b) => streetSpot(x, z, a, b);
  const rankOf = m => m.guard ? 'guard' : m.def.boss ? 'boss' : m.def.rare ? 'rare' : m.captain ? 'captain' : m.champ ? 'champ' : '';
  function placePlate(m) {
    const sz = m.obj.userData.size || 1, h = (m.obj.userData.h || 1.4) * sz;
    m.plate.position.y = (h + 0.55) / sz;
    m.plate.scale.set(m.plate.userData.h * 400 / 116 / sz, m.plate.userData.h / sz, 1);   // its size on screen: the shared label rule (cft-world labelIn)
  }
  function plateTick(m, dt) {
    if (!m.plate) return;
    m.plate.userData.plate.set({ name: (m.def.e ? m.def.e + ' ' : '') + m.def.n, lvl: m.lvl || 1, pct: Math.max(0, m.hp / (m.mhp || m.hp || 1)), rank: rankOf(m) }, dt);
  }
  F.plateTick = plateTick;
  function removeMonster(m, poof, onImpact) {
    if (m.plate) { if (m.plate.parent) m.plate.parent.remove(m.plate); m.plate.userData.plate.dispose(); m.plate = null; }
    removeTele(m); if (G.moves) G.moves.cancel(m);
    shutLook(m);
    const i = F.monsters.indexOf(m);
    if (i >= 0) F.monsters.splice(i, 1);
    // a beaten figment stays on screen until the blow lands (onImpact: the contact frame), then pops
    const gone = () => { if (poof) W.burst(m.x, m.obj.position.y + 0.8, m.z, '💨', 5, { spread: 2, up: 2, size: 0.6 }); W.removeObj(m.obj); };
    if (onImpact) atImpact(gone); else gone();
  }
  const isNight = () => { const h = save().clock; return h >= 21.5 || h < 5; };
  const AWARD = /CRIT|COUNTER|OPENING|FLURRY/;   // words that praise a hit, not just its sound
  function hitMonster(m, w, f) {
    if (m.dead || m.hidden) return;   // hidden: under the street (cft-moves burrow)
    // weaknesses (D.MONSTERS[kind].weak, 2026-11-21): bonk / shot / water / volt / fire / stomp
    let wk = F.weakMul(m, w.type || (w.ranged === 'proj' || w.ranged === 'shot' ? 'shot' : 'bonk'));
    if (wk < 1 && G.level() < D.TUNE.resistFrom) wk = 1;   // nothing resists a beginner: the first weapons are not your choice
    if (wk !== 1) { w = Object.assign({}, w, { dmg: w.dmg * wk }); if (wk <= 0.85) W.pop(m.x - 0.6, m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) + 1.9, m.z, 'RESISTS' + wants(m), '#b0a9c8', 0.6); }
    // on its guard or wide open (F.crack). The dream lets you mash; whatever the world does to them (fires, falling houses) ignores it
    const open = F.isOpen(m), guarded = !open && F.mine() && !m.introFoe && w.move !== 'car' && !(G.camp && G.camp.inIntro && G.camp.inIntro());
    if (m.held > G.rt.t && !w.auto && F.mine()) m.back = G.rt.t + D.FAMILY.back;   // you hit it: it remembers who it came for
    if (open) w = Object.assign({}, w, { dmg: w.dmg * CB.open });
    else if (guarded) {
      w = Object.assign({}, w, { dmg: w.dmg * F.toughOf() }); m.tonk = (m.tonk || 0) + 1;
      if (m.tonk >= 3 && !fun().guardTip) { fun().guardTip = 1; U.tip('🧱 It is on its guard: your hits hardly count. Let it attack, step out of the way (A or D + Space) and it is wide open.', () => { delete fun().guardTip; }); }
    }
    const heard = (!by && !w.auto) || Math.hypot(m.x - P().x, m.z - P().z) < D.TUNE.combat.heard;   // a fire, a pet or a gadget far away: no bonk in your ear, no freeze
    m.unheard = !heard;
    const melee = meleeNow, sw = melee && W.swingInfo ? W.swingInfo() : null, fin = !!(sw && sw.fin);
    const stun0 = m.stun, poise = G.moves && G.moves.poise(m, w, fin);
    if (F.mine()) for (const o of F.monsters) if (o === m || (!o.guard && (o.kind === m.kind || (o.champ && m.champ)) && Math.hypot(o.x - m.x, o.z - m.z) < 20)) o.mad = G.rt.t + TM.grudge;   // you started it: it and its pack come for you, on your doorstep too
    if (m.introFoe && !F.mine() && F.active() && m.hp - w.dmg <= 0) w = Object.assign({}, w, { dmg: Math.max(0, m.hp * 0.9) });   // the dream's fires and storms soften them up; the last bonk is left for you
    if (G.grudge && F.mine() && !w.auto) G.grudge.chain(m, w);   // Sir Watts-a-Lot's present, at night
    if (G.taxman && F.mine() && !w.auto) G.taxman.stamp(m, w);   // the tax man's stamp
    m.hp -= w.dmg; m.stun = Math.max(m.stun, 0.5 + (w.stun || 0) * (m.guard ? 0.25 : 1));
    if (G.rubble && F.mine() && !w.auto && m.hp > 0) G.rubble.onHit(m, w);   // the Chairman, Judge Bench, the Deep Friar
    if (m.dead) return;
    if (poise) m.stun = stun0;   // a big one in the middle of its attack shrugs it off
    if (F.mine()) { F.lastFoe = m; foeT = 0; m.youT = G.rt.t; if (G.chaos) G.chaos.hit(w, { melee, sw, weak: wk >= 1.2 }); }   // m.youT: you hit it; if something else finishes it soon, it's still yours
    const kk = poise ? 0 : (w.knock || 3) * 2.2 * (m.tint && G.foes ? G.foes.TINT[m.tint].knock || 1 : 1), kx = f.x * kk, kz = f.z * kk, killed = m.hp <= 0, dmg = w.dmg, crit = /CRIT|COUNTER/.test(w.word || '');
    // one award text for one bonk (2026-12-26): the last hit and a combo hit get theirs across the screen (cft-hero.js), so here just BONK!
    const award = AWARD.test(w.word || ''), plain = killed || w.quiet, word = award && plain ? 'BONK!' : w.word;
    if (wk >= 1.2 && !award && !plain) W.pop(m.x - 0.6, m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) + 1.9, m.z, 'WEAK!', '#ff5c8a', 0.75);
    const y = m.obj.position.y + m.obj.userData.h * (m.obj.userData.size || 1);
    atImpact(() => {   // on the contact frame (melee) or right now (everything else)
      m.kx = kx; m.kz = kz;
      m.obj.userData.hurt = 0.3;
      if (W.hitFlash) W.hitFlash(m.obj, 1, f);
      const yy = m.obj.position.y + m.obj.userData.h * (m.obj.userData.size || 1);
      const ix = m.x - f.x * m.r * 0.6, iy = m.obj.position.y + (yy - m.obj.position.y) * 0.55, iz = m.z - f.z * m.r * 0.6;
      if (melee && W.strike) { W.strike.hit(ix, iy, iz, { r: m.r, dir: f, crit, fin, kill: killed, col: sw ? sw.col : 0xffc21f }); W.launchFoe(m.obj, fin && !poise); }
      else if (W.impactFx) W.impactFx(ix, iy, iz, m.r, crit ? 0xffd23f : 0xffffff);
      W.pop(m.x, yy + 0.6, m.z, word, killed ? '#ff5c8a' : guarded ? '#cfc9de' : '#ffc21f');
      W.pop(m.x + 0.7, yy + 1.35, m.z, String(Math.max(1, Math.round(dmg * 10))), crit || open ? '#ffc21f' : guarded ? '#cfc9de' : '#ffffff', open ? 0.95 : guarded ? 0.55 : 0.7);  // damage numbers (x10)
      if (w.puff) W.burst(m.x, yy, m.z, w.puff, 5, { spread: 2.5, up: 2.5, size: 0.4 });
      if (heard) G.sfx.bonk();
      if (melee && !killed) G.rt.hitstop = Math.max(G.rt.hitstop || 0, fin ? 0.1 : crit ? 0.08 : 0.045 * (sw ? sw.heavy : 1));   // a beat of hit-stop on every bonk (kills get theirs from cft-chaos)
    });
    if (fin && F.mine() && G.rpg) G.rpg.onFinisher(m);   // talents: Piñata Punch, Swoon Punch
    if (m.hp > 0) return;
    // popped: coins fly out (plus whatever it stole from you)
    m.dead = true;
    if (F.mine() || (!F.dying && G.rt.t - (m.youT == null ? -1e9 : m.youT) < CR.secs)) F.by(null, () => beaten(m, y)); else lost(m);
  }
  // it went down without you (fire, lightning, a MEGA's foot): it pops and leaves nothing. What it stole from you comes back,
  // and an outpost or a station still counts it (or it could never be finished).
  function lost(m) {
    if (m.carry > 0) { save().money += m.carry; U.feed('💰', 'Got your ' + fmt$(m.carry) + ' back'); U.hud.bump('money'); }
    if (m.guard) freeStation(m);
    if (F.lastFoe === m) F.lastFoe = null;
    if (m.outpost && G.hero) G.hero.outpostKill(m);
    removeMonster(m, true);
    G.dirty();
  }
  function beaten(m, y) {
    const def = m.def;
    api.bump('bonks'); api.bump('bonk_' + m.kind); if (m.introFoe && G.camp) G.camp.duckDown();
    const n = Math.round(rnd(def.coins[0], def.coins[1]) / 2 * (m.champ ? 1.6 : 1) * (m.guard ? 1.8 : 1));
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1.2 + Math.random() * 2.4; let cx = m.x + Math.cos(a) * r, cz = m.z + Math.sin(a) * r; if (W.heightAt(cx, cz)) { cx = m.x; cz = m.z; } G.spawnLoot(def.cash && i === 0 ? 'cash' : 'coin', cx, cz, { from: m }); }
    if (m.carry > 0) { save().money += m.carry; U.feed('💰', 'Got your ' + fmt$(m.carry) + ' back'); U.hud.bump('money'); }
    const xpGot = G.addXp(m.xpv || def.xp, 'monster');
    G.addStat('cred', def.boss || m.guard ? 0.5 : 0.05, true);
    U.feed(def.e, 'Bonked: ' + def.n + ' (level ' + (m.lvl || 1) + ') · +' + xpGot + ' XP');
    if (m.champ) api.bump('champions');
    if (m.guard) freeStation(m);
    if (F.lastFoe === m) F.lastFoe = null;
    atImpact(() => {
      W.burst(m.x, y, m.z, '⭐', def.boss ? 16 : 7, { spread: 4, up: 5 });
      W.burst(m.x, y, m.z, '🪙', def.boss ? 12 : 4, { spread: 3, up: 6, size: 0.45 });
      W.shakeAt(m.x, m.z, def.boss ? 0.6 : 0.3, 20);
    });
    if (def.gem) G.spawnLoot('gem', m.x, m.z);
    if (def.boss) { api.bump('boss'); G.sfx.done(); U.banner('👑 King Blob is no more!', 'The night belongs to you. He left a gem behind.', 'done'); G.log('Dethroned King Blob', '👑'); U.confetti(); }
    else if (Math.random() < 0.06) G.addSticker();
    feat('bonker');
    if (m.kind === 'goose') feat('goosed');
    const total = save().counters.bonks || 0, title = D.MONSTER_TITLES.find(t => t[0] === total);
    if (title && total > 1) U.banner('👾 ' + title[1], total + ' monsters bonked.', 'level');
    if (G.foes) G.foes.onKill(m);
    if (G.rpg) G.rpg.onKill(m);  // loot
    if (G.build) G.build.onKill(m);   // goo for building
    hype('kill', { m, open: F.isOpen(m) });
    if (m.outpost && G.hero) G.hero.outpostKill(m);
    removeMonster(m, true, true);
    G.dirty();
  }
  // ---- an eerie light under every figment (2026-12-18, the user: "a light under them, so it reflects on them and makes
  // them look scarier"). Every figment gets a glowing pool on the ground (cheap, one shared material); the nearest ones get
  // a real red light from below that lights their body (a fixed pool of lights, made at the start, so the shaders never
  // rebuild). Low quality: one light.
  const FOE_GLOW_TEX = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,70,90,0.95)'); g.addColorStop(0.45, 'rgba(255,40,70,0.45)'); g.addColorStop(1, 'rgba(255,0,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); return t;
  })();
  const FOE_GLOW_G = (W.keepGeo || (g => g))(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const FOE_GLOW_M = new THREE.MeshBasicMaterial({ map: FOE_GLOW_TEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const foeLights = [];
  for (let i = 0; i < (LOW ? 1 : 2); i++) { const L = new THREE.PointLight(0xff2a48, 0, 5.5, 1.3); W.scene.add(L); foeLights.push(L); }
  function foeGlow(m) {
    const sz = m.obj.userData.size || 1, r = Math.max(1.6, m.r * 3.2);
    const g = new THREE.Mesh(FOE_GLOW_G, FOE_GLOW_M); g.renderOrder = 3; g.frustumCulled = false;
    g.scale.set(r / sz, 1, r / sz); g.position.y = 0.06 / sz; m.obj.add(g); m.glow = g;
  }
  function foeLightTick() {
    const p = P(), near = F.monsters.filter(m => !m.dead && m.obj.visible !== false).map(m => [Math.hypot(m.x - p.x, m.z - p.z), m]).filter(a => a[0] < 45).sort((a, b) => a[0] - b[0]);
    const night = isNight(), k = night ? 1 : 0.65;
    foeLights.forEach((L, i) => {
      const e = near[i];
      if (!e) { L.intensity = 0; return; }
      const m = e[1], sz = m.obj.userData.size || 1, h = (m.obj.userData.h || 1.4) * sz, gy = W.standAt(m.x, m.z), y0 = m.obj.position.y;
      // flyers: the light hangs under their belly; walkers: low in front of their feet, so it climbs their face
      const f = m.obj.rotation.y, fx = -Math.sin(f), fz = -Math.cos(f);
      L.position.set(m.x + fx * 0.45 * sz, (m.def.fly ? y0 - 0.15 : gy + 0.18), m.z + fz * 0.45 * sz);
      const tc = G.foes && G.foes.color(m); if (tc) L.color.copy(tc); else L.color.setHex(0xff2a48);
      L.distance = Math.max(3, h * 2);
      L.intensity = (1.15 + Math.sin(G.rt.t * 5 + i) * 0.2) * k;   // lights the figment, not the house behind it (2026-12-24)
    });
    for (const m of F.monsters) if (m.glow) { m.glow.position.y = (W.standAt(m.x, m.z) - m.obj.position.y + 0.06) / (m.obj.userData.size || 1); m.glow.material.opacity = 1; }
  }
  // ------------------------------------------------------------------ out of the walls (2026-12-26: a goblin stood sealed in a shop and hit through it)
  // Every step: one that ends up inside a standing building goes back to where it was a moment ago, or out to free ground.
  function keepOut(m) {
    if (m.def.fly || m.hidden || (m.x === m.okx && m.z === m.okz) || (m.mv && (m.mv.y > 0.3 || m.mv.K.t === 'burrow'))) return;
    const rf = W.roofAt(m.x, m.z);
    if (rf == null || rf - W.standAt(m.x, m.z) < 1) { m.okx = m.x; m.okz = m.z; return; }
    const back = m.okx != null && Math.hypot(m.okx - m.x, m.okz - m.z) < 3 && W.roofAt(m.okx, m.okz) == null;
    shift(m, back ? { x: m.okx, z: m.okz } : freeNear(m.x, m.z, Math.min(1, m.r)));
  }
  // puts it somewhere else (null = nowhere to go: it leaves)
  function shift(m, q) {
    if (!q) { removeMonster(m, true); return; }
    const far = Math.hypot(q.x - m.x, q.z - m.z) > 3, puff = () => W.burst(m.x, m.obj.position.y + 0.8, m.z, '💨', 4, { spread: 1.5, up: 1.5, size: 0.5, life: 0.5 });
    if (far) { if (G.moves) G.moves.cancel(m); m.wind = 0; removeTele(m); puff(); }
    m.x = m.okx = q.x; m.z = m.okz = q.z; m.kx = m.kz = 0; m.obj.position.set(q.x, W.standAt(q.x, q.z), q.z);
    if (far) puff();
  }
  // One at a time, four times a second: a building may have appeared round it, or it slipped into a yard no street leads to (walls
  // between it and you, and between it and the nearest street). The mission arrow points at these too, so out it comes.
  let nookT = 0, nookI = 0;
  function nookTick(dt) {
    if ((nookT -= dt) > 0 || !F.monsters.length) return; nookT = 0.25;
    const m = F.monsters[nookI++ % F.monsters.length], p = P();
    if (m.dead || m.def.fly || m.hidden || m.mv || m.introFoe) return;
    const y = W.standAt(m.x, m.z), rf = W.roofAt(m.x, m.z), inside = rf != null && rf - y > 1, shut = w => walled(w.x, W.standAt(w.x, w.z), w.z, m.x, y, m.z);
    if (!inside) {
      if (Math.hypot(m.x - p.x, m.z - p.z) < 60 && !F.walled(m)) { m.nook = 0; return; }   // you can see it: you can get to it
      const w = W.nearestWalk(m.x, m.z, 45);
      if (!w || !shut(w)) { m.nook = 0; return; }
      if ((m.nook = (m.nook || 0) + 1) < 2) return;
    }
    m.nook = 0; shift(m, freeNear(m.x, m.z, Math.min(1, m.r)));
  }
  // ------------------------------------------------------------------ somebody comes to you (2026-12-26): a lesson that counts dodges or bonks
  // has a partner within seconds, and at night one figment finds you now and then
  const LESSON = ['dodges', 'teledodges', 'perfectdodges', 'bonks', 'opened'];
  let bringT = 0, visitT = 25;
  const away = m => Math.hypot(m.x - P().x, m.z - P().z);
  function roomy() {   // you are out in the street, on foot, and nothing else is going on
    const pl = W.player, p = P();
    return onFoot() && !quiet() && F.awake() && G.rt.t > wokeT + 3 && !G.rt.race && !G.rt.chase && !F.chasers.length && !pl.climb && !W.tether && Math.hypot(pl.vel.x, pl.vel.z) < 11 && p.y - W.standAt(p.x, p.z) < 2.5 && W.roofAt(p.x, p.z) == null && !(G.camp && (G.camp.inIntro() || G.camp.megaNear(70)));
  }
  function comeSpot(a, b) {   // free ground in plain sight, before you if possible, not in a lane, not beside a guardian
    const p = P(), yaw = W.cam ? W.cam.yaw : W.player.face;
    for (let i = 0; i < 44; i++) {
      const an = yaw + (Math.random() - 0.5) * (i < 16 ? 1.6 : 6.28), d = i < 32 ? rnd(a, b) : rnd(7, b + 8), x = p.x - Math.sin(an) * d, z = p.z - Math.cos(an) * d, y = W.standAt(x, z);
      if ((i < 24 && W.onStreet(x, z)) || !W.clearAt(x, z, 0.8) || Math.abs(y - p.y) > 3) continue;
      if ([...F.guards.values()].some(g => Math.hypot(g.home.x - x, g.home.z - z) < (i < 32 ? 20 : 10)) || walled(p.x, p.y, p.z, x, y, z)) continue;
      return { x, z };
    }
    return null;
  }
  function bring(secs, stay) {   // the nearest ordinary one that sees you, or a new one a few steps away; it walks right up to you
    const night = isNight(), t = G.rt.t; let m = null, bd = 22;
    for (const q of F.monsters) { const d = away(q); if (d < bd && !q.dead && !q.guard && !q.home && !q.def.boss && !q.def.fly && !q.def.ranged && !F.walled(q)) { bd = d; m = q; } }
    if (!m) {
      const sp = comeSpot(11, 15), all = Object.keys(D.MONSTERS).filter(k => F.canSpawn(k, night) && !D.MONSTERS[k].ranged && !D.MONSTERS[k].fly), pool = sp && G.foes ? G.foes.crew(all, sp.x, sp.z) : all;
      if (!sp || !pool.length) return null;
      const crowd = F.monsters.filter(q => !q.guard && !q.home && !q.event && !q.def.boss && !q.def.rare).sort((a, b) => away(b) - away(a));
      if (crowd.length >= 8 && away(crowd[0]) > 40) removeMonster(crowd[0], false);
      m = spawnMonster(pick(pool), sp.x, sp.z, stay ? {} : { nightBorn: night });
      if (!m) return null;
    }
    m.mad = Math.max(m.mad || 0, t + secs); m.called = t + secs; m.calledT = t;
    return m;
  }
  function comeTick(night, home) {   // once a second
    const t = G.rt.t;
    if (LESSON.some(k => G.wants(k)) && roomy()) {
      let here = false;
      for (const m of F.monsters) {
        const d = away(m); if (m.dead || m.guard || d > 26 || F.walled(m)) continue;
        if (m.called > t && d > 9 && t - m.calledT > 7) { const q = comeSpot(9, 13); if (q) shift(m, q); m.calledT = t; }   // stuck behind something
        if (d < 9 || m.called > t) here = true;
      }
      if (here) bringT = t + 2.5; else if (t >= bringT) bringT = t + (bring(60, true) ? 4 : 1);
    }
    if (!night) { visitT = rnd(15, 30); return; }
    if (!(G.allow('night') && (G.life ? G.life.figMul(night) : 1) > 0) || !roomy() || !(F.active() || F.handsOff() < 240) || Math.hypot(P().x - home.x, P().z - home.z) <= TM.homeSafe) return;
    if (t - lastHurt < 8 || F.monsters.some(m => !m.dead && !m.guard && away(m) < 14)) return;   // a fight: the minute starts after it
    if ((visitT -= 1) <= 0) { const v = or(TM.visit, [45, 70]); visitT = bring(40) ? rnd(v[0], v[1]) : 4; }
  }
  // A metro guardian minds its station: it joins in when you hit it or come within a few metres. For a new player always; later only
  // while you are fighting something else (then the old way: it sees you coming).
  function guardUp(m, d) {
    const t = G.rt.t, p = P();
    if (d > 45) m.up = false;
    else if (!m.up && (m.mad > t || d < or(TM.guardNear, 5) + m.r || (!F.rookie() && !F.monsters.some(o => o !== m && !o.dead && !o.guard && (o.mad > t || o.mv || o.wind > 0) && Math.hypot(o.x - p.x, o.z - p.z) < 25)))) m.up = true;
    return !!m.up;
  }
  function updateMonsters(dt) {
    foeLightTick();
    const p = P(), s = save(), night = isNight(), home = G.homeSpot();
    if (slow <= 0 && onStory() && !calm() && !(G.camp && G.camp.inIntro && G.camp.inIntro())) {   // the nightmare makes its own (ducks only)
      comeTick(night, home);
      // who is out: more at night, a couple by day (never close to home), fewer when you're happy, more when you're not
      const wild = F.monsters.filter(m => !m.event && !m.def.boss && !m.guard).length, mood = s.happy >= 75 ? 0.6 : s.happy < 30 ? 1.4 : 1;
      // the campaign switches these on one by one (G.allow): night figments, then daytime ones, then shooters and flyers
      const want = Math.round((night ? (G.allow('night') ? (LOW ? TM.nightLow : TM.night) : 0) : (G.allow('day') ? (LOW ? TM.dayLow : TM.day) : 0)) * mood * (G.story ? G.story.figMul(night) : 1) * (G.life ? G.life.figMul(night) : 1));
      // a mission that needs one: always somebody to face, near home too, so the arrow has somewhere to point
      const asked0 = ['bonks', 'dodges', 'teledodges', 'perfectdodges', 'opened', 'maincharacter'].some(G.wants), gull = G.wants('bonk_gull') && !F.monsters.some(m => m.kind === 'gull');
      const close = F.monsters.filter(m => !m.event && !m.guard && Math.hypot(m.x - p.x, m.z - p.z) < 110).length;
      if ((wild < want || gull || (asked0 && close < 2)) && !quiet()) {
        const sp = W.randomWalkSpot(p.x, p.z, 30, 85, (x, z) => Math.hypot(x - home.x, z - home.z) > (night || asked0 || gull ? 25 : 90));
        if (sp) {
          const pool = Object.keys(D.MONSTERS).filter(k => F.canSpawn(k, night) && (G.allow('shooters') || !(D.MONSTERS[k].ranged || D.MONSTERS[k].fly)));
          // the ladder, introductions and the local crew: cft-foes.js
          const plan = (!gull && G.foes && G.foes.plan(pool, night, sp.x, sp.z, G.allow('shooters'))) || { kind: gull ? 'gull' : pick(pool), n: 1, o: {} }, kind = plan.kind;
          if (plan.intro) { const m = spawnMonster(kind, sp.x, sp.z, { nightBorn: night }); if (m) G.foes.introduce(m); }
          else if (!gull && G.level() >= 2 && G.allow('day') && Math.random() < TM.champChance) { // a champion pack: three, tougher, blue name tags, better pay
            for (let i = 0; i < 3; i++) spawnMonster(kind, sp.x + rnd(-2, 2), sp.z + rnd(-2, 2), { champ: true, nightBorn: night, tint: plan.o.tint });
            U.banner('🔵 Champions nearby', 'Three ' + F.localName(kind) + 's, tougher than usual. Worth it.', 'fail');
          } else for (let i = 0; i < plan.n; i++) spawnMonster(kind, sp.x + (i ? rnd(-1.6, 1.6) : 0), sp.z + (i ? rnd(-1.6, 1.6) : 0), Object.assign({ nightBorn: night }, plan.o));
          if (s.clock >= 21 && !G.dreaming() && U.words.first('static')) { // once: what is going on, and what to do about it
            U.banner('🌙 The Static is loud tonight', 'Since you moved here, the city\'s noise sometimes takes shape: figments only you can see. Face them (F) and they fade. Sleep, friends and a good mood keep them quiet.', 'day');
          }
        }
      }
      // the boss: when Bouchard asked for him, or now and then for seasoned players
      const h = s.clock, deep = h >= 22 || h < 5, bossOut = F.monsters.some(m => m.def.boss);
      const asked = s.m['s-king-blob'] && s.m['s-king-blob'].s === 'active';
      if (deep && !bossOut && (asked ? G.rt.t - (F.bossT || -999) > 40 : (G.level() >= 6 && G.allow('rares') && Math.random() < 0.004))) {
        const sp = W.randomWalkSpot(p.x, p.z, 45, 90, (x, z) => Math.hypot(x - home.x, z - home.z) > 40);
        if (sp) { F.bossT = G.rt.t; spawnMonster('blob', sp.x, sp.z); U.banner('👑 King Blob is out!', 'Something big and purple is wobbling nearby. The minimap knows where.', 'fail'); G.sfx.fail(); }
      }
    }
    for (let i = F.monsters.length - 1; i >= 0; i--) {
      if (i >= F.monsters.length) continue;  // a strike that knocked you out cleared the street in the middle of this loop
      const m = F.monsters[i], def = m.def, d = Math.hypot(m.x - p.x, m.z - p.z);
      m.t += dt;
      // sunrise, or left far behind
      if ((!night && m.nightBorn && !m.event && !def.boss && m.t > 3) || d > 170 || (m.event && m.t > m.event) || (def.boss && !night && m.t > 20)) { removeMonster(m, d < 80); continue; }
      // round your home nobody starts a fight, unless you stay right beside one (2026-12-26: "ordinary enemies are lawn ornaments")
      m.nearT = d < (m.guard ? Math.min(TM.beside, or(TM.guardNear, 5) + m.r) : TM.beside) && onFoot() && !quiet() && !F.dying && !m.def.boss ? (m.nearT || 0) + dt : 0;
      if (m.nearT > TM.besideSecs && !(m.mad > G.rt.t + 1)) m.mad = G.rt.t + 6;
      let sp = 0;
      if (Math.abs(m.kx) + Math.abs(m.kz) > 0.2) { // flying back from a bonk
        const e = { x: m.x, z: m.z }; e.x += m.kx * dt; e.z += m.kz * dt; W.collide(e, m.r); m.x = e.x; m.z = e.z;
        m.kx *= Math.exp(-6 * dt); m.kz *= Math.exp(-6 * dt);
        m.obj.position.set(m.x, W.standAt(m.x, m.z), m.z);
      }
      if (!onFoot() && Math.abs(W.player.speed) > CB.runOver && d < m.r + 1.6 && !(m.runT > G.rt.t)) { // driving into one
        m.runT = G.rt.t + 0.8;
        const hx = -Math.sin(W.player.heading), hz = -Math.cos(W.player.heading);
        hitMonster(m, { dmg: Math.abs(W.player.speed) * 0.28 * D.calc.dmgMul(G.level()), type: 'bonk', move: 'car', knock: 9, stun: 1.2, word: pick(['SPLAT!', 'BEEP BEEP!', 'VROOM!', 'BOINK!']) }, { x: hx, z: hz });
        api.bump('runover'); W.shake(0.35);
        if (m.dead || !F.monsters.includes(m)) continue;
      }
      if (m.mv && (m.stun > 0 || !onFoot() || F.dying || d > 45 || F.unseen)) G.moves.cancel(m);   // F.unseen: the can of Nobody (cft-super.js)
      if ((m.stun > 0 || m.grab > 0 || F.unseen || d > (m.aggro || TM.aggro) + 3 || !onFoot() || F.dying) && m.wind > 0) { m.wind = 0; removeTele(m); }
      const iceT = m.frozenT > G.rt.t;   // frozen in a block of ice (cft-camp elements): no spinning, no moving
      if (m.stun > 0) { m.stun -= dt; if (!iceT) m.obj.rotation.y += dt * 9; }
      else if (m.grab > 0) { // it got what it wanted: backs off for a moment
        m.grab -= dt; sp = def.speed * 0.8;
        walk(m, m.x + (m.x - p.x), m.z + (m.z - p.z), sp, dt, m.r);
      } else if (m.held > G.rt.t && !(m.back > G.rt.t) && G.family && !quiet()) { sp = G.family.held(m, dt, walk);   // busy with your dog (cft-family.js)
      } else if (m.mv) { // an attack pattern is running (cft-moves.js)
        sp = quiet() ? 0 : G.moves.run(m, dt);
        if (!F.monsters.includes(m)) continue;
      } else if (m.starer) sp = 0;   // the nightmare's first duck only looks (cft-camp.js)
      else if (m.home && Math.hypot(m.x - m.home.x, m.z - m.home.z) > (m.leash || 30)) { // a guardian never strays far from its station
        sp = def.speed; walk(m, m.home.x, m.home.z, sp, dt, m.r); m.hp = Math.min(m.mhp, m.hp + m.mhp * 0.1 * dt);
      } else if (m.spookT > G.rt.t) { // spooked by the spirit element (cft-camp): runs away from you, no striking
        sp = def.speed * 1.15; walk(m, m.x + (m.x - p.x), m.z + (m.z - p.z), sp, dt, m.r);
        if (Math.random() < dt * 1.5) W.burst(m.x, m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) + 0.4, m.z, '👻', 1, { spread: 0.3, up: 1, size: 0.4, life: 0.6 });
      } else if (G.build && (sp = G.build.lure(m, d, dt, walk)) !== false) { /* a decoy, a siren or a piece in its way (cft-build.js) */
      } else if (d < Math.max(m.aggro || TM.aggro, m.mad > G.rt.t ? TM.madAggro : 0) && !F.unseen && onFoot() && !quiet() && !F.dying && (m.mad > G.rt.t || Math.hypot(p.x - home.x, p.z - home.z) > TM.homeSafe) && (!m.home || Math.hypot(p.x - m.home.x, p.z - m.home.z) < (m.leash || 30) + 4) && (!m.guard || guardUp(m, d))) {
        const patterns = !!G.moves && !(window.CFT_TEST && !window.CFT_TEST.moves);
        const began = !!G.moves && G.moves.think(m, d, dt);   // time for one of its attack patterns?
        const later = patterns && F.rookie() && d < m.r + 16 && !(m.wind > 0) && !(m.aim > 0) && !!G.moves.full(m, d);   // a new player's fights are one against one: shooters wait too
        const ranged = !began && !later && def.ranged && G.chaos && !(m.wind > 0) ? G.chaos.rangedAI(m, d, dt) : false;   // shooters keep their distance and fire (cft-chaos.js)
        if (began) sp = 0;
        else if (ranged !== false) sp = ranged;
        else if (m.wind > 0) { // winding up: it plants its feet and telegraphs, then strikes
          m.wind -= dt; sp = 0;
          const want = Math.atan2(-(p.x - m.x), -(p.z - m.z)); m.obj.rotation.y += Math.atan2(Math.sin(want - m.obj.rotation.y), Math.cos(want - m.obj.rotation.y)) * Math.min(1, dt * 10);
          teleTick(m);
          if (m.wind <= 0) { strike(m); if (!F.monsters.includes(m)) continue; }
        } else if (m.recover > 0) { m.recover -= dt; sp = def.speed * 0.25; walk(m, p.x, p.z, sp, dt, m.r); }
        else if (patterns && d < m.r + 9 && (G.moves.full(m, d) || (d < m.r + 6.5 && G.moves.crowded(m)))) sp = G.moves.orbit(m, d, dt);   // others are attacking: circle, wait for a turn
        else {
          sp = m.called > G.rt.t && d > 5 ? Math.max(def.speed, 5) : def.speed;
          if (d > m.r + CB.reach * 0.7) { if (def.gait && G.foes) sp = G.foes.stride(m, d, dt, sp, walk); else walk(m, p.x, p.z, sp, dt, m.r); }   // its own way of moving (D.MONSTERS[k].gait)
          if (d < m.r + CB.reach * 0.85 && Math.abs(p.y - m.obj.position.y) < 2.2 && (def.fly || !F.walled(m))) windUp(m);
        }
      } else { // wandering
        sp = def.speed * 0.3;
        if (Math.random() < dt * 0.5) m.wanderA += rnd(-1.5, 1.5);
        if (m.home && Math.hypot(m.x - m.home.x, m.z - m.home.z) > (m.guard ? 2.5 : 6)) walk(m, m.home.x, m.home.z, sp, dt, m.r);
        else walk(m, m.x + Math.cos(m.wanderA) * 4, m.z + Math.sin(m.wanderA) * 4, sp, dt, m.r);
      }
      m.obj.userData.act = m.mv && m.mv.K.snd === 'honk' ? 'honk' : m.wind > 0 || m.mv ? 'wind' : null;   // animated figment models play their attack while winding up
      if (!iceT) W.animateMonster(m.obj, dt, sp);
      if (m.mv && !iceT) G.moves.pose(m, dt);
      if (def.gait && !iceT && G.foes) G.foes.sway(m, dt, sp);
      keepOut(m); if (!F.monsters.includes(m)) continue;
      m.say -= dt;
      if (m.say <= 0 && d < 25) { m.say = 5 + Math.random() * 7; if (def.voice && G.foes) G.foes.voice(m, 'say'); sayAt(m.obj, m.kind === 'goose' ? 'HONK!' : pick(D.KIND_LINES[m.kind] || D.MONSTER_LINES), 1.8); }
    }
    spread(dt);
  }
  // They keep a little air between each other (2026-12-24: "they pile up into one blob"): neighbours push apart, the bigger
  // one moves less. Not the ones in the middle of an attack, a knock-back or a guard post.
  function spread(dt) {
    if (!dt || (window.CFT_TEST && !window.CFT_TEST.moves)) return;
    const p = P(), L = F.monsters.filter(m => !m.dead && !m.hidden && Math.abs(m.x - p.x) < 40 && Math.abs(m.z - p.z) < 40), air = D.MOVES.space;
    const still = m => m.guard || (m.mv && m.mv.phase === 'act') || Math.abs(m.kx) + Math.abs(m.kz) > 1;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], want = a.r + b.r + air; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= want) continue;
      if (d < 0.05) { const q = i * 2.4; dx = Math.cos(q); dz = Math.sin(q); d = 1; }
      const push = Math.min(want - d, 1.5) * Math.min(1, dt * 5), ka = still(a) ? 0 : still(b) ? 1 : b.r / (a.r + b.r), kb = still(b) ? 0 : still(a) ? 1 : a.r / (a.r + b.r);
      for (const [m, k] of [[a, -ka], [b, kb]]) {
        if (!k) continue;
        const e = { x: m.x + dx / d * push * k, z: m.z + dz / d * push * k };
        if (!m.def.fly) W.collide(e, m.r);
        m.x = e.x; m.z = e.z; m.obj.position.x = e.x; m.obj.position.z = e.z; if (!m.def.fly && !(m.mv && m.mv.y > 0)) m.obj.position.y = W.standAt(e.x, e.z);
      }
    }
  }
  // ---- the wind-up: a red ❗ over its head and a ring on the ground that shrinks to its reach as the strike lands
  const RING_G = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
  function windUp(m) {
    if (m.wind > 0 || m.recover > 0 || m.stun > 0 || m.grab > 0 || F.dying || F.justOpen(m)) return;
    m.w0 = F.here(); m.hitYou = false;   // where you stood: did you get out of its way? (F.moved)
    const big = m.def.boss || m.guard || m.def.rare;
    m.windT = m.wind = rnd(CB.wind[0], CB.wind[1]) * (big ? 1.2 : 1) * (m.champ ? 0.85 : 1) * Math.max(0.75, 1 - ((m.lvl || 1) - G.level()) * 0.04);
    const s = m.obj.userData.size || 1;
    m.tele = W.label('❗', { bg: '#ff3b30', fg: '#ffffff', size: 60, height: 0.75, border: '#1f1a3d', depthTest: false, sign: true });
    m.tele.position.y = ((m.obj.userData.h || 1.6) + 0.9) / s; m.obj.add(m.tele);
    m.ring = new THREE.Mesh(RING_G, new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.0, depthWrite: false }));
    m.ring.renderOrder = 4; W.scene.add(m.ring);
  }
  function teleTick(m) {
    const k = 1 - Math.max(0, m.wind) / (m.windT || 1), reach = m.r + CB.reach, late = m.wind <= F.goldAt();
    if (m.ring) {
      const R = reach * (2.1 - 1.1 * k);
      m.ring.scale.set(R, 1, R); m.ring.position.set(m.x, W.standAt(m.x, m.z) + 0.14, m.z);
      m.ring.material.opacity = 0.25 + 0.6 * k; m.ring.material.color.setHex(late ? 0xffffff : 0xff3b30);  // flashes white: dodge NOW (gold is for "open, hit it")
    }
    if (m.tele) { const sc = 0.75 * (1 + 0.35 * Math.abs(Math.sin(G.rt.t * (late ? 30 : 14)))); m.tele.scale.set(sc * m.tele.material.map.userData.aspect, sc, 1); }
    const s = (m.obj.userData.size || 1) * (1 + 0.12 * k); m.obj.scale.set(s, s * (1 - 0.06 * k), s);  // it swells as it winds up
  }
  function removeTele(m) {
    if (m.tele) { m.obj.remove(m.tele); m.tele.material.dispose(); m.tele = null; }
    if (m.ring) { W.scene.remove(m.ring); m.ring.material.dispose(); m.ring = null; }
    if (m.obj) m.obj.scale.setScalar(m.obj.userData.size || 1);
  }
  F.windUp = windUp;  // tests
  F.calmDown = m => { m.wind = 0; removeTele(m); };   // it drops the attack it was winding up
  function strike(m) {
    removeTele(m);
    m.recover = CB.recover * (m.champ ? D.MOVES.breath : 1);
    const p = P(), d = Math.hypot(m.x - p.x, m.z - p.z), reach = m.r + CB.reach;
    const lx = (p.x - m.x) / (d || 1), lz = (p.z - m.z) / (d || 1); m.kx = lx * 3; m.kz = lz * 3;  // the lunge
    if (!F.awake() || !onFoot() || quiet()) return 'none';
    if (!m.def.fly && F.walled(m)) return 'none';   // not through a wall
    if (G.wild && d < reach + 2.5 && G.wild.perfectDodge(m)) return 'dodge';   // a dodge hop just before the hit: slow motion + flurry
    if (d > reach || Math.abs(p.y - m.obj.position.y) > 2.2) { // stepped out of reach (or jumped over it)
      if (!F.moved(m.w0)) return 'none';   // it missed all by itself: no praise for standing there
      api.bump('dodges');
      W.pop(m.x, m.obj.position.y + 2.2, m.z, pick(D.HYPE ? D.HYPE.dodge : ['DODGED!']), '#20c997', 0.9);
      hype('dodge', { m }); F.crack(m); return 'dodge';
    }
    if (W.iframe && W.iframe()) { api.bump('dodges'); W.pop(p.x, p.y + 2.3, p.z, pick(D.HYPE ? D.HYPE.dodge : ['DODGED!']), '#20c997', 0.9); hype('dodge', { m }); F.crack(m); return 'dodge'; }
    return resolveHit(m, {});
  }
  // it reached you: luck, or ouch
  function resolveHit(m, o) {
    const p = P();
    // the dice again: sometimes you just slip out of it (Fitness and fast shoes help)
    if (Math.random() < CB.luckyDodge + G.stat('fit') * 0.004 + (G.rpg ? G.rpg.bonus('speed') : 0) * 0.8 && !(window.CFT_TEST && window.CFT_TEST.noLuck)) {
      if (!F.moved(m.mv ? m.mv.p0 : m.w0)) { W.pop(m.x, m.obj.position.y + 2.2, m.z, pick(['IT TRIPPED!', 'WHOOPS!']), '#ffffff', 0.9); F.crack(m, 'lucky'); return 'lucky'; }   // its mistake, not your dodge
      api.bump('dodges');
      W.pop(p.x, p.y + 2.4, p.z, 'LUCKY DODGE!', '#20c997', 0.9);
      hype('dodge', { lucky: true }); F.crack(m, 'lucky'); return 'lucky';
    }
    touch(m, o);
    return 'hit';
  }
  F.strike = strike;  // tests
  // An attack pattern's hit (cft-moves.js) has reached you: the same luck as a close strike.
  // o: {mul: x its usual hit, steal: takes money too, far: it doesn't back off after it}
  F.takeHit = (m, o) => resolveHit(m, o || {});
  function touch(m, o) {
    o = o || {};
    const s = save(), p = P();
    if (!o.far) m.grab = m.guard ? 1.1 : 1.6;
    m.hitYou = true; if (m.open) m.open = 0;   // hitting you never makes it open (cleared when it starts the next one)
    const st = (!o.far || o.steal) && m.def.steal || [0, 0];
    let amt = 0;
    if (st[1] > 0) {
      amt = Math.min(Math.floor(s.money), Math.round(rnd(st[0], st[1]) * Math.max(0, 1 - (G.rpg ? G.rpg.bonus('steal') : 0))));
      if (amt > 0) { s.money -= amt; m.carry += amt; U.feed(m.def.e, m.def.n + ' grabbed ' + fmt$(amt) + '! Bonk it to get it back (F)'); U.hud.bump('money'); }
    }
    W.pop(p.x, p.y + 2.4, p.z, m.kind === 'goose' ? 'HONK!' : amt ? 'YOINK!' : pick(['BAM!', 'OOF!', 'WHAM!', 'THUD!']), '#ff5c8a');
    if (m.kind === 'goose') m.touched = true;
    F.hurt((m.atk || 5) * (o.mul || 1), m);
    G.dirty();
  }
  // ------------------------------------------------------------------ health: armour, regeneration, healing, blacking out
  F.maxHp = () => D.calc.maxHp(G.level(), G.stat('fit'), (G.rpg ? G.rpg.bonus('life') : 0) + (G.hero ? G.hero.hpBonus() : 0));   // D.TUNE.player.hp*
  function hp() { const f = fun(); if (typeof f.hp !== 'number' || f.hp !== f.hp) f.hp = F.maxHp(); return f.hp; }
  F.hp = hp;
  F.armor = () => Math.round((G.rpg ? G.rpg.bonus('armor') : 0) + (onFoot() ? weapon().def || 0 : 0));   // + the weapon in hand's defence (2026-11-21)
  F.hurt = function (n, src) {
    if (W.iframe && W.iframe() && !F.dying) return 0;   // in the middle of a dodge nothing touches you (2026-12-24)
    W.player.noClimb = Math.max(W.player.noClimb || 0, D.TUNE.climb.hitWait);   // hit: no wall grabs you now (cft-world updatePlayer)
    if (F.dying || !alive || G.debugGod) return 0;  // G.debugGod: the play-test panel's god mode
    if (G.camp && G.camp.immortal()) { G.camp.shrug(n); return 0; }  // the campaign's opening: you can't be hurt
    const f = fun(), dmg = Math.max(1, n * 100 / (100 + F.armor()) * (G.rubble ? G.rubble.cushion() : 1));
    f.hp = Math.max(0, hp() - dmg); lastHurt = G.rt.t;
    const p = P();
    W.pop(p.x - 0.6, p.y + 2.0, p.z, '-' + Math.round(dmg), '#ff3b30', 0.7);
    if (G.chaos) G.chaos.struck();   // the mayhem rank drops a step
    if (U.hurt) U.hurt(); W.shake(0.35); G.sfx.bonk();
    if (W.mood) W.mood(null, 'ouch', 0.7);
    if (W.flinch) W.flinch();   // the body snaps back from the blow and settles
    api.bump('hurt', Math.round(dmg));
    if (f.hp <= 0 && !(G.taxman && G.taxman.lost()) && !(G.rubble && G.rubble.life())) die(src);   // he takes half your money instead (cft-taxman.js)
    return dmg;
  };
  // a bite that hurts but never ends your day (the snail, cft-story.js): takes n, always leaves you `keep`; armour doesn't help
  F.bite = function (n, keep) {
    if (F.dying || !alive || G.debugGod || (G.camp && G.camp.immortal())) return 0;
    const f = fun(), h = hp(), to = Math.max(Math.min(h, keep || 1), h - n), dmg = h - to;
    f.hp = to; lastHurt = G.rt.t;
    const p = P();
    W.pop(p.x - 0.6, p.y + 2.2, p.z, '-' + Math.max(1, Math.round(dmg)), '#ff3b30', 1.1);
    if (U.hurt) U.hurt(); G.sfx.fail(); if (W.flinch) W.flinch();
    return Math.max(0.5, dmg);
  };
  // a share of your whole health, armour or not (a shopkeeper's rolling pin): true = it was more than you had left
  F.bonkShare = function (k, src) {
    if (!(k > 0) || F.dying || !alive || G.debugGod || (G.camp && G.camp.immortal())) return false;
    const f = fun(), dmg = Math.round(F.maxHp() * k), p = P(); f.hp = Math.max(0, hp() - dmg); lastHurt = G.rt.t;
    W.pop(p.x - 0.6, p.y + 2.0, p.z, '-' + dmg, '#ff3b30', 1); if (U.hurt) U.hurt(); if (W.mood) W.mood(null, 'ouch', 0.9); if (W.flinch) W.flinch(); api.bump('hurt', dmg);
    if (f.hp > 0) return false; die(src); return true;
  };
  F.heal = function (n) { if (!(n > 0)) return; const f = fun(); f.hp = Math.min(F.maxHp(), hp() + n); };
  // Q / the 🍵 button: the best healing thing in your bag
  F.quaff = function () {
    const s = save();
    const max = G.maxEnergy(), hurt = hp() < F.maxHp() - 0.5, tired = s.energy < max - 1;
    if (!hurt && !tired) { U.toast('You are full: ❤️ ' + Math.round(hp()) + '/' + F.maxHp() + ' · ⚡ ' + Math.round(s.energy) + '/' + max + '. Keep it for later.'); return false; }
    const opts = Object.keys(s.bag).filter(k => s.bag[k] > 0 && D.ITEMS[k] && (D.ITEMS[k].heal || (D.ITEMS[k].type === 'snack' && D.ITEMS[k].energy > 0)));
    if (!opts.length) { U.toast('Nothing to eat or drink. Cafés sell calm tea 🍵 and smoothies 🫐; groceries sell juice boxes 🧃.'); return false; }
    const need = F.maxHp() - hp(), val = k => (D.ITEMS[k].heal || 0) + (D.ITEMS[k].energy || 0) * 0.7;
    // hurt: what fits the missing health best; only tired: what fits the missing energy best
    const off = k => hurt ? Math.abs(val(k) - need) : Math.abs((D.ITEMS[k].energy || 0) - (max - s.energy));
    const k = opts.sort((a, b) => off(a) - off(b))[0], it = D.ITEMS[k], h0 = hp(), e0 = s.energy;
    G.giveItem(k, -1);
    if (it.energy) G.addEnergy(it.energy);
    F.heal(it.heal || 0);
    const dh = Math.round(hp() - h0), de = Math.round(s.energy - e0);
    U.feed(it.e, it.n + (dh > 0 ? ' · +' + dh + ' ❤️' : '') + (de > 0 ? ' · +' + de + ' ⚡' : ''));
    G.sfx.pick(); G.dirty();
    return true;
  };
  async function die() {
    if (F.dying) return;
    F.dying = true;
    const s = save(), f = fun(), p = P();
    const first = !(s.counters.deaths > 0), BO = D.TUNE.blackout;
    api.bump('deaths');
    // it pays nothing: the rank goes without a payout, main character mode ends, no praise for what is still burning
    if (G.chaos) G.chaos.reset();
    if (G.hero) G.hero.wake();
    const lost = first ? 0 : Math.floor(s.money * BO.lose);   // the first one is on the house
    // the figments that beat you stay round your wallet (walletTick puts them there)
    const stay = lost ? F.monsters.filter(m => !m.dead && !m.guard && !m.captain && !m.outpost && !m.def.boss && !m.def.rare && Math.hypot(m.x - p.x, m.z - p.z) < BO.near)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, BO.foes).map(m => [m.kind, m.champ ? 1 : 0, Math.round(Math.max(0.2, m.hp / m.mhp) * 100) / 100]) : [];
    if (lost > 0) { s.money -= lost; const a = G.ll(p.x, p.z); f.wallet = { lat: Math.round(a.lat * 1e6) / 1e6, lon: Math.round(a.lon * 1e6) / 1e6, amount: (f.wallet ? f.wallet.amount : 0) + lost, foes: stay }; }
    W.burst(p.x, p.y + 1, p.z, '💫', 10, { spread: 2, up: 3 });
    for (const m of F.monsters.slice()) { if (m.guard) { m.hp = m.mhp; m.x = m.home.x; m.z = m.home.z; } else if (Math.hypot(m.x - p.x, m.z - p.z) < 120) removeMonster(m, true); }
    for (const c of F.chasers.slice()) endChase(c, false);
    // where you come to: the nearest metro station you freed, or home
    const home = G.homeSpot();
    let to = { x: home.x, z: home.z }, where = 'home', stn = null;
    for (const st of s.metro || []) { const q = G.xz(st); if (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(to.x - p.x, to.z - p.z)) { to = q; stn = st; where = st.name + ' station'; } }
    api.setBusy(true);
    try { await U.fade(() => {}, '💫 ...everything goes quiet'); await G.travel(to, null, stn); }
    finally { api.setBusy(false); }
    if (G.moves && G.moves.thrown) G.moves.thrown();   // what was in the air when you went down is over: it can't "miss" you at home
    F.combo = 0; F.counter = 0;
    f.hp = F.maxHp() * BO.hp; F.dying = false; F.lastFoe = null; lastHurt = wokeT = G.rt.t;
    if (G.camp) for (const m of G.camp.megas) m.youT = null;
    U.banner('💫 You blacked out', 'You come to at ' + where + '. ' + (lost ? 'Your wallet fell out where you went down: ' + fmt$(f.wallet.amount) + ' (👛 on the map).' + (stay.length ? ' The figments are standing guard round it.' : '') : first ? 'Everybody trips once: nothing lost. Catch your breath first.' : 'Take it easy for a bit.'), 'fail');
    G.log('Blacked out and came to at ' + where, '💫');
    G.dirty(true);
  }
  // your dropped wallet waits where you fell
  function walletTick() {
    const f = fun();
    if (!f.wallet || F.dying) return;
    const q = G.xz(f.wallet), p = P(), d = Math.hypot(q.x - p.x, q.z - p.z), foes = f.wallet.foes;
    if (foes && foes.length && d < 110 && !quiet()) {   // standing round it, on a leash: they never come for you where you wake up
      const BO = D.TUNE.blackout, leash = clamp(d - 12, 5, BO.leash); f.wallet.foes = null;
      foes.forEach((e, i) => {
        const a = i / foes.length * 6.283 + 0.5; let x = q.x + Math.cos(a) * 3.5, z = q.z + Math.sin(a) * 3.5; if (!W.clearAt(x, z, 0.6)) { x = q.x; z = q.z; }
        const m = spawnMonster(e[0], x, z, { champ: !!e[1], home: { x: q.x, z: q.z }, leash, event: BO.stay, walletFoe: true }); if (m) m.hp *= e[2];
      });
    }
    if (G.rt.pickups.some(k => k.type === 'wallet' && !k.dead)) return;
    if (Math.hypot(q.x - p.x, q.z - p.z) < 350) api.spawnPickup('wallet', q.x, q.z);
  }
  F.gotWallet = function () {
    const f = fun();
    if (!f.wallet) return;
    save().money += f.wallet.amount;
    U.feed('👛', 'Got your wallet back: ' + fmt$(f.wallet.amount)); U.hud.bump('money'); G.sfx.cash();
    f.wallet = null; G.dirty();
  };

  // ------------------------------------------------------------------ metro guardians: a big one at every station; beat it, ride from there
  // one station, one entrance (cft-world.js metroTick; a station freed at another exit in an older save stays free)
  F.metroOpen = pl => !!pl && (pl.virtual || !!fun().cleared[pl.id] || !!(pl.st && pl.st.members.some(e => fun().cleared[e.id])) || (save().metro || []).some(m => m.id === pl.id || (() => { const q = G.xz(m); return Math.hypot(q.x - pl.pin.x, q.z - pl.pin.z) < 90 || !!(pl.st && W.stationOf({ id: m.id, name: m.name, x: q.x, z: q.z }) === pl.st); })()));
  F.stationName = function (pl) {
    if (pl.name) return pl.name;
    let best = null, bd = 160;
    for (const q of W.places) if (q.kind === 'metro' && q.name) { const d = Math.hypot(q.pin.x - pl.pin.x, q.pin.z - pl.pin.z); if (d < bd) { bd = d; best = q.name; } }
    const st = W.streetAt(pl.pin.x, pl.pin.z);
    return best || (st ? st + ' station' : 'the Station');
  };
  function guardTick() {
    if (!onStory()) return;
    const p = P(), two = G.secondStation();
    if (two) U.toast('🚇 ' + two + ' opened too: the first ride is waiting. Press E at the stairs.');
    if (calm()) return;
    for (const pl of W.places) {
      if (pl.kind !== 'metro' || pl.virtual || !pl.spot || F.guards.has(pl.id) || F.metroOpen(pl)) continue;
      if (Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z) > 70) continue;
      if ([...F.guards.values()].some(g => Math.hypot(g.home.x - pl.pin.x, g.home.z - pl.pin.z) < 90)) continue;  // this station already has its guardian
      spawnGuardian(pl);
    }
    for (const [id, g] of F.guards) {
      if (!F.monsters.includes(g)) { F.guards.delete(id); continue; }
      if (Math.hypot(g.home.x - p.x, g.home.z - p.z) > 140 || F.metroOpen(g.station)) { removeMonster(g, false); F.guards.delete(id); }
    }
  }
  function spawnGuardian(pl) {
    const kinds = G.foes ? G.foes.guardians() : Object.keys(D.GUARDIANS), seed = (pl.id || '').split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7);
    const kind = kinds[Math.abs(seed) % kinds.length], base = D.MONSTERS[kind];
    const where = F.stationName(pl);
    const name = D.GUARDIANS[kind] + ' of ' + where;
    const TB = D.TUNE.bosses, def = Object.assign({}, base, { n: name, e: '🚇', guard: true, night: false, xp: base.xp * TB.guardXp, steal: [0, 0], coins: base.coins });
    const g = spawnMonster(kind, pl.pin.x, pl.pin.z, { def, hp: base.hp * TB.guardHp + TB.guardHpAdd, atkMul: TB.guardAtk, size: TB.guardSize, event: 1e9, aggro: 24, leash: 30, home: { x: pl.pin.x, z: pl.pin.z }, guard: pl.id, station: pl, lvl: monsterLevel(pl.pin.x, pl.pin.z) + 1 });
    if (!g) return;
    F.guards.set(pl.id, g);
    U.banner('🚇 A guardian blocks ' + where, 'Beat the ' + D.GUARDIANS[kind] + ' and this station joins your metro network.', 'fail');
    G.sfx.fail();
  }
  function freeStation(m) {
    const f = fun(), pl = m.station;
    f.cleared[m.guard] = save().day;
    if (G.color && pl) G.color.freed(pl, 'metro');
    F.guards.delete(m.guard);
    api.bump('guardians');
    if (pl && G.visitMetro) G.visitMetro(pl);
    const st = pl ? F.stationName(pl) : 'The station';
    U.banner('🚇 ' + st + ' is free!', 'The metro is open here: ride between every station you\'ve freed. You also come to here if you black out nearby.', 'done');
    U.confetti(); G.sfx.done();
    G.log('Freed ' + st + ' metro station', '🚇');
    if (G.rpg) G.rpg.drop('boss');
  }
  // the bar at the top of the screen: what you're fighting
  function foeTick(dt) {
    foeT -= dt;
    if (foeT > 0) return;
    const step = 0.12 - foeT; foeT = 0.12;
    if (U.foe && !F._foeHidden) { U.foe(null); F._foeHidden = true; }   // the HUD bar is gone: plates over their heads (2026-11-21)
    const p = P();
    for (const m of F.monsters) {
      if (!m.plate) continue;
      const near = !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 55;
      m.plate.visible = near && !m.bare;
      if (near) { placePlate(m); plateTick(m, step); }
    }
  }

  const onStory = () => G.storyOn ? G.storyOn() : !!(save().m['c1-couch'] && save().m['c1-couch'].s === 'done');  // also true in the campaign's opening chaos

  // ------------------------------------------------------------------ strangers: hi, jokes, flirting
  // No flirting with someone who looks like a child, nor while your own character looks like one.
  const noFlirt = ped => W.isKid(ped && ped.look, ped && ped.type) || W.isKid(save().look);
  F.noFlirt = noFlirt; F.flirt = ped => flirt(ped);
  F.pedMenu = async function (ped) {
    if (quiet()) return;
    api.setBusy(true);
    try {
      const kid = noFlirt(ped); // a child (or you look like one): no flirting, ever
      const v = await U.choose({ title: kid && W.isKid(ped.look, ped.type) ? '🧒 A kid' : '🧍 A stranger', text: 'They slow down and look at you. What now?', opts: [
        { t: '👋 Say hi', v: 'hi' }].concat(kid ? [] : [{ t: '😘 Flirt', v: 'flirt' }], [{ t: '🤡 Tell a joke', v: 'joke' }, { t: 'Never mind', v: '' }]) });
      if (v === 'hi') api.chatPed(ped);
      else if (v === 'flirt') flirt(ped);
      else if (v === 'joke') joke(ped);
    } finally { api.setBusy(false); }
  };
  function joke(ped) {
    if (ped.joked) { sayAt(ped.obj, 'You told me that one already.', 2); return; }
    ped.joked = true;
    const j = pick(D.JOKES), good = Math.random() < clamp(0.45 + G.stat('charm') * 0.02, 0, 0.9);
    api.bump('jokes');
    W.holdPed(ped, 6, null);
    sayAt(W.avatar, j[0], 2.4);
    later(2200, () => sayAt(W.avatar, j[1], 2.2));
    later(4300, () => {
      if (!ped.obj.parent) return;
      sayAt(ped.obj, pick(good ? D.JOKE_REPLIES.good : D.JOKE_REPLIES.bad), 2.4);
      if (good) { W.holdPed(ped, 1.8, 'dance'); G.addStat('charm', 0.08, true); G.addHappy(1); W.burst(ped.obj.position.x, ped.obj.position.y + 2, ped.obj.position.z, '😂', 4, { spread: 1.5, up: 2.5 }); if (Math.random() < 0.25) G.addMoney(Math.ceil(rnd(1, 4)), 'for the laugh'); }
      G.dirty();
    });
  }
  function flirt(ped) {
    const s = save(), f = fun();
    if (noFlirt(ped)) return;
    if (ped.flirted) { sayAt(ped.obj, 'One line per person, hotshot.', 2.2); return; }
    if (s.married) {   // off the market (2026-12-30, the user): the ring bites, half of what health you have left. It never knocks you out
      ped.flirted = true; W.holdPed(ped, 5, null); sayAt(W.avatar, pick(D.FLIRT.lines), 2.6); api.bump('flirts');
      later(1900, () => { if (F.dying) return; const p = P(); W.burst(p.x, p.y + 1.2, p.z, '💍', 5, { spread: 2, up: 4 }); F.bite(hp() / 2, 1); U.feed('💍', pick(D.MARRIED.ring)); if (s.partner) G.addRel(s.partner, -4); if (ped.obj.parent) sayAt(ped.obj, pick(D.MARRIED.them), 2.8); G.dirty(); });
      return;
    }
    ped.flirted = true;
    W.holdPed(ped, 6, null);
    sayAt(W.avatar, pick(D.FLIRT.lines), 3);
    const withPartner = s.partner && G.rt.followers.some(x => x.who === s.partner);
    const chance = clamp(0.3 + G.stat('charm') * 0.035 + G.stat('style') * 0.015 + (s.happy - 50) / 400 + (G.rpg ? G.rpg.bonus('flirt') : 0), 0.15, 0.95);
    const yes = !withPartner && f.crushes.length < 12 && Math.random() < chance;
    later(2800, () => {
      if (!ped.obj.parent) return;
      const o = ped.obj.position;
      if (withPartner) { sayAt(ped.obj, G.text(pick(D.FLIRT.taken)), 2.6); G.addRel(s.partner, -6); U.feed('😬', D.CAST[s.partner].n + ' saw that.'); G.sfx.fail(); return; }
      if (!yes) { sayAt(ped.obj, pick(D.FLIRT.no), 2.6); G.addStat('charm', 0.03, true); G.addHappy(-1); G.sfx.fail(); G.dirty(); return; }
      sayAt(ped.obj, pick(D.FLIRT.yes), 2.8);
      W.burst(o.x, o.y + 2, o.z, '💕', 8, { spread: 1.6, up: 3, grav: 2, life: 1.3 });
      api.bump('flirts'); G.addStat('charm', 0.15, true); G.addHappy(3); G.sfx.pick();
      if (s.partner && Math.random() < 0.25) { G.addRel(s.partner, -5); U.feed('🫢', D.CAST[s.partner].n + ' heard about your flirting.'); }
      // they become a sweetheart who waits for you right here
      const used = new Set(f.crushes.map(c => c.name));
      const name = D.CRUSH_NAMES.filter(n => !used.has(n))[Math.floor(Math.random() * (D.CRUSH_NAMES.length - used.size))] || 'Sweetie';
      const spot = W.nearestWalk(o.x, o.z, 30) || { x: o.x, z: o.z }, a = G.ll(o.x + (o.x - spot.x) * 0.2, o.z + (o.z - spot.z) * 0.2);
      const lk = ped.look, c = { id: 'c' + Date.now().toString(36), name, lat: Math.round(a.lat * 1e6) / 1e6, lon: Math.round(a.lon * 1e6) / 1e6, love: 40, met: s.day, seen: s.day, talk: 0,
        look: { skin: lk.skin, hair: lk.hair, shirt: lk.shirt, pants: lk.pants, shoe: lk.shoe, long: !!lk.long, dress: !!lk.dress, hat: lk.hat || null, glasses: !!lk.glasses, h: Math.max(0.9, lk.h || 1) } };
      if (lk.model) Object.assign(c.look, { model: lk.model, mk: lk.mk, paint: lk.paint, beard: !!lk.beard });   // the same face tomorrow
      f.crushes.push(c);
      countSweet(); becomeSweet(ped, c);
      U.banner('💘 ' + name + ' likes you!', 'A new sweetheart. They hang out on ' + (W.streetAt(o.x, o.z) || 'this street') + '. Visit, chat, bring gifts.', 'friend');
      G.log(name + ' became a sweetheart', '💘');
      const t = D.CRUSH_TITLES.find(x => x[0] === f.crushes.length);
      if (t) later(3800, () => U.banner('💞 ' + t[1], f.crushes.length + ' sweetheart' + (f.crushes.length > 1 ? 's' : '') + ' around town.', 'level'));
      if (f.crushes.length >= 3) feat('heartthrob');
      G.dirty(true);
    });
  }
  // The very person you talked to is your sweetheart from now on (2026-12-30, the user: "it creates a duplicate of the person"): out of the
  // crowd's hands, into updateSweet's. Somebody on wheels gets off; a dog stays with them.
  function becomeSweet(ped, c) {
    const i = W.life.peds.indexOf(ped); if (i < 0) return;
    if (W.crowd && ped.act) W.crowd.drop(ped);
    W.life.peds.splice(i, 1);
    const at = ped.obj.position.clone(), yaw = ped.obj.rotation.y, obj = ped.fig || ped.obj, h = G.xz(c);
    if (obj !== ped.obj) { ped.obj.remove(obj); W.removeObj(ped.obj); obj.rotation.set(0, 0, 0); }
    if (!obj.parent) W.scene.add(obj);
    place(obj, at.x, at.z, yaw);
    const tag = sweetTag(c, obj); obj.add(tag);
    F.sweet.set(c.id, { c, obj, x: at.x, z: at.z, hx: h.x, hz: h.z, tag, date: 0, wave: G.rt.t, dog: ped.dog });
  }
  const sweetTag = (c, obj) => nameTag('💕 ' + c.name, (0.2 + 1.75 * W.CHAR_K) / (obj.scale.y || 1));
  function dropSweet(id, a) { W.removeObj(a.obj); if (a.dog) W.removeObj(a.dog); F.sweet.delete(id); }
  function dogTick(a, dt) {   // half a step behind, and sits still when they do
    const o = a.dog.position, y = a.obj.rotation.y, x = a.x + Math.sin(y) * 0.9 + Math.cos(y) * 0.7, z = a.z + Math.cos(y) * 0.9 - Math.sin(y) * 0.7, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), sp = d > 0.5 ? Math.min(12, d * 3) : 0;
    if (sp) { const m = Math.min(d, sp * dt); place(a.dog, o.x + dx / d * m, o.z + dz / d * m, Math.atan2(-dx, -dz)); }
    W.animate(a.dog, sp, dt);
  }
  function countSweet() { api.bumpTo('sweet', save().married ? 3 : fun().crushes.length); }   // the one you married counts for three (mission s-heartthrob)
  function settleDown() {   // married: the others wish you well and go their own way (their babies stay yours)
    const s = save(), f = fun(); if (!s.married || (!f.crushes.length && f.settled)) return; f.settled = 1;
    if (f.crushes.length) { U.feed('💐', f.crushes.map(c => c.name).slice(0, 3).join(', ') + (f.crushes.length > 3 ? ' and friends' : '') + ' heard about the wedding and wish you both the best.'); f.old = (f.old || []).concat(f.crushes); f.crushes = []; }
    countSweet(); G.dirty();
  }

  // ------------------------------------------------------------------ sweethearts around town
  function updateSweet(dt) {
    const f = fun(), p = P();
    if (slow <= 0) {
      settleDown();
      for (const c of f.crushes) {
        const q = G.xz(c), d = Math.hypot(q.x - p.x, q.z - p.z), a = F.sweet.get(c.id);
        if (!a && d < 170) {
          const obj = W.realPerson(Object.assign(W.randomLook(c.id.length * 77 + c.name.charCodeAt(0)), c.look));
          const tag = sweetTag(c, obj); obj.add(tag);
          place(obj, q.x, q.z, Math.random() * 6.28);
          W.scene.add(obj);
          F.sweet.set(c.id, { c, obj, x: q.x, z: q.z, hx: q.x, hz: q.z, tag, date: 0, wave: 0 });
        } else if (a && d > 230 && !a.date) dropSweet(c.id, a);
      }
      for (const [id, a] of F.sweet) if (!f.crushes.includes(a.c)) dropSweet(id, a);
    }
    let near = 0, dating = null;
    for (const a of F.sweet.values()) {
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      if (d < 16) near++;
      if (a.dog) dogTick(a, dt);
      if (a.date > 0) dating = a;
      a.tag.visible = d < 45;
      if (a.mad > 0) continue; // being handled as a chaser
      if (a.date > 0) { // out for a walk with you
        a.date -= dt;
        const f2 = facing(), sp = d > 2.4 ? Math.min(12, d * 2.5) : 0;
        if (sp) walk(a, p.x - f2.x * 1.6 + f2.z * 1.1, p.z - f2.z * 1.6 - f2.x * 1.1, sp, dt);
        W.animate(a.obj, sp, dt);
        const spot = dateSpot(p);
        if (spot && spot.kind === 'cinema' && G.cinema) { a.date = Math.max(a.date, 40); if (!a.cine) { a.cine = 1; sayAt(a.obj, 'Ooh, the cinema! You pick. Not the scary one.', 3); } }   // the date goes on inside (cft-cinema.js)
        else if (spot && a.date < 140 && !quiet()) finishDate(a, spot);
        else if (a.date <= 0) { sayAt(a.obj, 'I should head back. Next time, somewhere nice?', 2.6); }
        continue;
      }
      if (Math.hypot(a.x - a.hx, a.z - a.hz) > 1.5) { const sp = 3.2; walk(a, a.hx, a.hz, sp, dt); W.animate(a.obj, sp, dt); continue; }
      if (d < 12) a.obj.rotation.y = Math.atan2(p.x - a.x, p.z - a.z) + Math.PI;
      W.animate(a.obj, 0, dt, d < 9 ? 'wave' : null);
      if (d < 9 && G.rt.t - a.wave > 25) { a.wave = G.rt.t; sayAt(a.obj, pick(save().day - a.c.seen > 2 ? D.FLIRT.miss : D.FLIRT.sweet), 2.6); W.burst(a.x, a.obj.position.y + 2.2, a.z, '💕', 3, { spread: 1, up: 2, grav: 1.5, life: 1.2 }); }
    }
    // two sweethearts in one place while you're on a date: drama
    if (dating && near >= 2 && !F.chasers.length && !quiet() && G.rt.t - (F.dramaT || -99) > 60) drama(dating);
  }
  const DATE_KINDS = ['cafe', 'restaurant', 'icecream', 'park', 'cinema', 'lounge', 'bakery', 'museum'];
  function dateSpot(p) { for (const q of G.allPlaces()) if (DATE_KINDS.includes(q.kind) && Math.hypot(q.pin.x - p.x, q.pin.z - p.z) < 9) return q; return null; }
  function finishDate(a, spot) {
    const s = save(), c = a.c, cost = spot.kind === 'park' ? 0 : Math.min(Math.floor(s.money), 8 + G.level() * 2);
    a.date = 0;
    if (cost) { s.money -= cost; U.hud.bump('money'); }
    c.love = clamp(c.love + 18, 0, 100); c.seen = s.day;
    G.addHappy(6); G.addStat('charm', 0.2, true); api.bump('dates'); G.addXp(30);
    sayAt(a.obj, pick(D.FLIRT.date), 3);
    W.burst(a.x, a.obj.position.y + 2.2, a.z, '💕', 10, { spread: 2, up: 3, grav: 1.5, life: 1.4 });
    U.banner('💕 A lovely date with ' + c.name, (D.KINDS[spot.kind].e + ' ' + spot.name) + (cost ? ' · ' + fmt$(-cost) : ' · free'), 'friend');
    G.sfx.done(); G.dirty();
  }
  // you saw a film together (cft-cinema.js): love = how much warmer
  F.filmDate = function (c, love) {
    const a = F.sweet.get(c.id); if (a) { a.date = 0; a.cine = 0; }
    c.love = clamp(c.love + love, 0, 100); c.seen = save().day; api.bump('dates'); G.dirty();
  };
  function drama(dating) {
    F.dramaT = G.rt.t;
    const p = P(), others = [...F.sweet.values()].filter(a => a !== dating && Math.hypot(a.x - p.x, a.z - p.z) < 16).slice(0, 2);
    U.banner('💥 DRAMA!', 'Two sweethearts, one sidewalk. Run. They are slower than you. Mostly.', 'fail');
    G.sfx.fail();
    dating.date = 0;
    for (const a of [dating].concat(others)) {
      a.c.love = clamp(a.c.love - 25, 0, 100);
      a.mad = 1;
      chase({ kind: 'sweet', a, obj: a.obj, x: a.x, z: a.z, name: a.c.name, lines: D.FLIRT.drama, secs: 18, catchCost: 0, keepObj: true,
        onEnd: (won) => { a.mad = 0; a.x = a.obj.position.x; a.z = a.obj.position.z; if (!won) { G.addHappy(-4); W.pop(P().x, P().y + 2.4, P().z, 'WHAP!', '#ff5c8a'); } } });
    }
    api.bump('dramas');
  }
  async function sweetMenu(a) {
    if (quiet()) return;
    const s = save(), c = a.c, f = fun();
    api.setBusy(true);
    try {
      const gifts = Object.keys(s.bag).filter(k => D.ITEMS[k] && D.ITEMS[k].type === 'gift');
      const opts = [{ t: '💬 Sweet talk', v: 'talk' }];
      if (gifts.length) opts.push({ t: '🎁 Give a gift', v: 'gift' });
      opts.push({ t: '🚶 Go for a walk together', v: 'date' });
      // baby minions (cft-babies.js, 2026-12-18): grey until their love is high enough; one baby per sweetheart
      if (G.babies) opts.push({ t: G.babies.label(c), v: 'baby', off: !G.babies.canMake(c) });
      opts.push({ t: '💔 It\'s not you, it\'s me', v: 'bye' }, { t: 'See you around', v: '' });
      const v = await U.choose({ name: c.name, e: '💕', extra: '❤️'.repeat(Math.max(1, Math.round(c.love / 20))), text: pick(s.day - c.seen > 2 ? D.FLIRT.miss : D.FLIRT.sweet), opts });
      if (v === 'talk') {
        if (c.talk === s.day) U.toast(c.name + ' giggles. (Sweet talk works once a day.)');
        else { c.talk = s.day; c.seen = s.day; c.love = clamp(c.love + 8 + G.stat('charm') * 0.3, 0, 100); G.addHappy(2); W.burst(a.x, a.obj.position.y + 2.2, a.z, '💕', 5, { spread: 1.2, up: 2.5, grav: 1.5, life: 1.2 }); U.feed('💕', c.name + ' is smitten'); }
      } else if (v === 'gift') {
        const g = await U.choose({ title: '🎁 A gift for ' + c.name, text: 'What do you give?', opts: gifts.map(k => ({ t: D.ITEMS[k].e + ' ' + D.ITEMS[k].n + ' ×' + s.bag[k], v: k })).concat([{ t: 'Never mind', v: '' }]) });
        if (g) { G.giveItem(g, -1); c.love = clamp(c.love + D.ITEMS[g].rel * 1.5, 0, 100); c.seen = s.day; G.addHappy(2); sayAt(a.obj, 'For me?! You remembered!', 2.6); W.burst(a.x, a.obj.position.y + 2.2, a.z, '💕', 7, { spread: 1.5, up: 3, grav: 1.5, life: 1.3 }); }
      } else if (v === 'date') {
        if ([...F.sweet.values()].some(x => x.date > 0)) U.toast('One date at a time! You are not THAT smooth.');
        else { a.date = 150; a.cine = 0; c.seen = s.day; U.banner('🚶 A walk with ' + c.name, 'Take them to a café, a park, ice cream, the cinema... and avoid your other sweethearts.', 'friend'); }
      } else if (v === 'baby' && G.babies && G.babies.canMake(c)) {
        sayAt(a.obj, pick(['A baby? With YOU? ...Yes!! 💕', 'I thought you\'d never ask!', 'Our very own tiny menace!']), 2.6);
        W.burst(a.x, a.obj.position.y + 2.2, a.z, '💕', 12, { spread: 2, up: 3, grav: 1.5, life: 1.5 });
        later(1800, () => { if (G.babies) G.babies.make(c, a.obj.position); });
      } else if (v === 'bye') {
        f.crushes.splice(f.crushes.indexOf(c), 1); countSweet();
        sayAt(a.obj, 'Fine. I\'m keeping the hoodie.', 2.8);
        later(2500, () => { if (F.sweet.get(c.id) === a) { W.burst(a.x, a.obj.position.y + 1.5, a.z, '💔', 4, { spread: 1, up: 2 }); dropSweet(c.id, a); } });
        G.log('Broke up with ' + c.name, '💔');
      }
      G.dirty();
    } finally { api.setBusy(false); }
  }

  // ------------------------------------------------------------------ street folk
  function folkLook(d) { return Object.assign(W.randomLook(d.id.length * 913 + d.id.charCodeAt(0) * 7), { hat: null, bag: null, dress: false, shorts: false, glasses: false, beard: false, stripes: null, logo: null, phones: null, scarf: null, sleeve: 'long', shirt: 0x6b7280, pants: 0x3a3f4a }, d.look); }
  F.folkObj = d => W.realPerson(folkLook(d), d.elder ? 'elder' : null, D.OWN_LOOK['folk:' + d.id]);
  function spawnFolk(d) {
    const f = fun(), s = save(), p = P();
    let at = f.folkAt[d.id], q = at && at.day === s.day ? G.xz(at) : null, yaw = at ? at.yaw : 0;
    if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 260 || W.heightAt(q.x, q.z)) {
      const home = G.homeSpot(), k = kerbSpot(p.x, p.z, 45, 190);
      if (!k || Math.hypot(k.x - home.x, k.z - home.z) < 20 || F.folk.some(o => Math.hypot(o.x - k.x, o.z - k.z) < 60)) return;
      q = k; yaw = k.yaw;
      const a = G.ll(k.x, k.z);
      f.folkAt[d.id] = { lat: Math.round(a.lat * 1e6) / 1e6, lon: Math.round(a.lon * 1e6) / 1e6, yaw: Math.round(yaw * 100) / 100, day: s.day };
    }
    const obj = new THREE.Group(), fig = F.folkObj(d);
    obj.add(fig);
    const mat = W.propMesh('blanket'); mat.position.set(0, 0.02, 0.1); obj.add(mat);
    const cup = W.propMesh('cup'); cup.position.set(0.55, 0.05, -0.6); obj.add(cup);
    const sign = W.propMesh('sign'); sign.position.set(-0.7, 0, -0.2); sign.rotation.y = 0.3; obj.add(sign);
    if (d.id === 'duchess') { const cart = W.propMesh('cart'); cart.position.set(1.3, 0, 0.2); cart.rotation.y = 0.5; obj.add(cart); }
    if (d.id === 'dolores') { const cat = W.animal('cat', 0x2b2b2b); cat.position.set(0.6, 0.06, 0.3); cat.rotation.y = 2; obj.add(cat); }
    if (d.id === 'gus') for (let i = 0; i < 3; i++) { const b = W.animal('pigeon'); b.position.set(-0.8 + i * 0.5, 0.06, -0.9 - (i % 2) * 0.3); b.rotation.y = i * 2; obj.add(b); }
    const tag = nameTag(d.e + ' ' + d.n, 0.2 + 1.75 * W.CHAR_K); obj.add(tag);   // just over the head; speech bubbles go above it (W.say)
    const mark = W.emojiSprite('🧡', 0.7); mark.position.y = 2.55; obj.add(mark);
    place(obj, q.x, q.z, yaw);
    W.scene.add(obj);
    F.folk.push({ d, obj, fig, x: q.x, z: q.z, hx: q.x, hz: q.z, yaw, tag, mark, up: 0, asked: -999, bow: 0 });
  }
  function folkRec(id) { const f = fun(), s = save(); let r = f.folk[id]; if (!r || r.day !== s.day) r = f.folk[id] = { day: s.day, got: 0, story: 0, asked: 0, total: (r && r.total) || 0 }; return r; }
  function updateFolk(dt) {
    const p = P(), f = fun(), king = !!f.king;
    if (slow <= 0 && onStory()) {
      for (let i = F.folk.length - 1; i >= 0; i--) { const a = F.folk[i]; if (Math.hypot(a.x - p.x, a.z - p.z) > 300 && !a.up) { W.removeObj(a.obj); F.folk.splice(i, 1); } }
      if (F.folk.length < (LOW ? 2 : 3)) {
        const out = new Set(F.folk.map(a => a.d.id)), pool = D.STREETFOLK.filter(d => !out.has(d.id));
        if (pool.length) spawnFolk(pick(pool));
      }
    }
    for (const a of F.folk) {
      const d = Math.hypot(a.x - p.x, a.z - p.z), rec = folkRec(a.d.id);
      const sitting = !a.up && !(a.bow > 0);
      a.tag.visible = d < 40; a.tag.position.y = sitting ? 1.5 : 2.3;
      a.mark.visible = rec.got < 4 && d < 60;
      a.mark.position.y = (sitting ? 2.0 : 2.85) + Math.sin(G.rt.t * 3 + a.x) * 0.08;
      if (a.up === 1) { // walking over to ask
        const left = walk(a, p.x, p.z, 2.6, dt);
        W.animate(a.fig, 2.6, dt);
        if (left < 2.3 && !quiet()) { a.up = 2; folkMenu(a, true); }
        else if (left > 24 || G.rt.t - a.asked > 9) { a.up = 2; api.bump('dodged'); sayAt(a.obj, pick(D.FOLK_SNUB), 2); }
        continue;
      }
      if (a.up === 2) { // heading back to the blanket
        const left = walk(a, a.hx, a.hz, 2.6, dt);
        W.animate(a.fig, 2.6, dt);
        if (left < 0.3) { a.up = 0; a.x = a.hx; a.z = a.hz; a.obj.rotation.y = a.yaw; a.fig.userData.body.position.y = 0; }
        continue;
      }
      if (a.bow > 0) { a.bow -= dt; W.animate(a.fig, 0, dt, 'wave'); continue; }
      W.animate(a.fig, 0, dt, 'ground');
      if (quiet() || !onFoot()) continue;
      if (king && d < 9 && G.rt.t - a.asked > 40) { a.asked = G.rt.t; a.bow = 2.2; a.fig.userData.body.position.y = 0; a.fig.userData.legL.rotation.x = a.fig.userData.legR.rotation.x = 0; sayAt(a.obj, pick(D.FOLK_KING), 2.4); }
      // some get up and come over to ask (walk away and they shrug it off)
      else if (!king && !calm() && d < 13 && d > 4 && rec.asked < 1 && rec.got === 0 && G.rt.t - a.asked > 30 && !F.chasers.length && Math.random() < dt * 0.5) {
        rec.asked = 1; a.asked = G.rt.t; a.up = 1;
        a.fig.userData.body.position.y = 0; a.fig.userData.legL.rotation.x = a.fig.userData.legR.rotation.x = 0;
        sayAt(a.obj, 'Hey, friend! Got a second?', 2.4);
      }
    }
  }
  async function folkMenu(a, came) {
    if (quiet()) return;
    const s = save(), d = a.d, f = fun(), rec = folkRec(d.id);
    api.setBusy(true);
    try {
      const snack = Object.keys(s.bag).find(k => D.ITEMS[k] && D.ITEMS[k].type === 'snack' && D.ITEMS[k].energy);
      const opts = [];
      if (s.money >= 2) opts.push({ t: '🪙 Give $2', v: 'c2' });
      if (s.money >= 10) opts.push({ t: '💵 Give $10', v: 'c10' });
      if (snack) opts.push({ t: '🥪 Share your ' + D.ITEMS[snack].n.toLowerCase(), v: 'food' });
      opts.push({ t: '👂 Sit down and listen', v: 'story' });
      if (f.king) opts.push({ t: '👑 Hold court', v: 'court' });
      opts.push({ t: '🙈 Sorry, not today', v: 'no' }, { t: '😤 "Get a job!"', v: 'rude' });
      const hi = f.king ? pick(D.FOLK_KING) : rec.got > 0 ? pick(D.FOLK_THANKS) : d.hi;
      const v = await U.choose({ name: d.n, e: d.e, extra: '🧡 ' + f.hearts, text: hi, opts });
      const give = (hearts, line) => {
        const room = Math.max(0, 4 - rec.got), add = Math.min(room, hearts);
        rec.got += add; rec.total += add; f.hearts += add;
        api.bump('helped');
        sayAt(a.obj, line || pick(D.FOLK_THANKS), 2.8);
        W.burst(a.x, a.obj.position.y + 1.8, a.z, '🧡', 3 + add * 2, { spread: 1.4, up: 2.6, grav: 1.5, life: 1.3 });
        G.sfx.pick(); G.addHappy(1 + add);
        if (add) U.feed('🧡', '+' + add + ' street heart' + (add > 1 ? 's' : '') + ' (' + f.hearts + ')');
        else U.feed('🧡', d.n + ' is set for today. Other corners need you too.');
        // kindness comes around
        const r = Math.random();
        if (add && r < 0.12) { const sp = W.randomWalkSpot(a.x, a.z, 20, 70); if (sp) { api.spawnPickup('gem', sp.x, sp.z); later(900, () => sayAt(a.obj, 'Psst. Something shiny, just over there.', 3)); } }
        else if (add && r < 0.2) later(900, () => { sayAt(a.obj, 'Here. Found this. It\'s yours.', 2.6); G.addSticker(); });
        const t = D.FOLK_TITLES.find(x => x[0] > f.hearts - add && x[0] <= f.hearts && x[0] > 0 && x[0] < D.CROWN_AT);
        if (t) U.banner('🧡 ' + t[1], f.hearts + ' street hearts. The corners are talking about you.', 'level');
      };
      if (v === 'c2') { s.money -= 2; U.hud.bump('money'); give(1); }
      else if (v === 'c10') { s.money -= 10; U.hud.bump('money'); give(3, 'TEN?! You\'re a saint. A SAINT!'); }
      else if (v === 'food') { G.giveItem(snack, -1); give(2, 'Is that a ' + D.ITEMS[snack].n.toLowerCase() + '? My favourite!'); }
      else if (v === 'story') {
        await U.dialog({ name: d.n, e: d.e, lines: [d.story[rec.total % d.story.length], d.story[(rec.total + 1) % d.story.length]] });
        if (!rec.story) { rec.story = 1; G.addStat('charm', 0.1, true); give(1, 'Thanks for listening. Most people don\'t.'); } else sayAt(a.obj, 'You\'re good company.', 2.4);
      } else if (v === 'court') {
        if (rec.court) U.toast('Court is adjourned until tomorrow.');
        else { rec.court = 1; G.addHappy(6); G.addStat('cred', 0.1, true); await U.dialog({ name: d.n, e: d.e, lines: ['The news from this corner, Your Majesty: the pigeons are organised, the slimes are restless, and somebody is leaving banana peels everywhere.'] }); }
      } else if (v === 'no') { sayAt(a.obj, pick(D.FOLK_SNUB), 2.4); }
      else if (v === 'rude') { f.hearts = Math.max(0, f.hearts - 3); G.addStat('cred', -0.1, true); G.addHappy(-2); sayAt(a.obj, pick(D.FOLK_RUDE), 2.8); U.feed('💔', '-3 street hearts. That was unkind.'); G.sfx.fail(); }
      if (came && v == null) sayAt(a.obj, pick(D.FOLK_SNUB), 2.2);
      G.dirty();
    } finally { api.setBusy(false); }
    if (!f.king && f.hearts >= D.CROWN_AT) crown(a);
  }
  async function crown(a) {
    const f = fun();
    if (f.king || quiet()) return;
    api.setBusy(true);
    try {
      await U.dialog({ name: a.d.n, e: a.d.e, lines: ['Hold on. HOLD ON. Everybody, come here! It\'s them!',
        'We took a vote. All the corners. It was unanimous, except for Kevin, who is a pigeon.',
        'By the power vested in this pizza box... we crown you. The street is yours. Look after it.'] });
      const v = await U.choose({ title: '👑 You are being crowned', text: 'What shall the street folk call you?', opts: [{ t: '👑 King of the Streets', v: 'King' }, { t: '👑 Queen of the Streets', v: 'Queen' }, { t: '👑 Monarch of the Streets', v: 'Monarch' }] });
      f.king = v || 'Monarch';
      api.bumpTo('crowned', 1);
      G.addStat('cred', 2, true); G.addHappy(15);
      W.setLook(G.playerLook());
      U.confetti(); G.sfx.level();
      U.banner('👑 ' + f.king + ' of the Streets!', 'A cardboard crown, a daily tribute, and a royal guard against angry shopkeepers.', 'level');
      G.log('Crowned ' + f.king + ' of the Streets', '👑');
      feat('cardcrown');
      for (const o of F.folk) { o.bow = 4; o.fig.userData.body.position.y = 0; sayAt(o.obj, pick(D.FOLK_KING), 3.5); }
      G.dirty(true);
    } finally { api.setBusy(false); }
  }

  // ------------------------------------------------------------------ angry shopkeepers (and furious sweethearts): chasers
  // A shopkeeper first says so from the doorway and counts to three (D.TUNE.keeper.warn). Then they come straight at you, a good
  // deal slower than you walk, shout, and give up. You are always faster.
  function chase(o) {
    const c = Object.assign({ t: 0, stun: 0, wait: 0, shout: 0.4, secs: 22, x: 0, z: 0 }, o);
    place(c.obj, c.x, c.z); c.x0 = c.x; c.z0 = c.z;
    if (!c.obj.parent) W.scene.add(c.obj);
    F.chasers.push(c);
    return c;
  }
  function keeperObj(pl) {
    const seed = (pl.name || 'x').length * 131 + (pl.name || 'x').charCodeAt(0) * 7;
    const g = W.realPerson(Object.assign(W.randomLook(seed), { apron: 0xf4f1ea, hat: pl.kind === 'bakery' || pl.kind === 'restaurant' ? 0xffffff : null, bag: null, dress: false, shorts: false, mood: 'angry', sleeve: 'short' }));
    const pin = W.propMesh('pin'); pin.position.set(0, -0.03, 0); pin.rotation.x = 0.4; g.userData.handR.add(pin);
    const tag = W.label('💢', { bg: '#ff5c8a', fg: '#fff', size: 56, height: 0.8, border: '#1f1a3d', depthTest: false, sign: true }); tag.position.y = 2.9; g.add(tag);
    return g;
  }
  function endChase(c, won) {
    const i = F.chasers.indexOf(c);
    if (i >= 0) F.chasers.splice(i, 1);
    if (c.onEnd) c.onEnd(won);
    if (!c.keepObj) { const obj = c.obj; sayAt(obj, pick(c.giveUp || D.KEEPER_GIVEUP), 2.2); c.fade = 1; c.t = 0; homeward.push(c); }
    if (!F.chasers.length && !G.rt.race && !G.rt.chase) U.timer(null);
  }
  // had enough: they get their breath back, walk home and are gone at their own door, not in front of your eyes
  const homeward = [];
  function goHome(dt) {
    const p = P();
    for (const c of homeward.slice()) {
      c.t += dt; if (c.t < 1.6) { W.animate(c.obj, 0, dt); continue; }
      const left = walk(c, c.x0, c.z0, 2.6, dt), d = Math.hypot(c.x - p.x, c.z - p.z); W.animate(c.obj, 2.6, dt);
      if (left < 0.6 || d > 45 || (c.t > 25 && d > 12) || c.t > 60) { homeward.splice(homeward.indexOf(c), 1); W.removeObj(c.obj); }
    }
  }
  function updateChasers(dt) {
    goHome(dt);
    if (!F.chasers.length) return;
    const p = P(), s = save();
    if (G.rt.painting) { for (const c of F.chasers) W.animate(c.obj, 0, dt, 'wave'); return; }   // even an angry shopkeeper waits for art
    const top = W.ride().walk * (W.speedMul || 1);
    let worst = 0, name = '', soon = 0;
    for (let i = F.chasers.length - 1; i >= 0; i--) {
      const c = F.chasers[i];
      c.t += dt;
      const d = Math.hypot(c.x - p.x, c.z - p.z), left = c.secs - c.t;
      if (left > worst) { worst = left; name = c.name; soon = c.kind === 'keeper' ? Math.max(0, c.wait) : 0; }
      if (c.stun > 0) { c.stun -= dt; c.obj.rotation.y += dt * 10; W.animate(c.obj, 0, dt, 'air'); continue; }
      if (c.wait > 0) { // bursting out of the door, shaking a fist: your head start
        c.wait -= dt; c.obj.rotation.y = Math.atan2(p.x - c.x, p.z - c.z) + Math.PI; W.animate(c.obj, 0, dt, 'wave');
        if (c.said == null) { c.said = 0; c.shout = 2.6; sayAt(c.obj, G.text(c.kind === 'keeper' ? pick(D.KEEPER_COMING) : pick(c.lines)), 2.2); }
        else if (c.kind === 'keeper') { const n = 3 - Math.ceil(c.wait / 0.7); if (n >= c.said && c.wait < 2.1 && c.wait > 0) { c.said = n + 1; sayAt(c.obj, D.KEEPER_GO[n], 0.7); } }
        if (c.wait <= 0) { c.shout = 0.2; if (c.kind === 'keeper') W.pop(c.x, c.obj.position.y + 2.6, c.z, 'GO!', '#ff5c8a'); }
        continue;
      }
      const K = D.TUNE.keeper, sp = c.kind === 'keeper' ? Math.max(2.4, Math.min(onFoot() ? top * K.pace : K.max, K.max)) : Math.max(3.2, Math.min(onFoot() ? top * 0.86 : 9, 11.5));
      walk(c, p.x, p.z, sp, dt);
      W.animate(c.obj, sp, dt);
      if (c.kind !== 'sweet') { c.obj.userData.armR.rotation.x = 2.7 + Math.sin(c.t * 9) * 0.35; c.obj.userData.elbowR.rotation.x = 0.5; }  // the rolling pin, held high
      c.shout -= dt;
      if (c.shout <= 0) { c.shout = 2.6 + Math.random() * 1.6; sayAt(c.obj, G.text(pick(c.lines)), 2); }
      // the royal guard: street folk trip up anyone chasing their monarch
      if (fun().king && c.kind !== 'sweet') { const g = F.folk.find(a => Math.hypot(a.x - c.x, a.z - c.z) < 7); if (g) { sayAt(g.obj, 'Not on my corner, pal!', 2.4); W.pop(c.x, c.obj.position.y + 2.6, c.z, 'TRIP!', '#ffc21f'); c.won = true; endChase(c, true); continue; } }
      if (d < 1.25 && Math.abs(p.y - c.obj.position.y) < 2 && !(W.iframe && W.iframe())) { // caught (you were standing still, weren't you; a dodge slips past)
        if (c.kind !== 'sweet' && F.bonkShare(K.bonk, c.name)) { endChase(c, false); api.bump('caught'); continue; }   // that was the last of your health
        const cost = c.catchCost ? Math.min(Math.floor(s.money), c.catchCost) : 0;
        if (cost) { s.money -= cost; U.hud.bump('money'); }
        W.pop(p.x, p.y + 2.5, p.z, 'BONK!', '#ff5c8a'); W.shake(0.5); G.sfx.fail();
        if (c.kind !== 'sweet') { U.banner('💢 Caught by ' + c.name + '!', c.rival ? 'A long speech about loyalty cards, and a rolling pin: -' + Math.round(K.bonk * 100) + '% health.' : cost ? 'You paid ' + fmt$(cost) + ' for the damages, and it hurt: -' + Math.round(K.bonk * 100) + '% health.' : 'A firm bonk on the head: -' + Math.round(K.bonk * 100) + '% health. You\'re even.', 'fail'); api.bump('caught'); }
        endChase(c, false); continue;
      }
      if (left <= 0 || d > 60) { endChase(c, true); continue; }
    }
    if (F.chasers.length && !G.rt.race && !G.rt.chase) U.timer('💢 ' + name + (soon ? ' comes out in' : ''), soon || Math.max(0, worst));
  }
  const grudgeOn = pl => { const g = fun().grudges[pl.id]; return !!g && g > save().day; };
  // A shop that banned you: E offers to make peace (or to make it worse)
  F.shopGate = function (pl) {
    if (!pl.virtual || !grudgeOn(pl)) return null;
    return { t: '💢 ' + pl.name + ' (you\'re banned)', fn: () => banned(pl) };
  };
  async function banned(pl) {
    if (quiet()) return;
    const s = save(), cost = 10 + G.level() * 5;
    api.setBusy(true);
    try {
      const v = await U.choose({ title: '💢 ' + pl.name, text: 'A hand-drawn picture of you is taped to the door. It is not flattering. "DO NOT SERVE."', opts: [
        { t: '🙏 Say sorry with a gift (' + fmt$(cost) + ')', v: 'sorry' }, { t: '🤡 Prank them again', v: 'prank' }, { t: 'Walk away', v: '' }] });
      if (v === 'sorry') {
        if (s.money < cost) U.toast('You need ' + fmt$(cost) + ' for a decent apology.');
        else { s.money -= cost; U.hud.bump('money'); delete fun().grudges[pl.id]; G.sfx.cash(); U.banner('🤝 All is forgiven', pl.name + ' takes your picture off the door. Mostly.', 'done'); G.addHappy(2); G.dirty(); }
      } else if (v === 'prank') { api.setBusy(false); return F.prank(pl); }
    } finally { api.setBusy(false); }
  }
  F.canPrank = pl => !!pl && !!pl.virtual && !!D.KINDS[pl.kind] && !['metro', 'park', 'bank'].includes(pl.kind);
  F.prank = async function (pl) {
    if (quiet() || !F.canPrank(pl)) return;
    if (F.chasers.length || G.rt.race || G.rt.chase) { U.toast('One chase at a time!'); return; }
    if (!onFoot()) { U.toast('Pranks are done on foot. Tradition.'); return; }
    api.setBusy(true);
    let v = null;
    try { v = await U.choose({ title: '🤡 Prank ' + pl.name, text: 'A made-up shop, a real bad idea. The owner WILL come after you. Pick your mischief:', opts: D.PRANKS.map(x => ({ t: x.t, v: x.id })).concat([{ t: 'On second thought...', v: '' }]) }); }
    finally { api.setBusy(false); }
    const pr = D.PRANKS.find(x => x.id === v);
    if (!pr) return;
    api.bump('pranks');
    for (const k of Object.keys(pr.gain)) { if (k === 'energy') G.addEnergy(pr.gain[k]); else if (k === 'happy') G.addHappy(pr.gain[k]); else G.addStat(k, pr.gain[k], true); }
    U.banner('🤡 ' + pr.t.replace(/^\S+\s/, ''), pl.name + ' is not amused, and is coming out. RUN!', 'fail');
    G.sfx.alarm();
    // the owner bursts out of the door: a few steps towards the building from where you stand, never right on top of you
    const p = P();
    let dx = pl.x - p.x, dz = pl.z - p.z;
    const dd = Math.hypot(dx, dz) || 1;
    dx /= dd; dz /= dd;
    let kx = pl.pin.x + (pl.x - pl.pin.x) * 0.3, kz = pl.pin.z + (pl.z - pl.pin.z) * 0.3;
    if (Math.hypot(kx - p.x, kz - p.z) < 8) { const q = streetSpot(p.x, p.z, 9, 13); if (q && Math.hypot(q.x - p.x, q.z - p.z) >= 7) { kx = q.x; kz = q.z; } else { kx = p.x + dx * 9; kz = p.z + dz * 9; } }  // never right on top of you
    startKeeper(pl, { x: kx, z: kz, secs: 22, xp: pr.xp, ban: true });
    feat('prankster');
  };
  function startKeeper(pl, o) {
    const lines = (D.KEEPER_LINES[pl.kind] || []).concat(D.KEEPER_LINES.any);
    chase({ kind: 'keeper', obj: keeperObj(pl), x: o.x, z: o.z, name: pl.name, lines: o.lines || lines, secs: o.secs + D.TUNE.keeper.warn, wait: D.TUNE.keeper.warn, catchCost: o.rival ? 0 : 5 + G.level() * 2, giveUp: o.rival && D.RIVAL_GIVEUP, rival: o.rival,
      onEnd: won => {
        const f = fun();
        if (won) {
          api.bump('escapes'); G.addXp(o.xp || 15); G.addStat('cred', 0.1, true); G.sfx.done();
          U.feed('🏃', 'Lost them! ' + (o.ban ? pl.name + ' has banned you for 2 days.' : o.rival ? pl.name + ' went back to work. No hard feelings.' : 'Too slow, shopkeeper.'));
          if (o.ban) f.grudges[pl.id] = save().day + (G.rpg && G.rpg.bonus('forgive') >= 1 ? 1 : 2);
        } else delete f.grudges[pl.id];
        G.dirty();
      } });
  }
  // Made-up shops of the same trade as a business you own: their owners run out at you when you walk past.
  function updateRivals(dt) {
    rivalCool -= dt; shopT -= dt;
    if (shopT > 0 || rivalCool > 0 || calm() || F.chasers.length || quiet() || !onFoot() || G.rt.race || G.rt.chase || F.event) return;
    shopT = 1.2;
    const s = save(), kinds = new Set(Object.keys(s.biz).map(id => D.RIVALS[id]).filter(Boolean)), f = fun(), p = P();
    const angry = Object.keys(f.grudges).length;
    if (!kinds.size && !angry) return;
    for (const pl of W.places) {
      if (!pl.made) continue;
      const d = Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z);
      if (d > 15 || d < 4) continue;
      const rival = kinds.has(pl.kind), grudge = grudgeOn(pl);
      if (!rival && !grudge) continue;
      if (pl.rivalT && G.rt.t - pl.rivalT < 160) continue;
      pl.rivalT = G.rt.t; rivalCool = 50;
      const biz = Object.keys(s.biz).find(id => D.RIVALS[id] === pl.kind);
      const line = grudge ? 'YOU AGAIN!' : pick(D.RIVAL_LINES).replace('{biz}', biz ? G.BIZ[biz].n.toLowerCase() : 'shop');
      U.banner('💢 ' + pl.name + ' is coming out!', grudge ? 'They remember the prank. You have until they count to three!' : 'You did nothing wrong: your ' + (biz ? G.BIZ[biz].n.toLowerCase() : 'shop') + ' sells the same things. You have until they count to three!', 'fail');
      startKeeper(pl, { x: pl.pin.x, z: pl.pin.z, secs: 14, xp: 10, rival: !grudge, lines: [line].concat(grudge ? D.KEEPER_LINES.any : D.RIVAL_SHOUT) });
      return;
    }
  }

  // ------------------------------------------------------------------ banana peels, trampolines, air coins
  function updateProps(dt) {
    const p = P();
    propT -= dt;
    if (propT <= 0 && onStory()) {
      propT = 2;
      for (const list of [F.peels, F.pads]) for (let i = list.length - 1; i >= 0; i--) if (dist2(list[i], p) > 320) { removeProp(list[i]); list.splice(i, 1); }
      if (F.peels.length < 6) { const sp = W.randomWalkSpot(p.x, p.z, 25, 190, (x, z) => F.peels.every(k => Math.hypot(k.x - x, k.z - z) > 40)); if (sp) { const obj = W.propMesh('peel'); obj.scale.setScalar(1.5); place(obj, sp.x, sp.z, Math.random() * 6); W.scene.add(obj); F.peels.push({ x: sp.x, z: sp.z, obj }); } }
      if (F.pads.length < 3) {
        const k = kerbSpot(p.x, p.z, 40, 200);
        if (k && F.pads.every(q => Math.hypot(q.x - k.x, q.z - k.z) > 70)) {
          const obj = W.propMesh('pad'); place(obj, k.x, k.z, 0); W.scene.add(obj);
          const pad = { x: k.x, z: k.z, obj, coins: [], rest: 0 };
          airCoins(pad);
          F.pads.push(pad);
        }
      }
    }
    if (!onFoot()) return;
    const pl = W.player, sp = Math.hypot(pl.vel.x, pl.vel.z);
    for (let i = F.peels.length - 1; i >= 0; i--) {
      const k = F.peels[i];
      if (Math.hypot(k.x - p.x, k.z - p.z) < 1.0 && pl.grounded && sp > 4.5) {
        F.boost = 2.4; F.boostMul = 1.7;
        api.bump('slides');
        W.pop(p.x, p.y + 2.5, p.z, 'WHEEE!', '#ffc21f'); W.burst(p.x, p.y + 0.3, p.z, '🍌', 5, { spread: 3, up: 3 });
        G.sfx.slide(); G.addHappy(1);
        removeProp(k); F.peels.splice(i, 1);
      }
    }
    for (const q of F.pads) {
      q.rest -= dt;
      q.obj.scale.y = 1 + Math.max(0, q.rest - 19.4) * 1.2;
      if (q.rest <= 0 && !q.coins.length) airCoins(q);
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && pl.grounded && q.rest < 19.2) {
        pl.vy = 17.5; pl.grounded = false; pl.jumps = 1; q.rest = 20;
        api.bump('bounces');
        W.pop(p.x, p.y + 2.5, p.z, 'BOING!', '#ff5c8a'); G.sfx.boing();
      }
      for (let i = q.coins.length - 1; i >= 0; i--) {
        const c = q.coins[i];
        c.rotation.y = 0; c.material.rotation = Math.sin(G.rt.t * 3 + i) * 0.3;
        if (Math.hypot(c.position.x - p.x, c.position.z - p.z) < 1.5 && Math.abs(c.position.y - (p.y + 1)) < 1.6) {
          const amt = Math.round(4 * (1 + G.level() * 0.08));
          G.earn(amt); U.feed('🪙', '+' + fmt$(amt) + ' (air coin)'); U.hud.bump('money'); G.sfx.coin();
          W.burst(c.position.x, c.position.y, c.position.z, '✨', 4, { spread: 1.5, up: 1, size: 0.4, life: 0.5 });
          W.scene.remove(c); c.material.dispose(); q.coins.splice(i, 1);
        }
      }
    }
  }
  function airCoins(pad) { const gy = W.groundAt(pad.x, pad.z); for (const h of [3.2, 4.8, 6.2]) { const c = W.emojiSprite('🪙', 1.0); c.position.set(pad.x, gy + h, pad.z); W.scene.add(c); pad.coins.push(c); } }
  function removeProp(k) { W.removeObj(k.obj); for (const c of k.coins || []) { W.scene.remove(c); c.material.dispose(); } }
  W.onBounce = () => { api.bump('bounces'); const p = P(); W.pop(p.x, p.y + 2.5, p.z, 'BOING!', '#ff5c8a'); G.sfx.boing(); };

  // cars in traffic (cft-world W.trafficAt): what = 'bounce' (n = bounces in a row) | 'crash' (your car, n = m/s) | 'bonk' (it drove into you)
  const DRIVER = { bounce: ['My roof!', 'Is that a person?!', 'This is not a trampoline!', 'That\'s not a bouncy castle!', 'Do it again!', 'Ten out of ten!'],
    crash: ['My bumper!', 'It\'s a rental!', 'Bumper cars! Yes!', 'I just washed it!', 'Hey! Easy!'], bonk: ['Sorry! So sorry!', 'You came out of nowhere!', 'Oops!'] };
  W.onTraffic = (c, what, n) => {
    const p = P();
    if (what === 'bounce') { api.bump('bounces'); W.pop(p.x, p.y + 2.5, p.z, n > 1 ? 'BOING x' + n + '!' : 'BOING!', n > 3 ? '#ffc21f' : '#ff5c8a', Math.min(1.4, 0.8 + n * 0.1)); if (n > (save().counters.bestchain || 0)) api.bumpTo('bestchain', n); G.sfx.boing(); }
    else W.pop(p.x, p.y + 2.3, p.z, what === 'bonk' ? 'BONK!' : 'CRUNCH!', '#ff9f43', 0.9), G.sfx.boing();
    if (!(c.sayT > performance.now())) { c.sayT = performance.now() + 2500; W.say(c.obj, pick(DRIVER[what]), 1.8); }
  };

  // ------------------------------------------------------------------ random street events
  function startEvent(id) {
    const def = D.EVENTS.find(e => e.id === id), p = P(), home = G.homeSpot();
    if (!def || F.event) return false;
    const inView = q => { const c = W.camera.position, dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(W.cam.yaw) * dx - Math.cos(W.cam.yaw) * dz) / d > 0.72 && ![0.35, 0.6, 0.85].some(k => W.heightAt(c.x + dx * k, c.z + dz * k) > 6); };
    const spot = (a, b) => { let any = null; for (let i = 0; i < 14; i++) { const q = streetSpot(p.x, p.z, a, b); if (!q || Math.hypot(q.x - home.x, q.z - home.z) <= 15) continue; if (inView(q)) return q; any = any || q; } return any; };   // where you are looking, if there is room
    const ev = { id, def, t: 0, secs: 30, objs: [] };
    if (def.chaos) { if (!G.chaos || !G.chaos.startEvent(id, ev)) return false; ev.chaos = true; }   // the chaos update's events (cft-chaos.js)
    else if (def.wacky) { if (!G.wacky || !G.wacky.startEvent(id, ev)) return false; ev.wacky = true; }   // cft-wacky.js
    else if (id === 'moneyrain') {
      const c = spot(12, 30); if (!c) return false;
      ev.x = c.x; ev.z = c.z; ev.e = '💸'; ev.secs = 40;
      for (let i = 0; i < 16; i++) { const s = W.randomWalkSpot(c.x, c.z, 0, 20) || c; api.spawnPickup(i % 6 === 5 ? 'cash' : 'coin', s.x + rnd(-1, 1), s.z + rnd(-1, 1)); }
      W.burst(c.x, W.groundAt(c.x, c.z) + 3, c.z, '💵', 12, { spread: 6, up: 7, grav: 5, life: 1.6 });
    } else if (id === 'flashmob') {
      const c = spot(14, 30), peds = W.life.peds.filter(q => !q.ctl && q.type !== 'bike' && Math.hypot(q.obj.position.x - p.x, q.obj.position.z - p.z) < 60).slice(0, 8);
      if (!c || peds.length < 3) return false;
      ev.x = c.x; ev.z = c.z; ev.e = '🕺'; ev.secs = 32; ev.peds = peds;
      peds.forEach((q, i) => { q.ctl = true; q.keep = true; const a = i / peds.length * 6.283; q.mx = c.x + Math.cos(a) * 3.2; q.mz = c.z + Math.sin(a) * 3.2; q.e = { x: q.obj.position.x, z: q.obj.position.z, obj: q.obj }; });
    } else if (id === 'ufo') {
      const c = spot(20, 45); if (!c) return false;
      ev.x = c.x; ev.z = c.z; ev.e = '🛸'; ev.secs = 55; ev.under = 0;
      const g = new THREE.Group(), saucer = W.propMesh('ufo'); saucer.castShadow = false;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 4.2, 15, 20, 1, true).translate(0, -7.5, 0), new THREE.MeshBasicMaterial({ color: 0x9fffe0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      g.add(saucer, beam); g.position.set(c.x, W.groundAt(c.x, c.z) + 15.5, c.z);
      W.scene.add(g); ev.ufo = g; ev.objs.push(g);
    } else if (id === 'goose') {
      const c = spot(16, 28); if (!c) return false;
      ev.m = spawnMonster('goose', c.x, c.z, { event: 34, aggro: 60 }); ev.secs = 34; ev.e = '🪿';
    } else if (id === 'slimes') {
      const c = spot(20, 38); if (!c) return false;
      ev.x = c.x; ev.z = c.z; ev.e = '🟢'; ev.secs = 60;
      for (let i = 0; i < 4; i++) spawnMonster('slime', c.x + rnd(-4, 4), c.z + rnd(-4, 4), { event: 60, aggro: 26 });
    } else if (id === 'pigeonzilla') {
      const c = spot(35, 60); if (!c) return false;
      ev.m = spawnMonster('pigeon', c.x, c.z, { event: 90, aggro: 45 }); ev.secs = 90; ev.e = '🐦';
    } else if (id === 'crate') {
      const c = spot(16, 38); if (!c) return false;
      ev.x = c.x; ev.z = c.z; ev.e = '🪂'; ev.secs = 60; ev.fall = 14;
      const g = new THREE.Group(), crate = W.propMesh('crate'), chute = W.propMesh('chute');
      g.add(crate, chute); ev.chute = chute;
      g.position.set(c.x, W.groundAt(c.x, c.z) + 42, c.z);
      W.scene.add(g); ev.crate = g; ev.objs.push(g);
    } else if (id === 'dogs') {
      ev.e = '🐕'; ev.secs = 40; ev.dogs = [];
      for (let i = 0; i < 5; i++) { const c = spot(14, 30); if (!c) continue; const obj = W.animal('dog', [0xc8894a, 0x2b2b2b, 0xf0e6d6, 0x8a5a2b, 0xd9b38c][i]); place(obj, c.x, c.z); W.scene.add(obj); ev.objs.push(obj); ev.dogs.push({ obj, x: c.x, z: c.z, woof: 1 + i }); }
      if (!ev.dogs.length) return false;
    } else return false;
    F.event = ev;
    api.bump('events');
    U.banner(def.n, def.sub, 'day');
    G.sfx.tick();
    return true;
  }
  F.startEvent = startEvent;
  // ---- WHEN SOMETHING WEIRD HAPPENS (2026-12-31, the user: "playing this version for hours, and have only seen one or two things that I
  // would call weird"). One clock for all of it: the hands-on ones (cft-wacky.js, cft-weird.js), glitches and showers (cft-chaos.js), the small
  // surprises (cft-surprise.js) and the sky whale. It counts play time only. When it is time and nothing is in the way (inTheWay), there is a
  // little sign in front of you (omen) and then it starts, in view. What fails to start is replaced by the next one at once.
  // Ordinary trouble (goose, slimes, Pigeonzilla, the crate) has a slower clock of its own: it used to use up the weird turns.
  const WH = D.TUNE.whimsy, span = a => a[0] + Math.random() * (a[1] - a[0]), PLAIN = ['goose', 'slimes', 'pigeonzilla', 'crate'];
  let whim = span(WH.first), plainT = span(WH.plain), clearT = 0, fightT = 0, omen = null, seen = [];
  const weird = def => !PLAIN.includes(def.id);
  F.whim = { left: () => whim, set: s => { whim = s; eventT = 0; omen = null; plainT = Math.max(plainT, s + 60); }, done: k => { whim = span(WH.every) * (k || 1); omen = null; } };
  // a talk, a scene, a chase, a boss, a mini game, the quiet last missions, a menu: nothing weird starts now. The word says which (tests)
  // a boss fight is a boss close by AND blows (yours or his) in the last WH.boss seconds, or he has only just turned up. One you ignore, or that only
  // stands somewhere in the next street, stops nothing: that alone used to keep the city normal for 45 minutes of an hour
  let bossT = -1;
  const bossFight = () => {
    const p = P(), t = G.rt.t, near = !!(G.camp && G.camp.megaNear(70)) || !!(G.payback && G.payback.fighting && G.payback.fighting()) || F.monsters.some(m => !m.dead && m.def.boss && Math.hypot(m.x - p.x, m.z - p.z) < 40);
    if (!near) { bossT = -1; return false; } if (bossT < 0 || bossT > t) bossT = t; return t - Math.max(bossT, lastHitT, lastHurt) < WH.boss;
  };
  const inTheWay = F.whimBlock = () => {
    if (quiet()) return 'busy'; if (calm() || (window.CFT_TEST && window.CFT_TEST.noWhimsy)) return 'test'; if (!onStory()) return 'first mission';
    if (F.dying || W.cine || (G.dreaming && G.dreaming()) || (U.talking && U.talking())) return 'scene'; if (G.rt.race || G.rt.chase || F.chasers.length) return 'chase';
    if (G.camp && G.camp.inIntro && G.camp.inIntro()) return 'opening'; if (bossFight()) return 'boss';
    if (G.life && G.life.hush()) return 'quiet mission'; if ((G.snag && G.snag.g) || (G.build && G.build.on && (G.build.on() || G.build.raiding()))) return 'mini game'; if (G.super && G.super.on) return 'power'; return '';
  };
  // the next one: mostly something to play with, the favourites most often, nothing you had just now
  function nextWeird() {
    const night = isNight(), lv = G.level(), foot = onFoot() && W.ride().mode !== 'drive', luck = Math.random(), l = [], ok = e => (!e.day || !night) && (!e.lvl || lv >= e.lvl) && !seen.slice(e.wacky ? -WH.apart : -3).includes(e.id);
    const draw = q => { let tot = 0; for (const e of q) tot += e.w; let r = Math.random() * tot; for (const e of q) { if (r < e.w) return e; r -= e.w; } return null; };
    const hands = G.wacky && foot ? D.EVENTS.filter(e => e.wacky && ok(e) && G.wacky.fits(e.id)) : [], other = D.EVENTS.filter(e => !e.wacky && weird(e) && ok(e) && G.allow(e.chaos ? 'chaosEvents' : 'events'));
    const fav = D.EVENTS.filter(e => D.WACKY.favs.includes(e.id) && foot && G.wacky && G.wacky.fits(e.id) && !seen.slice(-WH.favApart).includes(e.id));
    if (luck < WH.small && foot) l.push('small'); else if (luck < WH.small + WH.whale) l.push('whale'); else if (luck < WH.small + WH.whale + WH.hands || !other.length) { if (fav.length && Math.random() < WH.fav) l.push(pick(fav)); } else l.push(draw(other));
    for (let i = 0; i < 5; i++) { const e = draw(hands.filter(q => !l.includes(q))); if (e) l.push(e); }
    const e = draw(other.filter(q => !l.includes(q))); if (e) l.push(e); l.push('small', 'whale'); return l.filter(Boolean);
  }
  function startWeird(l) {
    for (const e of l) {
      if (e === 'small') { if (G.surprise && G.surprise.any()) return true; continue; }
      if (e === 'whale') { if (G.chaos && G.chaos.whale && G.chaos.whale()) { F.whim.done(WH.short); return true; } continue; }
      if (startEvent(e.id)) { seen.push(e.id); if (seen.length > 24) seen.shift(); return true; }
    }
    return false;
  }
  // a boss in the street, or one little fight after the other, holds it back for WH.wait seconds, not longer: a MEGA that follows you about kept the city normal for minutes on
  // end (2026-12-31). A duel (cft-payback.js: insurance man, king, street bosses, the tax man) is never disturbed
  let overT = 0;
  function weirdTick(dt) {
    const p = P(); let why = inTheWay(); const duel = G.payback && G.payback.fighting && G.payback.fighting(); if (whim > 0) overT = 0; else if ((why === 'boss' && !duel) || (!why && fightT > 0)) overT += dt;
    const due = overT > WH.wait; if (why === 'boss' && !duel && due) why = '';
    if (why) { clearT = 0; omen = null; return; }
    clearT += dt; fightT = F.monsters.some(m => !m.dead && m.mad > G.rt.t && Math.hypot(m.x - p.x, m.z - p.z) < 14) ? fightT + dt : 0;
    if (whim > 0 || clearT < WH.after || (fightT > 0 && fightT < WH.fight && !due) || (G.surprise && G.surprise.now)) return;   // not on the last word of a talk; a fight gets a while to end
    if (!omen) {   // the sign: three rising notes and sparkles in the air ahead of you
      omen = { t: WH.omen, n: 0 }; return;
    }
    omen.t -= dt; const k = 1 - omen.t / WH.omen;
    if (k > omen.n / 3 && omen.n < 3) { omen.n++; const f = W.cam.yaw, d = 6, x = p.x - Math.sin(f) * d, z = p.z - Math.cos(f) * d, y = p.y + 1.2 + omen.n * 0.8, s = G.chaos && G.chaos.synth; if (s) { const h = [523, 659, 988][omen.n - 1]; s.chirp(h, h * 1.02, 0.35, 'triangle', 0.09); } W.burst(x, y, z, pick(['✨', '🌀', '⭐']), 4, { spread: 1.6, up: 2.4, grav: 1.5, size: 0.55, life: 1.1 }); if (omen.n === 3) W.pop(x, y + 0.8, z, pick(D.WACKY.omen), '#ffd54a', 1.3); }
    if (omen.t > 0) return;
    omen = null; if (!startWeird(nextWeird())) whim = 4;
  }
  F.endEvent = () => endEvent();
  function endEvent() {
    const ev = F.event; if (!ev) return;
    if (ev.chaos && G.chaos) G.chaos.endEvent(ev);
    if (ev.wacky && G.wacky) G.wacky.endEvent(ev);
    for (const o of ev.objs) if (o.parent) W.removeObj(o);
    if (ev.peds && !ev.chaos) for (const q of ev.peds) { q.ctl = false; q.keep = false; const a = W.agentOn(q.obj.position.x, q.obj.position.z, false); if (a) { a.off = q.a.off; q.a = a; } }
    F.event = null; if (weird(ev.def)) F.whim.done(); else { whim = Math.max(whim, 14); plainT = span(WH.plain); }
    eventT = 40 + Math.random() * 35;
  }
  function updateEvent(dt) {
    const s = save(), p = P();
    if (!F.event || !weird(F.event.def)) whim -= dt;
    if (!F.event) {
      weirdTick(dt); plainT -= dt; if (F.event) return;
      eventT -= dt;
      if (eventT > 0 || inTheWay() || !G.allow('events')) return;
      eventT = 12; // try again soon if nothing could start here
      const night = isNight(), lv = G.level();
      const wantUfo = s.m['s-ufo'] && s.m['s-ufo'].s === 'active' && !(s.counters.ufos > (s.m['s-ufo'].b || 0));
      if (wantUfo && startEvent('ufo')) return;   // a mission waits for it
      if (plainT > 0 || whim < 40 || (G.surprise && G.surprise.now)) return;
      const pool = D.EVENTS.filter(e => PLAIN.includes(e.id) && (!e.day || !night) && (!e.lvl || lv >= e.lvl)); if (pool.length) startEvent(pick(pool).id);
      return;
    }
    const ev = F.event;
    ev.t += dt;
    if (ev.chaos) { if ((G.chaos && G.chaos.updateEvent(ev, dt)) || ev.t >= ev.secs) endEvent(); return; }
    if (ev.wacky) { if (!G.wacky || G.wacky.updateEvent(ev, dt) || ev.t >= ev.secs) endEvent(); return; }
    if (ev.id === 'flashmob') {
      for (const q of ev.peds) {
        if (!q.obj.parent) continue;
        const left = walk(q.e, q.mx, q.mz, 3.4, dt);
        if (left > 0.4) W.animate(q.fig, 3.4, dt); else { q.obj.rotation.y = Math.atan2(q.e.x - ev.x, q.e.z - ev.z); W.animate(q.fig, 0, dt, 'dance'); }
      }
      if (Math.random() < dt * 1.5) W.burst(ev.x + rnd(-3, 3), W.groundAt(ev.x, ev.z) + 2.5, ev.z + rnd(-3, 3), pick(['🎵', '🎶', '✨']), 1, { spread: 0.5, up: 2, grav: 1, life: 1.2 });
    } else if (ev.id === 'ufo') {
      const g = ev.ufo, d = Math.hypot(ev.x - p.x, ev.z - p.z);
      g.rotation.y += dt * 1.5;
      g.position.y = W.groundAt(ev.x, ev.z) + 15.5 + Math.sin(ev.t * 1.3) * 0.6 + (ev.leave ? ev.leave * ev.leave * 60 : 0);
      if (ev.leave != null) { ev.leave += dt; if (ev.leave > 1.6) endEvent(); return; }
      if (d < 4) {
        ev.under += dt;
        if (Math.random() < dt * 8) W.burst(p.x, p.y + 0.5, p.z, '✨', 1, { spread: 1.5, up: 5, grav: -3, life: 1 });
        if (ev.under > 1.6) {
          W.player.vy = 13; W.player.grounded = false; W.player.jumps = 2;
          api.bump('ufos'); G.addXp(60); G.addStat('smarts', 0.25, true);
          api.spawnPickup('gem', ev.x + 2, ev.z);
          U.banner('👽 Close encounter!', 'They beamed you up a bit, took a selfie and left a gem. Polite, really.', 'done');
          G.sfx.level(); G.log('Met the visitors', '🛸'); feat('abducted');
          ev.leave = 0; G.dirty();
        }
      } else ev.under = 0;
    } else if (ev.id === 'crate') {
      const gy = W.groundAt(ev.x, ev.z);
      if (ev.fall > 0) { ev.fall -= dt; ev.crate.position.y = gy + Math.max(0, ev.fall) * 3; ev.crate.rotation.y = Math.sin(ev.t * 1.5) * 0.3; if (ev.fall <= 0) { ev.chute.visible = false; W.burst(ev.x, gy + 0.3, ev.z, '💨', 5, { spread: 2.5, up: 1 }); G.sfx.tick(); } }
      else if (Math.hypot(ev.x - p.x, ev.z - p.z) < 2.4) {
        const lv = G.level(), r = Math.random();
        const cash = Math.round(rnd(25, 60) * (1 + lv * 0.12));
        G.addMoney(cash, 'from the mystery crate');
        if (G.rpg) G.rpg.drop('crate');
        if (r < 0.35 && !save().owned.w_chicken) { save().owned.w_chicken = true; save().equip.weapon = save().equip.weapon || 'w_chicken'; U.banner('🐔 A rubber chicken!', 'It was in the crate. It squeaks. Press F to bonk with it.', 'done'); }
        else if (r < 0.7) G.addSticker();
        else { G.giveItem('energybar', 2); U.feed('🍫', '2 energy bars'); }
        W.burst(ev.x, gy + 1, ev.z, '🎉', 10, { spread: 4, up: 5 }); G.sfx.done(); api.bump('crates');
        endEvent(); G.dirty(); return;
      }
    } else if (ev.id === 'dogs') {
      ev.dogs.forEach((dg, i) => {
        const a = i / ev.dogs.length * 6.283 + ev.t * 0.4, tx = p.x + Math.cos(a) * 2.2, tz = p.z + Math.sin(a) * 2.2;
        const e = { x: dg.x, z: dg.z, obj: dg.obj }, left = walk(e, tx, tz, 13, dt, 0.3); dg.x = e.x; dg.z = e.z;
        W.animate(dg.obj, left > 0.5 ? 6 : 0, dt);
        dg.woof -= dt; if (dg.woof <= 0) { dg.woof = 4 + Math.random() * 5; sayAt(dg.obj, pick(['Woof!', 'Arf!', 'Bork!', '*sniff sniff*', 'WOOF']), 1.4); }
      });
      if (ev.t > ev.secs - 0.1) { G.addHappy(6); G.addStat('charm', 0.2, true); U.feed('🐕', 'The dogs loved you. +6 😊'); }
    } else if ((ev.id === 'goose' || ev.id === 'pigeonzilla') && ev.m) {
      if (!F.monsters.includes(ev.m)) { if (ev.id === 'goose' && !ev.m.dead && !ev.m.touched) { feat('goosed'); U.feed('🪿', 'You outran the goose. Legend.'); } endEvent(); return; }
    }
    if (ev.t >= ev.secs) {
      if (ev.id === 'goose' && ev.m && !ev.m.touched && !ev.m.dead) { feat('goosed'); U.feed('🪿', 'The goose lost interest. You live to honk another day.'); }
      endEvent();
    }
  }
  async function joinMob() {
    const ev = F.event;
    if (!ev || ev.joined || quiet()) return;
    ev.joined = true; ev.secs += 25;
    const sc = await U.dance(5, 0.9);
    api.bump('mobs');
    if (sc >= 0.6) { G.addHappy(8); G.addStat('charm', 0.3, true); G.addMoney(Math.round(rnd(8, 20) * (1 + G.level() * 0.1)), 'in the hat'); U.banner('🕺 You were the star!', 'The whole street clapped. ' + Math.round(sc * 100) + '% on beat.', 'done'); U.confetti(); }
    else { G.addHappy(3); U.feed('🕺', 'Two left feet, but everyone cheered anyway. +3 😊'); }
    if (F.event === ev) ev.secs = ev.t + 4;
  }
  F.fortune = function () {
    const f = pick(D.FORTUNES), p = P();
    U.banner('🔮 ' + f.t, 'So says the fortune teller.', 'day');
    if (f.do === 'coins') for (let i = 0; i < 6; i++) { const s = W.randomWalkSpot(p.x, p.z, 6, 30); if (s) api.spawnPickup('coin', s.x, s.z); }
    else if (f.do === 'goose') later(4000, () => startEvent('goose'));
    else if (f.do === 'charm') G.addStat('charm', 0.5);
    else if (f.do === 'slimes') later(4000, () => startEvent('slimes'));
    else if (f.do === 'sticker') G.addSticker();
    else if (f.do === 'ufo') later(4000, () => startEvent('ufo'));
    else if (f.do === 'speed') { F.boost = 45; F.boostMul = 1.3; }
    else if (f.do === 'peels') for (let i = 0; i < 5; i++) { const s = W.randomWalkSpot(p.x, p.z, 8, 45); if (s) { const obj = W.propMesh('peel'); obj.scale.setScalar(1.5); place(obj, s.x, s.z, Math.random() * 6); W.scene.add(obj); F.peels.push({ x: s.x, z: s.z, obj }); } }
  };

  // ------------------------------------------------------------------ hooks for the game
  F.speedMul = () => (F.boost > 0 ? F.boostMul : 1);
  F.happyBonus = () => Math.min(8, fun().crushes.length * 2) + (fun().king ? 4 : 0);
  F.interaction = function (p) {
    if (F.event && F.event.id === 'flashmob' && !F.event.joined && Math.hypot(F.event.x - p.x, F.event.z - p.z) < 7) return { t: '🕺 Join the flash mob', fn: joinMob };
    for (const a of F.folk) if (!a.up && Math.hypot(a.x - p.x, a.z - p.z) < 3.2) return { t: '🧡 ' + a.d.n, fn: () => folkMenu(a) };
    for (const a of F.sweet.values()) if (!a.mad && Math.hypot(a.x - p.x, a.z - p.z) < 3) return { t: '💕 ' + a.c.name, fn: () => sweetMenu(a) };
    return null;
  };
  const gplace = {};
  F.markers = function (out) {
    const f = fun(), p = P();
    for (const a of F.folk) out.push({ x: a.x, z: a.z, color: '#ff8a3d', r: 5, emoji: '🧡', ring: '#fff', kind: 'people' });
    for (const c of f.crushes) { const q = G.xz(c); out.push({ x: q.x, z: q.z, color: '#ff5c8a', r: 5.5, emoji: '💕', ring: '#fff', kind: 'people' }); }
    for (const m of F.monsters) { if (m.guard) continue; out.push({ x: m.x, z: m.z, color: m.def.boss ? '#9b5cf6' : m.def.rare ? '#d6dbe3' : m.champ ? '#3b82f6' : '#35e06a', r: m.def.boss || m.def.rare ? 8 : 4, emoji: m.def.boss ? '👑' : m.def.rare ? '💀' : '', ring: '#1f1a3d', edge: !!(m.def.boss || m.def.rare), kind: 'fight', top: !!(m.def.boss || m.def.rare) }); }
    for (const pl of W.places) if (pl.kind === 'metro' && !pl.virtual && Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z) < 700) { const open = F.metroOpen(pl); out.push({ x: pl.pin.x, z: pl.pin.z, color: open ? '#1971c2' : '#ff3b30', r: 6.5, emoji: open ? '🚇' : '💀', ring: '#fff', edge: !open, kind: 'move' }); }
    if (f.wallet) { const q = G.xz(f.wallet); out.push({ x: q.x, z: q.z, color: '#ffd54a', r: 7, emoji: '👛', ring: '#1f1a3d', edge: true }); }
    for (const c of F.chasers) out.push({ x: c.x, z: c.z, color: '#ff3b30', r: 6, emoji: '💢', ring: '#fff', edge: true });
    for (const q of F.pads) out.push({ x: q.x, z: q.z, color: '#ff5c8a', r: 3.5, ring: '#1f1a3d', kind: 'secret' });
    for (const id of Object.keys(f.grudges)) { const pl = gplace[id] || (gplace[id] = W.places.find(x => x.id === id)); if (pl && f.grudges[id] > save().day && Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z) < 500) out.push({ x: pl.pin.x, z: pl.pin.z, color: '#ffffff', r: 5.5, emoji: '💢', ring: '#ff3b30', kind: 'shop' }); }
    const ev = F.event, sm = G.surprise && G.surprise.at && G.surprise.at();
    if (sm) out.push({ x: sm.x, z: sm.z, color: '#ffc21f', r: 6, emoji: '✨', ring: '#1f1a3d', edge: true });
    if (ev && ev.x != null) out.push({ x: ev.x, z: ev.z, color: '#ffc21f', r: 8, emoji: ev.e, ring: '#1f1a3d', edge: true });
    if (f.king) for (const k of G.rt.pickups) if (!k.dead && k.type === 'gem') out.push({ x: k.x, z: k.z, color: '#c9f1ff', r: 6, emoji: '💎', ring: '#1f1a3d', edge: true });
  };
  F.newDay = function (parts) {
    const s = save(), f = fun(), lv = G.level();
    for (const id of Object.keys(f.grudges)) if (f.grudges[id] <= s.day) delete f.grudges[id];
    let gifts = 0;
    for (let i = f.crushes.length - 1; i >= 0; i--) {
      const c = f.crushes[i];
      if (s.day - c.seen > 1) c.love -= G.rpg && G.rpg.bonus('fade') >= 1 ? 3 : 6;
      if (c.love <= 0) { f.crushes.splice(i, 1); G.log(D.FLIRT.gone.replace('{n}', c.name), '💔'); parts.push('💔 ' + c.name + ' moved on'); continue; }
      if (c.love >= 55 && Math.random() < 0.4) gifts += Math.round(rnd(5, 14) * (1 + lv * 0.1));
    }
    countSweet();
    if (gifts) { G.earn(gifts); parts.push('💕 gifts ' + fmt$(gifts)); }
    if (f.king) { const t = Math.round((20 + Math.min(100, f.hearts) * 0.6) * (1 + lv * 0.1)); G.earn(t); parts.push('👑 tribute ' + fmt$(t)); }
  };
  F.summary = function () {
    const s = save(), f = fun(), p = P(), c = s.counters;
    const next = D.FOLK_TITLES.find(t => t[0] > f.hearts);
    return {
      hearts: f.hearts, king: f.king || '', folkTitle: f.king ? f.king + ' of the Streets' : titleOf(D.FOLK_TITLES, f.hearts), nextAt: next ? next[0] : 0, nextTitle: next ? next[1] : '', crownAt: D.CROWN_AT,
      crushes: f.crushes.map(x => { const q = G.xz(x); return { id: x.id, name: x.name, love: Math.round(x.love), dist: Math.round(Math.hypot(q.x - p.x, q.z - p.z)), seen: s.day - x.seen, lat: x.lat, lon: x.lon }; }),
      crushTitle: titleOf(D.CRUSH_TITLES, f.crushes.length),
      grudges: Object.keys(f.grudges).filter(id => f.grudges[id] > s.day).map(id => { const pl = W.places.find(x => x.id === id); return { name: pl ? pl.name : 'A shop somewhere', days: f.grudges[id] - s.day }; }),
      bonks: c.bonks || 0, monsterTitle: titleOf(D.MONSTER_TITLES, c.bonks || 0), weapon: weapon(), pranks: c.pranks || 0, escapes: c.escapes || 0, caught: c.caught || 0,
      flirts: c.flirts || 0, dates: c.dates || 0, helped: c.helped || 0, slides: c.slides || 0, bounces: c.bounces || 0, ufos: c.ufos || 0, jokes: c.jokes || 0, events: c.events || 0,
      night: isNight(), monstersOut: F.monsters.length,
    };
  };
  F.tick = function (dt, paused) {
    if (!alive) return;
    if (paused) { syncWeapon(); return; }   // what you pick in the wardrobe or buy in a shop is in your hand at once (2026-12-28)
    inputTick(); impactTick(); holdTick(); tallTick();
    cool -= dt; slow -= dt;
    if (buffered && cool <= 0) { const b = buffered; buffered = null; if (G.rt.t - b.t < 0.4) F.attack(b.yaw); }
    if (F.boost > 0) { F.boost -= dt; if (Math.random() < dt * 14) W.burst(P().x, P().y + 0.2, P().z, '💨', 1, { spread: 0.6, up: 0.6, size: 0.4, life: 0.4 }); }
    syncWeapon();
    if (W.reachMarker) W.reachMarker(onFoot() && !F.dying && save().settings.reach !== false ? (G.aim && G.aim.reachInfo && G.aim.reachInfo()) || F.reachInfo() : null);   // the bonk reach on the ground
    updateMonsters(dt); nookTick(dt); openTick();
    updateShots(dt);
    updateSweet(dt);
    updateFolk(dt);
    updateChasers(dt);
    updateRivals(dt);
    updateProps(dt);
    updateEvent(dt);
    foeTick(dt);
    const sun = G.payback && G.payback.sunny() ? D.PAYBACK.sun : null;   // photosynthesis (cft-payback.js)
    if (!F.dying && G.rt.t - lastHurt > (sun ? sun.delay : TM.regenDelay)) F.heal(F.maxHp() * TM.regen * (sun ? sun.mul : 1) * dt * (G.camp && G.camp.megaNear(D.TUNE.camp.megaReach) ? D.TUNE.camp.megaHeal : 1));  // catching your breath (slower beside a MEGA)
    if (hp() > F.maxHp()) fun().hp = F.maxHp();
    guardT -= dt;
    if (guardT <= 0) { guardT = 1; guardTick(); walletTick(); }
    if (slow <= 0) { slow = 1; api.bumpTo('weapons', Object.keys(save().owned).filter(k => D.ITEMS[k] && D.ITEMS[k].weapon).length); }
  };
  F.rideChanged = function () { weaponOn = undefined; };
  F.destroy = function () { alive = false; for (const ev of ['keydown', 'mousedown', 'pointerdown', 'touchstart']) window.removeEventListener(ev, onInput, { capture: true }); };
  fun(); countSweet();
  return F;
}

window.CFTFun = { attach };
})();
