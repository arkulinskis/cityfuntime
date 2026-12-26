/* City Fun Time: the campaign update (2026-11-18). The user: "leave little secrets around town: analyse the map and find
   where there are tight locations between buildings, so nosy people can get them. Redesign the HUD; add map size. Ranged
   attacks limited in quantity, run around town to get more. Mega monsters bigger than buildings, hard to kill, weak spots
   temporarily exposed, scaled to your level (gear helps). A campaign: the first 90 seconds a countdown, immortal, every
   monster chases you, complete chaos, then you're next to your home and the world is peaceful. 1 mission, then 3 more,
   never more than 5 on the map. The world starts calm and every mission adds a crazy thing. Everything jumpable and
   bouncy. Fire and extinguishers. Water powers and lightning powers."

   const K = CFTCamp.attach(G, api)   by cft-game.js after G.chaos (G.camp = K). api: {bump, bumpTo, spawnPickup, setBusy, travel, setState}
   The campaign:  K.introPending() / K.startIntro() (cft-game.js startWorld) · K.inIntro() · K.immortal() + K.shrug(n) (cft-fun.js F.hurt)
                  K.allow(id) (= G.allow: which crazy things are out, D.CAMPAIGN.WILD; cft-life.js decides, by stage and noise) · K.capOpen(ids) (G.openMissions)
   Ammo:          K.useAmmo(w) (cft-fun.js F.attack, ranged weapons; out of ammo = you bonk with the launcher) · K.collect(pickup)
   Powers:        K.power('water' | 'volt' | 'ice' | 'fire' | 'earth' | 'spirit' | 'foam', down) (cft-aim: elements; the smart button:
                  tools) · K.charges(). Every element costs one elemental token (c.elem, 2026-12-18).
   Mega figments: K.meleeHit(p, f, w, lined) (F.attack) · K.shotHit(shot, pos) (cft-chaos.js updateShots) · K.spawnMega(x, z, def)
   Fire:          K.spawnFire(x, z, size) · W.onWreckFire · K.fires
   Secrets:       found by reading every block's building footprints for tight gaps (analyseSub) · K.interaction(p) (E)
   Bouncy world:  W.stompHook / W.onPropBounce / W.onWallJump / W.onMantle (cft-world.js updatePlayer)
   K.tick(dt, paused) · K.markers(list) · K.summary() (phone app Campaign) · K.destroy()
   Data: D.CAMPAIGN, D.TUNE.camp, pickups ammo / water / volt / foam (cft-content.js). State: save.camp {intro 'todo' | 'run' |
   'done', left, ammo, water, volt, foam, secrets {id: day}, shown [], seen, megaT}. Counters: secrets, fires_out, megas, zaps,
   walljumps, bounces, bestchain, stomps. Tests: tools/live/camptest.js (game_test.py --camp); pictures --campshots. */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, CP = D.CAMPAIGN, T = D.TUNE.camp, F = G.fun;
  const LOW = !W.renderer.shadowMap.enabled;
  const save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const gy = (x, z) => W.standAt(x, z);
  const K = { megas: [], fires: [], spots: [], stash: new Map(), storm: null };
  const WILD_IDX = {}; CP.WILD.forEach((w, i) => { WILD_IDX[w.id] = i; });
  let alive = true, tier = 0, tierT = 0, hudT = 0, cratesT = 0, fireT = rnd(T.fireEvery[0], T.fireEvery[1]), stormT = rnd(T.stormEvery[0], T.stormEvery[1]);
  let shrugT = 0, pwCd = 0, spraying = false, sprayFx = 0, introEv = 0, introFire = 0, introPanic = 0, introMega = 75, introChamp = 40, analyseT = 0, secretT = 0, hintSaid = false;
  const crates = [], orbs = [], foams = [];
  const analysed = new WeakSet();
  const calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm);
  // older test suites (and screenshots) run with the whole world switched on and no mission cap
  const bypass = () => !!(window.CFT_TEST && !window.CFT_TEST.campaign);
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';
  const onFoot = () => W.ride().mode !== 'drive';
  const lvl = () => G.level();
  const lvlMul = () => D.calc.dmgMul(lvl());   // your damage grows like this (cft-fun.js F.attack)
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const mayhem = k => { if (G.chaos) G.chaos.add(k); };
  const sfx = k => { if (G.chaos && G.chaos.sfx && G.chaos.sfx[k]) G.chaos.sfx[k](); };
  const later = (ms, fn) => setTimeout(() => { if (alive) fn(); }, ms);
  function st() {
    const s = save();
    if (!s.camp || typeof s.camp !== 'object') s.camp = { intro: 'done', veteran: true };   // a save from before the campaign: keeps the whole crazy world it had
    const c = s.camp;
    if (!c.intro) c.intro = 'done';
    if (typeof c.left !== 'number' || c.left > CP.INTRO_SECS) c.left = CP.INTRO_SECS;   // saves from the 5-minute days
    if (typeof c.ammo !== 'number') c.ammo = T.ammoStart;
    // one pool of elemental tokens (2026-12-18): an older save's water + lightning charges become tokens
    if (typeof c.elem !== 'number') c.elem = typeof c.water === 'number' ? Math.min(T.elemMax, c.water + (c.volt || 0)) : T.elemStart;
    if (typeof c.foam !== 'number') c.foam = T.foamOwn;
    if (!c.secrets || typeof c.secrets !== 'object') c.secrets = {};
    if (!Array.isArray(c.shown)) c.shown = [];
    return c;
  }
  st();
  const storyDone = () => { const s = save(); let n = 0; for (const id in s.m) if (G.MISSION[id] && s.m[id].s === 'done') n++; return n; };
  tier = storyDone();
  // an active mission counts this counter: the world makes sure there is something to count (fires, megas)
  const wants = key => G.activeMissions().some(id => { const st0 = G.curStep(id); return st0 && st0.do === 'count' && st0.key === key; });

  // ------------------------------------------------------------------ the campaign: the crazy list and the mission cap
  K.inIntro = () => st().intro === 'run' || st().intro === 'ending';
  // the first minute of the opening (2026-12-24): your own street, a countdown, nothing dangerous yet
  // the goal card during the opening (cft-ui.js): what is coming, then what to do
  K.goalCard = () => {
    const c = st(); if (c.intro !== 'run') return null;
    const s = Math.max(0, Math.ceil(c.calm > 0 ? c.calm : c.left)), t = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), th = shell.classList.contains('touch');
    const w = c.warm || 0, R = D.CHAOS.RANKS[c.rank || 0];
    return c.calm > 0 ? { t: th && w < CP.WARMUP ? '🪅 Whack the piñatas · ' + w + '/' + CP.WARMUP : 'Something is coming: ' + t, s: w < CP.WARMUP ? '🪅 Warm up: whack the piñatas · ' + w + '/' + CP.WARMUP + (th ? '' : ' (left click)') : 'Warmed up! Brace yourself' } : { t: 'Survive: ' + t, s: 'Go wild, you can\'t die! Best rank: ' + R[1] };
  };
  // the gold arrow shows the way to the next warm-up piñata
  K.calmGoal = () => {
    if (!K.calmBefore() || !G.chaos) return null;
    const p = P(); let b = null, bd = 1e9; for (const q of G.chaos.pinatas) if (q.warm) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; b = q; } }
    return b && { x: b.x, z: b.z, label: 'Whack it', e: '🪅', card: true };
  };
  K.calmBefore = () => st().intro === 'run' && st().calm > 0;
  const CALM_OK = ['critters', 'toys', 'chatter', 'sky'];
  K.introPending = () => st().intro !== 'done';
  K.immortal = () => st().intro === 'run' || st().intro === 'ending';
  K.allow = function (id) {
    if (bypass()) return true;
    if (K.calmBefore()) return CALM_OK.includes(id);   // the quiet minute on your street
    if (K.inIntro()) return true;
    const li = G.life ? G.life.allow(id) : null;   // the five needs decide (cft-life.js); a mission that needs something still gets it
    if (li === true || (li == null && st().veteran)) return true;
    if (li == null) {
    const i = WILD_IDX[id];
    if (i == null) return true;
    if (i < tier) return true;
    }
    // a mission about figments brings figments out, whatever the hour or the chapter (2026-12-16: "fight a monster" had none)
    if ((id === 'night' || id === 'day') && ['bonks', 'dodges', 'teledodges', 'perfectdodges', 'opened', 'maincharacter'].some(wants)) return true;
    return (id === 'fire' && wants('fires_out')) || (id === 'mega' && wants('megas')) || (id === 'shooters' && wants('bonk_gull')) || (id === 'critters' && wants('dex')) || (id === 'outposts' && ['liberated', 'lib_hearton', 'lib_grocery'].some(wants));
  };
  K.tier = () => tier;
  const MIDX = {}; D.MISSIONS.forEach((m, i) => { MIDX[m.id] = i; });
  K.capOpen = function (all) {
    if (bypass()) return all;
    if (K.inIntro()) return [];
    if (G.life && G.life.on()) return G.life.pick(all, st());
    // the villains' missions (chapters 11-13, m.vil) are always on the map: at most one per villain, on top of the cap
    const s = save(), c = st(), story = all.filter(id => G.MISSION[id] && !G.MISSION[id].vil), other = all.filter(id => !G.MISSION[id] || G.MISSION[id].vil);
    const done = tier, cap = CP.CAP[Math.min(done, CP.CAP.length - 1)];
    const active = G.activeMissions().filter(id => G.MISSION[id] && !G.MISSION[id].vil).length, room = Math.max(0, cap - active);
    const set = new Set(story);
    c.shown = c.shown.filter(id => set.has(id));   // sticky: what's on the map stays on the map until it's taken
    story.sort((a, b) => MIDX[a] - MIDX[b]);
    for (const id of story) { if (c.shown.length >= room) break; if (!c.shown.includes(id)) c.shown.push(id); }
    void s;
    return c.shown.slice(0, room).concat(other);
  };
  function tierTick() {
    const n = storyDone(), c = st();
    tier = n;
    if (c.seen == null) { c.seen = n; return; }   // an older save: everything it already earned comes on quietly
    if (G.life && G.life.on()) { c.seen = n; return; }   // cft-life.js tells you instead
    if (n > c.seen && !K.inIntro()) {
      for (let i = c.seen; i < Math.min(n, CP.WILD.length); i++) {
        const w = CP.WILD[i];
        later(1800 + (i - c.seen) * 2600, () => { U.banner(w.e + ' The city got weirder: ' + w.n, w.d, 'level'); });
      }
      c.seen = n; G.dirty();
    }
  }

  // ------------------------------------------------------------------ the HUD bits: the opening countdown, the boss bar, the hotbar
  const shell = U.canvas.parentElement;
  const introEl = document.createElement('div');
  introEl.className = 'cft-intro'; introEl.hidden = true;
  introEl.innerHTML = '<b data-ileft>5:00</b><span data-isub>You can\'t die. Everything is chasing you. Survive the chaos!</span>';
  { const tr = shell.querySelector('.cft-tr'); if (tr) tr.insertBefore(introEl, tr.firstChild); else shell.appendChild(introEl); }  // heads the top-right corner
  const $ = sel => shell.querySelector(sel);
  const last = {};
  const setT = (sel, v) => { const el = $(sel); if (el && last[sel] !== v) { last[sel] = v; el.textContent = v; } };
  function hud() {
    const c = st(), inf = K.inIntro();
    // (the ammo and token count on the big button: cft-aim.js mainHud)
    // missions on the map and the crazy list
    const shown = G.openMissions().filter(id => G.MISSION[id]).length + G.activeMissions().filter(id => G.MISSION[id]).length;
    const cap = CP.CAP[Math.min(tier, CP.CAP.length - 1)];
    setT('[data-mcount]', inf ? (K.calmBefore() ? '🏠 Home, sweet home' : '🌀 The opening: survive') : G.life && G.life.on() ? G.life.chip() : '📍 ' + Math.min(shown, cap) + '/' + cap + ' on the map  ·  🌀 ' + Math.min(tier, CP.WILD.length) + '/' + CP.WILD.length + ' weird');
    // the boss bar: the nearest MEGA figment
    // MEGA plates over their heads (2026-11-21); the HUD bar steps in while the nearest one's plate is out of the picture (2026-12-25)
    for (const q of K.megas) if (!q.dead && q.label.userData.plate) q.label.userData.plate.set({ name: q.def.e + ' ' + q.def.n + ' · MEGA', lvl: q.lvl, pct: Math.max(0, q.hp / q.mhp), rank: 'mega',
      sub: q.soft > G.rt.t && !(q.expose > 0) ? '💫 IT WENT SOFT: hit it anywhere, shoot it!' : q.expose > 0 ? '💥 WEAK SPOT OPEN! Hit the glowing heart!' : q.state === 'stomp' ? '⚠️ STOMP INCOMING: JUMP!' : q.wave ? '⚠️ Shockwave: jump when it reaches you' : q.yell ? '⚠️ ' + q.yell : 'Jump its stomp, then hit the glowing heart' }, 0.25);
    const bb = $('[data-boss]');
    if (bb) {
      const m = plateOn || W.cine ? null : K.megaNear(90);
      bb.hidden = !m;
      if (m) {
        setT('[data-bossname]', m.soft > G.rt.t && !(m.expose > 0) ? '💫 It went soft: hit it anywhere!' : m.expose > 0 ? '💥 Weak spot open: hit the heart!' : m.state === 'stomp' ? '⚠️ Stomp coming: jump!' : m.yell ? '⚠️ ' + m.yell.slice(m.yell.indexOf('!') + 2) : m.def.e + ' ' + m.def.n + ' · level ' + m.lvl);   // one line: the middle row stays free
        $('[data-bossbar]').style.setProperty('--p', Math.max(0, Math.min(1, (m.hp / m.mhp * 100) / 100)));
        bb.classList.toggle('open', m.expose > 0 || m.soft > G.rt.t);
        setT('[data-bosshint]', m.expose > 0 ? '💥 WEAK SPOT OPEN! Hit the glowing heart!' : m.state === 'stomp' ? '⚠️ STOMP INCOMING: JUMP!' : m.wave ? '⚠️ Shockwave: jump when it reaches you' : m.yell ? '⚠️ ' + m.yell : 'Jump its stomp, then hit the glowing heart. Water + lightning stuns it.');
      }
    }
  }

  // ------------------------------------------------------------------ the opening: 90 immortal seconds of everything chasing you
  K.startIntro = async function () {
    const c = st();
    if (c.intro === 'done') return;
    if (c.intro === 'ending' || (c.intro === 'run' && !(c.left > 1))) { // closed the game right as it ended: it's over
      c.intro = 'done'; c.left = 0; wakeUp(c); c.seen = storyDone(); G.dirty(); U.keysCard(); return;
    }
    G.saveNow('dream');   // the life as it is before the dream: the only save until you wake up (G.dreaming blocks the rest)
    dreamSave = dreamSnap();   // everything, kept in memory (put back when you wake up)
    delete c.snap;
    c.intro = 'run';
    if (!(c.left > 0)) c.left = CP.INTRO_SECS;
    c.rank = 0; c.warm = 0;
    // 2026-12-24, the user: "I like the start moment to be the user appearing on their street ... Then there is a 1 minute
    // countdown to a hurricane of nonsense. So we benefit from both." You start at the address you typed: a short flight
    // down to it, half a quiet minute to walk around and warm up on three piñatas while the wind picks up, then the hurricane.
    c.calm = CP.CALM_SECS; calmStep = -1;
    save().clock = CP.CALM_CLOCK[0];
    const home = G.homeSpot(), p = P();
    if (Math.hypot(p.x - home.x, p.z - home.z) > 60) { await api.travel({ x: home.x, z: home.z }, '🏠 Home...'); if (!alive) return; }
    if (G.color && G.color.apply) G.color.apply('snap');   // the dream is in full colour; you wake up in the grey city
    introEl.hidden = false; introEl.classList.add('calm');
    calmHud(c);
    warmUp();
    await flyDown(home);
    if (!alive || c.intro !== 'run') return;
    const where = save().home.short || save().home.label || 'your street';
    word(where.toUpperCase().slice(0, 24), 'gold', 'This is your street. This is your home.', true);
    G.dirty();
  };
  // something to do before the storm (2026-12-25): a row of piñatas down your street, the camera towards the first one. All popped:
  // you start the storm as the main character (hurricane)
  function warmUp() {
    const p = P(), C = G.chaos; if (!C || !G.coinTrail || !C.spawnPinata) return;
    G.coinTrail({ x: p.x, z: p.z }, CP.WARMUP).forEach((q, i, all) => {
      const h = hang(q.x, q.z, i ? all[i - 1] : p); if (h == null) return;
      if (!i) W.cam.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z));
      const o = C.spawnPinata(q.x, q.z, h, true); o.hp = 1; o.warm = true;
      o.onPop = () => { const c = st(); if (!K.calmBefore()) return; c.warm = (c.warm || 0) + 1; if (c.warm === CP.WARMUP) word('WARMED UP!', 'gold', 'You start the storm as the main character', true); };
    });
  }
  // a piñata's post at (x, z): which way its arm has room (null: no room at all)
  // towards `from` when it can, so it hangs in front of you and not behind its post
  const hang = (x, z, from) => {
    const t = from ? -Math.atan2(from.z - z, from.x - x) : 0;
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4]) { const a = t + k * Math.PI / 4; if (W.clearAt(x + Math.cos(-a) * 1.4, z + Math.sin(-a) * 1.4, 0.7)) return a; } return null;
  };
  // the camera comes down out of the sky onto you, at your own door (about 4 s)
  async function flyDown(home) {
    if (window.CFT_TEST && !window.CFT_TEST.fly) return;
    const p = P(), cam = W.cam, f = { x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) }, T0 = 4200, t0 = performance.now(), bx = home.bx != null ? home.bx : p.x, bz = home.bz != null ? home.bz : p.z;
    const cp = Math.cos(cam.pitch), end = { x: p.x - f.x * cam.dist * cp, y: p.y + 1.6 + cam.dist * Math.sin(Math.max(0.05, cam.pitch)), z: p.z - f.z * cam.dist * cp };
    const from = { x: p.x - f.x * 95 + f.z * 40, y: p.y + 120, z: p.z - f.z * 95 - f.x * 40 };
    W.controls.enabled = false;
    try {
      for (;;) {
        const u = Math.min(1, (performance.now() - t0) / T0), e = 1 - Math.pow(1 - u, 3), l = Math.min(1, e * 1.1);
        W.cine = { pos: { x: from.x + (end.x - from.x) * e, y: from.y + (end.y - from.y) * e, z: from.z + (end.z - from.z) * e }, look: { x: bx + (p.x + f.x * 4 - bx) * l, y: p.y + 6 * (1 - l) + 1.5, z: bz + (p.z + f.z * 4 - bz) * l }, face: cam.yaw };
        if (u >= 1 || !alive || G.state() !== 'play') break;
        await new Promise(r => setTimeout(r, 12));
      }
    } finally { W.cine = null; W.controls.enabled = true; }
  }
  // ---- the quiet part: [seconds left, the line, the line on a phone, a toast?]
  const CALM = [
    [35, 'That\'s your place. Take a look around!', 'That\'s your place. Take a look around!'],
    [30, 'W A S D walks, Shift runs, the mouse looks', 'Left thumb walks, right thumb looks'],
    [23, 'Space jumps. Again in the air: double jump', '⤒ jumps. Again in the air: double jump'],
    [17, 'Left click: bonk. Hmm. Is it getting windy?', '🖐️ bonks. Hmm. Is it getting windy?'],
    [12, 'That cloud is... spinning', 'That cloud is... spinning'],
    [7, 'WAS THAT A SHOPPING CART?', 'WAS THAT A SHOPPING CART?'],
  ];
  let calmStep = -1, calmFx = 0;
  function calmHud(c) {
    const s = Math.max(0, Math.ceil(c.calm));
    setT('[data-ileft]', '🌀 ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    introEl.classList.toggle('low', s <= 10);
    let i = -1; for (let k = 0; k < CALM.length; k++) if (s <= CALM[k][0]) i = k;
    setT('[data-isub]', i < 0 ? CALM[0][1] : 'Hurricane of nonsense soon · ' + CALM[i][shell.classList.contains('touch') ? 2 : 1]);
    return i;
  }
  function calmTick(c, dt) {
    const was = c.calm, p = P(), n = CP.CALM_SECS;
    c.calm -= dt;
    const i = calmHud(c), k = clamp(1 - c.calm / n, 0, 1);
    if (i !== calmStep) { calmStep = i; if (i >= 0 && CALM[i][0] === 12 && G.hero) G.hero.ticker('has anyone else noticed the SKY', 'A passer-by', '😳'); if (i >= 0 && G.sfx.tick) G.sfx.tick(); }
    save().clock = CP.CALM_CLOCK[0] + (CP.CALM_CLOCK[1] - CP.CALM_CLOCK[0]) * k;   // an evening in half a minute
    if (k > 0.35 && !storm3) spawnHurricane(p.x - Math.sin(W.cam.yaw) * 190, p.z - Math.cos(W.cam.yaw) * 190);   // over the roofs, where you're looking
    calmFx -= dt;
    if (k > 0.45 && calmFx <= 0) { // things start blowing past
      calmFx = 1.1 - k * 0.8;
      const a = Math.random() * 6.283, r = rnd(4, 12);
      W.burst(p.x + Math.cos(a) * r, p.y + rnd(0.5, 3), p.z + Math.sin(a) * r, pick(k > 0.8 ? JUNK : ['🍂', '📰', '💨', '🍃', '🧦']), 2, { spread: 6 + k * 6, up: 2 + k * 5, size: 0.7, life: 1.4 });
      if (k > 0.8) W.shake((k - 0.8) * 0.8);
    }
    const s = Math.ceil(c.calm);
    if (s <= 5 && s > 0 && s < Math.ceil(was)) { word(s + '!', 'red', s === 5 ? 'brace yourself' : ''); if (G.sfx.tick) G.sfx.tick(); }
    if (c.calm <= 0) { c.calm = 0; hurricane(); }
  }
  // ---- the hurricane of nonsense: a funnel full of the neighbourhood that wanders after you and throws things
  const JUNK = ['🛒', '🛋️', '🐄', '🚲', '🍕', '🦆', '🚽', '🪑', '🥖', '📺', '🧀', '🪿', '🎺', '🛁', '🌮'];
  let storm3 = null;
  function spawnHurricane(x, z) {
    dropHurricane();
    const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x2 = cv.getContext('2d'), cols = ['#5b4a8a', '#8f7fd0', '#4a3c74', '#c9b8ff', '#6a5aa6', '#ffd2ec', '#54447f', '#a4f0e4'];
    cols.forEach((col, i) => { x2.strokeStyle = col; x2.lineWidth = 17; for (let o = -128; o <= 128; o += 128) { x2.beginPath(); x2.moveTo(-10, i * 16 + o + 8); x2.lineTo(138, i * 16 + o + 8 + 128 * 148 / 128); x2.stroke(); } });
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, fog: false });
    const prof = []; for (let i = 0; i <= 14; i++) { const u = i / 14; prof.push(new THREE.Vector2(2.2 + 20 * Math.pow(u, 1.8) + Math.sin(u * 9) * 0.8, u * 62)); }
    const funnel = new THREE.Mesh(new THREE.LatheGeometry(prof, LOW ? 14 : 24), mat); funnel.frustumCulled = false; g.add(funnel);
    const junk = []; for (let i = 0; i < (LOW ? 9 : 18); i++) { const sp = W.emojiSprite(JUNK[i % JUNK.length], rnd(2, 3.6)); g.add(sp); junk.push({ sp, u: rnd(0.04, 0.75), a: rnd(0, 6.28), v: rnd(1.6, 3) }); }
    W.scene.add(g);
    storm3 = { g, funnel, tex, mat, junk, x, z, t: 0, throwT: 2, hitCd: 0, wx: 0, wz: 0, turn: 0 };
    storm3.g.position.set(x, gy(x, z), z);
  }
  function dropHurricane() { if (!storm3) return; const h = storm3; storm3 = null; W.scene.remove(h.g); h.funnel.geometry.dispose(); h.tex.dispose(); h.mat.dispose(); for (const j of h.junk) if (j.sp.material) j.sp.material.dispose(); }
  function hurricaneTick(dt) {
    const h = storm3; if (!h) return;
    const p = P(), calmNow = K.calmBefore(), dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1;
    h.t += dt; h.turn -= dt; if (h.hitCd > 0) h.hitCd -= dt;
    // it comes closer during the countdown; afterwards it wanders round you and now and then goes straight for you
    if (h.turn <= 0) { h.turn = rnd(2.5, 5); const a = Math.random() * 6.283, r = Math.random() < 0.4 ? 0 : rnd(14, 34); h.wx = Math.cos(a) * r; h.wz = Math.sin(a) * r; }
    const tx = calmNow ? dx : dx + h.wx, tz = calmNow ? dz : dz + h.wz, tl = Math.hypot(tx, tz) || 1, sp = calmNow ? (d > 75 ? 5 : 0) : d > 60 ? 16 : 5.2;
    h.x += tx / tl * Math.min(tl, sp * dt); h.z += tz / tl * Math.min(tl, sp * dt);
    h.g.position.set(h.x, W.groundAt(h.x, h.z), h.z);
    h.tex.offset.x -= dt * 0.9; h.tex.offset.y -= dt * 0.35;
    h.funnel.rotation.z = Math.sin(h.t * 0.9) * 0.05; h.funnel.rotation.x = Math.cos(h.t * 0.7) * 0.05;
    for (const j of h.junk) { j.a -= dt * j.v; const r = 3.4 + 20 * Math.pow(j.u, 1.8); j.sp.position.set(Math.cos(j.a) * r, j.u * 62 + Math.sin(h.t * 2 + j.a) * 1.2, Math.sin(j.a) * r); j.sp.material.rotation = j.a * 2; }
    if (calmNow) return;
    if (d < 16 && W.player.grounded && !(W.dodging && W.dodging()) && onFoot()) { W.player.vel.x -= dx / d * dt * 9; W.player.vel.z -= dz / d * dt * 9; }   // it pulls
    if (d < 5 && h.hitCd <= 0 && onFoot()) { // WHEEE
      h.hitCd = 6; W.player.vy = 17; W.player.grounded = false; W.player.vel.x += dx / d * 13; W.player.vel.z += dz / d * 13;
      W.pop(p.x, p.y + 2.6, p.z, pick(['WHEEEEE!', 'AIRBORNE!', 'NOT AGAIN!']), '#ffd23f', 1.3); W.shake(0.6); sfx('boom');
      h.turn = 4; h.wx = -dx / d * 34; h.wz = -dz / d * 34;
    }
    for (const m of F.monsters) if (!m.dead && !m.mv && !m.def.fly && Math.hypot(m.x - h.x, m.z - h.z) < 5) { m.stun = Math.max(m.stun || 0, 1); }
    h.throwT -= dt;
    if (h.throwT <= 0 && G.moves && d < 70 && !quiet()) {
      h.throwT = rnd(1.6, 3.2);
      const a = Math.random() * 6.283, r = Math.random() < 0.5 ? 0 : rnd(3, 8);
      G.moves.throwAt({ prop: true, x: h.x, z: h.z, def: {}, obj: { position: { y: h.g.position.y + rnd(14, 26) }, userData: { h: 0, size: 1 } } }, { e: pick(JUNK), size: 1.9, r: 2.3, fly: 1.5, arc: 7, mul: 1 }, p.x + W.player.vel.x * 0.4 + Math.cos(a) * r, p.z + W.player.vel.z * 0.4 + Math.sin(a) * r);
    }
  }
  K.hurricaneAt = () => storm3;
  function hurricane() {
    const c = st(), p = P();
    if (!storm3) spawnHurricane(p.x - Math.sin(W.cam.yaw) * 60, p.z - Math.cos(W.cam.yaw) * 60);
    else { const dx = storm3.x - p.x, dz = storm3.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 45) { storm3.x = p.x + dx / d * 45; storm3.z = p.z + dz / d * 45; } }
    save().clock = CP.CALM_CLOCK[1];
    introEl.classList.remove('calm'); setT('[data-isub]', 'You can\'t die. Everything is chasing you. Survive the chaos!');
    shell.classList.add('cft-panic');
    dreamGuns();
    W.shake(0.9); sfx('boom');
    U.banner('🌀 HURRICANE OF NONSENSE', 'Everything is chasing you. Good news: you can\'t die. Survive ' + CP.INTRO_SECS + ' seconds of total chaos!', 'fail');
    word('YOU CAN\'T DIE!', 'red', shell.classList.contains('touch') ? '⇄ switches weapons and elements (all endless)' : 'SCROLL switches weapons and elements, LEFT click fires (all endless)', true);
    if (c.warm >= CP.WARMUP && G.hero) G.hero.swag(100);   // all piñatas popped: main character mode from the first second
    G.sfx.fail();
    introEv = CP.BEATS.event; introFire = 2; introPanic = 3; introMega = CP.BEATS.mega; introChamp = CP.BEATS.champs;
    startStorm(c.left + 5, true);
    G.dirty();
  };
  // the dream: only the three you start with, in every colour and size, so the others stay a surprise (cft-foes.js, 2026-12-25)
  const FOES = () => D.FOES.ladder.filter(a => a[1] <= 1).map(a => a[0]);
  const wildDress = max => (G.foes ? G.foes.roll('slime', { any: true, max }) : {});
  function introTick(dt) {
    const c = st();
    hurricaneTick(dt);
    if (c.intro !== 'run') return;
    if (c.calm > 0) { calmTick(c, dt); return; }
    c.left -= dt;
    const s = Math.max(0, Math.ceil(c.left));
    setT('[data-ileft]', '⏳ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
    introEl.classList.toggle('low', s <= 20);
    { const r = G.chaos ? G.chaos.mayhem().i : 0; if (r > (c.rank || 0)) c.rank = r; }   // it picks what follows you home (souvenir)
    const p = P(), el = CP.INTRO_SECS - c.left;
    // keep the pack around you: everything chases (aggro everywhere), and they all leave when the clock runs out
    const mine = F.monsters.filter(m => m.introFoe && !m.dead).length, want = LOW ? T.introFoesLow : T.introFoes;
    if (mine < want && Math.random() < dt * 6) {
      const a = Math.random() * 6.283, r = rnd(16, 38), q = W.nearestWalk(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 25) || { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
      const kind = pick(FOES());
      F.spawnMonster(kind, q.x, q.z, Object.assign({ aggro: 999, event: c.left + 8, introFoe: true }, wildDress(2)));
    }
    introChamp -= dt;
    if (introChamp <= 0) {
      introChamp = CP.BEATS.champsNext;
      const a = Math.random() * 6.283, q = W.nearestWalk(p.x + Math.cos(a) * 30, p.z + Math.sin(a) * 30, 25);
      if (q) { const kind = pick(FOES()), tint = wildDress().tint; for (let i = 0; i < 3; i++) F.spawnMonster(kind, q.x + rnd(-2, 2), q.z + rnd(-2, 2), { champ: true, tint, size: 1.5, aggro: 999, event: c.left + 8, introFoe: true }); }
      if (el > CP.BEATS.boss && !F.monsters.some(m => m.def.boss)) { const q2 = W.nearestWalk(p.x - Math.cos(a) * 34, p.z - Math.sin(a) * 34, 25); if (q2) F.spawnMonster('blob', q2.x, q2.z, { aggro: 999, event: c.left + 8, introFoe: true }); }
    }
    introMega -= dt;
    if (introMega <= 0 && !K.megas.some(m => !m.dead)) {
      introMega = CP.BEATS.megaNext;
      const a = Math.random() * 6.283, q = W.nearestWalk(p.x + Math.cos(a) * 70, p.z + Math.sin(a) * 70, 40);
      if (q) K.spawnMega(q.x, q.z, null, true);
    }
    introEv -= dt;
    if (introEv <= 0) { introEv = CP.BEATS.eventNext; if (F.event) F.endEvent(); const ev = pick(D.EVENTS.filter(e => e.id !== 'ufo' || Math.random() < 0.5)); F.startEvent(ev.id); }
    introFire -= dt;
    if (introFire <= 0) { introFire = rnd(2.5, 4.5); const a = Math.random() * 6.283, r = rnd(8, 40); F.byWorld(() => K.spawnFire(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, rnd(0.6, 1.4))); }
    introPanic -= dt;
    if (introPanic <= 0 && G.hero) { introPanic = rnd(14, 20); G.hero.ticker(pick(CP.PANIC), pick(['You', 'A passer-by', 'Your brain', 'The city', 'A pigeon']), pick(['😱', '🫨', '😵‍💫', '🙃'])); }
    if (Math.abs(c.left - CP.BEATS.call) < dt * 1.01) word(CP.BEATS.call + ' SECONDS LEFT!', 'gold', 'Make it count', true);
    if (Math.abs(c.left - 10) < dt * 1.01) word('10!', 'red', 'almost...', true);
    if (c.left <= 0) endIntro();
  }
  // The opening was a fever dream (the user, 2026-11-18): you wake at the address you typed, level 1 with $0, and nothing
  // from that storm is kept, except the one souvenir you pick (souvenir, 2026-12-25): no gear, loot, stickers, achievements, counters, aura or Dex entries. DREAM_KEYS are the
  // parts of the save that are put back exactly as they were before it started (save.camp.snap, taken in startIntro).
  // Since 2026-11-27 the WHOLE save is put back (dreamSave: a copy taken in startIntro, in memory only), except the
  // opening's own state (camp), your settings and the clock: colour blocks, the Dex, secrets, stats, the log, the shooter
  // belt... none of it survives the dream. DREAM_KEYS is only the fallback for old saves that still carry camp.snap.
  const DREAM_KEYS = ['bag', 'owned', 'equip', 'rpg', 'stickers', 'counters', 'hero', 'chaos', 'fun', 'm', 'track', 'jobs', 'dyn'];
  const DREAM_KEEP = { camp: 1, settings: 1, clock: 1, gameMin: 1, playMs: 1, updated: 1, said: 1 };   // said: the tips you have read (cft-ui): not again after the dream
  let dreamSave = null;
  function dreamSnap() { const s = save(), o = {}; for (const k in s) if (!DREAM_KEEP[k]) o[k] = s[k] === undefined ? null : JSON.parse(JSON.stringify(s[k])); return o; }
  // a bunch of distance weapons right away (the user, 2026-11-27): five shooters from cheap to fancy on the belt, slot 5
  // chosen. Ammo is endless during the dream (K.useAmmo); the belt goes when you wake up (dreamSave).
  function dreamGuns() {
    if (!G.aim) return;
    const ids = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].type === 'gear' && G.aim.isShooter(D.ITEMS[id].weapon)).sort((a, b) => D.ITEMS[a].p - D.ITEMS[b].p);
    if (!ids.length) return;
    const n = Math.min(5, ids.length), pickIds = [];
    for (let i = 0; i < n; i++) pickIds.push(ids[Math.round(i * (ids.length - 1) / Math.max(1, n - 1))]);
    const s = save();
    for (const id of pickIds) s.owned[id] = true;
    G.aim.pickGun(pickIds[pickIds.length - 1], true);
    G.aim.select('gun', true);
    U.feed('🎯', 'Dream shooters: ' + pickIds.map(id => D.ITEMS[id].e).join(' ') + ' · scroll to switch');
  }
  K.dreamGuns = dreamGuns;
  K.dreamBefore = () => dreamSave;   // tests: the save as it was when the dream began
  function wakeUp(c) {
    const s = save();
    if (dreamSave) {
      for (const k of Object.keys(s)) if (!DREAM_KEEP[k] && !(k in dreamSave)) delete s[k];
      for (const k in dreamSave) { if (dreamSave[k] === null) delete s[k]; else s[k] = dreamSave[k]; }
      dreamSave = null;
    } else if (c.snap) for (const k of DREAM_KEYS) { if (c.snap[k] === null) delete s[k]; else s[k] = c.snap[k]; }
    delete c.snap;
    s.xp = 0; s.money = 0; s.savings = 0;
    if (s.rpg) s.rpg.rested = 0;
    s.energy = G.maxEnergy();
    if (s.fun) s.fun.hp = F.maxHp();
    c.ammo = T.ammoStart; c.elem = T.elemStart; c.foam = T.foamOwn;
    if (G.rpg && G.rpg.mark) G.rpg.mark();
    if (F.rideChanged) F.rideChanged();   // the weapon in your hand goes back to what you really own
    W.setLook(G.playerLook());
    G.setRide(s.equip.ride || null);
    for (const k of G.rt.pickups.slice()) if (!k.mission && !k.dead) k.dead = 0.0001;   // the dream's coins vanish too
    if (G.color && G.color.apply) G.color.apply('snap');   // colour blocks back to what they were before the dream
  }
  // the dream's mess (toxic round 1): buildings stand again, no loose pieces, cracks, hats or paint, the street furniture is whole,
  // the rank and main character mode are over. Before the journey home: broken blocks are rebuilt behind the loading screen.
  function cleanDream() {
    if (G.wreck) G.wreck.reset();
    if (G.house) G.house.reset();
    if (G.hero && G.hero.wake) G.hero.wake();
    if (G.chaos) { G.chaos.reset(); G.chaos.clearToys(); }
    if (U.words.wipe) U.words.wipe();   // a STOMP warning is no news to somebody waking up
    for (const s of F.shots) { W.scene.remove(s.sp); s.sp.material.dispose(); } F.shots.length = 0;
    F.boost = 0; F.combo = 0; W.rain = 0;
    W.restoreStreet();
  }
  K.cleanDream = cleanDream;
  async function endIntro() {
    const c = st();
    if (c.intro !== 'run') return;
    c.intro = 'ending';
    word('TIME!', 'gold', 'You survived the chaos', true);
    G.sfx.done(); U.confetti();
    await new Promise(r => setTimeout(r, 1600));
    if (!alive) return;
    for (const m of F.monsters.slice()) F.removeMonster(m, true);
    for (const m of K.megas.slice()) removeMega(m);
    for (const f of K.fires.slice()) removeFire(f, false);
    stopStorm(); dropHurricane(); if (G.moves) G.moves.clearAll();
    if (F.event) F.endEvent();
    cleanDream();
    // wake up at the address you typed on the start screen (save.home, the world's origin), on the nearest pavement
    const s = save(), hq = G.xz(s.home), hw = W.nearestWalk(hq.x, hq.z, 40) || hq;
    s.clock = 8;
    await api.travel({ x: hw.x, z: hw.z }, '🤒 ...you wake up, drenched in sweat.');
    if (!alive) return;
    c.intro = 'done'; c.left = 0;
    c.gift = c.rank || 0; delete c.rank; delete c.warm;   // still to be picked, also after closing the game right here (K.tick)
    wakeUp(c);
    if (U.words.wipe) U.words.wipe();
    if (G.chaos) G.chaos.reset();
    if (G.hero && G.hero.wake) G.hero.wake();   // again: the journey home can still have set something off
    if (G.build) G.build.wake();   // after wakeUp: it reads your real base from the save
    c.seen = storyDone();
    shell.classList.remove('cft-panic'); introEl.hidden = true;
    api.bump('intro');
    G.log('Woke up from a very strange fever dream', '🤒');
    G.dirty(true);
    api.setBusy(true);
    try {
      const max = await bedside(), talk = q => (max && G.cine ? G.cine.play({ who: q.who, raw: q.lines, kind: 'scene', actor: max, first: 'two' }) : U.dialog(q));   // a real scene: Max, you, the couch
      await talk({ who: 'max', lines: [
        'Whoa, whoa, easy! You\'re awake. You were thrashing around on my couch like you were fighting a goose.',
        'You came down with a fever the second you got here. You\'ve been out for hours, yelling "I CAN\'T DIE!" and "WHY IS THE BUILDING WALKING?!"',
        'None of it was real. No monsters, no fires, no giant goose. It was all a fever dream. You\'re at ' + (s.home.short || s.home.label) + ', safe.',
        'Bad news, though: anything you "found" in there stayed in there. And moving here ate every last dollar. Your wallet is empty.',
        'So: level one, zero dollars, a brand new city. Honestly? Best way to start. Come talk to me when you\'re ready.',
      ] });
    } finally { api.setBusy(false); }
    await souvenir();
    if (!alive) return;
    if (G.hero) G.hero.ticker('It was all a dream. (Was it?)', 'Your brain', '🤒');
    U.keysCard();   // five keys, not in the way (was the whole help sheet)
  }
  // Max and his couch are really there when you open your eyes (2026-12-25, toxic round 4: "no couch, no Max, and I'm invisible").
  // The couch stays on the pavement until you have walked away from it.
  let couch = null;
  async function bedside() {
    let max = null;
    for (let i = 0; i < 10 && alive; i++) { max = G.actorOf('max', 60); if (max && (!W.hasModel || !max.userData.modelId || W.hasModel(max))) break; G.rt.actorTimer = 0; await new Promise(r => setTimeout(r, 45)); }
    if (!max || !alive || !W.stageBefore(max)) return max;
    const p = P(), q = max.position, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, L = Math.hypot(q.x - p.x, q.z - p.z) || 1, ux = (q.x - p.x) / L, uz = (q.z - p.z) / L;
    for (const [a, b] of [[0, 1.7], [0, -1.7], [-1.9, 0], [1.9, 0]]) {
      const x = mx + ux * a - uz * b, z = mz + uz * a + ux * b;
      if (!W.clearAt(x, z, 1) || W.carAt(x, z, 0.9)) continue;
      if (couch) W.removeObj(couch);
      couch = W.decorMesh('couch', 0xc9a227); couch.position.set(x, W.standAt(x, z), z); couch.rotation.y = Math.atan2(mx - x, mz - z) + Math.PI; couch.scale.setScalar(0.85); W.scene.add(couch);
      W.cam.yaw = Math.atan2(mx - x, mz - z); break;   // it stands behind you both, not in front of your camera
    }
    return max;
  }
  // One thing from the dream is real (2026-12-25, toxic round 2: "loot half skipped"): three to choose from, better ones for a better
  // dream (c.gift: the best mayhem rank you had in it, 0 = you slept through it). One press; it is yours and you hold or wear it.
  let picking = false;
  K.souvenirs = rank => CP.SOUVENIRS.filter(q => q.rank <= rank).pop().items;
  async function souvenir() {
    const c = st(); if (picking || c.gift == null) return;
    picking = true; api.setBusy(true);
    const its = K.souvenirs(c.gift), R = D.CHAOS.RANKS[c.gift];
    try {
      let v = null;
      for (let n = 0; n < 3 && !v && alive; n++) v = await U.choose({ title: '🎁 It followed you home', text: (c.gift ? 'Best rank in your dream: ' + R[1] + ', ' + R[2] + '.' : 'You mostly slept through it.') + ' Everything stayed in there. Except one thing at the foot of the couch. Which one is real?',
        opts: its.map(q => ({ t: D.ITEMS[q[0]].e + ' ' + D.ITEMS[q[0]].n + ': ' + q[1], v: q[0] })) });
      if (!alive) return;
      v = v || its[0][0]; delete c.gift;
      G.giveGear(v); G.dirty(true); G.sfx.done();
      U.banner(D.ITEMS[v].e + ' ' + D.ITEMS[v].n + ' is real!', 'It is yours, and it is on. The rest was a fever dream: level 1, $0. Max has your first mission.', 'done');
    } finally { picking = false; api.setBusy(false); }
  }
  // ------------------------------------------------------------------ the first mission's five coins, each its own tiny moment
  // (2026-12-25, toxic round 2: "then five coins"). beginStep (cft-game.js) lays the trail and hands it over here: one just lies
  // there, one is in a piñata, one is on a figment's head, one hangs over a parked car (its roof throws you up to it), the last one
  // over a manhole that shoots you up. ms.items[i][3] = the moment a coin still waits in; 0 / missing = an ordinary coin on the
  // ground (also whenever the street doesn't offer the thing). The things are made when you come near and again after a reload.
  const moments = new Map();
  K.coinMoments = function (items) {
    if ((window.CFT_TEST && !window.CFT_TEST.moments) || items.length < 5 || !G.chaos) return;
    const N = D.TUNE.trail, left = [0, 1, 2, 3];
    // a parked car close to one of the coins (the later the better) takes that one onto its roof
    for (const i of [3, 2, 1, 0]) {
      const c = W.nearestCar(items[i].x, items[i].z, N.carNear);
      if (!c || items.some((q, j) => j !== i && Math.hypot(q.x - c.x, q.z - c.z) < 3) || Math.abs(W.surfaceAt(c.x, c.z) - W.groundAt(c.x, c.z)) > 0.6) continue;
      items[i].x = c.x; items[i].z = c.z; items[i].how = 'roof'; left.splice(left.indexOf(i), 1); break;
    }
    const pin = left[1]; if (hang(items[pin].x, items[pin].z, items[pin - 1] || items[0]) != null) items[pin].how = 'pinata';
    items[left[2]].how = 'foe'; items[4].how = 'hole';
    for (const k of G.rt.pickups) if (k.type === 'coin' && !k.mission && !k.dead && items.some(q => Math.hypot(q.x - k.x, q.z - k.z) < 60)) k.dead = 0.0001;   // no loose change in between: which coin is the one must be clear
  };
  // the coin that is next (they go in order): {x, z, label, e}; also what the goal card says (G.stepText)
  K.coinGoal = function (id) {
    const ms = save().m[id], i = ms && ms.items ? ms.items.findIndex(q => !q[2]) : -1; if (i < 0 || !ms.items.some(q => q.length > 3)) return null;
    const q = ms.items[i], o = moments.get(id + ':' + i), l = CP.COINS[q[3] || 'line'], a = o && o.m ? o.m : G.xz({ lat: q[0], lon: q[1] });
    return { x: a.x, z: a.z, e: l[0], label: l[1] };
  };
  function dropCoin(q, id, i, x, z, small) {   // out of its moment: a coin right here (small = it fell out of somebody)
    const a = G.ll(x, z); q[0] = Math.round(a.lat * 1e6) / 1e6; q[1] = Math.round(a.lon * 1e6) / 1e6; q[3] = 0;
    const k = G.spawnPickup('coin', x, z, id, i); if (small) G.dropped(k); G.rt.goalDirty = true; G.dirty();
  }
  function makeMoment(how, a, id, i) {
    const N = D.TUNE.trail, high = up => { const k = G.spawnPickup('coin', a.x, a.z, id, i); k.gy += up; k.reach = N.reach; return k; };
    if (how === 'pinata') { const h = hang(a.x, a.z, P()); if (h == null) return null; const o = { pin: G.chaos.spawnPinata(a.x, a.z, h, true) }; o.pin.hp = 2; o.pin.onPop = () => { o.open = true; }; return o; }
    if (how === 'foe') {
      const b = D.MONSTERS.slime, m = F.spawnMonster('slime', a.x, a.z, { def: Object.assign({}, b, { n: 'Coin thief', coins: [0, 0], hp: b.hp * N.thiefHp }), lvl: 1, atkMul: 0.5, aggro: 9, home: { x: a.x, z: a.z }, leash: 9, event: 1e9 });
      if (!m) return null;
      const sp = W.emojiSprite('🪙', 0.6 / (m.obj.userData.size || 1)); sp.position.y = (m.obj.userData.h || 1.4) + 1.5; m.obj.add(sp); return { m };
    }
    if (how === 'roof') return W.carAt(a.x, a.z, 0.3) ? { k: high(N.roofUp), car: true } : null;
    if (how === 'hole') { G.chaos.spawnHole(a.x, a.z); return { k: high(N.holeUp) }; }
    return null;
  }
  function momentTick() {
    const p = P(), live = new Set();
    for (const id of G.activeMissions()) {
      const step = G.curStep(id), ms = save().m[id]; if (!step || !step.trail || !ms.items) continue;
      ms.items.forEach((q, i) => {
        if (q[2] || !q[3]) return;
        const key = id + ':' + i, a = G.xz({ lat: q[0], lon: q[1] }), o = moments.get(key); live.add(key);
        if (!o) { if (Math.hypot(a.x - p.x, a.z - p.z) < 100) { const n = makeMoment(q[3], a, id, i); if (n) moments.set(key, n); else dropCoin(q, id, i, a.x, a.z); } return; }
        if (o.pin) { if (o.open) { moments.delete(key); W.pop(a.x, gy(a.x, a.z) + 2, a.z, 'A COIN!', '#ffd23f', 1); dropCoin(q, id, i, a.x, a.z, true); } else if (!G.chaos.pinatas.includes(o.pin)) moments.delete(key); }
        else if (o.m) { if (o.m.dead) { moments.delete(key); const s = W.clearAt(o.m.x, o.m.z, 0.5) ? o.m : a; dropCoin(q, id, i, s.x, s.z, true); } else if (!F.monsters.includes(o.m)) moments.delete(key); }
        else if (!G.rt.pickups.includes(o.k)) moments.delete(key);
        else if (o.car && !W.carAt(a.x, a.z, 0.3)) { o.car = false; o.k.gy = W.surfaceAt(a.x, a.z); }   // somebody blew up the car: it comes down
      });
    }
    for (const [key, o] of moments) if (!live.has(key)) { moments.delete(key); if (o.m && !o.m.dead && F.monsters.includes(o.m)) F.removeMonster(o.m, true); if (o.pin) o.pin.onPop = null; }
  }
  K.moments = moments;
  K.skipIntro = () => { const c = st(); if (c.intro === 'run') { c.calm = 0; c.left = 0.01; } else if (c.intro === 'todo') { c.intro = 'done'; c.seen = storyDone(); } };
  K.shrug = function (n) {
    if (shrugT > 0) return;
    shrugT = 0.7;
    const p = P();
    W.pop(p.x + rnd(-0.5, 0.5), p.y + 2.4, p.z, pick(['IMMORTAL!', 'TICKLES!', 'NOPE!', 'CAN\'T TOUCH THIS', 'NICE TRY!', 'UNKILLABLE!']), '#ffd23f', 0.9);
    W.shake(Math.min(0.25, n * 0.02));
    if (U.hurt) U.hurt();
  };

  // ------------------------------------------------------------------ ammo: crates around town (so you run for them), drops, secrets
  K.useAmmo = function (w) {
    if (K.inIntro() || (bypass() && !window.CFT_TEST.ammo)) return true;   // older test suites shoot for free
    const c = st(), cost = w.ammo || 1;
    if (c.ammo >= cost) {
      c.ammo -= cost;
      if (c.ammo <= 5 && c.ammo + cost > 5) U.toast('🎯 Ammo low (' + c.ammo + '). Ammo crates are scattered around town: follow the orange beams.');
      return true;
    }
    // out: you bonk with the launcher instead
    const p = P();
    W.pop(p.x, p.y + 2.3, p.z, '*click*', '#cccccc', 0.7);
    if (!K._outNote || G.rt.t - K._outNote > 8) { K._outNote = G.rt.t; U.toast('🎯 Out of ammo! Find ammo crates around town (orange beams). Figments drop some too. Until then: bonk with it.'); }
    w.ranged = null; w.reach = 2.2; w.dmg *= 0.6; w.word = 'BONK!'; w.puff = null;
    return false;
  };
  function manageCrates(dt) {
    cratesT -= dt;
    if (cratesT > 0) return;
    cratesT = 1.2;
    const p = P(), live = k => !k.dead && G.rt.pickups.includes(k);
    for (const list of [crates, orbs, foams]) for (let i = list.length - 1; i >= 0; i--) if (!live(list[i])) list.splice(i, 1);
    const far = (list, x, z, d) => list.every(k => Math.hypot(k.x - x, k.z - z) > d);
    if (crates.length < T.ammoCrates) {
      const sp = W.randomWalkSpot(p.x, p.z, T.crateMin, T.crateMax, (x, z) => far(crates, x, z, 60));
      if (sp) crates.push(api.spawnPickup('ammo', sp.x, sp.z));
    }
    if (orbs.length < T.orbs) {
      const sp = W.randomWalkSpot(p.x, p.z, 40, 260, (x, z) => far(orbs, x, z, 45));
      if (sp) orbs.push(api.spawnPickup('elem', sp.x, sp.z));
    }
    // extinguishers turn up near fires (and one somewhere around)
    const near = K.fires.find(f => Math.hypot(f.x - p.x, f.z - p.z) < 90 && far(foams, f.x, f.z, 30));
    if (near && foams.length < 4) { const sp = W.randomWalkSpot(near.x, near.z, 6, 16); if (sp) foams.push(api.spawnPickup('foam', sp.x, sp.z)); }
    else if (!foams.length && K.allow('fire')) { const sp = W.randomWalkSpot(p.x, p.z, 60, 220); if (sp) foams.push(api.spawnPickup('foam', sp.x, sp.z)); }
  }
  K.collect = function (k) {
    const c = st(), p = P();
    if (k.type === 'ammo') { const n = T.ammoCrate + Math.floor(lvl() / 2); c.ammo = Math.min(T.ammoMax, c.ammo + n); U.feed('🎯', '+' + n + ' ammo (' + c.ammo + ')'); W.pop(p.x, p.y + 2.4, p.z, 'RELOADED!', '#ffb26b', 0.9); shooterHint(); }
    else if (k.type === 'elem' || k.type === 'water' || k.type === 'volt') {
      c.elem = Math.min(T.elemMax, c.elem + T.elemOrb); U.feed('🔮', 'Elemental tokens +' + T.elemOrb + ' (' + c.elem + ')');
      if (!K._elemTip) { K._elemTip = 1; U.tip('🔮 Elemental tokens pay for every element: 💧 ❄️ 🔥 🌩️ 🪨 👻. Scroll to one (or press 3), then left click.', () => { K._elemTip = 0; }); }
    }
    else if (k.type === 'foam') { c.foam = T.foamMax; U.feed('🧯', 'Fire extinguisher: full'); if (!K._foamTip) { K._foamTip = 1; U.tip(shell.classList.contains('touch') ? '🧯 Look at a fire and hold the 🕸️ button: it turns into the extinguisher.' : '🧯 Point at a fire and hold the MIDDLE button (or R): foam. No need to choose it.', () => { K._foamTip = 0; }); } }
    G.dirty();
  };
  // Ammo is only for things that shoot (2026-11-19, the user: "I pick up arrows around town but I don't know how to shoot").
  // No shooter yet: the first crate has a Spitball straw in it (worn straight away if your hands are empty). A shooter in
  // the wardrobe but not in hand: say so (once a visit).
  const isShooter = w => !!(w && (w.ranged === 'proj' || w.ranged === 'shot'));
  function shooterHint() {
    const s = save(), worn = G.rpg && G.rpg.weapon(), inHand = worn || (D.ITEMS[s.equip.weapon] && D.ITEMS[s.equip.weapon].weapon);
    if (isShooter(inHand)) { if (!K._shootTip) { K._shootTip = 1; U.tip('🎯 F shoots your ' + (worn ? worn.n : D.ITEMS[s.equip.weapon].n) + '. Hold the right mouse button to aim it exactly.'); } return; }
    const owned = Object.keys(s.owned).filter(id => s.owned[id] && D.ITEMS[id] && isShooter(D.ITEMS[id].weapon));
    if (!owned.length) {
      // since 2026-11-21 shooters sit in slot 5 (cft-aim), so the straw goes there instead of your hand
      if (G.aim) G.aim.addGun('w_straw', 'found'); else { s.owned.w_straw = true; if (!worn && !s.equip.weapon && G.wearShop) G.wearShop('w_straw'); }
      U.banner('🥤 A Spitball straw was in the crate!', 'Ammo is for things that shoot. Scroll to the straw, left click to fire.', 'done');
      U.feed('🥤', 'More shooters lie around town (🎯 on the map) · shops: fast food 🥤🌭, toys 🎈🐔, gifts 🎉💨, groceries 🍌, clothes 👕, hardware 🥔🍄');
      G.dirty();
    } else if (!K._wearTip) { K._wearTip = 1; U.tip('🎯 Ammo is for your shooters: scroll to one, left click to fire.'); }
  }
  K.addAmmo = function (n) { const c = st(); c.ammo = Math.min(T.ammoMax, c.ammo + Math.max(0, n | 0)); G.dirty(); return c.ammo; };   // shooters found around town (cft-aim)
  K.charges = () => { const c = st(); return { ammo: c.ammo, elem: c.elem, water: c.elem, volt: c.elem, foam: c.foam }; };

  // ------------------------------------------------------------------ powers: the six elements (slot 1), the extinguisher (a tool, slot 3)
  // {x, z} flat direction + up (rise per metre, 2026-11-23): the sight's point, else how far up you look (W.aimEl)
  function aimDir() {
    const f = aimFlat(), p = P();
    if (f.up == null) f.up = Math.tan(W.aimEl ? W.aimEl() : 0);
    if (W.aiming && W.aimPoint) { const ap = W.aimPoint, d = Math.hypot(ap.x - p.x, ap.z - p.z); if (d > 0.5) f.up = (ap.y - p.y - 1.35) / d; }
    f.up = Math.max(-1.2, Math.min(4, f.up));
    return f;
  }
  // is a thing at height y, d metres away, inside the jet (aimed f.up from shoulder height)?
  const inJet = (p, f, d, y, slack) => Math.abs(y - (p.y + W.charH(1.35) + f.up * d)) < slack + d * 0.12;
  function aimFlat() {
    const p = P();
    if (W.aiming && W.aimPoint) { const dx = W.aimPoint.x - p.x, dz = W.aimPoint.z - p.z, d = Math.hypot(dx, dz); if (d > 0.5) return { x: dx / d, z: dz / d }; }  // the right-mouse sight (cft-aim.js)
    if (W.isLocked && W.isLocked()) return { x: -Math.sin(W.cam.yaw), z: -Math.cos(W.cam.yaw) };
    // nudge onto the best target in front: a mega's open weak spot, a figment, a fire
    const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face);
    let best = null, bs = -9;
    const el = W.aimEl ? W.aimEl() : 0;
    const consider = (x, z, range, bonus, y) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.5 || d > range) return; const cs = (dx * fx + dz * fz) / d; if (cs < 0.55) return; if (el > 0.2 && Math.atan2(y - p.y - 1.35, d) < el - 0.5) return; const sc = cs * 2 - d / range + (bonus || 0); if (sc > bs) { bs = sc; best = { x: dx / d, z: dz / d, up: (y - p.y - 1.35) / d }; } };
    for (const m of F.monsters) if (!m.dead) consider(m.x, m.z, T.voltRange, 0.2, m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1) * 0.55);
    for (const m of K.megas) if (!m.dead && m.expose > 0) consider(m.hx, m.hz, T.voltRange + 6, 0.6, m.hy);
    for (const f of K.fires) consider(f.x, f.z, T.waterRange, 0.1, gy(f.x, f.z) + 0.6);
    if (best) { W.player.face = Math.atan2(-best.x, -best.z); return { x: best.x, z: best.z, up: best.up }; }
    return { x: fx, z: fz };
  }
  const inCone = (p, f, x, z, range, dot) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < range && (d < 1 || (dx * f.x + dz * f.z) / d > dot) ? d : -1; };
  K.power = function (kind, down) {
    if (kind === 'foam') { spraying = !!down && st().foam > 0 || (!!down && K.inIntro()); if (down && !spraying) U.toast('🧯 Empty: it fills itself again. The big ones stand near fires (red beams).'); return spraying; }
    if (!down || pwCd > 0 || quiet() || F.dying) return false;
    if (!onFoot()) { U.toast('Hop off your ride first (V).'); return false; }
    if (!ELEM_FN[kind]) return false;
    const c = st(), free = K.inIntro() || (kind === 'volt' && K.storm);
    if (!free && !(c.elem > 0)) { U.toast('🔮 No elemental tokens left. 🔮 tokens float around town, figments drop them, and a hydrant gives some (E).'); pwCd = 0.4; return false; }
    if (!free) c.elem--;
    ELEM_FN[kind]();
    pwCd = ELEM_CD[kind];
    W.castPose(kind);
    G.dirty();
    return true;
  };
  function waterBlast() {
    const p = P(), f = aimDir(), y = p.y + W.charH(1.35);
    for (let d = 1.2; d < T.waterRange; d += 1.3) W.burst(p.x + f.x * d, y + f.up * d - d * 0.04, p.z + f.z * d, Math.random() < 0.6 ? '💧' : '💦', 1, { spread: 0.6 + d * 0.06, up: 1.2, size: 0.55, life: 0.45, grav: 6 });
    sfx('splash');
    let hits = 0;
    for (const m of F.monsters.slice()) {
      if (m.dead) continue;
      const d = inCone(p, f, m.x, m.z, T.waterRange + m.r, 0.72);
      if (d < 0) continue;
      const mh = (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1);
      if (!inJet(p, f, d, m.obj.position.y + mh * 0.5, mh * 0.6 + 1)) continue;   // the jet went over or under it
      m.wet = G.rt.t + 8;
      F.hitMonster(m, { dmg: 0.5 * lvlMul(), type: 'water', knock: T.waterKnock, stun: 1.1, word: pick(['SPLASH!', 'SPLOOSH!', 'SOAKED!']), puff: '💦' }, f);
      hits++;
    }
    for (const m of K.megas) { if (m.dead) continue; if (inCone(p, f, m.x, m.z, T.waterRange + m.r, 0.5) >= 0) { m.wet = G.rt.t + 10; W.pop(m.x, gy(m.x, m.z) + m.h * 0.5, m.z, 'SOAKED!', '#9fdcff', 2); hits++; } }
    for (const fi of K.fires.slice()) if (inCone(p, f, fi.x, fi.z, T.waterRange + 1, 0.6) >= 0) { if (G.wild) G.wild.steam(fi.x, fi.z); douse(fi, 70); }   // steam blinds figments
    for (const ped of W.life.peds) { const o = ped.obj.position; if (!ped.ctl && inCone(p, f, o.x, o.z, 9, 0.7) >= 0) { W.holdPed(ped, 1.4, 'air'); W.say(ped.obj, pick(['Refreshing!', 'MY HAIR!', 'Is it raining?', 'Thanks, it\'s hot out!']), 1.8); } }
    if (hits) mayhem('hit');
    api.bump('splashes');
  }
  // a lightning bolt from the sky (jagged segments, gone in a blink)
  const BOLT_MAT = new THREE.MeshBasicMaterial({ color: 0xfff6a8, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const BOLT_GEO = new THREE.BoxGeometry(1, 1, 1);
  const bolts = [];
  function bolt(x0, y0, z0, x1, y1, z1, thick) {
    const g = new THREE.Group(), n = 7;
    let px = x0, py = y0, pz = z0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, j = i === n ? 0 : 1.6;
      const nx = x0 + (x1 - x0) * t + rnd(-j, j), ny = y0 + (y1 - y0) * t, nz = z0 + (z1 - z0) * t + rnd(-j, j);
      const L = Math.hypot(nx - px, ny - py, nz - pz), seg = new THREE.Mesh(BOLT_GEO, BOLT_MAT);
      seg.scale.set(thick || 0.22, thick || 0.22, L);
      seg.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
      seg.lookAt(nx, ny, nz);
      g.add(seg);
      px = nx; py = ny; pz = nz;
    }
    W.scene.add(g);
    bolts.push({ g, t: 0 });
    W.burst(x1, y1 + 0.3, z1, '⚡', 6, { spread: 3, up: 4, size: 0.6, life: 0.6 });
  }
  function zap() {
    const p = P(), f = aimDir();
    sfx('boom');
    let dmg = T.voltDmg * lvlMul();
    // 1. a mega's open weak spot or its body, 2. the best figment in front, 3. the ground ahead
    for (const m of K.megas) {
      if (m.dead) continue;
      if (m.expose > 0 && Math.hypot(m.hx - p.x, m.hz - p.z) < T.voltRange + 6) { bolt(m.hx, m.hy + 26, m.hz, m.hx, m.hy, m.hz, 0.4); hitMega(m, dmg, 'heart', f, 'ZAP!'); api.bump('zaps'); return; }
      if (inCone(p, f, m.x, m.z, T.voltRange + m.r, 0.5) >= 0) {
        const top = gy(m.x, m.z) + m.h * 0.7; bolt(m.x, top + 24, m.z, m.x, top, m.z, 0.5);
        if (m.wet > G.rt.t && !(m.shortT > G.rt.t)) { m.shortT = G.rt.t + 12; dizzy(m, 'SHORT CIRCUIT!'); }
        hitMega(m, dmg * (m.wet > G.rt.t ? T.wetMul : 1), 'body', f, 'ZAP!', 'elem'); api.bump('zaps'); return;
      }
    }
    let target = null, bs = -9;
    for (const m of F.monsters) { if (m.dead) continue; const d = inCone(p, f, m.x, m.z, T.voltRange + m.r, 0.5); if (d < 0) continue; const sc = -d + (m.wet > G.rt.t ? 6 : 0); if (sc > bs) { bs = sc; target = m; } }
    if (!target) {   // nothing to hit: the sight's point (a roof, a wall) when aiming, else the ground ahead
      const ap = W.aiming && W.aimPoint && W.aimPoint.kind !== 'sky' && Math.hypot(W.aimPoint.x - p.x, W.aimPoint.z - p.z) < T.voltRange + 6 ? W.aimPoint : null;
      const tx = ap ? ap.x : p.x + f.x * 11, tz = ap ? ap.z : p.z + f.z * 11, ty = ap ? ap.y : gy(tx, tz);
      bolt(tx, ty + 26, tz, tx, ty, tz, 0.35);
      strikeGround(tx, tz, 0.6);
      return;
    }
    const hit = new Set();
    let cur = target, from = null, n = 0;
    while (cur && n <= T.voltChain) {
      hit.add(cur);
      const top = cur.obj.position.y + (cur.obj.userData.h || 1.4) * (cur.obj.userData.size || 1);
      if (!from) bolt(cur.x, top + 24, cur.z, cur.x, top, cur.z, 0.3);
      else bolt(from.x, from.obj.position.y + 1, from.z, cur.x, top - 0.4, cur.z, 0.16);
      const wet = cur.wet > G.rt.t;
      F.hitMonster(cur, { dmg: dmg * (wet ? T.wetMul : 1), type: 'volt', knock: 4, stun: 1.6, word: wet ? 'SUPERCHARGED!' : pick(['ZAP!', 'KZZZT!', 'BZZT!']), puff: '⚡' }, f);
      api.bump('zaps');
      from = cur; n++; dmg *= 0.7;
      let next = null, nd = 1e9;
      for (const m of F.monsters) { if (m.dead || hit.has(m)) continue; const d = Math.hypot(m.x - from.x, m.z - from.z); if (d < (m.wet > G.rt.t || wet ? 9 : 6) && d < nd) { nd = d; next = m; } }
      cur = next;
    }
    if (G.wild) G.wild.conduct(target.x, target.z, T.voltDmg * lvlMul());
    mayhem('hit'); W.shake(0.2);
    if (Math.random() < 0.2) K.spawnFire(target.x + rnd(-1, 1), target.z + rnd(-1, 1), 0.5);
  }
  function strikeGround(x, z, fireChance) {
    if (G.wild) G.wild.conduct(x, z, T.voltDmg * lvlMul());   // lightning jumps through metal nearby
    const e = W.propNear(x, z, 2.6);
    if (e) { F.smashProp(e, 3, null, false); if (Math.random() < fireChance && ['tree', 'bench', 'bin', 'couch', 'cart', 'picnic', 'cafe'].includes(e.k)) K.spawnFire(e.x, e.z, 0.9); }
    else if (Math.random() < fireChance * 0.4) K.spawnFire(x, z, 0.5);
    for (const m of F.monsters.slice()) if (!m.dead && Math.hypot(m.x - x, m.z - z) < 3.5) F.hitMonster(m, { dmg: T.voltDmg * lvlMul() * 0.8, type: 'volt', knock: 6, stun: 1.4, word: 'ZAP!', puff: '⚡' }, { x: (m.x - x) || 0.1, z: (m.z - z) || 0.1 });
  }
  // ---- the newer elements (2026-12-18, the user: "all elements are available ice, water, lighting, fire, earth, spirit. They
  // should all do something to the enemies"). Ice freezes (a block of ice, no moving, no striking; earth shatters it, fire
  // melts it), fire sets figments burning, earth bursts up under the crosshair, spirit spooks figments into running away and
  // heals you. Damage grows with your level like every power.
  const ICE_MAT = new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const ICE_GEO = new THREE.IcosahedronGeometry(1, 0);
  const iced = [];
  const mH = m => (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1);
  const frozen = m => m.frozenT > G.rt.t;
  function freeze(m, secs) {
    m.frozenT = G.rt.t + secs; m.stun = Math.max(m.stun, secs); m.wind = 0; m.burnT = 0;
    if (!m.iceMesh) {
      const ic = new THREE.Mesh(ICE_GEO, ICE_MAT), s = m.obj.userData.size || 1, h = mH(m);
      ic.scale.set((m.r + 0.35) / s, h * 0.62 / s, (m.r + 0.35) / s); ic.position.y = h * 0.5 / s; ic.rotation.y = Math.random() * 3;
      m.obj.add(ic); m.iceMesh = ic; iced.push(m);
    }
  }
  function thaw(m) { m.frozenT = 0; m.stun = Math.min(m.stun, 0.3); if (m.iceMesh) { m.obj.remove(m.iceMesh); m.iceMesh = null; } }
  // a cone in front (or at the crosshair), along the jet's height: every figment in it
  function inBlast(range, dot) {
    const p = P(), f = aimDir(), out = [];
    for (const m of F.monsters) {
      if (m.dead) continue;
      const d = inCone(p, f, m.x, m.z, range + m.r, dot);
      if (d < 0 || !inJet(p, f, d, m.obj.position.y + mH(m) * 0.5, mH(m) * 0.6 + 1.2)) continue;
      out.push(m);
    }
    return { p, f, list: out, megas: K.megas.filter(m => !m.dead && inCone(p, f, m.x, m.z, range + m.r, 0.5) >= 0) };
  }
  function trail(p, f, range, emojis, size) {
    const y = p.y + W.charH(1.35);
    for (let d = 1.2; d < range; d += 1.4) W.burst(p.x + f.x * d, y + f.up * d, p.z + f.z * d, pick(emojis), 1, { spread: 0.5 + d * 0.07, up: 0.8, size: size || 0.55, life: 0.5, grav: 2 });
  }
  function iceBlast() {
    const b = inBlast(T.iceRange, 0.7);
    trail(b.p, b.f, T.iceRange, ['❄️', '❄️', '💠']);
    sfx('splash');
    for (const m of b.list) {
      const wet = m.wet > G.rt.t, secs = T.iceSecs * (wet ? 1.6 : 1) * (m.def.boss || m.guard ? 0.5 : 1);
      F.hitMonster(m, { dmg: T.iceDmg * lvlMul(), type: 'ice', knock: 1, stun: 0, word: wet ? 'FROZEN SOLID!' : pick(['FROZEN!', 'BRRR!', 'CHILL OUT!']), puff: '❄️' }, b.f);
      if (!m.dead) freeze(m, secs);
    }
    for (const m of b.megas) { m.wet = 0; hitMega(m, T.iceDmg * lvlMul() * 2, 'body', b.f, 'CHILLED!', 'elem'); }
    for (const fi of K.fires.slice()) if (inCone(b.p, b.f, fi.x, fi.z, T.iceRange, 0.6) >= 0) douse(fi, 50);
    if (b.list.length) mayhem('hit');
    api.bump('elem_ice');
  }
  function fireBlast() {
    const b = inBlast(T.fireRange, 0.72);
    trail(b.p, b.f, T.fireRange, ['🔥', '🔥', '💥']);
    sfx('boom');
    for (const m of b.list) {
      if (frozen(m)) { thaw(m); if (G.wild) G.wild.steam(m.x, m.z); F.hitMonster(m, { dmg: T.fireDmg * lvlMul() * 1.6, type: 'fire', knock: 4, stun: 0.8, word: 'MELTDOWN!', puff: '💨' }, b.f); continue; }
      const wet = m.wet > G.rt.t;
      F.hitMonster(m, { dmg: T.fireDmg * lvlMul() * (wet ? 0.5 : 1), type: 'fire', knock: 5, stun: 0.6, word: wet ? 'SIZZLE!' : pick(['TOASTED!', 'FWOOSH!', 'SCORCHED!']), puff: '🔥' }, b.f);
      if (wet) { m.wet = 0; if (G.wild) G.wild.steam(m.x, m.z); } else if (!m.dead) { m.burnT = G.rt.t + T.burnSecs; m.burnAcc = 0; }
    }
    for (const m of b.megas) hitMega(m, T.fireDmg * lvlMul() * (m.wet > G.rt.t ? 0.5 : 1.2), 'body', b.f, 'TOASTED!', 'elem');
    // a fire blast at nothing can light the street (only once fires are part of the city)
    if (!b.list.length && !b.megas.length && (K.inIntro() || K.allow('fire')) && Math.random() < 0.25) K.spawnFire(b.p.x + b.f.x * 9, b.p.z + b.f.z * 9, 0.5);
    if (b.list.length) mayhem('hit');
    api.bump('elem_fire');
  }
  function earthBurst() {
    const p = P(), f = aimDir();
    const ap = W.aiming && W.aimPoint && W.aimPoint.kind !== 'sky' && Math.hypot(W.aimPoint.x - p.x, W.aimPoint.z - p.z) < T.earthRange ? W.aimPoint : null;
    const tx = ap ? ap.x : p.x + f.x * 7, tz = ap ? ap.z : p.z + f.z * 7, ty = gy(tx, tz);
    W.burst(tx, ty + 0.3, tz, '🪨', 12, { spread: T.earthR, up: 7, size: 0.75, life: 1.1, grav: 14 });
    W.burst(tx, ty + 0.2, tz, '💨', 6, { spread: T.earthR * 0.8, up: 2, size: 0.9, life: 0.9, grav: -1 });
    sfx('boom'); W.shake(0.35);
    let hits = 0;
    for (const m of F.monsters.slice()) {
      if (m.dead) continue;
      const d = Math.hypot(m.x - tx, m.z - tz);
      if (d > T.earthR + m.r) continue;
      if (m.def.fly && m.obj.position.y - gy(m.x, m.z) > 2.2) { W.pop(m.x, m.obj.position.y + 2, m.z, 'TOO HIGH!', '#c9b8a0', 0.7); continue; }   // rocks don't reach the flyers
      const dir = { x: (m.x - tx) / (d || 1) || 0.1, z: (m.z - tz) / (d || 1) };
      if (frozen(m)) { thaw(m); F.hitMonster(m, { dmg: T.earthDmg * lvlMul() * 2, type: 'earth', knock: 7, stun: 1.2, word: 'SHATTERED!', puff: '💠' }, dir); }
      else F.hitMonster(m, { dmg: T.earthDmg * lvlMul(), type: 'earth', knock: 7, stun: 1.8, word: pick(['QUAKE!', 'ROCKED!', 'BOULDERED!']), puff: '🪨' }, dir);
      hits++;
    }
    for (const m of K.megas) if (!m.dead && Math.hypot(m.x - tx, m.z - tz) < T.earthR + m.r) { hitMega(m, T.earthDmg * lvlMul(), 'body', f, 'QUAKE!', 'elem'); hits++; }
    const e = W.propNear(tx, tz, T.earthR * 0.6); if (e) F.smashProp(e, 3, null, false);
    if (hits) mayhem('hit');
    api.bump('elem_earth');
  }
  function spiritWave() {
    const b = inBlast(T.spiritRange, 0.55);
    trail(b.p, b.f, T.spiritRange, ['👻', '✨', '💜'], 0.6);
    for (const m of b.list) {
      F.hitMonster(m, { dmg: T.spiritDmg * lvlMul(), type: 'spirit', knock: 2, stun: 0.3, word: pick(['SPOOKED!', 'BOO!', 'HAUNTED!']), puff: '👻' }, b.f);
      if (!m.dead && !m.def.boss) { m.spookT = G.rt.t + T.spookSecs; m.wind = 0; }
    }
    for (const m of b.megas) hitMega(m, T.spiritDmg * lvlMul() * 2, 'body', b.f, 'HAUNTED!', 'elem');
    for (const ped of W.life.peds) { const o = ped.obj.position; if (!ped.ctl && inCone(b.p, b.f, o.x, o.z, 10, 0.6) >= 0 && Math.random() < 0.5) W.say(ped.obj, pick(['Did it get cold in here?', 'I saw a ghost!', 'Spooky...', 'Ooooh!']), 1.8); }
    F.heal(T.spiritHeal + b.list.length * 2);
    W.pop(b.p.x, b.p.y + 2.5, b.p.z, '+' + Math.round(T.spiritHeal + b.list.length * 2) + ' ❤️', '#b79cff', 0.8);
    if (b.list.length) mayhem('hit');
    api.bump('elem_spirit');
  }
  const ELEM_FN = { water: () => waterBlast(), volt: () => zap(), ice: iceBlast, fire: fireBlast, earth: earthBurst, spirit: spiritWave };
  const ELEM_CD = { water: 0.35, volt: 0.55, ice: 0.5, fire: 0.45, earth: 0.7, spirit: 0.6 };
  // burning and frozen figments, each frame
  let elemAcc = 0;
  function elemTick(dt) {
    for (let i = iced.length - 1; i >= 0; i--) { const m = iced[i]; if (m.dead || !F.monsters.includes(m) || !frozen(m)) { thaw(m); iced.splice(i, 1); } }
    elemAcc += dt;
    if (elemAcc < 0.5) return;
    elemAcc = 0;
    for (const m of F.monsters.slice()) {
      if (m.dead || !(m.burnT > G.rt.t)) continue;
      W.burst(m.x, m.obj.position.y + mH(m) * 0.8, m.z, '🔥', 2, { spread: m.r, up: 2, size: 0.45, life: 0.5 });
      F.hitMonster(m, { dmg: T.burnDmg * lvlMul(), auto: true, type: 'fire', knock: 0.5, stun: 0, word: 'BURN!', puff: null }, { x: 0, z: 1 });
    }
  }
  K.elements = () => D.ELEMENTS;
  function inFoam(p, f, m) { const d = inCone(p, f, m.x, m.z, 5.5 + m.r, 0.6), mh = (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1); return d >= 0 && inJet(p, f, d, m.obj.position.y + mh * 0.5, mh * 0.6 + 1); }
  function sprayTick(dt) {
    const c = st(), inf = K.inIntro();
    if (!spraying) { if (c.foam < T.foamOwn) c.foam = Math.min(T.foamOwn, c.foam + T.foamBack * dt); return; }   // your own little one fills itself
    if ((!inf && c.foam <= 0) || !onFoot() || quiet() || F.dying) { spraying = false; if (c.foam <= 0 && !inf) U.toast('🧯 Empty! It fills itself again in a moment.'); return; }
    if (!inf) c.foam = Math.max(0, c.foam - 12 * dt);
    const p = P(), f = aimDir(), y = p.y + W.charH(1.1);
    sprayFx -= dt;
    if (sprayFx <= 0) { sprayFx = 0.07; for (let d = 1; d < 7; d += 1.4) W.burst(p.x + f.x * d, y + f.up * d, p.z + f.z * d, Math.random() < 0.5 ? '☁️' : '⚪', 1, { spread: 0.5 + d * 0.15, up: 0.8, size: 0.6, life: 0.5, grav: 1 }); }
    for (const fi of K.fires.slice()) if (inCone(p, f, fi.x, fi.z, 10.5, 0.55) >= 0) douse(fi, 160 * dt);
    for (const m of F.monsters) if (!m.dead && inFoam(p, f, m)) { m.stun = Math.max(m.stun, 0.35); if (!(m.foamT > G.rt.t)) { m.foamT = G.rt.t + 1.5; W.pop(m.x, m.obj.position.y + 2, m.z, 'FOAMED!', '#ffffff', 0.7); } }
  }

  // ------------------------------------------------------------------ fire: it spreads, it hurts, it burns things down. Put it out.
  const FLAME_GEO = new THREE.ConeGeometry(0.5, 1.5, 8, 1, true).translate(0, 0.75, 0);
  const FLAME_MATS = [0xff4a1a, 0xff8f1a, 0xffd23f].map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: [0.92, 0.9, 0.95][i], depthWrite: false, side: THREE.DoubleSide }));   // normal blending: orange flames by day too
  const SCORCH = new THREE.MeshBasicMaterial({ color: 0x1a1210, transparent: true, opacity: 0.45, depthWrite: false });
  const SCORCH_GEO = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  function fireMesh() {
    const g = new THREE.Group();
    const parts = [[0, 0, 0, 1.0, 0], [0.32, 0, 0.15, 0.7, 1], [-0.28, 0, -0.2, 0.75, 1], [0.05, 0, -0.05, 0.55, 2], [-0.1, 0, 0.25, 0.5, 2]];
    for (const [x, y, z, s, mi] of parts) { const m = new THREE.Mesh(FLAME_GEO, FLAME_MATS[mi]); m.position.set(x, y, z); m.scale.set(s, s * 1.3, s); m.userData.s = s; g.add(m); }
    const sc = new THREE.Mesh(SCORCH_GEO, SCORCH); sc.position.y = 0.04; sc.scale.setScalar(1.1); g.add(sc);
    if (W.gfx) { const f = W.gfx.flame(); f.userData.flame = true; g.add(f); }   // the real flame (cft-gfx FLAME_FS); the cones stay for the light city and the switch
    g.userData.sc = sc; g.userData.look = null;
    return g;
  }
  K.spawnFire = function (x, z, size) {
    size = size || 1;
    const src = F.source();   // who lit it: figments it burns pay out only when that was you (cft-fun.js F.mine)
    if (W.heightAt(x, z)) { const q = W.nearestWalk(x, z, 12); if (!q) return null; x = q.x; z = q.z; }
    for (const f of K.fires) if (Math.hypot(f.x - x, f.z - z) < 1.8) { f.size = Math.min(1.9, f.size + size * 0.4); f.hp = Math.max(f.hp, fireHp(f.size)); if (src.t > f.src.t) f.src = src; return f; }
    if (K.fires.length >= (LOW ? T.fireMaxLow : T.fireMax)) return null;
    const obj = fireMesh();
    obj.position.set(x, gy(x, z), z);
    W.scene.add(obj);
    const f = { x, z, obj, size, src, hp: fireHp(size), t: 0, spread: rnd(T.fireSpread[0], T.fireSpread[1]) + 2, life: rnd(50, 85), burn: rnd(1, 3), ph: Math.random() * 6 };
    K.fires.push(f);
    return f;
  };
  const fireHp = s => 50 + 70 * s;
  function removeFire(f, steam) {
    const i = K.fires.indexOf(f); if (i >= 0) K.fires.splice(i, 1);
    W.scene.remove(f.obj);
    if (steam) W.burst(f.x, gy(f.x, f.z) + 0.8, f.z, '💨', 6, { spread: 1.5, up: 3, size: 0.8, life: 1.2, grav: -1 });
  }
  function douse(f, n) {
    f.hp -= n;
    f.size = Math.max(0.2, f.size - n / 260);
    if (f.hp > 0) return;
    removeFire(f, true);
    api.bump('fires_out');
    // more praise for putting fires out (2026-12-18, the user: "more praise and feedback when there is a fire and the player
    // puts it out"): a streak counter, a big word on screen with how many are left, the crowd cheers, and when the last one
    // near you goes out: a "Fire's out!" banner with a reward (the announcer cheers it)
    const now = G.rt.t;
    K._fireStreak = now - (K._fireStreakT || -99) < 25 ? (K._fireStreak || 0) + 1 : 1; K._fireStreakT = now;
    const streak = K._fireStreak, left = K.fires.filter(o => Math.hypot(o.x - f.x, o.z - f.z) < 35).length;
    G.addXp(8 + 4 * Math.min(streak, 6), 'explore');
    mayhem('smash');
    if (G.hero) G.hero.swag(3 + Math.min(streak, 5));
    W.pop(f.x, gy(f.x, f.z) + 2, f.z, pick(['EXTINGUISHED!', 'PSSSHHH!', 'FIRE OUT!', 'HERO!']), '#9fdcff', 1.1);
    W.burst(f.x, gy(f.x, f.z) + 1.2, f.z, pick(['✨', '💦', '⭐']), 6, { spread: 1.6, up: 3, size: 0.5 });
    if (left) word(streak > 1 ? pick(['FIREFIGHTER', 'ON A ROLL', 'HOSE MASTER', 'FLAME TAMER']) + ' x' + streak : pick(['FIRE OUT!', 'PSSSHHH!', 'EXTINGUISHED!']), 'mint', left + (left === 1 ? ' fire' : ' fires') + ' left nearby');
    const cheer = ['My hero!', 'Thank you!!', 'Someone call... oh, you did it!', 'Legend!', 'You saved the street!', 'BRAVO!', 'Get this one a medal!', 'Firefighter of the year!', 'My bakery is saved!', 'We love you!'];
    const fans = W.life.peds.filter(q => !q.ctl && Math.hypot(q.obj.position.x - f.x, q.obj.position.z - f.z) < 22).slice(0, left ? 1 : 3);
    fans.forEach((q, i) => later(250 + i * 450, () => { if (q.obj.parent) { W.say(q.obj, pick(cheer), 2.2); W.burst(q.obj.position.x, q.obj.position.y + 2.2, q.obj.position.z, '👏', 2, { spread: 0.4, up: 1.5, size: 0.4 }); } }));
    if (!left) {
      const cash = Math.round((12 + 6 * Math.min(streak, 8)) * (1 + lvl() * 0.1));
      G.addMoney(cash);
      word(streak > 2 ? 'BLAZE BUSTER!' : 'FIRE\'S OUT!', 'mint', 'The street is safe · +' + G.fmt$(cash), true);
      U.banner('🚒 Fire\'s out!', pick(['The whole street is cheering for you.', 'Not even a scorch mark left. Well, a few.', 'The neighbours are making you a cake.', 'Somebody already wrote a song about you.']) +
        ' · ' + streak + (streak === 1 ? ' fire' : ' fires') + ' put out · +' + G.fmt$(cash), 'done');
      W.burst(f.x, gy(f.x, f.z) + 1.5, f.z, '🎉', 12, { spread: 3, up: 5, size: 0.6 });
      G.sfx.done();
      K._fireStreak = 0;
    } else if (G.sfx.pick) G.sfx.pick();
  }
  let burnAcc = 0;
  W.fireSpots = () => K.fires;   // they light the street at night (cft-world updateLamps)
  function fireTick(dt) {
    const p = P(), spreadOn = K.inIntro() || K.allow('fire');
    for (let i = K.fires.length - 1; i >= 0; i--) {
      const f = K.fires[i];
      f.t += dt;
      if (f.t > f.life || Math.hypot(f.x - p.x, f.z - p.z) > 320) { removeFire(f, f.t > f.life); continue; }
      f.size = Math.min(1.9, f.size + dt * 0.02);
      const k = f.size * (f.t < 0.5 ? f.t * 2 : 1) * (f.t > f.life - 4 ? (f.life - f.t) / 4 : 1);
      f.obj.scale.setScalar(Math.max(0.05, k));
      const live = !!W.fxOn && W.fxOn('fire');
      if (f.obj.userData.look !== live) { f.obj.userData.look = live; for (const m of f.obj.children) if (m.userData.s) m.visible = !live; else if (m.userData.flame) m.visible = live; }
      f.obj.userData.sc.visible = !(W.fxOn && W.fxOn('decals'));   // the projected scorch mark takes over
      if (!f.mark && f.t > 0.6 && !f.obj.userData.sc.visible) f.mark = W.decal({ x: f.x, y: gy(f.x, f.z), z: f.z, size: 1.5 * Math.max(0.8, f.size), depth: 0.7, kind: 0, life: Math.max(20, f.life - f.t + 40) });
      if (!live) f.obj.children.forEach((m, j) => { if (m.userData.s) { const q = 1 + Math.sin(G.rt.t * (9 + j * 3) + f.ph + j) * 0.18; m.scale.set(m.userData.s * (2 - q) * 0.9, m.userData.s * 1.3 * q, m.userData.s * (2 - q) * 0.9); m.rotation.y += dt * (1 + j); } });
      if (Math.random() < dt * 1.6 * f.size) W.burst(f.x + rnd(-0.4, 0.4), gy(f.x, f.z) + 1.8 * f.size, f.z + rnd(-0.4, 0.4), Math.random() < 0.3 ? '🔥' : '💨', 1, { spread: 0.4, up: 2.4, size: 0.7 * f.size, life: 1.5, grav: -0.6 });
      // it spreads (when fires are on), burns what it stands on, and hurts figments in it
      f.spread -= dt;
      if (f.spread <= 0) {
        f.spread = rnd(T.fireSpread[0], T.fireSpread[1]);
        if (spreadOn && f.size > 0.7 && !calm()) { const a = Math.random() * 6.283, r = rnd(2.5, 4.8); F.by({ t: f.src.t }, () => K.spawnFire(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, 0.45)); }   // what it spreads to is yours only for a few seconds
      }
      f.burn -= dt;
      if (f.burn <= 0) {
        f.burn = 2.5;
        const e = W.propNear(f.x, f.z, 1.4 + f.size * 0.4);
        F.by(f.src, () => {
        if (e) F.smashProp(e, 1, null, false);
        for (const m of F.monsters.slice()) if (!m.dead && Math.hypot(m.x - f.x, m.z - f.z) < 1.2 + f.size * 0.6) F.hitMonster(m, { dmg: 0.4 * lvlMul(), type: 'fire', knock: 1.5, stun: 0.3, word: pick(['TOASTY!', 'HOT HOT HOT!', 'OUCH!']), puff: '🔥' }, { x: (m.x - f.x) || 0.1, z: (m.z - f.z) || 0.1 });
        });
        const ped = W.nearestPed(f.x, f.z, 9); if (ped && !ped.ctl && Math.random() < 0.3) W.say(ped.obj, pick(['FIRE!!', 'Is that... fire?', 'Somebody do something!', 'Hot hot hot!']), 1.8);
      }
    }
    // standing in a fire hurts (less than you'd think: it's a cartoon)
    burnAcc += dt;
    if (burnAcc >= 0.5) {
      burnAcc = 0;
      for (const f of K.fires) if (Math.hypot(f.x - p.x, f.z - p.z) < 0.8 + f.size * 0.55 && p.y - gy(f.x, f.z) < 1.4) {
        if (G.wild && G.wild.soaked()) { if (!K._fireproof || G.rt.t - K._fireproof > 4) { K._fireproof = G.rt.t; W.pop(p.x, p.y + 2.6, p.z, 'SOAKED = FIREPROOF!', '#9fdcff', 0.8); } break; } F.hurt(T.fireHurt * 0.5 * f.size * (1 + 0.1 * (lvl() - 1)), null); W.pop(p.x, p.y + 2.6, p.z, pick(['HOT!', 'OUCH!', 'TOASTY!']), '#ff8a3d', 0.8); break; }
    }
    // random fires around town once fires are on (or a mission needs some)
    if (!K.inIntro() && !calm() && !quiet() && G.storyOn() && (K.allow('fire') || wants('fires_out'))) {
      fireT -= dt * (wants('fires_out') && !K.fires.length ? 4 : 1);
      if (fireT <= 0) {
        fireT = rnd(T.fireEvery[0], T.fireEvery[1]);
        const home = G.homeSpot(), sp = W.randomWalkSpot(p.x, p.z, 30, 90, (x, z) => Math.hypot(x - home.x, z - home.z) > 40);
        if (sp) {
          const e = W.propNear(sp.x, sp.z, 12);
          const x = e ? e.x : sp.x, z = e ? e.z : sp.z;
          F.byWorld(() => { K.spawnFire(x, z, 1.1); K.spawnFire(x + 1.5, z + 0.8, 0.6); });
          const street = W.streetAt(x, z);
          U.banner('🔥 Something\'s burning!', (pick(['A barbecue got out of hand', 'A bin caught fire', 'Someone microwaved a fork', 'A very spicy hot sauce incident']) + (street ? ' on ' + street : ' nearby') + '. It spreads! Point at it and hold the middle button: extinguisher.'), 'fail');
        }
      }
    }
  }
  W.onWreckFire = (x, z) => { if (K.inIntro() || K.allow('fire')) K.spawnFire(x, z, 1.0); };

  // ------------------------------------------------------------------ lightning storms
  const stormEl = document.createElement('div');
  stormEl.className = 'cft-stormfx'; stormEl.hidden = true;
  shell.insertBefore(stormEl, U.canvas.nextSibling);
  function startStorm(secs, quietly) {
    K.storm = { t: 0, secs, next: 1.5, warn: null };
    stormEl.hidden = false; shell.classList.add('cft-storming');
    if (!quietly) { U.banner('⛈️ Lightning storm!', 'A blue ring with sparks: step out of it! Under a tree, an awning or in a car nothing hits you. Your lightning power is free until it passes.', 'fail'); if (G.hero) G.hero.ticker('Is that thunder?!', 'A passer-by', '⛈️'); }
  }
  function stopStorm() {
    if (!K.storm) return;
    if (K.storm.warn) dropWarn(K.storm);
    K.storm = null; stormEl.hidden = true; shell.classList.remove('cft-storming');
  }
  const DISC_GEO = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  function dropWarn(S) { const r = S.warn.ring; W.scene.remove(r); for (const c of r.children) c.material.dispose(); r.material.dispose(); S.warn = null; }
  // dry and safe: in a car, under a shop's awning or a tree (nothing strikes you there)
  function sheltered() { const p = P(); return W.ride().mode === 'drive' || W.underAwning(p.x, p.z) || !!W.propNear(p.x, p.z, T.strikeTree, { kind: 'tree' }); }
  // the weather hurts a little but never knocks you out: strikeHurt health (soaked: the most), down to strikeKeep at worst
  function zapYou() { if (K.inIntro()) { F.hurt(F.maxHp() * 0.12, null); return; } const n = G.wild && G.wild.soaked() ? T.strikeHurt[1] : rnd(T.strikeHurt[0], T.strikeHurt[1]); if (F.hp() > T.strikeKeep && !(W.iframe && W.iframe())) F.bite(n, T.strikeKeep); }
  const RING_GEO = new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
  const ringMesh = col => { const r = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false })); r.renderOrder = 4; W.scene.add(r); return r; };
  function stormTick(dt) {
    const S = K.storm, p = P();
    if (!S) {
      if (!K.inIntro() && !calm() && !quiet() && G.storyOn() && K.allow('storms')) { stormT -= dt; if (stormT <= 0) { stormT = rnd(T.stormEvery[0], T.stormEvery[1]); startStorm(T.stormSecs); } }
      return;
    }
    S.t += dt;
    if (S.t > S.secs) { stopStorm(); if (!K.inIntro()) U.toast('⛈️ The storm passed.'); return; }
    if (S.warn) { // a strike is coming down here: the ring tightens, then BOOM
      const w = S.warn; w.t += dt;
      w.ring.scale.setScalar(2.4 - w.t * 1.2); w.ring.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(w.t * 18));
      w.spark -= dt; if (w.spark <= 0) { w.spark = 0.09; const a = Math.random() * 6.283, r = 2.4 - w.t * 1.2; W.burst(w.x + Math.cos(a) * r, w.ring.position.y + 0.15, w.z + Math.sin(a) * r, '⚡', 1, { spread: 0.6, up: 4.5, size: 0.7, life: 0.5 }); }   // sparks jump off the ring
      if (w.t >= 1.1) {
        dropWarn(S);
        const y = gy(w.x, w.z);
        bolt(w.x, y + 34, w.z, w.x, y, w.z, 0.55);
        if (U.flash) U.flash();
        sfx('boom'); W.shakeAt(w.x, w.z, 0.7, 30);
        if (Math.hypot(w.x - p.x, w.z - p.z) < 2.3 && p.y - y < 2 && w.you && (K.inIntro() || !sheltered())) { zapYou(); W.pop(p.x, p.y + 2.6, p.z, 'ZAPPED!', '#fff07a', 1.2); }
        else if (Math.hypot(w.x - p.x, w.z - p.z) < 5 && F.active()) word('DODGED LIGHTNING!', 'violet');
        F.byWorld(() => strikeGround(w.x, w.z, w.you && !K.inIntro() ? 0 : 0.35));
        if (Math.random() < 0.3) api.spawnPickup('elem', w.x + rnd(-2, 2), w.z + rnd(-2, 2));
      }
    }
    S.next -= dt;
    if (S.next <= 0 && !S.warn) {
      S.next = rnd(T.strikeEvery[0], T.strikeEvery[1]) * (K.inIntro() ? 0.6 : 1);
      const home = G.homeSpot(), r = Math.random(), mayYou = K.inIntro() || (G.rt.t - (K.zapT == null ? -99 : K.zapT) > T.strikeYou && !sheltered());   // the opening stays as wild as it was
      let x, z;
      const foe = F.monsters.filter(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 50);
      if (r < 0.4 && foe.length) { const m = pick(foe); x = m.x; z = m.z; }
      else if (r < 0.62 && mayYou && Math.hypot(p.x - home.x, p.z - home.z) > 30) { x = p.x + W.player.vel.x * 0.6; z = p.z + W.player.vel.z * 0.6; }   // at you: keep moving
      else { const a = Math.random() * 6.283, d = rnd(12, 60); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; }
      if (W.heightAt(x, z)) { const q = W.nearestWalk(x, z, 20); if (q) { x = q.x; z = q.z; } }
      let you = Math.hypot(x - p.x, z - p.z) < T.strikeNear;
      if (you && mayYou) K.zapT = G.rt.t;
      else if (you) { you = false; for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, d = rnd(9, 30); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; if (!W.heightAt(x, z)) break; } }   // not your turn: it comes down somewhere else, just as loud
      const ring = ringMesh(0xd8f0ff), disc = new THREE.Mesh(DISC_GEO, new THREE.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0.34, depthWrite: false }));   // white-blue and filled: nothing like the thin yellow ring round you
      disc.renderOrder = 4; ring.add(disc);
      ring.position.set(x, gy(x, z) + 0.15, z);
      S.warn = { x, z, t: 0, ring, you, spark: 0 };
    }
  }

  // ------------------------------------------------------------------ MEGA figments: bigger than buildings, a weak spot that pops out
  const HEART_GEO = new THREE.SphereGeometry(1, 18, 14);
  function baseHp(L) { return 60 + 8 * L + 3; }
  // can you see something that high there? (a line from your head, over the houses)
  function clearLine(x, y, z, pad) {
    const p = P(), oy = p.y + W.charH(1.6), dx = x - p.x, dy = y - oy, dz = z - p.z, L = Math.hypot(dx, dy, dz) || 1;
    return !W.rayCast(p.x, oy, p.z, dx / L, dy / L, dz / L, Math.max(0.6, L - (pad || 0)));
  }
  // a place for something that big: outside the houses, in plain view of you, about R away, the nearest one to (x, z)
  function openPlace(x, z, R, h) {
    const p = P(); let best = null, bd = 1e9;
    for (const r of [R, R * 0.75, R * 1.25]) for (let i = 0; i < 20; i++) {
      const a = i / 20 * 6.283, qx = p.x + Math.cos(a) * r, qz = p.z + Math.sin(a) * r, d = Math.hypot(qx - x, qz - z) + Math.abs(r - R) + 9 * (1 - Math.cos(Math.atan2(-(qx - p.x), -(qz - p.z)) - W.cam.yaw));   // rather in front of you than behind
      if (d < bd && W.roofAt(qx, qz) == null && clearLine(qx, gy(qx, qz) + h * 0.2, qz)) { bd = d; best = { x: qx, z: qz }; }
    }
    return best;
  }
  K.megaNear = r => { const p = P(); let b = null, bd = r; for (const m of K.megas) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (!m.dead && d < bd) { bd = d; b = m; } } return b; };
  K.spawnMega = function (x, z, def, intro) {
    { const d = Math.hypot(x - P().x, z - P().z); if (d > 14 && d < 90 && (W.roofAt(x, z) != null || !clearLine(x, gy(x, z) + 6, z))) { const q = openPlace(x, z, d, 12); if (q) { x = q.x; z = q.z; } } }   // never born inside or behind a house
    if (!def) { const all = G.foes ? G.foes.megas() : CP.MEGA, ok = all.filter(d => W.monsterReady(d.kind)); for (const d of all) W.needMonster(d.kind); def = pick(ok.length ? ok : all); }   // only kinds you have reached, and in their own body (not a stand-in while its model loads)
    const L = lvl(), obj = def.make && G.story ? G.story.office() : W.monster(def.kind), size = def.size;
    obj.userData.size = size; obj.scale.setScalar(size);
    obj.traverse(c => { if (c.isMesh) c.castShadow = !LOW; });
    const bb = new THREE.Box3().setFromObject(obj), wide = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;   // its real width: the camera needs it (megaView)
    obj.position.set(x, gy(x, z), z);
    W.scene.add(obj);
    const heart = new THREE.Group();
    heart.add(new THREE.Mesh(HEART_GEO, new THREE.MeshBasicMaterial({ color: 0xff2d6b })));
    const glow = new THREE.Mesh(HEART_GEO, new THREE.MeshBasicMaterial({ color: 0xff8fb8, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.6); heart.add(glow);
    heart.visible = false;
    W.scene.add(heart);
    const label = W.foePlate({ big: true });   // name, level, health and what to do, over its head (2026-11-21: no HUD bar)
    W.scene.add(label);
    const tag = W.label('💥 WEAK SPOT!', { bg: '#ffc21f', fg: '#1f1a3d', size: 44, height: 0.9, border: '#1f1a3d', depthTest: false, sign: true });
    tag.visible = false; W.scene.add(tag);
    // always equally hard for your level: its health is a fixed number of a basic weapon's hits on the weak spot
    const ref = D.SLAP.dmg * 1.6 * D.calc.dmgMul(L);
    const mhp = T.megaHits * ref * T.megaWeak * (intro ? 0.35 : 1);
    const m = { def, obj, heart, label, tag, x, z, hp: mhp, mhp, atk: T.megaAtk * baseHp(L), lvl: L + 3, size, h: (obj.userData.h || 1.6) * size, r: size * 0.55,
      state: 'walk', t: 0, cd: 4, expose: 0, wet: 0, stepT: 0, n: 0, intro: !!intro, hx: x, hy: 0, hz: z, rings: [], open: true, openT: 0, hid: 0, go: null, met: 0,
      kind: 'mega', stun: 0, recover: 0, left: intro || def.make ? 0 : T.megaMoves, tl: [] };   // open = in plain view of you; hid = seconds it wasn't; go = where it will be; met = its entrance (megaView)
    m.body = isFinite(wide) ? clamp(wide, m.r, m.r * 1.5) : m.r;
    m.mega = e => { const dx = e.x - m.x, dz = e.z - m.z, l = Math.hypot(dx, dz) || 1, a = m.r * 0.4; if (W.roofAt(e.x + dx / l * a, e.z + dz / l * a) != null) { e.x = m.x; e.z = m.z; m.bonk = true; } };   // a charge into a house ends there (cft-moves.js)
    K.megas.push(m);
    U.banner(def.e + ' MEGA FIGMENT: ' + def.n, def.line + ' Jump its stomp, then hit the glowing heart while it\'s dizzy.', 'fail');
    word('MEGA FIGMENT!', 'red', def.n, true);
    sfx('boom'); W.shakeAt(x, z, 0.5, 60);
    return m;
  };
  function removeMega(m) {
    m.dead = true;
    const i = K.megas.indexOf(m); if (i >= 0) K.megas.splice(i, 1);
    W.removeObj(m.obj); W.scene.remove(m.heart); W.scene.remove(m.label); W.scene.remove(m.tag); if (m.label.userData.plate) m.label.userData.plate.dispose();
    calmDown(m);
  }
  // whatever it was doing stops: its move, waves, marks on the ground, the boulder in the air
  function calmDown(m) {
    if (G.moves) { G.moves.clearOf(m); for (const q of m.tl) G.moves.kit.drop(q); m.tl.length = 0; }
    for (const r of m.rings) W.scene.remove(r.mesh); m.rings = []; m.wave = null; m.yell = null; m.chain = 0; m.bonk = false; m.stun = 0;
    if (m.rock) { W.scene.remove(m.rock.obj); m.rock = null; }
    m.obj.scale.setScalar(m.size); m.obj.visible = true;
  }
  const simple = m => m.intro || !!m.def.make;   // the opening dream and the walking head office (cft-story.js) keep the old three attacks
  const rest = m => simple(m) ? rnd(3, 5) : rnd(T.megaRest[0], T.megaRest[1]);
  // a mark on the ground like every other figment's (cft-moves.js); the old flat ring where there is none
  function markAt(m, x, z, r, col) {
    if (G.moves) m.tl.push(G.moves.kit.tele({ shape: 'circle', hue: 'hit', x, z, r }));
    else { const q = ringMesh(col); q.scale.setScalar(r); q.position.set(x, gy(x, z) + 0.18, z); m.rings.push({ mesh: q }); }
  }
  const unmark = m => { if (G.moves) for (const q of m.tl) G.moves.kit.drop(q); m.tl.length = 0; for (const r of m.rings) W.scene.remove(r.mesh); m.rings = []; };
  // one of its blows lands on you: through the same door as every figment's (a dodge opens it); in a car as before
  function strikeYou(m, mul, from, push) {
    if (!G.moves || m.intro || !onFoot()) { F.hurt(m.atk * mul, null); if (push) { const dx = P().x - from.x, dz = P().z - from.z, k = push / Math.max(1, Math.hypot(dx, dz)); W.player.vy = 9; W.player.grounded = false; W.player.vel.x += dx * k; W.player.vel.z += dz * k; } return; }
    G.moves.kit.land(m, true, { mul, from, push, air: 99 });
  }
  function dizzy(m, why, secs) {
    calmDown(m);
    m.state = 'dizzy'; m.expose = secs || T.megaOpen; if (!simple(m)) m.left = T.megaMoves;
    W.pop(m.x, gy(m.x, m.z) + m.h + 2, m.z, why || 'DIZZY!', '#ffc21f', 2.5);
    W.burst(m.x, gy(m.x, m.z) + m.h, m.z, '💫', 10, { spread: m.r, up: 3, size: 1.6, life: 1.6 });
  }
  function hitMega(m, dmg, part, dir, wd, how) {
    if (m.dead || m.hidden) return;   // (the Wyrm is under the street)
    // Its skin is thick until you dodge one of its attacks: then all of it is soft for a while (m.soft, F.crack). The open heart takes
    // any hit there is: a fist, a shot, an element, a thrown thing. Shots bite deeper everywhere (2026-12-26).
    const soft = m.soft > G.rt.t, far = how === 'shot';
    if (!simple(m) && m.expose > 0 && (far || how === 'elem')) part = 'heart';
    const weak = part === 'heart' && m.expose > 0;
    const d = dmg * (weak ? T.megaWeak * (far ? T.megaShotHeart : 1) : soft ? T.megaSoft * (far ? T.megaShotSoft : 1) : T.megaArmor * (far ? T.megaShot : 1));
    m.hp -= d;
    if (F.mine()) m.youT = G.rt.t;
    m.obj.userData.hurt = 0.25;
    const y = weak ? m.hy + 1.5 : gy(m.x, m.z) + m.h * 0.5;
    const px = weak ? m.hx : m.x, pz = weak ? m.hz : m.z;
    W.pop(px, y + 0.8, pz, weak ? pick(['WEAK SPOT!', 'CRITICAL!', 'RIGHT IN THE HEART!', 'BULLSEYE!']) : soft ? pick(['SOFT SPOT!', 'THAT ONE HURT!', 'IT FELT THAT!']) : (Math.random() < 0.3 ? 'TOO TOUGH!' : wd || 'TONK!'), weak ? '#ff5c8a' : soft ? '#ffc21f' : '#cccccc', weak ? 1.4 : soft ? 1.1 : 0.9);
    W.pop(px + 0.8, y + 1.8, pz, String(Math.max(1, Math.round(d * 10))), weak || soft ? '#ffc21f' : '#ffffff', weak ? 1 : soft ? 0.8 : 0.6);
    if (!weak && !soft && !K._openTip && !simple(m) && F.mine() && (m.tonk = (m.tonk || 0) + 1) > 3) { K._openTip = 1; U.tip('💫 Its skin is too tough. Dodge one of its attacks (A or D + Space, or jump the blue ones) and it goes soft: then every hit counts, shots most of all. Its heart pops out after the stomp.'); }
    if (weak) { W.burst(m.hx, m.hy, m.hz, '💥', 6, { spread: 2, up: 3 }); W.shake(0.18); mayhem('hit'); if (G.hero) G.hero.swag(1.5); }
    if (m.hp <= 0) { if (F.mine() || G.rt.t - (m.youT == null ? -1e9 : m.youT) < D.TUNE.credit.secs) F.by(null, () => killMega(m)); else killMega(m, true); }
  }
  // something big landed on them (a tower, a thrown piece, a trap): where(x, z, r) -> true when it is hit. A tower makes them dizzy.
  K.wreckHit = function (where, what, dmg) {
    let n = 0;
    for (const m of K.megas.slice()) {
      if (m.dead || !where(m.x, m.z, m.r)) continue;
      n++; hitMega(m, (dmg || (what === 'tower' ? 9 : 2.5)) * lvlMul() / T.megaArmor, 'body', null, what === 'tower' ? 'TIMBER!' : 'BONK!');
      if (!m.dead && what === 'tower' && m.state !== 'dizzy') dizzy(m, 'TIMBER!');
    }
    return n;
  };
  function killMega(m, lost) {   // lost: something else finished it (not you): it still pops, with nothing in it
    calmDown(m); m.dead = true; m.state = 'dying'; m.t = 0;
    const x = m.x, z = m.z, y = gy(x, z), L = lvl();
    m.heart.visible = false; m.tag.visible = false; m.label.visible = false;
    W.burst(x, y + m.h * 0.6, z, '⭐', 24, { spread: m.r * 1.5, up: 9 });
    W.burst(x, y + m.h * 0.4, z, '🪙', 18, { spread: m.r, up: 10, size: 0.8 });
    W.burst(x, y + m.h * 0.5, z, '💥', 12, { spread: m.r, up: 6, size: 1.6 });
    W.shakeAt(x, z, 1, 70); if (U.flash) U.flash(); sfx('boom');
    if (lost) { G.dirty(); return; }
    G.rt.hitstop = Math.max(G.rt.hitstop || 0, 0.2);
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 3 + Math.random() * 6; let cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r; if (W.heightAt(cx, cz)) { const q = W.nearestWalk(cx, cz, 15); if (q) { cx = q.x; cz = q.z; } } G.spawnLoot(i % 5 === 0 ? 'cash' : 'coin', cx, cz, { from: { x, z }, r: D.TUNE.loot.megaR }); }
    if (!m.intro) {
      api.bump('megas');
      G.addXp(300 + 45 * L, 'monster');
      G.addMoney(150 + 30 * L, 'for the MEGA figment');
      if (G.rpg) { G.rpg.drop('boss'); G.rpg.drop('boss'); }
      G.log('Beat a MEGA figment: ' + m.def.n, '🦖');
    }
    if (G.hero) G.hero.event('kill', { m: { def: { boss: true }, champ: true, kind: 'mega' } });
    if (G.house) G.house.onKaiju(m, x, z);   // a kaiju drops the house gun (and every one makes it stronger)
    U.banner('🦖 MEGA DOWN!', m.def.n + ' wobbles, sways... and pops into a shower of coins.' + (m.intro ? '' : ' Epic loot dropped.'), 'done');
    word('MEGA DOWN!', 'gold', m.def.n, true);
    U.confetti();
    G.dirty();
  }
  // its attacks: a stomp (red ring: jump or get out), a throw (a lobbed boulder), a breath (a line of fire, or a shockwave ring).
  // Since 2026-12-25 ("a MEGA knows one move") also the figments' own attack patterns, sized for it (D.MOVES.mega, cft-moves.js):
  // a charge down a marked lane, a ring to jump, and one move of its own (def.own). T.megaMoves of them, never the same twice in
  // a row, then the stomp that opens its heart; below T.megaHalf two come in a row. Earlier: a perfect block, a charge that
  // ends in a house, or a car driven into it.
  function pickMove(m) {
    if (!m.bag || !m.bag.length) m.bag = ['charge', 'ring', m.def.own || 'ring', m.def.breath === 'fire' ? pick(['throw', 'breath']) : 'throw'].map(id => [m.bag ? Math.random() : id === 'charge' ? 0 : id === 'ring' ? 0.1 : 0.2 + Math.random(), id]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    const p = P(), clear = lane(m, p.x, p.z), i = m.bag.findIndex(id => id !== m.last && (clear || (D.MOVES.mega[id] || {}).t !== 'charge'));
    return m.last = i < 0 ? (m.last === 'ring' ? m.def.own || 'throw' : 'ring') : m.bag.splice(i, 1)[0];
  }
  function lane(m, x, z) {   // no house between it and there: a charge gets that far
    const dx = x - m.x, dz = z - m.z, L = Math.hypot(dx, dz) || 1;
    for (let a = m.r * 0.4 + 0.5; a < L; a += 2) if (W.roofAt(m.x + dx / L * a, m.z + dz / L * a) != null) return false;
    return true;
  }
  function begin(m, id) {
    const K0 = D.MOVES.mega[id]; if (!K0) return startAttack(m, id);
    const K = Object.assign({ id }, K0), p = P(), d = Math.hypot(p.x - m.x, p.z - m.z);
    if (id === 'charge') K.len = clamp(d + 12, 20, K.len);   // a bit past you
    m.state = 'mv'; m.yell = K.yell; G.moves.start(m, K);
    W.pop(m.x, gy(m.x, m.z) + m.h + 1, m.z, '⚠️ ' + K.yell.split('!')[0] + '!', '#ff3b30', 2.4); sfx(id === 'honk' ? 'honk' : 'thump');
  }
  function endMove(m) { m.state = 'walk'; if (!G.moves || !G.moves.waves.some(w => w.m === m)) m.yell = null; m.obj.scale.setScalar(m.size); m.cd = m.chain > 0 ? T.megaChain : rest(m); }
  // every step flattens what's under its feet
  function tread(m) {
    for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, r = Math.random() * m.r * 0.7, e = W.propNear(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, 3, { cars: true }); if (e) F.byWorld(() => W.hitProp(e, 99, { x: Math.cos(a), z: Math.sin(a) })); }
    if (G.build) G.build.trample(m.x, m.z, m.r * 0.9);
  }
  // you dodged one of its attacks (cft-fun F.crack): soft for a few seconds; a perfect dodge makes its heart pop out at once
  K.crackMega = function (m, perfect) {
    if (m.dead || m.intro) return;
    const first = !(m.soft > G.rt.t);
    m.soft = G.rt.t + T.megaSoftSecs;
    if (perfect && !simple(m)) { m.crackIt = true; return; }
    if (first) { W.pop(m.x, gy(m.x, m.z) + m.h * 0.75, m.z, 'IT WENT SOFT!', '#ffc21f', 2.2); sfx('splash'); }
    if (!K._softTip) { K._softTip = 1; U.tip('💫 You dodged it, and now it is soft: hit it anywhere, with anything. Shots do the most.'); }
  };
  function openEarly(m) {   // a perfect dodge, or a car
    if (m.crackIt) { m.crackIt = false; if (m.state === 'dizzy' || m.hidden) return; dizzy(m, 'PERFECT DODGE!', T.megaOpen * 0.8); word('OPENED IT!', 'gold', 'its heart popped out: hit it with anything!', true); return; }
    if (onFoot() || m.state === 'dizzy' || m.hidden || m.ramT > G.rt.t) return;
    const pl = W.player, v = Math.abs(pl.speed), p = P(), dx = m.x - p.x, dz = m.z - p.z, L = Math.hypot(dx, dz) || 1, s = Math.sign(pl.speed);
    if (v < T.megaRam || L > m.r * 0.6 + 2 || (-Math.sin(pl.heading) * dx - Math.cos(pl.heading) * dz) * s / L < 0.35) return;
    m.ramT = G.rt.t + T.megaRamWait; pl.speed *= -0.3; W.shake(0.35); sfx('boom');
    W.burst(p.x + dx / L * 2, p.y + 1, p.z + dz / L * 2, '💥', 8, { spread: 3, up: 4 }); api.bump('runover');
    hitMega(m, v * T.megaRamDmg * lvlMul() / T.megaArmor, 'body', { x: dx / L, z: dz / L }, 'BEEP BEEP!');
    if (!m.dead) { dizzy(m, 'RAMMED!'); word('RAMMED IT!', 'gold', 'its heart is out: jump out and hit it!', true); }
  }
  function megaTick(m, dt) {
    const p = P(), d = Math.hypot(m.x - p.x, m.z - p.z), g0 = gy(m.x, m.z);
    m.t += dt;
    if (m.state === 'dying') {
      m.obj.rotation.z = Math.min(1.4, m.t * m.t * 0.9); m.obj.position.y = g0 - Math.max(0, m.t - 1) * m.h * 0.4;
      if (m.t > 3.2) removeMega(m);
      return;
    }
    if (d > 480 || (m.t > 420 && d > 150)) { removeMega(m); return; }
    if (!simple(m)) openEarly(m);
    if (m.dead) return;
    const want = Math.atan2(-(p.x - m.x), -(p.z - m.z));
    let sp = 0;
    m.openT -= dt; if (m.openT <= 0) { m.openT = 0.3; m.open = clearLine(m.x, g0 + m.h * 0.3, m.z, m.r); if (!m.open && d < 60 && (!m.go || m.goT < G.rt.t)) { m.go = openPlace(m.x, m.z, T.megaStop, m.h); m.goT = G.rt.t + 3; } if (m.open) m.go = null; }
    m.hid = m.open ? 0 : m.hid + dt;
    m.obj.rotation.x += ((m.state === 'dizzy' ? 0.35 : 0) - m.obj.rotation.x) * Math.min(1, dt * 4);
    if (m.state === 'walk') {
      const to = m.go ? Math.atan2(-(m.go.x - m.x), -(m.go.z - m.z)) : want;   // a house hides it: it walks round (or through) to where you can see it
      m.obj.rotation.y += Math.atan2(Math.sin(to - m.obj.rotation.y), Math.cos(to - m.obj.rotation.y)) * Math.min(1, dt * (m.go ? 3 : 1.5));
      if (m.go ? Math.hypot(m.go.x - m.x, m.go.z - m.z) > 1.5 : d > (m.open ? T.megaStop : 12)) { sp = T.megaSpeed * (m.intro ? 1.25 : 1) * (m.open ? 1 : T.megaHide); m.x += -Math.sin(m.obj.rotation.y) * sp * dt; m.z += -Math.cos(m.obj.rotation.y) * sp * dt; }
      m.stepT -= dt;
      if (m.stepT <= 0 && sp > 0) { // every step flattens what's under its feet
        m.stepT = 0.85;
        W.shakeAt(m.x, m.z, 0.16, m.r + 24);   // only its steps right beside you
        tread(m);
        if (d < 60) sfx('thump');
        if (G.wreck && !m.intro && !(window.CFT_TEST && window.CFT_TEST.calm)) G.wreck.mega(m, m.x, m.z, m.r * 0.5);   // it walks through houses (cft-wreck.js)
      }
      m.cd -= dt;
      if (m.cd <= 0 && d < 42 && (m.open || m.hid > 10) && !quiet() && !F.dying) {   // no blows out of nowhere from behind a house
        if (!simple(m) && G.moves) {
          if (m.chain > 0) { m.chain--; begin(m, pickMove(m)); }
          else if (m.left > 0) {
            const two = m.hp < m.mhp * T.megaHalf; m.left -= two ? 2 : 1; m.chain = two ? 1 : 0; begin(m, pickMove(m));
            if (two && !m.angry) { m.angry = 1; W.pop(m.x, g0 + m.h * 0.7, m.z, 'NOW IT IS ANGRY: TWO AT ONCE!', '#ff8a3d', 2.6); }
          } else { m.n++; m.left = T.megaMoves; startAttack(m, 'stomp'); }
          return;
        }
        m.n++;
        const kind = m.n % 3 === 0 || d < T.megaStop + 1.5 ? 'stomp' : pick(['stomp', 'throw', 'breath']);
        startAttack(m, kind);
      }
    } else if (m.state === 'stomp') {
      m.at -= dt;
      m.obj.position.y = g0 + Math.sin(Math.min(1, 1 - m.at / 1.4) * Math.PI * 0.5) * m.h * 0.12;
      const r = m.rings[0]; if (r) r.mesh.material.opacity = 0.35 + 0.5 * Math.abs(Math.sin(m.at * 12)); if (m.tl[0]) m.tl[0].k = clamp(1 - m.at / 1.4, 0, 1);
      if (m.at <= 0) {
        m.obj.position.y = g0;
        const R = 9.5, tx = m.tx, tz = m.tz, dp = Math.hypot(p.x - tx, p.z - tz); let caught = false;
        W.shakeAt(tx, tz, 0.8, 32); sfx('boom');
        W.burst(tx, gy(tx, tz) + 0.5, tz, '💨', 16, { spread: R, up: 3, size: 1.2, life: 1 });
        W.burst(tx, gy(tx, tz) + 0.5, tz, '💥', 6, { spread: R * 0.6, up: 5, size: 1.2 });
        if (dp < R + 0.8) {
          if (p.y - gy(p.x, p.z) > 0.7) { if (F.active()) { word('JUMPED IT!', 'mint'); mayhem('dodge'); if (G.hero) G.hero.swag(4); F.crack(m, 'jump'); } }
          else { caught = !simple(m); strikeYou(m, simple(m) ? 1 : T.megaStomp, { x: tx, z: tz }, 10); }
        }
        F.byWorld(() => {
        for (const q of F.monsters.slice()) if (!q.dead && Math.hypot(q.x - tx, q.z - tz) < R) F.hitMonster(q, { dmg: 1.5 * lvlMul(), type: 'stomp', knock: 8, stun: 1, word: 'SQUASH!', puff: '💨' }, { x: (q.x - tx) || 0.1, z: (q.z - tz) || 0.1 });
        for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, e = W.propNear(tx + Math.cos(a) * R * 0.6, tz + Math.sin(a) * R * 0.6, 4, { cars: true }); if (e) W.hitProp(e, 99, { x: Math.cos(a), z: Math.sin(a) }); }
        });
        if (G.wreck) G.wreck.mega(m, tx, tz, R * 0.8, true);
        if (G.build) G.build.trample(tx, tz, R);
        if (caught) dizzy(m, 'DIZZY, A LITTLE', T.megaOpen * T.megaHurt); else dizzy(m);   // after a stomp it's stuck and dizzy: the weak spot pops out
      }
    } else if (m.state === 'throw') {
      const rk = m.rock;
      rk.t += dt;
      const k = Math.min(1, rk.t / rk.T);
      rk.obj.position.set(rk.x0 + (rk.x1 - rk.x0) * k, rk.y0 + (rk.y1 - rk.y0) * k + Math.sin(k * Math.PI) * rk.arc, rk.z0 + (rk.z1 - rk.z0) * k);
      rk.obj.rotation.x += dt * 4; rk.obj.rotation.z += dt * 3;
      const r = m.rings[0]; if (r) r.mesh.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(rk.t * 14)); if (m.tl[0]) m.tl[0].k = k;
      if (k >= 1) {
        W.scene.remove(rk.obj); m.rock = null;
        unmark(m);
        W.burst(rk.x1, rk.y1 + 0.5, rk.z1, '💥', 10, { spread: 4, up: 6, size: 1 }); W.shakeAt(rk.x1, rk.z1, 0.6, 20); sfx('boom');
        if (Math.hypot(p.x - rk.x1, p.z - rk.z1) < 4.6 && p.y - gy(p.x, p.z) < 2.2) strikeYou(m, simple(m) ? 0.65 : T.megaRock, { x: rk.x1, z: rk.z1 }, 0); else if (Math.hypot(p.x - rk.x1, p.z - rk.z1) < 9 && F.active() && F.moved(rk.from)) { word('MISSED ME!', 'mint'); F.crack(m, 'miss'); }
        F.byWorld(() => {
        const e = W.propNear(rk.x1, rk.z1, 4, { cars: true }); if (e) W.hitProp(e, 99, null);
        if (G.wreck) { const wb = W.buildingAt(rk.x1, rk.z1, 3); if (wb) G.wreck.crack(wb, 2, { x: rk.x1, y: rk.y1 + 1.5, z: rk.z1 }, 'mega'); }
        if (G.build) G.build.trample(rk.x1, rk.z1, 3.5);
        if (m.def.breath === 'fire' || Math.random() < 0.25) K.spawnFire(rk.x1, rk.z1, 0.8);
        });
        endMove(m);
      }
    } else if (m.state === 'breath') {
      m.at -= dt; const lt = m.tl[0]; if (lt) lt.k = clamp(1 - m.at, 0, 1);
      if (!(lt && m.at < 0.4)) m.obj.rotation.y += Math.atan2(Math.sin(want - m.obj.rotation.y), Math.cos(want - m.obj.rotation.y)) * Math.min(1, dt * 3);
      if (lt) { lt.yaw = m.obj.rotation.y; G.moves.kit.lay(lt); }
      if (m.at <= 0) {
        unmark(m);
        if (m.def.breath === 'fire') { // a line of fire towards you
          const fx = -Math.sin(m.obj.rotation.y), fz = -Math.cos(m.obj.rotation.y);
          for (let i = 0; i < 7; i++) { const dd = m.r * 0.6 + i * 3.2; later(i * 110, () => F.byWorld(() => K.spawnFire(m.x + fx * dd + rnd(-1, 1), m.z + fz * dd + rnd(-1, 1), 0.9))); }
          W.pop(m.x, g0 + m.h, m.z, 'RAAAWR!', '#ff6a3d', 3); sfx('whoosh');
        } else { // a shockwave ring rolls out: jump as it reaches you
          m.wave = { r: m.r * 0.6, hit: false, mesh: ringMesh(m.def.breath === 'slime' ? 0x35e06a : 0x9fd0ff) };
          m.rings.push({ mesh: m.wave.mesh });
          W.pop(m.x, g0 + m.h, m.z, m.def.breath === 'slime' ? 'BLOOOOP!' : 'HOOOONK!', '#ffffff', 3); sfx('honk');
        }
        endMove(m);
      }
    } else if (m.state === 'mv') {   // one of D.MOVES.mega (cft-moves.js moves it, draws the shapes and lands the blow)
      if (quiet() || F.dying) { G.moves.clearOf(m); endMove(m); m.chain = 0; m.cd = 2; }
      else {
        const x0 = m.x, z0 = m.z; sp = G.moves.run(m, dt);
        m.stepT -= dt; if (m.stepT <= 0 && !m.hidden && Math.hypot(m.x - x0, m.z - z0) > dt * 3) { m.stepT = 0.3; tread(m); if (d < 60) sfx('thump'); }
        if (m.bonk) {   // it ran into a house: the house wins, or both lose
          m.bonk = false; if (G.wreck && !calm()) G.wreck.mega(m, m.x - Math.sin(m.obj.rotation.y) * m.r * 0.6, m.z - Math.cos(m.obj.rotation.y) * m.r * 0.6, m.r * 0.5, true);
          dizzy(m, 'BONK! HOUSE!', T.megaCrash);
        } else if (!m.mv) endMove(m);
      }
    } else if (m.state === 'dizzy') {
      m.expose -= dt;
      if (m.hy) for (const f of K.fires.slice()) if (Math.hypot(f.x - m.hx, f.z - m.hz) < T.megaCool) removeFire(f, true);   // the heart puffs out the fires around it: you have to stand there to hit it
      const dx = p.x - m.x, dz = p.z - m.z, L = Math.hypot(dx, dz) || 1, off = Math.min(Math.max(0, d - 2.5), m.r * 0.85 + T.megaPop);
      m.hx = m.x + dx / L * off; m.hz = m.z + dz / L * off; m.hy = gy(m.hx, m.hz) + 1.5;
      m.heart.visible = true; m.tag.visible = true;
      const pulse = 1 + Math.sin(G.rt.t * 10) * 0.15;
      m.heart.position.set(m.hx, m.hy, m.hz); m.heart.scale.setScalar(0.9 * pulse);
      m.tag.position.set(m.hx, m.hy + 2.2, m.hz);
      if (G.wreck) G.wreck.clearAt(m.hx, m.hz, T.megaClear);   // no blocks on it or in your way
      if (m.expose <= 0) { m.heart.visible = false; m.tag.visible = false; m.state = 'walk'; m.cd = rest(m); }
    }
    if (m.wave) { // the shockwave rolling out
      const w = m.wave; w.r += dt * 16;
      w.mesh.position.set(m.x, g0 + 0.2, m.z); w.mesh.scale.setScalar(w.r); w.mesh.material.opacity = Math.max(0, 0.9 - w.r / 45);
      if (!w.hit && Math.abs(w.r - d) < 1.4) { w.hit = true; if (p.y - gy(p.x, p.z) > 0.6) { if (F.active()) { word('JUMPED IT!', 'mint'); mayhem('dodge'); F.crack(m, 'jump'); } } else F.hurt(m.atk * 0.5, null); }
      if (w.r > 45) { W.scene.remove(w.mesh); m.rings = m.rings.filter(r => r.mesh !== w.mesh); m.wave = null; }
    }
    m.obj.position.x = m.x; m.obj.position.z = m.z;
    if (m.state !== 'stomp') m.obj.position.y = m.state === 'mv' ? gy(m.x, m.z) : g0;
    if (m.obj.userData.office) G.story.animOffice(m.obj, dt, sp); else W.animateMonster(m.obj, dt, sp * 0.4);
    if (m.mv) G.moves.pose(m, dt);
    m.label.position.set(m.x, m.obj.position.y + m.h + 3.5, m.z);
    m.label.visible = d < 260 && !m.hidden;
  }
  function startAttack(m, kind) {
    m.yell = null;
    const p = P();
    if (kind === 'stomp') {
      m.state = 'stomp'; m.at = 1.4;
      m.tx = p.x + W.player.vel.x * 0.4; m.tz = p.z + W.player.vel.z * 0.4;
      markAt(m, m.tx, m.tz, 9.5, 0xff3b30);
      W.pop(m.x, gy(m.x, m.z) + m.h + 1, m.z, '⚠️ STOMP!', '#ff3b30', 2.4);
      if (!K._stompTip) { K._stompTip = 1; U.toast('⚠️ STOMP! Jump (Space) or get out of the red ring.'); }
    } else if (kind === 'throw') {
      const tx = p.x + W.player.vel.x * 0.8, tz = p.z + W.player.vel.z * 0.8;
      const obj = new THREE.Mesh(HEART_GEO, new THREE.MeshLambertMaterial({ color: m.def.breath === 'fire' ? 0x8a6a5a : 0x9aa3ad }));
      obj.scale.set(1.6, 1.3, 1.5); W.scene.add(obj);
      const g0 = gy(m.x, m.z);
      m.rock = { obj, from: F.here(), t: 0, T: 1.7, x0: m.x, y0: g0 + m.h * 0.8, z0: m.z, x1: tx, y1: gy(tx, tz), z1: tz, arc: 10 };
      markAt(m, tx, tz, 4.6, 0xff8a3d);
      m.state = 'throw';
      W.pop(m.x, g0 + m.h + 1, m.z, pick(['CATCH!', 'YOINK!', 'HEADS UP!']), '#ff8a3d', 2.4);
    } else {
      m.state = 'breath'; m.at = 1.0;
      if (m.def.breath === 'fire' && G.moves) m.tl.push(G.moves.kit.tele({ shape: 'lane', hue: 'hit', x: m.x, z: m.z, yaw: m.obj.rotation.y, len: m.r * 0.6 + 21, w: 4 }));   // the fire comes down this lane
      W.pop(m.x, gy(m.x, m.z) + m.h + 1, m.z, m.def.breath === 'fire' ? '🔥🔥🔥' : '😤', '#ffffff', 2.4);
    }
  }
  K.megaKit = { dizzy, kill: killMega, remove: removeMega };   // the walking head office (cft-story.js)
  K.meleeHit = function (p, f, w, lined) {
    for (const m of K.megas) {
      if (m.dead) continue;
      let lunge = false;
      if (m.expose > 0) {   // a step short of the heart: you lunge at it, like at a figment (2026-12-25: 12 punches hit the air)
        const dx = m.hx - p.x, dz = m.hz - p.z, d = Math.hypot(dx, dz), far = d - w.reach - 1.4;
        if (far > 0 && far < T.megaLunge && (dx * f.x + dz * f.z) / d > 0.3) { p.x += dx / d * far; p.z += dz / d * far; W.collide(p, 0.4); lunge = true; }
      }
      if (m.expose > 0 && Math.hypot(m.hx - p.x, m.hz - p.z) < w.reach + (lunge ? 1.5 + T.megaLunge : 1.5)) {   // a lunge lands, also when a wall nudges you aside
        W.player.face = Math.atan2(-(m.hx - p.x), -(m.hz - p.z)); hitMega(m, Math.max(w.dmg, D.SLAP.dmg * 1.6 * D.calc.dmgMul(lvl())), 'heart', f, w.word); return true; }   // on the heart your bare hand counts as a basic weapon (2026-12-26: nine openings with fists)
      if (!lined && Math.hypot(m.x - p.x, m.z - p.z) < m.r + w.reach + 0.8) { hitMega(m, w.dmg, 'body', f, w.word); return true; }
    }
    return false;
  };
  K.bolt = bolt;
  K.shotHit = function (s, o) {
    for (const m of K.megas) {
      if (m.dead) continue;
      if (m.expose > 0 && Math.hypot(m.hx - o.x, m.hz - o.z) < 2.6 && Math.abs(m.hy - o.y) < 3) { hitMega(m, s.w.dmg || 1, 'heart', null, s.w.word, 'shot'); return true; }
      if (Math.hypot(m.x - o.x, m.z - o.z) < m.r * 0.85 && o.y < gy(m.x, m.z) + m.h) { hitMega(m, s.w.dmg || 1, 'body', null, s.w.word, 'shot'); return true; }
    }
    return false;
  };
  // ---- seeing it (2026-12-25, "Then a giant goose showed up and I never once saw it"): the camera turns to it when it comes
  // near, steps back and looks up while it is there; a pointer at the edge of the screen while you can't see it; its health on
  // the boss bar (HUD) whenever the plate over its head isn't in the picture.
  const _mv = new THREE.Vector3(), mark = document.createElement('div');
  mark.className = 'cft-blip mega'; mark.hidden = true; mark.dataset.megamark = ''; mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<i class="cft-blip-arrow"></i><b></b><small></small>';
  let viewT = 0, turn = null, plateOn = false, seesIt = false;
  const camSees = (x, y, z, pad) => { // in the picture, and no house in front of it
    const c = W.camera.position, q = W.project(x, y, z); if (q.behind || q.x < 0 || q.x > q.w || q.y < 0 || q.y > q.h) return false;
    _mv.set(x - c.x, y - c.y, z - c.z); const L = _mv.length() || 1; _mv.divideScalar(L);
    return !W.rayCast(c.x, c.y, c.z, _mv.x, _mv.y, _mv.z, Math.max(0.6, L - (pad || 0)));
  };
  function megaView(dt, paused) {
    const m = K.megaNear(160), p = P(), d = m ? Math.hypot(m.x - p.x, m.z - p.z) : 1e9, cam = W.cam, foot = onFoot();
    W.bossNear = !!m && d < 60;
    W.megaBody = m && d < 60 && !m.hidden ? { x: m.x, z: m.z, y: gy(m.x, m.z), r: m.body, h: m.h } : null;   // the picture looks through it (cft-world updateCamera)
    const yawTo = m ? Math.atan2(-(m.x - p.x), -(m.z - p.z)) : 0, off = m ? Math.atan2(Math.sin(yawTo - cam.yaw), Math.cos(yawTo - cam.yaw)) : 0;
    W.bossAhead = W.bossNear && m.open ? clamp((1.1 - Math.abs(off)) / 0.4, 0, 1) * clamp((60 - d) / 15, 0, 1) : 0;
    if (!m) { mark.hidden = true; plateOn = seesIt = false; turn = null; return; }
    viewT -= dt;
    if (viewT <= 0) {
      viewT = 0.12; const y = gy(m.x, m.z);
      seesIt = camSees(m.x, y + m.h * 0.35, m.z, m.r) || camSees(m.x, y + m.h * 0.75, m.z, m.r);
      plateOn = m.label.visible && camSees(m.x, y + m.h + 3.5, m.z, m.r);
      if (!K._weakTip && m.expose > 1 && d < 40 && camSees(m.hx, m.hy, m.hz, 0.6)) { K._weakTip = 1; U.toast('💥 Its glowing heart popped out! Hit it NOW: F, any shot, or lightning (1).'); }
    }
    // the entrance: a second's look at it, only while your hands are free; any mouse movement ends it
    const i = W.input, hands = i.f || i.b || i.l || i.r || i.jump || W.aiming || !foot || W.cine || W.showOff || (W.swinging && W.swinging()) || F.dying || W.player.climb || !W.player.grounded;
    if (!m.met && !paused && d < 75 && m.open && !turn) {
      m.wait = (m.wait || 0) + dt; m.seen = seesIt ? (m.seen || 0) + dt : 0;   // already looking at it for 3 s: no need
      if (m.seen > 3 || m.wait > 25) m.met = 1; else if (seesIt) turn = null; else if (!hands && performance.now() - cam.lookT > 400) { m.met = 1; turn = { m, t: 0, y0: cam.yaw, p0: cam.pitch, look: cam.lookT }; }
    }
    if (turn) {
      if (turn.m !== m || hands || cam.lookT !== turn.look) turn = null;
      else if (!paused) {
        turn.t += dt; const k = Math.min(1, turn.t / 0.9), e = k * k * (3 - 2 * k);
        cam.yaw = turn.y0 + Math.atan2(Math.sin(yawTo - turn.y0), Math.cos(yawTo - turn.y0)) * e; cam.pitch = turn.p0 + (0.2 - turn.p0) * e;
        if (k >= 1) turn = null;
      }
    }
    // the pointer
    if (!mark.isConnected) { const box = $('[data-blips]'); if (!box) return; box.appendChild(mark); }
    mark.hidden = seesIt || quiet() || !!W.cine;
    if (mark.hidden) return;
    const q = W.project(m.x, gy(m.x, m.z) + m.h * 0.5, m.z), e = 40, top = 110, bot = 165, cx = q.w / 2, cy = q.h / 2;
    let x = q.x, y = q.y; if (q.behind) y = q.h + 200;   // behind you: the bottom edge, on its side
    const out = q.behind || x < e || x > q.w - e || y < top || y > q.h - bot;
    if (out) { const dx = x - cx, dy = y - cy, k = Math.min((cx - e) / Math.max(1e-3, Math.abs(dx)), (dy < 0 ? cy - top : q.h - bot - cy) / Math.max(1e-3, Math.abs(dy))); x = cx + dx * k; y = cy + dy * k; mark.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); mark.classList.toggle('up', dy > 0.25 * Math.hypot(dx, dy)); } else mark.classList.remove('up');
    if (G.hero && G.hero.avoidHud) ({ x, y } = G.hero.avoidHud(x, y, q.w, q.h));
    mark.classList.toggle('off', out); mark.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    if (mark.children[1].textContent !== m.def.e) mark.children[1].textContent = m.def.e;
    const t = Math.round(d) + ' m'; if (mark.children[2].textContent !== t) mark.children[2].textContent = t;
  }
  function megaSpawner(dt) {
    if (K.inIntro() || calm() || quiet() || !G.storyOn() || K.megas.some(m => !m.dead)) return;
    const c = st(), need = wants('megas');
    if (!K.allow('mega') && !need) return;
    if (typeof c.megaT !== 'number') c.megaT = rnd(T.megaEvery[0], T.megaEvery[1]) * 0.5;
    c.megaT -= dt * (need ? 5 : 1);
    if (c.megaT > 0) return;
    const p = P(), home = G.homeSpot();
    if (Math.hypot(p.x - home.x, p.z - home.z) < 150) { c.megaT = 20; return; }   // home stays calm
    let sp = null; for (let i = 0; i < 6; i++) { const q = W.randomWalkSpot(p.x, p.z, 90, 140); if (q) sp = q; if (q && clearLine(q.x, gy(q.x, q.z) + 10, q.z)) break; }   // down the street rather than behind the houses
    if (!sp) { c.megaT = 15; return; }
    c.megaT = rnd(T.megaEvery[0], T.megaEvery[1]);
    K.spawnMega(sp.x, sp.z);
  }

  // ------------------------------------------------------------------ the bouncy world: stomp figments, bounce off things, parkour
  W.stompHook = function (x, y, z) {
    for (const m of F.monsters) {
      if (m.dead || m.def.fly) continue;
      const top = m.obj.position.y + (m.obj.userData.h || 1.4) * (m.obj.userData.size || 1);
      if (Math.hypot(m.x - x, m.z - z) < m.r + 0.35 && y < top + 0.7 && y > top - 0.9) {
        F.ifPlaying(() => F.hitMonster(m, { dmg: 1.4 * lvlMul(), type: 'stomp', knock: 2, stun: 1.8, word: pick(['STOMP!', 'BOING!', 'HEADBONK!']), puff: '⭐' }, { x: 0, z: 1 }));   // dropped on it by the hurricane, hands off: not your stomp
        if (F.active()) api.bump('stomps'); mayhem('bounce');
        return 13;
      }
    }
    for (const m of K.megas) { // landing on a mega's head (from a roof?): it's dizzy
      if (m.dead || m.state === 'dizzy') continue;
      const top = gy(m.x, m.z) + m.h;
      if (Math.hypot(m.x - x, m.z - z) < m.r * 0.7 && y < top + 1 && y > top - 3) { dizzy(m, 'BONK ON THE HEAD!'); word('HEADSHOT!', 'gold', 'it\'s dizzy: get its heart!', true); return 16; }
    }
    return 0;
  };
  W.onPropBounce = function (e, chain) {
    api.bump('bounces');
    const c = save().counters;
    if (chain > (c.bestchain || 0)) api.bumpTo('bestchain', chain);
    const p = P();
    W.pop(p.x, p.y + 2.4, p.z, chain > 1 ? 'BOING x' + chain + '!' : 'BOING!', chain > 3 ? '#ffc21f' : '#ff5c8a', Math.min(1.4, 0.8 + chain * 0.1));
    G.sfx.boing(); mayhem('bounce');
  };
  W.onWallJump = function () {
    api.bump('walljumps'); mayhem('air');
    const n = save().counters.walljumps || 0;
    if (n === 1) U.tip('🧗 Wall jump! Jump again every time you hit a wall in the air. Grab a roof edge to climb up.');
    if (Math.random() < 0.25) { const p = P(); W.pop(p.x, p.y + 2.3, p.z, pick(['PARKOUR!', 'WALL KICK!', 'NINJA!']), '#b79cff', 0.8); }
  };
  W.onMantle = function () { const p = P(); W.pop(p.x, p.y + 2.2, p.z, pick(['UP WE GO!', 'ROOFTOP!', 'CLIMB!']), '#b79cff', 0.8); api.bump('mantles'); };

  // ------------------------------------------------------------------ secrets in the tight gaps between buildings
  // How the map is read: for every block (sub-tile), every pair of buildings whose outlines come within gap.max of each other
  // is sampled along the first one's walls; where the second one's wall is gap.min..gap.max metres away and the middle is open
  // ground (no building, not a street), that's a gap. Each gap is scored: tighter is better, more walls around it (8 rays,
  // 10 m) is better, further from a street is better. The best one or two per block (at least 30 m apart) get a stash.
  function nearestOnRing(p, x, z) {
    let best = Infinity, bx = 0, bz = 0;
    const n = p.length / 2;
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1], dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz;
      let t = L > 0 ? ((x - x1) * dx + (z - z1) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = x1 + t * dx, cz = z1 + t * dz, d = (x - cx) ** 2 + (z - cz) ** 2;
      if (d < best) { best = d; bx = cx; bz = cz; }
    }
    return { d: Math.sqrt(best), x: bx, z: bz };
  }
  function enclosure(x, z) {
    let n = 0;
    for (let a = 0; a < 8; a++) { const ux = Math.cos(a * Math.PI / 4), uz = Math.sin(a * Math.PI / 4); for (let d = 0.8; d <= 10; d += 0.9) if (W.heightAt(x + ux * d, z + uz * d)) { n++; break; } }
    return n;
  }
  // a nosy person must be able to walk in: follow the gap along its length (both ways, up to 30 m) until it opens onto
  // open ground (nothing built 3 m to either side). Returns the metres walked, or 0 for a sealed slit / light well.
  function reachable(c) {
    const ax = -c.uz, az = c.ux;
    for (const sg of [1, -1]) {
      for (let d = 0.7; d <= 30; d += 0.7) {
        const x = c.x + ax * sg * d, z = c.z + az * sg * d;
        if (W.heightAt(x, z)) break;
        if (!W.heightAt(x + c.ux * 3, z + c.uz * 3) && !W.heightAt(x - c.ux * 3, z - c.uz * 3) && !W.heightAt(x + ax * sg * 2, z + az * sg * 2)) return d;
      }
    }
    return 0;
  }
  K.analyse = function (s) {
    const B = s.buildings.filter(b => b.m < 2.5 && b.area > 12), gmin = T.secretGap[0], gmax = T.secretGap[1], cands = [];
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j];
        if (b.x0 > a.x1 + gmax || b.x1 < a.x0 - gmax || b.z0 > a.z1 + gmax || b.z1 < a.z0 - gmax) continue;
        let best = null;
        const p = a.p, n = p.length / 2;
        for (let e = 0; e < n; e++) {
          const x1 = p[2 * e], z1 = p[2 * e + 1], x2 = p[2 * ((e + 1) % n)], z2 = p[2 * ((e + 1) % n) + 1], L = Math.hypot(x2 - x1, z2 - z1);
          for (let t = 0.75; t < L; t += 1.5) {
            const x = x1 + (x2 - x1) * t / L, z = z1 + (z2 - z1) * t / L, q = nearestOnRing(b.p, x, z);
            if (q.d < gmin || q.d > gmax || (best && q.d >= best.gap)) continue;
            const mx = (x + q.x) / 2, mz = (z + q.z) / 2, ux = (q.x - x) / q.d, uz = (q.z - z) / q.d;
            if (W.heightAt(mx, mz) || W.heightAt(mx - ux * q.d * 0.25, mz - uz * q.d * 0.25) || W.heightAt(mx + ux * q.d * 0.25, mz + uz * q.d * 0.25)) continue;
            best = { x: mx, z: mz, gap: q.d, ux, uz };
          }
        }
        if (best) cands.push(best);
      }
    }
    for (const c of cands) {
      c.out = reachable(c);
      if (!c.out) { c.enc = 0; continue; }
      c.enc = enclosure(c.x, c.z);
      const w = W.nearestWalk(c.x, c.z, 30, true);
      c.road = w ? Math.hypot(w.x - c.x, w.z - c.z) : 30;
      c.score = (gmax - c.gap) * 1.2 + c.enc * 0.6 + Math.min(c.road, 25) * 0.12;
    }
    const good = cands.filter(c => c.out && c.enc >= 4 && c.road > 4).sort((a, b) => b.score - a.score), out = [];
    for (const c of good) { if (out.length >= T.secretsPerTile) break; if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 30) && K.spots.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 30)) out.push(c); }
    for (const c of out) { const ll = G.ll(c.x, c.z); c.id = 'q' + Math.round(ll.lat * 20000) + ':' + Math.round(ll.lon * 20000); K.spots.push(c); }
    return { cands: cands.length, spots: out };
  };
  function analyseTick(dt) {
    analyseT -= dt;
    if (analyseT > 0) return;
    analyseT = 0.3;
    const p = P();
    const subs = W.subsNear(p.x, p.z, 260).filter(s => !analysed.has(s));
    if (!subs.length) return;
    subs.sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - p.x, (a.z0 + a.z1) / 2 - p.z) - Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.z0 + b.z1) / 2 - p.z));
    analysed.add(subs[0]);
    K.analyse(subs[0]);
  }
  const STASH_BOX = new THREE.BoxGeometry(0.62, 0.42, 0.46);
  const STASH_MAT = new THREE.MeshLambertMaterial({ color: 0x9a6a3c });
  const STASH_LID = new THREE.MeshLambertMaterial({ color: 0xc9a26a });
  function stashMesh() {
    const g = new THREE.Group(), b = new THREE.Mesh(STASH_BOX, STASH_MAT); b.position.y = 0.21; b.castShadow = !LOW; g.add(b);
    const lid = new THREE.Mesh(STASH_BOX, STASH_LID); lid.scale.set(1.04, 0.2, 1.04); lid.position.y = 0.46; g.add(lid);
    const spark = W.emojiSprite('✨', 0.7); spark.position.y = 1.0; g.add(spark); g.userData.spark = spark;
    return g;
  }
  function secretTick(dt) {
    secretT -= dt;
    if (secretT > 0) return;
    secretT = 0.4;
    const p = P(), c = st();
    // the nearest unfound spots get a stash; far ones lose it
    for (const [id, o] of K.stash) { if (c.secrets[id] || Math.hypot(o.sp.x - p.x, o.sp.z - p.z) > 230) { W.scene.remove(o.obj); K.stash.delete(id); } }
    const near = K.spots.filter(s => !c.secrets[s.id] && Math.hypot(s.x - p.x, s.z - p.z) < 200).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 14);
    for (const sp of near) if (!K.stash.has(sp.id)) { const obj = stashMesh(); obj.position.set(sp.x, gy(sp.x, sp.z), sp.z); obj.rotation.y = Math.random() * 6.28; W.scene.add(obj); K.stash.set(sp.id, { sp, obj }); }
    for (const o of K.stash.values()) {
      const d = Math.hypot(o.sp.x - p.x, o.sp.z - p.z);
      o.obj.visible = d < T.secretSee;
      if (d < 18 && Math.random() < 0.3) W.burst(o.sp.x, gy(o.sp.x, o.sp.z) + 0.9, o.sp.z, '✨', 2, { spread: 0.8, up: 1.4, size: 0.35, life: 0.8, grav: 1 });
      if (d < 22 && !hintSaid && G.storyOn() && G.hero) { hintSaid = true; G.hero.ticker('Psst... something glints in that gap between the buildings.', 'Your nosy side', '🔍'); }
    }
  }
  function openSecret(o) {
    const c = st(), s = save(), p = P(), L = lvl();
    c.secrets[o.sp.id] = s.day;
    if (G.story) G.story.onSecret();
    if (G.color) G.color.secret(o.sp);   // colour blocks: stashes bring the streets back
    W.scene.remove(o.obj); K.stash.delete(o.sp.id);
    api.bump('secrets');
    let tot = 0; for (const r of CP.SECRET_LOOT) tot += r[1];
    let r = Math.random() * tot, kind = 'money';
    for (const q of CP.SECRET_LOOT) { if (r < q[1]) { kind = q[0]; break; } r -= q[1]; }
    let what = '';
    if (kind === 'money') { const n = Math.round(rnd(25, 60) * (1 + L * 0.15)); G.addMoney(n); what = '+' + G.fmt$(n); }
    else if (kind === 'chest') { if (G.rpg) G.rpg.drop('chest'); api.bump('chests'); what = 'a piece of gear'; }
    else if (kind === 'ammo') { c.ammo = Math.min(T.ammoMax, c.ammo + 20); what = '+20 ammo 🎯'; }
    else if (kind === 'powers') { c.elem = Math.min(T.elemMax, c.elem + T.elemOrb * 2); what = '+' + T.elemOrb * 2 + ' elemental tokens 🔮'; }
    else if (kind === 'sticker') { G.addSticker(); what = 'a sticker'; }
    else { const n = 40 + 10 * L; G.addXp(n, 'explore'); what = '+' + n + ' XP'; }
    const found = Object.keys(c.secrets).length;
    U.banner('🔍 Secret #' + found + ' found!', pick(CP.NOTES) + '  ·  Inside: ' + what, 'done');
    word(pick(['NOSY!', 'SNOOPING PAYS!', 'FOUND IT!', 'SECRET!']), 'violet', what);
    W.burst(o.sp.x, gy(o.sp.x, o.sp.z) + 0.8, o.sp.z, '✨', 10, { spread: 2, up: 3 });
    G.sfx.done(); mayhem('photo');
    if (G.hero) G.hero.swag(6);
    G.dirty();
  }
  K.interaction = function (p) {
    if (quiet()) return null;
    for (const o of K.stash.values()) if (Math.hypot(o.sp.x - p.x, o.sp.z - p.z) < 2.1 && Math.abs(p.y - gy(o.sp.x, o.sp.z)) < 2) return { t: '✨ Peek into the gap', fn: () => openSecret(o) };
    const c = st();
    if (c.elem < T.elemMax && onFoot()) {
      const h = W.propNear(p.x, p.z, 2.2, { kind: 'hydrant' });
      if (h && !(K._hyd && K._hyd[h.key] > G.rt.t)) return { t: '💧 Take elemental tokens from the hydrant', fn: () => { (K._hyd = K._hyd || {})[h.key] = G.rt.t + 90; c.elem = Math.min(T.elemMax, c.elem + T.hydrant); if (G.wild) G.wild.soak(10); U.feed('🔮', 'Elemental tokens ' + c.elem + '/' + T.elemMax); W.burst(h.x, gy(h.x, h.z) + 1, h.z, '💧', 8, { spread: 1, up: 4 }); sfx('splash'); G.dirty(); } };
    }
    return null;
  };

  // ------------------------------------------------------------------ hooks for the game
  if (G.hero) { // figments sometimes drop ammo or a power orb
    const orig = G.hero.event;
    G.hero.event = function (ev, o) {
      orig(ev, o);
      if (ev !== 'kill' || !alive || !o || !o.m || o.m.kind === 'mega' || o.m.introFoe) return;
      const m = o.m, r = Math.random();
      if (r < 0.16) G.spawnLoot('ammo', m.x, m.z); else if (r < 0.24) G.spawnLoot('elem', m.x, m.z);
    };
  }
  K.markers = function (list) {
    const p = P();
    for (const f of K.fires) if (Math.abs(f.x - p.x) < 260 && Math.abs(f.z - p.z) < 260) list.push({ x: f.x, z: f.z, color: '#ff6a1a', r: 4, emoji: '🔥', ring: '#1f1a3d' });
    for (const m of K.megas) if (!m.dead) list.push({ x: m.x, z: m.z, color: '#ff2d6b', r: 10, emoji: m.def.e, ring: '#ffffff', edge: true });
    for (const o of K.stash.values()) if (Math.hypot(o.sp.x - p.x, o.sp.z - p.z) < 30) list.push({ x: o.sp.x, z: o.sp.z, color: '#b79cff', r: 3.5, emoji: '✨', ring: '#1f1a3d' });
  };
  K.summary = function () {
    const c = st();
    return { intro: c.intro, left: Math.max(0, Math.round(c.left)), tier, wild: CP.WILD.map((w, i) => Object.assign({ on: i < tier, next: i === tier }, w)),
      cap: CP.CAP[Math.min(tier, CP.CAP.length - 1)], secrets: Object.keys(c.secrets).length, nearSecrets: K.stash.size, megas: save().counters.megas || 0,
      fires: save().counters.fires_out || 0, ammo: c.ammo, elem: c.elem, foam: Math.round(c.foam), max: { ammo: T.ammoMax, elem: T.elemMax } };
  };
  K.tick = function (dt, paused) {
    if (!alive) return;
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t += dt; if (b.t > 0.22) { W.scene.remove(b.g); bolts.splice(i, 1); } }
    hudT -= dt;
    megaView(dt, paused);
    if (hudT <= 0) { hudT = 0.15; hud(); }
    if (paused) return;
    if (couch && Math.hypot(couch.position.x - P().x, couch.position.z - P().z) > 45) { W.removeObj(couch); couch = null; }
    shrugT -= dt; pwCd -= dt;
    tierT -= dt;
    if (tierT <= 0) { tierT = 0.5; tierTick(); }
    introTick(dt);
    momentTick();
    if (st().gift != null && st().intro === 'done' && !quiet() && !U.isOpen()) souvenir();   // closed the game before picking
    manageCrates(dt);
    sprayTick(dt);
    elemTick(dt);
    fireTick(dt);
    stormTick(dt);
    W.rain += ((K.storm ? 1 : 0) - W.rain) * Math.min(1, dt * 0.6);   // the streets get wet and puddles ring with drops
    for (const m of K.megas.slice()) megaTick(m, dt);
    megaSpawner(dt);
    analyseTick(dt);
    secretTick(dt);
  };
  K.bolt = bolt;   // lightning bolts for cft-wild.js (metal arcs)
  K.test = { freeze, thaw, elemTick, pwCd: () => pwCd, spraying: () => spraying, st, endIntro, introTick, startStorm, stopStorm, crates, orbs, foams, analysed, removeMega, douse, sheltered };
  K.destroy = function () {
    alive = false; dropHurricane();
    mark.remove(); W.bossNear = false; W.megaBody = null; W.bossAhead = 0;
    for (const m of K.megas.slice()) removeMega(m);
    for (const m of iced.slice()) thaw(m);
    for (const f of K.fires.slice()) removeFire(f, false);
    for (const o of K.stash.values()) W.scene.remove(o.obj);
    introEl.remove(); stormEl.remove();
    shell.classList.remove('cft-panic', 'cft-storming');
    W.stompHook = null; W.onPropBounce = null; W.onWallJump = null; W.onMantle = null; W.onWreckFire = null;
  };
  return K;
}

window.CFTCamp = { attach };
})();
