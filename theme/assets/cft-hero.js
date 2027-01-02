/* City Fun Time: the main character update (2026-11-17). The user: "the player needs to feel their ego massively boosted
   while playing... have other characters flirt with them and give compliments... a lot of text across the screen to give
   back that dopamine hit. Missions on the map with an arrow and a big letter like in GTA. Tim Hortons (Tom Hearton's) and
   grocery stores to take over for energy and health, like Far Cry. Destroy things (they stay destroyed for the session).
   Drive cars destroying things." This file is the glue for all of it:

   - The hype: big words across the screen (H.word), compliments and flirts that slide across it (H.ticker), passers-by who
     compliment you out loud, cheer after fights, ask for selfies (fans) and bring you gifts (gear). Setting: save.settings.hype
     'max' (default) | 'some' | 'off'.
   - Swagger: a meter that fills from fights, dodges, smashes, missions and being adored. Full = MAIN CHARACTER MODE for 25 s
     (faster, stronger, a golden glow, the whole street stares).
   - Outposts (Far Cry): every Tom Hearton's (Tim Hortons on the map, plus made-up ones) and every grocery store starts
     occupied by figments. Clear the pack (a captain + 3-6 more) = liberated for good: +5 max energy (Tom Hearton's) or
     +5 max health (grocery), a free double-double / snack bag once a day, gear, a party.
   - Mission blips (GTA): a light pillar and a big letter over everyone with a mission, and on-screen pointers with the
     distance that stick to the screen edge when the target is off-screen. (The minimap letters are in cft-ui.js.)
   - Borrowed cars: E next to a parked car; V parks it again (cft-game.js calls H.borrow / H.park).

   const H = CFTHero.attach(G, api)   (cft-game.js, after G.rpg; G.hero = H)
   H.tick(dt, paused) · H.event(name, o) · H.word(text, tone, sub) · H.ticker(text, who) · H.speedMul() · H.dmgMul()
   H.energyBonus() · H.hpBonus() · H.interaction(p) · H.placeGate(place) · H.markers(list) · H.signInfo(place, info)
   H.outpostKill(monster) · H.borrow(car) · H.park() · H.summary() · H.destroy()
   State: save.hero {swag, fans, out {placeId: day liberated}, free {placeId: day used}, gifts, mains}. */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, HY = D.HYPE, TH = D.TUNE.hype, TO = D.TUNE.outposts, SW = D.TUNE.hype.swag;  // knobs: D.TUNE
  const save = () => G.save;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const LOW = !W.renderer.shadowMap.enabled;
  const calm = () => !!(window.CFT_TEST && window.CFT_TEST.calm);
  const quiet = () => G.rt.busy || U.isOpen() || G.state() !== 'play';
  const onStory = () => G.storyOn ? G.storyOn() : !!(save().m['c1-couch'] && save().m['c1-couch'].s === 'done');  // also true in the campaign's opening chaos
  const H = {};
  let alive = true, compT = 9, fanT = 70 + Math.random() * 60, giftT = 150 + Math.random() * 90, outT = 0, blipT = 0, mainT = 0, mainFx = 0, swagUi = 0;
  let killStreak = 0, killT = -99, smashStreak = 0, smashT = -99, mainLight = null, fan = null;
  // made at the start, dark: a light added in the middle of play makes every shader in the scene rebuild (a multi-second freeze)
  // in the scene, not on the avatar: the avatar hides when the camera is close, a hidden parent drops its light from the count
  // and every shader in the city recompiles at once (the 0-fps freezes, 2026-12-18)
  { mainLight = new THREE.PointLight(0xffd36b, 0, 14, 1.6); W.scene.add(mainLight); }
  const packs = new Map();  // placeId -> {pl, mons: [], started}

  function st() {
    const s = save();
    if (!s.hero || typeof s.hero !== 'object') s.hero = {};
    const h = s.hero;
    if (typeof h.swag !== 'number') h.swag = 0;
    if (typeof h.fans !== 'number') h.fans = 0;
    for (const k of ['out', 'free', 'seen']) if (!h[k] || typeof h[k] !== 'object') h[k] = {};
    return h;
  }
  const level = () => { const v = save().settings.hype; return v === 'off' ? 0 : v === 'some' ? 1 : 2; };
  const name = () => save().name || 'friend';
  const fill = t => String(t).replace(/\{name\}/g, name()).replace(/\{NAME\}/g, name().toUpperCase());
  const bump = (k, n) => api.bump(k, n);

  // ------------------------------------------------------------------ the overlay: big words, the compliment ticker, swagger, pointers
  const shell = U.canvas.parentElement;
  const layer = document.createElement('div');
  layer.className = 'cft-hero';
  layer.innerHTML = '<div class="cft-blips" data-blips></div><div class="cft-ticker" data-ticker></div><div class="cft-hype" data-hype></div>';
  shell.insertBefore(layer, U.canvas.nextSibling);
  if (!LOW && !W.post) { const v = document.createElement('div'); v.className = 'cft-vignette'; shell.insertBefore(v, layer); }  // a soft vignette: the "graded" look
  const blipBox = layer.querySelector('[data-blips]');
  const tl = shell.querySelector('.cft-tl');
  const swagEl = document.createElement('button');
  swagEl.type = 'button'; swagEl.className = 'cft-meter cft-swag'; swagEl.title = 'Swagger: fill it up for MAIN CHARACTER MODE';
  swagEl.innerHTML = '<span>✨</span><div class="cft-bar sw"><i data-swbar></i></div><b data-swtext></b>';
  if (tl) tl.appendChild(swagEl);   // under the ticket, only while you are the main character (2026-12-31)
  swagEl.addEventListener('click', () => U.toast(H.mainOn() ? '✨ MAIN CHARACTER MODE! Everyone is watching.' : '✨ Swagger ' + Math.round(st().swag) + '/100. Fight, dodge, smash. Full = MAIN CHARACTER MODE.'));

  // H.word('UNSTOPPABLE!', 'gold' | 'pink' | 'mint' | 'red' | 'violet', 'a smaller line')
  // The director (cft-ui.js) decides whether there is room for it: big = news, the rest are jokes that never wait.
  H.word = function (text, tone, sub, big) { if (level() && alive) U.words.word(text, tone, sub, big); };
  // H.ticker('You look amazing!', 'Maya'): a compliment at the top of the screen
  H.ticker = function (text, who, e) { if (level() && alive) U.words.ticker(fill(text), who, e); };

  // ------------------------------------------------------------------ swagger and main character mode
  H.mainOn = () => mainT > 0;
  H.speedMul = () => (mainT > 0 ? TH.mainSpeed : 1);
  H.dmgMul = () => (mainT > 0 ? TH.mainDmg : 1);
  function swag(n) {
    const h = st();
    if (mainT > 0 || !onStory()) return;
    h.swag = clamp(h.swag + n * (level() === 0 ? 0.6 : 1), 0, 100);
    if (h.swag >= 100) mainMode();
  }
  H.swag = swag;
  H.light = mainLight;   // cft-spot.js borrows it for a boss
  H.wake = () => { if (mainT > 0) { mainT = 0; if (mainLight) mainLight.intensity = 0; } killStreak = smashStreak = 0; U.clearBanners(); };   // main character mode and streaks end with the dream
  function mainMode() {
    const h = st();
    h.swag = 0; h.mains = (h.mains || 0) + 1;
    mainT = TH.mainSecs;
    bump('maincharacter');
    H.word(pick(HY.mainOn), 'violet', '25 seconds: faster, stronger, adored', true);
    U.confetti(); G.sfx.level();
    const p = P();
    W.burst(p.x, p.y + 1, p.z, '✨', 16, { spread: 4, up: 6 });
    for (const ped of W.life.peds) { const o = ped.obj.position; if (Math.hypot(o.x - p.x, o.z - p.z) < 30 && !ped.ctl) { W.holdPed(ped, 3, Math.random() < 0.5 ? 'dance' : 'wave'); if (Math.random() < 0.4) W.say(ped.obj, fill(pick(HY.mainLines)), 2.6); } }
    G.log('Went full main character', '✨');
  }

  // One award text for one bonk (2026-12-26): a knock-out, a combo and a new level can come from the same swing; the first one in
  // that order speaks. FLAWLESS needs a real fight: two figments or more just now, and not a scratch.
  let awardT = -9, awardK = '', fightN = 0, fightT = -99, fight0 = -99;
  function award(k, text, tone, sub) { if (k !== awardK && G.rt.t - awardT < 0.5) return; awardK = k; awardT = G.rt.t; H.word(text, tone, sub); }
  const flawless = () => fightN >= 2 && G.rt.t - fightT < 30 && hurtT < fight0 - 4;

  // ------------------------------------------------------------------ events from the rest of the game
  H.event = function (ev, o) {
    if (!alive) return;
    o = o || {};
    const p = P(), mk = o.m || {};
    if (W.mood && (ev !== 'kill' || mk.champ || mk.def && mk.def.boss || G.rt.t - killT < 4.5)) { const md = { mission: ['joy', 8], level: ['joy', 5], kill: ['proud', 2.5], parry: ['smirk', 2], combo: ['smirk', 2], smash: ['laugh', 1.6] }[ev]; if (md) W.mood(null, md[0], md[1]); }
    switch (ev) {
      case 'kill': {
        const m = o.m || {}, big = m.champ || m.guard || (m.def && (m.def.boss || m.def.rare)) || m.outpost;
        killStreak = G.rt.t - killT < 4.5 ? killStreak + 1 : 1; killT = G.rt.t;
        const w = HY.kills.filter(k => k[0] === killStreak).pop(), d = m.x != null ? Math.round(Math.hypot(m.x - p.x, m.z - p.z)) : 0;
        if (killStreak === 1) streakT = G.rt.t;
        const clean = hurtT < streakT - 1, why = clean && killStreak >= 3 ? 'not a scratch on you' : o.open ? 'you waited for the miss' : d >= 12 ? 'from ' + d + ' m away' : '';   // what you did right
        if (G.rt.t - fightT > 25) { fightN = 0; fight0 = G.rt.t; } fightN++; fightT = G.rt.t;
        if (w) award('kill', w[1], killStreak >= 5 ? 'violet' : 'gold', killStreak + ' in a row' + (why ? ', ' + why : ''));
        else if (big) award('kill', pick(['HUGE!', 'BOSS MOVE!', 'WHAT A HIT!']), 'gold', why);
        if (killStreak >= 3) H.did(clean ? 'untouched' : 'kill', { n: killStreak, set: true });
        if (d >= 12) H.did('far', { d, set: true });
        if (G.rt.t - lowT < 14) { lowT = -1e9; H.did('comeback'); }
        swag(big ? SW.bigKill : SW.kill);
        if (big || killStreak >= 3) cheer(p, big ? 0.9 : 0.5);   // applause is for a big one or a real streak
        break;
      }
      case 'parry': H.word(pick(HY.parry), 'gold', 'next hit counters ×' + D.COMBAT.counter); swag(SW.parry); cheer(p, 0.6); break;
      case 'dodge': swag(SW.dodge); break;   // the word itself pops up where it happened (cft-fun strike, cft-moves dodged): once is enough
      case 'block': swag(SW.block); break;
      case 'combo': { const w = HY.combo.filter(k => k[0] === o.n).pop(); if (w) award('combo', w[1], o.n >= 8 ? 'violet' : 'pink'); swag(SW.combo); break; }
      case 'smash': {
        smashStreak = G.rt.t - smashT < 6 ? smashStreak + 1 : 1; smashT = G.rt.t;
        const w = HY.smashStreak.filter(k => k[0] === smashStreak).pop();
        if (w) H.word(w[1], 'pink', smashStreak + ' smashed');
        else if (o.wreck) H.word('KABOOM!', 'red');
        swag(o.wreck ? SW.wreck : SW.smash);
        break;
      }
      case 'mission': awardK = ev; awardT = G.rt.t; H.word(pick(HY.mission.filter(t => !/FLAWLESS/.test(t) || flawless())), 'gold', (o.m && o.m.title) || '', true); swag(SW.mission); if (o.m && D.CAST[o.m.giver]) { H.did('mission', { giver: D.CAST[o.m.giver].n.split(' ').pop() === 'Moneybags' ? 'Chad' : D.CAST[o.m.giver].n, title: G.text(o.m.title), set: true }); later(2600, compliment); } cheer(p, 1); break;
      case 'level': awardK = ev; awardT = G.rt.t; H.word(pick(HY.level), 'violet', 'Level ' + o.lv, true); swag(SW.level); break;
      default: break;
    }
  };
  function cheer(p, chance) {
    if (!level() || Math.random() > chance) return;
    let n = 0; const loud = G.rt.t - cheerT > TH.cheerGap;
    for (const ped of W.life.peds) {
      if (n >= 2 || ped.ctl) break;
      const o = ped.obj.position;
      if (Math.hypot(o.x - p.x, o.z - p.z) > 22) continue;
      W.holdPed(ped, 2, Math.random() < 0.5 ? 'wave' : 'dance');
      if (loud && !n) { cheerT = G.rt.t; W.say(ped.obj, fill(pick(HY.cheers)), 1.8); }
      W.burst(o.x, o.y + 2.2, o.z, '👏', 3, { spread: 1.2, up: 2.5, size: 0.45 });
      n++;
    }
  }
  const later = (ms, fn) => setTimeout(() => { if (alive) fn(); }, ms);

  // ------------------------------------------------------------------ people adore you: compliments, flirts, fans, gifts
  function nearPed(r, notCtl) {
    const p = P(), list = W.life.peds.filter(ped => !ped.ctl && !(ped.hold > 0) && ped.obj.parent && Math.hypot(ped.obj.position.x - p.x, ped.obj.position.z - p.z) < r);
    return list.length ? pick(list) : null;
  }
  // Something nice, out loud, by somebody who is there: the bubble over their head and nothing else (2026-12-25, toxic round 4: each
  // one came twice, also in a bar on top). One rule for all of them: never two within TH.praiseGap seconds, none in a fight.
  let praiseT = -1e9, cheerT = -1e9;
  function praise(line, e, ped) {
    if (!level() || G.rt.t - praiseT < TH.praiseGap || U.words.level()) return false;
    ped = ped || nearPed(17); if (!ped) return false;
    praiseT = G.rt.t; W.holdPed(ped, 2.6, Math.random() < 0.6 ? 'wave' : null); W.say(ped.obj, fill(line), 3.2);
    if (e) { const o = ped.obj.position; W.burst(o.x, o.y + 2.2, o.z, e, 2, { spread: 1, up: 2, size: 0.45 }); }
    bump('compliments');
    return true;
  }
  // ---- what you did right (2026-12-26, the user: "praise should match player success, and they should mention what the player did
  // right"): a deed is remembered for a while, and the next passer-by names it (D.PRAISE). Counters that mean a deed are watched.
  const deeds = [], seenC = {}, PR = D.PRAISE;
  let hurtT = -1e9, lowT = -1e9, streakT = 0, hp0 = null, deedT = 0;
  H.did = function (k, o) {
    const q = PR[k]; if (!q || !alive) return; o = o || {};
    let d = deeds.find(x => x.k === k && G.rt.t - x.t < 14);
    if (!d) { d = { k, n: 0, t: 0 }; deeds.push(d); if (deeds.length > 12) deeds.shift(); }
    d.n = o.set && o.n ? o.n : d.n + (o.n || 1); d.t = G.rt.t; d.giver = o.giver || d.giver; d.title = o.title || d.title; d.place = o.place || d.place; d.d = Math.max(d.d || 0, o.d || 0);
    if (d.n >= (q.min || 1)) compT = Math.min(compT, 3);
  };
  function deedTick(dt) {
    deedT -= dt; if (deedT > 0) return; deedT = 0.4;
    const c = save().counters;
    for (const k in PR) { const key = PR[k].count; if (!key) continue; const v = c[key] || 0, was = seenC[key]; seenC[key] = v; if (was != null && v > was) H.did(k, { n: v - was }); }
    if (G.fun) { const v = G.fun.hp(); if (hp0 != null && v < hp0 - 0.5) hurtT = G.rt.t; hp0 = v; if (v < G.fun.maxHp() * 0.22 && !G.fun.dying) lowT = G.rt.t; }
  }
  function bestDeed() {
    let b = null, bs = 0;
    for (const d of deeds) { const age = G.rt.t - d.t, q = PR[d.k]; if (age > 80 || d.n < (q.min || 1)) continue; const v = q.w * (1 - age / 160); if (v > bs) { bs = v; b = d; } }
    return b;
  }
  function deedLine(d) { return pick(PR[d.k].say).replace(/\{n\}/g, d.n).replace(/\{d\}/g, d.d).replace('{giver}', d.giver || '').replace('{title}', d.title || '').replace('{place}', d.place || 'that shop'); }
  H.deeds = deeds;
  function compliment() {
    const ped = nearPed(17);
    if (!ped) return false;
    const d = bestDeed(), s = save();
    if (!d) { // nothing to praise: they say hello the way they see you these days (cft-life.js), or flirt a little once they know you
      if (G.rt.t - praiseT < 25 || U.words.level() || !level()) return false;
      const flirty = !s.married && G.life && G.life.warm() && !(G.fun && G.fun.noFlirt(ped)) && Math.random() < TH.flirtShare * 0.5, t = flirty ? pick(HY.flirts) : G.life && G.life.street();
      if (!t) return false;
      praiseT = G.rt.t; W.holdPed(ped, 2.4, G.life.loud() ? null : 'wave'); W.say(ped.obj, fill(t), 3.2);
      return true;
    }
    if (!praise(deedLine(d), d.n >= 3 || PR[d.k].w >= 6 ? '👏' : '', ped)) return false;
    deeds.splice(deeds.indexOf(d), 1);
    swag(SW.compliment);
    if (Math.random() < 0.3) G.addHappy(1);
    return true;
  }
  // a fan comes running for a selfie, or an admirer brings you a present (gear)
  function startFan(gift) {
    const ped = nearPed(34);
    if (!ped || (G.fun && G.fun.walled(ped.obj.position))) return false;   // a house in between: somebody else, another time
    ped.ctl = true;
    fan = { ped, t: 0, gift, phase: 'run' };
    return true;
  }
  function updateFan(dt) {
    if (!fan) return;
    const f = fan, ped = f.ped, o = ped.obj.position, p = P();
    f.t += dt;
    if (!ped.obj.parent || f.t > 14) { endFan(); return; }
    if (f.phase === 'run') {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
      if (d > 2.1) {
        const sp = Math.min(d, 7 * dt);
        const e = { x: o.x + dx / d * sp, z: o.z + dz / d * sp }; W.collide(e, 0.35); o.x = e.x; o.z = e.z; o.y = W.standAt(o.x, o.z);
        ped.obj.rotation.y = Math.atan2(-dx, -dz);
        W.animate(ped.fig, 7, dt);
        if (f.t > 0.4 && !f.called) { f.called = true; W.say(ped.obj, f.gift ? 'Wait! I have something for you!' : fill(pick(HY.selfie)), 2.4); }
        return;
      }
      f.phase = 'meet'; f.t2 = 0;
      ped.obj.rotation.y = Math.atan2(-(p.x - o.x), -(p.z - o.z));
      if (f.gift) giveGift(ped);
      else {
        const h = st(); h.fans++;
        bump('fans');
        U.flash(); G.sfx.pick && G.sfx.pick();
        W.burst(o.x, o.y + 2, o.z, '📸', 4, { spread: 1.5, up: 2.5 });
        W.say(ped.obj, pick(['EEEE! Thank you!!', 'Posting this RIGHT now!', 'Best day ever!', 'You\'re so nice in real life!']), 2.6);
        H.word('+1 FAN', 'pink', h.fans + ' fan' + (h.fans === 1 ? '' : 's') + ' and counting');
        swag(SW.fan); G.addHappy(2);
      }
    }
    if (f.phase === 'meet') {
      f.t2 += dt;
      W.animate(ped.fig, 0, dt, f.t2 < 2.5 ? 'wave' : null);
      if (f.t2 > 3) endFan();
    }
  }
  function endFan() {
    if (!fan) return;
    const ped = fan.ped;
    if (ped.obj.parent) { const ag = W.agentOn(ped.obj.position.x, ped.obj.position.z, false); if (ag) ped.a = ag; ped.hold = 0.5; }
    ped.ctl = false;
    fan = null;
  }
  function giveGift(ped) {
    const R = G.rpg;
    W.say(ped.obj, fill(pick(HY.gift)), 3);
    const h = st(); h.gifts = (h.gifts || 0) + 1;
    bump('gifts');
    if (!R) { G.addMoney(Math.round(rnd(8, 20)), 'a gift'); return; }
    const x = Math.random(), q = x < 0.04 ? 4 : x < 0.22 ? 3 : x < 0.6 ? 2 : 1;
    const slot = pick(['hand', 'hand', 'head', 'body', 'feet', 'weapon']);
    const it = R.add(R.make(q, Math.max(1, G.level() + (q >= 3 ? 1 : 0)), { slot }), 'gift');
    if (it) { H.word('🎁 A GIFT FOR YOU', 'pink', it.n); if (it.q < 3) U.banner('🎁 ' + it.n, 'A present from an admirer. Phone → Character to wear it.', 'loot q' + Math.max(1, it.q)); }   // Rare and better: cft-rpg `add` already opened its card
    swag(SW.gift); G.addHappy(3);
  }

  // ------------------------------------------------------------------ outposts: Tom Hearton's and grocery stores
  const OUT = D.OUTPOSTS;
  const isOutpost = pl => !!pl && !!OUT[pl.kind] && !!pl.pin;
  H.isOutpost = isOutpost;
  H.liberated = pl => !!st().out[pl.id];
  // +5 per liberated place, capped (there are dozens of groceries in a city): D.OUTPOSTS[kind].cap
  const freed = kind => { let n = 0; const h = st(), ok = h.outKind || {}; for (const id of Object.keys(h.out)) if (h.out[id] && ok[id] === kind) n++; return n; };
  H.energyBonus = () => Math.min(OUT.hearton.cap || 1e9, freed('hearton') * OUT.hearton.bonus);
  H.hpBonus = () => Math.min(OUT.grocery.cap || 1e9, freed('grocery') * OUT.grocery.bonus);
  function outpostTick() {
    if (!onStory() || calm() || !G.allow('outposts') || (window.CFT_TEST && window.CFT_TEST.outposts === false)) return;  // older test suites switch them off; the campaign switches them on
    const p = P(), home = G.homeSpot();
    for (const pl of W.places) {
      if (!isOutpost(pl) || st().out[pl.id] || packs.has(pl.id)) continue;
      if (Math.hypot(pl.pin.x - home.x, pl.pin.z - home.z) < TO.homeCalm) continue;  // home is always calm
      const d = Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z);
      if (d > TO.range) continue;
      if (packs.size >= TO.maxPacks || [...packs.values()].some(k => Math.hypot(k.pl.pin.x - pl.pin.x, k.pl.pin.z - pl.pin.z) < 50)) continue;  // two fights at most, one per corner
      spawnPack(pl);
    }
    // mini-tasks (2026-12-18, the user: "if you passed a grocery store for example that was not liberated, it will be
    // marked as a mini-mission"): an occupied place you came within TO.seeR of stays on the map (and in the full map's
    // list) until you free it, wherever you go. save.hero.seen {id: {lat, lon, kind, name}}
    const seen = st().seen;
    for (const pl of W.places) {
      if (!isOutpost(pl) || st().out[pl.id] || seen[pl.id]) continue;
      if (Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z) > (TO.seeR || 60)) continue;
      const ll = G.ll(pl.pin.x, pl.pin.z);
      seen[pl.id] = { lat: ll.lat, lon: ll.lon, kind: pl.kind, name: pl.name || OUT[pl.kind].n };
      U.feed('📍', 'Mini-task: free ' + seen[pl.id].name + ' ' + OUT[pl.kind].e + ' (it stays on your map: M)');
      if (!st().seenTip) { st().seenTip = 1; U.tip('📍 Mini-task added! Places the figments hold stay on your map once you pass them. Open the map (M) to see them all and head to one.'); }
      G.dirty();
    }
    for (const [id, k] of packs) {
      k.mons = k.mons.filter(m => G.fun.monsters.includes(m) && !m.dead);
      if (Math.hypot(k.pl.pin.x - p.x, k.pl.pin.z - p.z) > 150) { for (const m of k.mons) G.fun.removeMonster(m, false); packs.delete(id); W.refreshSign(id); }
    }
  }
  function spawnPack(pl) {
    const F = G.fun, o = OUT[pl.kind];
    if (!F) return;
    const h = save().clock, night = h >= 21.5 || h < 5;
    const kinds = Object.keys(D.MONSTERS).filter(k => !D.MONSTERS[k].boss && F.canSpawn(k, night));
    const n = TO.packMin + Math.min(TO.packMax - TO.packMin, Math.floor(G.level() / 3)), mons = [];
    const home = { x: pl.pin.x, z: pl.pin.z }, kinds2 = G.foes ? G.foes.crew(kinds, home.x, home.z) : kinds;   // the local crew holds it
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, r = 3 + Math.random() * 4;
      let x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r;
      if (W.heightAt(x, z)) { x = home.x; z = home.z; }
      const m = F.spawnMonster(kinds2[i % kinds2.length], x, z, Object.assign(G.foes ? G.foes.roll(kinds2[i % kinds2.length], { max: 1.4 }) : {}, { outpost: pl.id, home, leash: TO.leash, aggro: 19, event: 1e9 }));
      if (m) mons.push(m);
    }
    const ck = pick(kinds2), base = D.MONSTERS[ck];
    const def = Object.assign({}, base, { n: (D.OUTPOST_CAPTAIN[pl.kind] || 'Captain') + ' (' + F.localName(ck) + ')', night: false, steal: [0, 0], xp: base.xp * 4 });
    const cap = F.spawnMonster(ck, home.x, home.z, { def, hp: base.hp * TO.captainHp, size: 1.6, atkMul: TO.captainAtk, outpost: pl.id, home, leash: TO.leash, aggro: 21, event: 1e9, lvl: F.monsterLevel(home.x, home.z) + 1 });
    if (cap) { cap.champ = true; cap.captain = true; cap.xpv *= 2; mons.push(cap); }   // its red name plate comes from cft-fun (rank 'captain')
    packs.set(pl.id, { pl, mons, started: G.rt.t });
    W.refreshSign(pl.id);
    U.banner(o.e + ' Figments hold ' + (pl.name || o.n) + '!', 'Clear them all out: +' + o.bonus + ' max ' + o.what + ' for good, and ' + o.free.replace(/^\S+\s/, '').replace(/\s*\(.*\)/, '') + ' every day.', 'fail');
    G.sfx.fail();
  }
  H.outpostKill = function (m) {
    const k = packs.get(m.outpost);
    if (!k) return;
    k.mons = k.mons.filter(x => x !== m && G.fun.monsters.includes(x) && !x.dead);
    if (k.mons.length) { if (k.mons.length <= 2) H.word(k.mons.length + ' LEFT!', 'mint'); return; }
    liberate(k.pl);
  };
  function liberate(pl) {
    const h = st(), o = OUT[pl.kind], s = save();
    packs.delete(pl.id);
    h.out[pl.id] = s.day;
    if (h.seen[pl.id]) { delete h.seen[pl.id]; later(2400, () => U.feed('✅', 'Mini-task done: ' + (pl.name || o.n) + ' is free')); }
    if (G.color) G.color.freed(pl, 'outpost');   // colour blocks
    if (!h.outKind) h.outKind = {};
    h.outKind[pl.id] = pl.kind;
    bump('liberated'); bump('lib_' + pl.kind);
    W.refreshSign(pl.id);
    const capped = (o.what === 'energy' ? H.energyBonus() : H.hpBonus()) >= (o.cap || 1e9) && freed(pl.kind) * o.bonus > o.cap;
    H.word(pick(HY.outpost), 'gold', (pl.name || o.n) + (capped ? ' · the free treat is yours' : ' · +' + o.bonus + ' max ' + o.what), true);
    U.confetti(); G.sfx.level();
    if (o.what === 'energy') s.energy = G.maxEnergy(); else if (G.fun) G.fun.heal(9999);
    U.banner(o.e + ' ' + (pl.name || o.n) + ' is free!', pick(o.thanks) + ' (+' + o.bonus + ' max ' + o.what + ', for good)', 'done');
    G.log('Liberated ' + (pl.name || o.n), o.e);
    G.giveItem(o.freeItem, 2);
    if (G.rpg) G.rpg.drop('chest', { minQ: 2 });
    G.addXp(60 + G.level() * 10, 'quest');
    swag(SW.outpost);
    for (const ped of W.life.peds) { const q = ped.obj.position; if (Math.hypot(q.x - pl.pin.x, q.z - pl.pin.z) < 35 && !ped.ctl) { W.holdPed(ped, 4, 'dance'); if (Math.random() < 0.4) W.say(ped.obj, fill(pick(HY.cheers)), 2.4); } }
    W.burst(pl.pin.x, W.groundAt(pl.pin.x, pl.pin.z) + 2, pl.pin.z, '🎉', 14, { spread: 5, up: 7 });
    H.did('outpost', { place: pl.name || o.n, set: true }); later(1600, compliment);
    G.dirty(true);
  }
  // E at a liberated outpost: the free daily treat; at an occupied one: a nudge
  H.placeGate = function (pl) {
    if (!isOutpost(pl)) return null;
    const h = st(), o = OUT[pl.kind], s = save();
    if (packs.has(pl.id) && !h.out[pl.id]) return { t: '😈 ' + (pl.name || o.n) + ': figments inside!', fn: () => U.toast('Clear out the figments first (dodge, then bonk). The minimap shows them.') };
    if (h.out[pl.id] && h.free[pl.id] !== s.day) return { t: o.free, fn: () => {
      h.free[pl.id] = s.day;
      if (o.what === 'energy') { s.energy = G.maxEnergy(); G.giveItem(o.freeItem, 1); } else { if (G.fun) G.fun.heal(9999); G.giveItem(o.freeItem, 2); }
      U.feed(o.e, (o.what === 'energy' ? 'Free double-double: energy full' : 'Free snack bag: health full') + ' · "' + pick(['Anything for our hero!', 'On the house, always!', 'You\'re the best!', 'For you? Free forever.']) + '"');
      swag(4); G.sfx.cash(); G.dirty();
    } };
    return null;
  };
  // the shop sign shows who holds the place
  H.signInfo = function (pl, info) {
    if (!isOutpost(pl) || !info) return info;
    if (st().out[pl.id]) return Object.assign({}, info, { name: '⭐ ' + info.name });
    if (packs.has(pl.id)) return Object.assign({}, info, { e: '😈', col: '#2b2a2e' });
    return info;
  };
  H.occupied = kind => W.places.filter(pl => isOutpost(pl) && !st().out[pl.id] && (!kind || pl.kind === kind));   // the mission arrow
  // the mini-tasks, nearest first: [{id, x, z, e, n, kind, d}]
  H.miniTasks = function () {
    const p = P(), h = st(), list = [];
    for (const id of Object.keys(h.seen)) {
      const t = h.seen[id];
      if (h.out[id]) { delete h.seen[id]; continue; }
      const q = G.xz(t), o = OUT[t.kind] || { e: '❔', n: 'Place' };
      list.push({ id, x: q.x, z: q.z, e: o.e, n: 'Free ' + t.name, kind: t.kind, d: Math.hypot(q.x - p.x, q.z - p.z), held: packs.has(id) });
    }
    return list.sort((a, b) => a.d - b.d);
  };
  H.markers = function (out) {
    const p = P(), h = st();
    for (const t of H.miniTasks()) if (t.d > 700) out.push({ x: t.x, z: t.z, color: '#ff3b30', r: 6.5, emoji: t.e, ring: '#ffc21f', edge: t.d < 1500, kind: 'fight', top: true });   // far mini-tasks too
    for (const pl of W.places) {
      if (!isOutpost(pl)) continue;
      const d = Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z);
      if (d > 700) continue;
      const free = !!h.out[pl.id];
      const task = !free && !!h.seen[pl.id];   // a mini-task: a gold ring, and an edge arrow from further away
      out.push({ x: pl.pin.x, z: pl.pin.z, color: free ? '#20c997' : '#ff3b30', r: free ? 5 : task ? 7.5 : 6.5, emoji: OUT[pl.kind].e, ring: free ? '#fff' : task ? '#ffc21f' : '#1f1a3d', edge: !free && d < (task ? 700 : 450), kind: free ? 'shop' : 'fight', top: task });
    }
  };

  // ------------------------------------------------------------------ borrowed cars (GTA)
  H.borrowed = null;
  H.borrow = function (pc) {
    const tint = W.borrowCar(pc);
    if (tint == null) return false;
    H.borrowed = { tint };
    const v = D.VEHICLES.car;
    W.setRide(Object.assign({}, v, { kind: 'car', color: tint }));
    if (G.fun) G.fun.rideChanged();
    bump('borrowed');
    const by = nearPed(25);
    const line = fill(pick(HY.borrow));
    if (by) { W.holdPed(by, 2.5, 'wave'); W.say(by.obj, line, 3); }
    H.ticker(line, 'The owner', '🔑');
    H.word('🚗 NICE RIDE!', 'mint', 'Drive into things to smash them · E or V to get out');
    G.sfx.pick && G.sfx.pick();
    return true;
  };
  H.park = function () {
    if (!H.borrowed) return false;
    const p = P();
    W.parkCar(p.x, p.z, W.player.face, H.borrowed.tint);
    H.borrowed = null;
    W.setRide({ mode: 'foot', walk: D.WALK.walk, run: D.WALK.run, jump: 8.5, radius: 0.4 });
    const side = { x: -Math.cos(W.player.face), z: Math.sin(W.player.face) };
    W.teleport(p.x + side.x * 2.2, p.z + side.z * 2.2, W.player.face);
    if (G.fun) G.fun.rideChanged();
    return true;
  };

  // ------------------------------------------------------------------ mission blips: light pillars, big letters, on-screen pointers
  let blipRank = 0;
  const blips = new Map();  // spot key -> {beam, label, letter}
  const BEAM_G = new THREE.CylinderGeometry(0.55, 0.9, 70, 12, 1, true).translate(0, 35, 0);
  const BEAM_M = new THREE.MeshBasicMaterial({ color: 0xffc21f, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  // One letter per person, the same everywhere (3D sign, pointers, cards, both maps), 2026-12-24: the initial of the name
  // you call them by (Cousin Max = M). Whoever comes later in the cast with a taken initial gets two letters (Kai = Ka).
  const LETTER = {};
  {
    const givers = new Set(D.MISSIONS.map(m => m.giver)), taken = new Set();
    for (const id of Object.keys(D.CAST).sort((a, b) => givers.has(b) - givers.has(a))) {
      const n = D.CAST[id].n.replace(/^(Cousin|Coach|Nonna|Professor|Officer|Chef|Dr\.?|Grandpa|Mayor|Lost|Sneaky)\s+/, ''), one = n.charAt(0).toUpperCase();
      let l = one; for (let i = 1; taken.has(l) && i < n.length; i++) if (/[a-z]/i.test(n[i])) l = one + n[i].toLowerCase();
      taken.add(l); LETTER[id] = l;
    }
  }
  const letterOf = sp => sp.who === 'boss' ? '⚔' : LETTER[sp.who] || '?';
  H.letterOf = letterOf;
  function missionSpots() {
    const out = [];
    if (!G.rt.spots) return out;
    for (const sp of G.rt.spots.values()) if (sp.open && sp.open.length) out.push(sp);
    return out;
  }
  // the mission a goal belongs to: its giver's letter (null = the goal is no mission: a map marker, a race, a shop)
  H.goalLetter = function (goal) {
    if (!goal || goal.mark) return null;
    const dist = q => Math.hypot(q.x - goal.x, q.z - goal.z), sp = missionSpots().filter(q => dist(q) < 12).sort((a, b) => dist(a) - dist(b))[0], s = save(), id = s.track;   // the nearest: two givers can stand side by side
    if (id && s.m[id] && s.m[id].s === 'active' && !G.rt.race && !G.rt.chase) { const m = G.getM(id); return m ? { l: letterOf({ who: m.giver }), key: sp && sp.who === m.giver ? sp.key : null, id } : null; }
    return sp ? { l: letterOf(sp), key: sp.key, id: sp.open[0] } : null;
  };
  const pointed = new Set();   // the spots that have a pointer on the screen: their big 3D letter would only double it
  function updateBlips3D() {
    const p = P(), want = new Set();
    for (const sp of missionSpots()) {
      const d = Math.hypot(sp.x - p.x, sp.z - p.z);
      if (d > 1100) continue;
      want.add(sp.key);
      let b = blips.get(sp.key);
      if (!b) {
        const letter = letterOf(sp);
        const beam = new THREE.Mesh(BEAM_G, BEAM_M); beam.renderOrder = 5;
        const label = W.label(letter, { bg: '#ffc21f', fg: '#1f1a3d', size: 90, height: 1.6, border: '#1f1a3d', depthTest: false });
        W.scene.add(beam, label);
        b = { beam, label, letter };
        blips.set(sp.key, b);
      }
      // letters at one spot stand one above the other and keep their order (2026-12-16: they took turns being on top)
      let tier = 0; for (const [k, o] of blips) { if (k === sp.key) break; if (want.has(k) && o.sp && Math.hypot(o.sp.x - sp.x, o.sp.z - sp.z) < 14) tier++; }
      b.sp = sp; if (b.rank == null) b.rank = blipRank++;
      b.label.renderOrder = 20 + (b.rank % 90) * 0.01;
      // the pillar stands where the giver stands: on the pavement, never inside the building of the spot (2026-12-18)
      const act = G.rt.actors && G.rt.actors.get(sp.key);
      if (act) { b.at = { x: act.x, z: act.z }; b.fixed = act.fixed; }
      else if ((!b.at || !b.fixed) && W.standSpot && (b.tryT || 0) < G.rt.t) {
        const st = W.standSpot(sp.x, sp.z, 0); b.at = { x: st.x, z: st.z }; b.fixed = st.onStreet; b.tryT = G.rt.t + 2;
      }
      const bx = b.at ? b.at.x : sp.x, bz = b.at ? b.at.z : sp.z;
      const gy = W.groundAt(bx, bz), sc = clamp(d / 22, 1, 9);
      b.beam.position.set(bx, gy, bz); b.beam.visible = d > 14;
      const bw = clamp(d / 45, 1.3, 4); b.beam.scale.set(bw, 1, bw);  // wide pillars (2026-12-18: the user found them too thin)
      b.label.position.set(bx, gy + 5 + sc * (0.9 + tier * 1.75) + Math.sin(G.rt.t * 2 + sp.x) * 0.2, bz);
      b.label.scale.set(1.6 * sc * b.label.material.map.userData.aspect, 1.6 * sc, 1);
      b.label.visible = d > 14 && !pointed.has(sp.key);
    }
    for (const [k, b] of blips) if (!want.has(k)) { W.scene.remove(b.beam, b.label); b.label.material.dispose(); blips.delete(k); }
  }
  // DOM pointers: the tracked goal + the nearest mission letters; off-screen ones hug the edge with an arrow
  const ptrs = [], lanes = new Map();
  function ptr(i) {
    if (!ptrs[i]) { const el = document.createElement('div'); el.className = 'cft-blip'; el.innerHTML = '<i class="cft-blip-arrow"></i><b></b><small></small>'; blipBox.appendChild(el); ptrs[i] = el; }
    return ptrs[i];
  }
  // the HUD's boxes (cards, minimap, hotbar, buttons), refreshed twice a second; a pointer inside one slides out to its nearest side
  let hudRects = [], hudRectT = 0;
  function avoidHud(x, y, w, h) {
    const now = performance.now();
    if (now - hudRectT > 500) {
      hudRectT = now;
      const sr = U.rect(shell);
      hudRects = ['.cft-tl', '.cft-tr', '.cft-bl', '.cft-br', '.cft-hbpick', '.cft-keycard'].map(q => shell.querySelector(q)).filter(e => e && e.offsetParent !== null)
        .map(e => { const r = U.rect(e); return { l: r.left - sr.left - 24, t: r.top - sr.top - 24, r: r.right - sr.left + 24, b: r.bottom - sr.top + 30 }; }).filter(r => r.r > r.l && r.b > r.t);
    }
    for (let k = 0; k < 2; k++) for (const r of hudRects) {
      if (x < r.l || x > r.r || y < r.t || y > r.b) continue;
      const opts = [[r.r, y, r.r - x], [r.l, y, x - r.l], [x, r.b, r.b - y], [x, r.t, y - r.t]].filter(o => o[0] > 20 && o[0] < w - 20 && o[1] > 20 && o[1] < h - 20).sort((a, b) => a[2] - b[2]);
      if (opts.length) { x = opts[0][0]; y = opts[0][1]; }
    }
    return { x, y };
  }
  H.avoidHud = avoidHud;   // cft-camp's MEGA pointer
  function updatePointers() {
    const p = P(), list = [];
    const goal = G.rt.goal, gl = H.goalLetter(goal);
    pointed.clear();
    if (goal) { list.push({ x: goal.x, z: goal.z, t: gl ? gl.l : goal.e && goal.e !== '!' ? goal.e : '★', goal: true }); if (gl && gl.key) pointed.add(gl.key); }   // the others get theirs below, once it is known that they are in view
    const spots = missionSpots().map(sp => ({ sp, d: Math.hypot(sp.x - p.x, sp.z - p.z) })).filter(o => o.d < 1200 && o.d > 6).sort((a, b) => a.d - b.d).slice(0, 4);
    for (const o of spots) if (!goal || Math.hypot(o.sp.x - goal.x, o.sp.z - goal.z) > 12) { list.push({ x: o.sp.x, z: o.sp.z, t: letterOf(o.sp), k: o.sp.key }); }
    // A fixed order, not nearest first, and a lane of its own for a pointer that would cover another one (2026-12-16, the
    // user: "overlapping signs flicker as one is on top then the other"). It keeps its lane until they are well apart.
    list.sort((a, b) => (a.goal ? -1 : b.goal ? 1 : a.k < b.k ? -1 : 1));
    const placed = [], LW = 46, LH = 62;
    const hide = quiet(), aside = !!(G.way && G.way.hide);   // aside: figments fight you or you are building (toxic round 3, M7)
    let i = 0;
    for (const o of list) {
      const el = ptr(i++), d = Math.hypot(o.x - p.x, o.z - p.z);
      if (hide || aside || d < 6) { el.hidden = true; if (aside && !o.goal) pointed.add(o.k); continue; }
      const q = W.project(o.x, W.groundAt(o.x, o.z) + 3.2, o.z), m = 34, top = 96, bot = 150;
      // Behind the camera (2026-12-25: such a target was drawn ahead of you, its picture was turned over twice): it goes to the
      // lower half of the edge, in the direction seen from YOU, the same one the card's arrow and the gold arrow show.
      const cam = W.camera.position, e = W.camera.matrixWorld.elements, fl = Math.hypot(e[8], e[10]) || 1;
      const out = q.x < m || q.x > q.w - m || q.y < top || q.y > q.h - bot;
      let back = q.behind || (o.x - cam.x) * e[8] + (o.z - cam.z) * e[10] > 0;
      const ahead = -((o.x - p.x) * e[8] + (o.z - p.z) * e[10]) / fl, right = ((o.x - p.x) * e[10] - (o.z - p.z) * e[8]) / fl;
      back = back || (out && ahead < 0);
      const cx = q.w / 2, cy = q.h / 2;
      let x = back ? cx + right : q.x, y = back ? cy - ahead : q.y;
      const off = back || out;
      if (off && !o.goal) { el.hidden = true; lanes.delete(o.k); continue; }   // at the edge only the mission you follow; the others when you look their way, and on the map (2026-12-25)
      if (!o.goal) pointed.add(o.k);
      let a = 0;
      if (off) { // push to the screen edge along the line from the centre
        const dx = x - cx, dy = y - cy, sx = (q.w / 2 - m) / Math.max(1e-3, Math.abs(dx)), sy = ((dy < 0 ? cy - top : q.h - bot - cy)) / Math.max(1e-3, Math.abs(dy)), k = Math.min(sx, sy);
        x = cx + dx * k; y = cy + dy * k;
        el.style.setProperty('--a', (a = Math.atan2(dy, dx)) + 'rad');
      }
      ({ x, y } = avoidHud(x, y, q.w, q.h));   // never on top of the HUD's cards, map or hotbar (2026-11-18)
      const id = o.goal ? '*' : o.k, was = lanes.get(id) || 0, hits = (yy, m2) => placed.some(q => Math.abs(q.x - x) < LW + m2 && Math.abs(q.y - yy) < LH + m2);
      let lane = 0;
      const onHud = yy => hudRects.some(r => x > r.l && x < r.r && yy > r.t && yy < r.b);
      if (hits(y, was ? 14 : 0)) for (const n of [was, 1, -1, 2, -2, 3, -3, 4, -4]) { const yy = y + n * LH; if (n && yy > top - 20 && yy < q.h - bot + 20 && !hits(yy, -2) && !onHud(yy)) { lane = n; break; } }
      lanes.set(id, lane); y += lane * LH;
      placed.push({ x, y });
      el.hidden = false;
      el.className = 'cft-blip' + (o.goal ? ' goal' : '') + (off ? ' off' + (Math.sin(a) > 0.25 ? ' up' : '') : '');   // up: the arrow points down, so the distance goes above
      el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      const b = el.querySelector('b'), sm = el.querySelector('small');
      if (b.textContent !== o.t) b.textContent = o.t;
      const m1 = o.goal && goal.d != null ? goal.d : d, dt = m1 < 1000 ? Math.round(m1) + ' m' : (m1 / 1000).toFixed(1) + ' km';   // your goal: over the streets, the same number as on the card
      if (sm.textContent !== dt) sm.textContent = dt;
    }
    for (; i < ptrs.length; i++) ptrs[i].hidden = true;
  }

  // ------------------------------------------------------------------ main loop
  H.tick = function (dt, paused) {
    if (!alive) return;
    updatePointers();
    if (W.cine) for (const b of blips.values()) { b.beam.visible = false; b.label.visible = false; }   // a mission cut-scene: no beams in the shot
    if (paused) return;
    updateFan(dt);
    if (mainT > 0) {
      mainT -= dt; mainFx -= dt;
      if (mainLight && !(G.spot && G.spot.on)) { mainLight.intensity = 0.8 + Math.sin(G.rt.t * 6) * 0.15; const ap = W.avatar.position; mainLight.position.set(ap.x, ap.y + 2.2, ap.z); }
      if (mainFx <= 0) {
        mainFx = 0.35; const p = P();
        W.burst(p.x, p.y + 1.2, p.z, Math.random() < 0.5 ? '✨' : '⭐', 1, { spread: 1.6, up: 2.5, size: 0.45, life: 0.8 });
        if (Math.random() < 0.18) { const ped = nearPed(22); if (ped) { W.holdPed(ped, 2, 'wave'); W.say(ped.obj, fill(pick(HY.mainLines)), 2.2); } }
      }
      if (mainT <= 0 && mainLight) { mainLight.intensity = 0; H.word('Still iconic.', 'mint', 'Fill your swagger again'); }
    }
    outT -= dt; blipT -= dt; swagUi -= dt;
    if (outT <= 0) { outT = 1; outpostTick(); }
    if (blipT <= 0) { blipT = 0.25; updateBlips3D(); }
    if (swagUi <= 0) {
      swagUi = 0.15;
      const h = st(), on = mainT > 0;
      swagEl.classList.toggle('on', on);
      swagEl.querySelector('[data-swbar]').style.setProperty('--p', Math.max(0, Math.min(1, (on ? mainT / 25 * 100 : h.swag) / 100)));
      const tx = on ? Math.ceil(mainT) + 's' : '';
      const b = swagEl.querySelector('[data-swtext]'); if (b.textContent !== tx) b.textContent = tx;
    }
    deedTick(dt);
    if (!onStory() || calm() || quiet()) return;
    const lv = level();
    if (lv) {
      compT -= dt;
      const R2 = a => rnd(a[0], a[1]);
      if (compT <= 0) { compT = compliment() ? R2(lv === 2 ? TH.compliment : TH.complimentSome) : 5; }
      if (G.life && G.life.on() && !G.life.warm()) return;   // selfies and presents come when they know you
      fanT -= dt; giftT -= dt;
      if (fanT <= 0 && !fan) { fanT = R2(lv === 2 ? TH.fan : TH.fanSome); startFan(false); }
      if (giftT <= 0 && !fan) { giftT = R2(lv === 2 ? TH.gift : TH.giftSome); if (!startFan(true)) giftT = 20; }
    }
  };
  H.summary = function () {
    const h = st(), c = save().counters;
    let he = 0, gr = 0;
    for (const id of Object.keys(h.out)) { const k = (h.outKind || {})[id]; if (k === 'hearton') he++; else if (k === 'grocery') gr++; }
    return { swag: Math.round(h.swag), main: mainT > 0, fans: h.fans, gifts: h.gifts || 0, hearton: he, grocery: gr, energy: H.energyBonus(), hp: H.hpBonus(),
      smash: c.smash || 0, wrecks: c.wrecks || 0, parries: c.parries || 0, blocks: c.blocks || 0, dodges: c.dodges || 0, perfect: c.perfectdodges || 0, compliments: c.compliments || 0, borrowed: c.borrowed || 0 };
  };
  // tests: start a fan or a gift now, fill the swagger, liberate the nearest outpost pack
  H.test = { fan: g => startFan(!!g), swag, compliment: () => { praiseT = -1e9; return compliment(); }, praise, packs, spawnPack, liberate, updatePointers, blips };
  H.destroy = function () {
    alive = false;
    layer.remove(); swagEl.remove();
    const v = shell.querySelector('.cft-vignette'); if (v) v.remove();
    for (const b of blips.values()) W.scene.remove(b.beam, b.label);
  };
  st();
  return H;
}

window.CFTHero = { attach };
})();
