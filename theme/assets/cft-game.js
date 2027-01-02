/* City Fun Time: the game. Rules, saves, missions, pickups, people, homes, businesses, turf, time.
   Uses CFT_DATA (cft-content.js), CFTWorld (cft-world.js, the 3D city), CFTUI (cft-ui.js, HUD + menus) and CFTFun
   (cft-fun.js: monsters, weapons, strangers, street folk, pranks, street events; G.fun once the world is loaded) and CFTRpg
   (cft-rpg.js: loot, talents, reputation, achievements, titles, rested XP, discovery, rare monsters; G.rpg).

   CFTGame.mount(root, {save, me, onSave(save), onPhoto(url, meta), onExit(), quality}) -> {destroy, G}
   CFTGame.summary(save) / missionBoard(save) / newSave / levelOf / xpAt: also used by the pages (no three.js needed). */
(function () {
'use strict';
const D = window.CFT_DATA;
const TURF = 300;
function hash(n) { n = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt$ = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function xpAt(l) { const C = window.CFT_DATA && window.CFT_DATA.calc; return C ? C.xpAt(l) : Math.round(60 * Math.pow(Math.max(0, l - 1), 1.8)); }  // D.TUNE.player.xpBase / xpExp (Admin > Balance)
// no level cap (2026-11-19, the user: "remove level cap"): start from the closed form, then settle on the exact step
function levelOf(xp) { const C = window.CFT_DATA && window.CFT_DATA.calc; if (C) return C.levelOf(xp); xp = Math.max(0, +xp || 0); let l = 1; while (xpAt(l + 1) <= xp) l++; return l; }
const MISSION = {}; D.MISSIONS.forEach(m => { MISSION[m.id] = m; });
const BIZ = {}; D.BUSINESSES.forEach(b => { BIZ[b.id] = b; });
const CREW = {}; D.CREWS.forEach(c => { CREW[c.id] = c; });
const STICKERS = []; D.STICKER_SETS.forEach(s => s.items.forEach(([id, e, n]) => STICKERS.push({ id, e, n, set: s.id, rare: !!s.rare, feat: !!s.feat })));
const RIDE_KIND = { duck: 'duck', skateboard: 'skateboard', kickscooter: 'kickscooter', bicycle: 'bike', moped: 'moped', car: 'car', suv: 'suv', sports: 'sports' };
const FOOD_BIZ = new Set(['coffee', 'foodtruck', 'pizzeria', 'sushi', 'bistro', 'lemonade']);

// ------------------------------------------------------------------------------------------- saves
function newSave(o) {
  o = o || {};
  const home = o.home || { lat: 45.524, lon: -73.581, label: 'Plateau Mont-Royal, Montréal', short: 'Plateau Mont-Royal' };
  return {
    v: 1, created: Date.now(), updated: Date.now(), playMs: 0, name: o.name || 'You', look: o.look || null, pref: null,
    home, apt: { tier: 0, lat: home.lat, lon: home.lon, label: home.short || home.label },
    pos: null, money: 20, savings: 0, invest: 0, xp: 0, energy: 100, happy: 55, maxE: 0,
    stats: { fit: 1, charm: 1, smarts: 1, style: 1, cred: 1 },
    day: 1, clock: 8, gameMin: 0, bag: {}, owned: {}, equip: {}, m: {}, track: null, spots: {}, castAt: {}, vplaces: [],
    jobs: { day: 0, list: [] }, dyn: {}, stickers: {}, turf: {}, biz: {}, rel: {}, friends: {}, partner: null, engaged: false, married: false,
    kids: [], pets: [], counters: {}, metro: [], log: [], hourPaid: 0,
    fun: { hearts: 0, king: null, folk: {}, folkAt: {}, crushes: [], grudges: {}, feats: {} },  // street life (cft-fun.js)
    marks: { list: [], nav: null },   // your map markers (the full-screen map, M)
    settings: { follow: { partner: true, kids: true, pets: true, friend: null }, quality: 'auto', sound: true },
  };
}
function migrate(s) {
  if (!s.dodge2) {   // 2026-12-26: this mission counted blocks and parries before; its count starts again from here
    const h = s.m && s.m['s-hold-line']; if (h && h.s === 'active') h.b = (s.counters || {})[h.st ? 'perfectdodges' : 'dodges'] || 0;
    s.dodge2 = true;
  }
  const base = newSave({ home: s.home, name: s.name, look: s.look });
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  for (const k of Object.keys(base.stats)) if (typeof s.stats[k] !== 'number') s.stats[k] = 1;
  s.settings = Object.assign(base.settings, s.settings || {});
  s.settings.follow = Object.assign({ partner: true, kids: true, pets: true, friend: null }, s.settings.follow || {});
  for (const id in s.dyn || {}) { const m = s.dyn[id]; if (m && m.job && m.reward && !m.reward.job) m.reward = { job: 1 }; }   // an odd job from before 2026-12-25 pays by the new rule
  migrateWear(s);
  return s;
}
// The wardrobe (2026-11-17): shop gear moved to body-part slots (outfit -> body, shoes -> feet, hat -> head, acc -> face /
// wrist / hand, bag -> back, phone -> pocket), and every slot holds one thing. Where a loot piece and a shop piece shared a
// slot, the loot stays on; the shop piece stays owned, one tap away in the wardrobe.
const OLD_SLOTS = ['outfit', 'shoes', 'hat', 'acc', 'phone', 'bag'];
function migrateWear(s) {
  const eq = s.equip || (s.equip = {});
  for (const k of OLD_SLOTS) {
    if (!(k in eq)) continue;
    const id = eq[k], it = D.ITEMS[id];
    delete eq[k];
    if (it && it.slot && !eq[it.slot]) eq[it.slot] = id;
  }
  const r = s.rpg;
  if (r && r.eq) for (const sl of ['head', 'body', 'feet', 'hand', 'weapon']) if (eq[sl] && r.eq[sl] && (r.loot || []).some(x => x.id === r.eq[sl])) delete eq[sl];
}
function bizValue(id, b) { const d = BIZ[id]; if (!d) return 0; let v = d.cost; for (let l = 1; l < (b.lvl || 1); l++) v += d.cost * [0.5, 1, 2, 4][l - 1]; return v; }
function summary(s) {
  if (!s) return null;
  const done = Object.values(s.m || {}).filter(x => x.s === 'done').length;
  const storyDone = Object.keys(s.m || {}).filter(id => MISSION[id] && s.m[id].s === 'done').length;
  const turfs = Object.values(s.turf || {}).filter(t => t.own).length;
  const biz = Object.keys(s.biz || {});
  let worth = (s.money || 0) + (s.savings || 0) + (s.invest || 0);
  biz.forEach(id => { worth += bizValue(id, s.biz[id]); });
  const apt = D.APARTMENTS[(s.apt && s.apt.tier) || 0];
  if (apt && !apt.rent) worth += apt.cost;
  for (const id of Object.keys(s.owned || {})) { const it = D.ITEMS[id]; if (it && (it.type === 'vehicle' || it.type === 'furniture')) worth += it.p * 0.6; }
  const stickers = Object.keys(s.stickers || {}).filter(k => s.stickers[k] > 0).length;
  return { name: s.name, level: levelOf(s.xp || 0), xp: s.xp || 0, money: Math.round(s.money || 0), worth: Math.round(worth), missions: storyDone, missionsTotal: D.MISSIONS.length,
    jobs: done - storyDone, turfs, biz: biz.length, friends: Object.keys(s.friends || {}).length, kids: (s.kids || []).length, partner: !!s.partner,
    married: !!s.married, apt: apt ? apt.n : '', aptTier: (s.apt && s.apt.tier) || 0, aptE: apt ? apt.e : '', day: s.day || 1, stickers, stickersTotal: STICKERS.length,
    happy: Math.round(s.happy || 0), stats: s.stats, pets: (s.pets || []).length, home: s.home ? (s.home.short || s.home.label) : '' };
}
function reqMet(s, m) {
  const r = m.req || {};
  for (const id of r.m || []) if (!s.m[id] || s.m[id].s !== 'done') return false;
  if (r.lvl && levelOf(s.xp) < r.lvl) return false;
  if (r.partner && !s.partner) return false;
  if (r.foe && !(s.taxman && s.taxman.won > 0) && !Object.keys(s.payback || {}).some(k => s.payback[k] === 'done')) return false;   // somebody has to be beaten first (the party planner)
  if (r.married && !s.married) return false;
  if (r.kids && s.kids.length < r.kids) return false;
  if (r.stat) for (const k of Object.keys(r.stat)) if ((s.stats[k] || 0) < r.stat[k]) return false;
  return true;
}
// For the Quests page: every mission with its status.
function missionBoard(s) {
  return D.CHAPTERS.map(ch => ({
    ch, missions: D.MISSIONS.filter(m => m.ch === ch.id).map(m => {
      const st = s && s.m[m.id];
      const status = st ? (st.s === 'done' ? 'done' : st.s === 'active' ? 'active' : 'open') : (s && reqMet(s, m) ? 'open' : 'locked');
      return { id: m.id, title: m.title, giver: D.CAST[m.giver], at: m.at, status, step: st && st.s === 'active' ? m.steps[st.st] : null, steps: m.steps.length,
        stepIdx: st ? st.st || 0 : 0, reward: m.reward, req: m.req, tracked: s && s.track === m.id };
    }),
  }));
}

// ------------------------------------------------------------------------------------------- the game
function mount(root, opts) {
  opts = opts || {};
  const G = { D, opts, MISSION, BIZ, CREW, STICKERS, fmt$, levelOf, xpAt, hash, TURF };
  const rt = G.rt = { pickups: [], actors: new Map(), followers: [], escorts: {}, race: null, chase: null, signs: new Map(), posters: new Map(),
    labels: [], timers: {}, t: 0, busy: false, last: performance.now(), placeTimer: 0, actorTimer: 0, missionTimer: 0, promptTimer: 0, saveTimer: 0,
    dirtyT: 0, interact: null, vpins: new Map(), visitedNear: new Set(), chatCooldown: 0, beam: null };
  // Balance (Admin > Balance, 2026-11-21): the published values (opts.balance, from the server through cft-kit.js) plus this
  // browser's "try it" draft (localStorage cityfuntime.balance.draft, written by the wiki) go into D before anything reads it.
  // The wiki writes the draft again on every change; the storage event re-applies it here, so an open game follows live.
  const BAL_KEY = 'cityfuntime.balance.draft';
  function balanceDraft() { try { const d = JSON.parse(localStorage.getItem(BAL_KEY) || 'null'); return d && typeof d === 'object' && d.on !== false ? (d.values || {}) : {}; } catch (e) { return {}; } }
  G.applyBalance = function () {
    const n = D.applyBalance(Object.assign({}, opts.balance || {}, balanceDraft()));
    G.balanceDraft = Object.keys(balanceDraft()).length;
    if (G.fun && G.save) { const f = G.save.fun || {}; if (f.hp > G.fun.maxHp()) f.hp = G.fun.maxHp(); }
    return n;
  };
  G.applyBalance();
  const onBalance = e => { if (e.key === BAL_KEY && alive) { G.applyBalance(); if (G.ui && G.ui.toast && G.balanceDraft) G.ui.toast('⚖️ Balance draft updated (' + G.balanceDraft + ' changed values)'); } };
  window.addEventListener('storage', onBalance);
  const U = G.ui = window.CFTUI.create(G, root);
  let W = null, raf = 0, alive = true, state = 'start', save = null;
  G.state = () => state;

  // ------------------------------------------------------------------ music
  // Real tracks streamed by ArkMusic (web/pages/_arkmusic.html): a playlist picked from the game clock and
  // whether you're driving, checked every few seconds. Settings > Music turns it off (save.settings.music).
  const MUSIC = {
    day: ['dont-stress-out', 'cosmic', 'my-love-for-you', 'bright-road', 'a-boy-and-his-friends', 'gaming-of-the-shrew', 'game-time', 's-equals-zero', 'champion', 'slow-dance', 'chicago', 'detroit'],
    night: ['high-notes', 'never-morning', 'cosmic', 'a-moment', 'coming-home', 'lumina', 'slow-dance', 'in-the-light'],
    drive: ['midwest-western', 'how-do-you-love', 'vortex', 'in-rogue', 'game-on-astronic', 'the-game-is-on', 'losing-control', 'shiesty', 'boot-up', 'metan-ia', 'imperious', 'detroit'],
  };
  let musicT = 0, musicMood = '';
  function music(dt) {
    const M = window.ArkMusic;
    if (!M || !save) return;
    musicT -= dt;
    if (musicT > 0) return;
    musicT = 3;
    M.enabled(save.settings.music !== false && !(G.learn && G.learn.active()));   // a lesson takes the music's place
    const drive = !!(save.equip.ride && W && W.ride().mode === 'drive');
    const h = save.clock;
    musicMood = drive ? 'drive' : (h >= 20 || h < 6) ? 'night' : 'day';
    M.play(MUSIC[musicMood], { volume: 0.4 * window.CFTVolume.gain('music'), shuffle: true, fade: 2.5 });
  }
  const offVolume = window.CFTVolume.on(k => { if (k === 'music' && window.ArkMusic) window.ArkMusic.volume(0.4 * window.CFTVolume.gain('music')); });
  G.musicMood = () => musicMood;
  G.music = () => { musicT = 0; music(0); };   // something changed (a setting, a lesson): now, not at the next look

  // ------------------------------------------------------------------ sound
  let actx = null;
  function tone(notes, type, vol) {
    if (!save || !save.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      notes.forEach(([f, dl, len]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + dl); g.gain.exponentialRampToValueAtTime(vol || 0.16, t + dl + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dl + (len || 0.3));
        o.connect(g); g.connect(window.CFTVolume.out(actx, 'sfx')); o.start(t + dl); o.stop(t + dl + (len || 0.3) + 0.05);
      });
    } catch (e) { /* no audio */ }
  }
  // Footsteps, jumps and landings (2026-12-18, the user: "small sounds ... very gentle and not intrusive at all"): short
  // bursts of soft, low-passed noise, quieter than everything else, a little different every time.
  let noiseBuf = null;
  function soft(len, freq, vol, sweep, q) {
    if (!save || !save.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') return;
      if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.4;
      f.type = sweep ? 'bandpass' : 'lowpass'; f.Q.value = q || 0.7;
      f.frequency.setValueAtTime(freq, t); if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.012, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f); f.connect(g); g.connect(window.CFTVolume.out(actx, 'sfx'));
      src.start(t, Math.random() * 0.3); src.stop(t + len + 0.02);
    } catch (e) { /* no audio */ }
  }
  const feet = (kind, k) => {
    const r = 0.85 + Math.random() * 0.3;
    if (kind === 'step') soft(0.07, 520 * r, 0.022);
    else if (kind === 'run') soft(0.08, 700 * r, 0.03);
    else if (kind === 'jump') soft(0.16, 380 * r, 0.018, 2.6, 1.2);
    else if (kind === 'jump2') soft(0.2, 600 * r, 0.02, 2.4, 1.4);
    else if (kind === 'land') { soft(0.11 + 0.08 * (k || 0), 300 * r, 0.025 + 0.025 * (k || 0)); }
  };
  G.sfx = {
    feet,
    coin: () => tone([[1046.5, 0], [1568, 0.07]]),
    pick: () => tone([[784, 0], [1175, 0.06]], 'sine'),
    cash: () => tone([[1318, 0, 0.15], [1760, 0.08, 0.3]], 'square', 0.06),
    done: () => tone([[523, 0], [659, 0.1], [784, 0.2], [1046, 0.3, 0.6]], 'triangle', 0.18),
    fail: () => tone([[330, 0, 0.25], [247, 0.18, 0.4]], 'sawtooth', 0.06),
    tick: () => tone([[880, 0, 0.08]], 'square', 0.05),
    snap: () => tone([[2000, 0, 0.05], [1200, 0.04, 0.08]], 'square', 0.05),
    level: () => tone([[523, 0], [784, 0.12], [1046, 0.24], [1318, 0.36, 0.7]], 'triangle', 0.2),
    // the jacket cape (2026-12-24): a deep whoomp and a crack of cloth when it opens, a quick rustle when it folds
    whoomp: (open, pro) => { if (open) { soft(0.34, 150, 0.16, 2.2, 0.8); soft(0.1, 1500, 0.05, 0.5, 1.1); if (pro) tone([[330, 0.05, 0.12], [494, 0.1, 0.2]], 'sine', 0.04); } else { soft(0.13, 900, 0.035, 0.4, 1); } },
    quack: (k = 1) => tone([[330 * k, 0, 0.05], [250 * k, 0.035, 0.08], [205 * k, 0.09, 0.07]], 'sawtooth', 0.05),   // k: a small duck is high
    swing: () => tone([[520, 0, 0.07], [300, 0.04, 0.09]], 'sine', 0.05),
    bonk: () => tone([[196, 0, 0.12], [131, 0.05, 0.2]], 'square', 0.09),
    boing: () => tone([[262, 0, 0.1], [392, 0.07, 0.1], [587, 0.14, 0.25]], 'sine', 0.14),
    slide: () => tone([[880, 0, 0.12], [660, 0.08, 0.12], [440, 0.16, 0.25]], 'sine', 0.1),
    low: k => tone([[k > 2 ? 110 : 82, 0, k > 2 ? 0.35 : 0.9]], 'triangle', 0.06 + 0.03 * k),   // the snail's one note (cft-story.js)
    bump: k => { soft(0.3, 260, 0.2 + 0.12 * k, 0.4, 0.8); tone([[92, 0, 0.16], [58, 0.05, 0.24]], 'triangle', 0.16); tone([[620, 0.02, 0.05], [410, 0.07, 0.08]], 'square', 0.025); },   // a car into a wall: thump and a tinny rattle
    alarm: () => tone([[880, 0, 0.14], [660, 0.16, 0.14], [880, 0.32, 0.14], [660, 0.48, 0.14]], 'square', 0.05),
  };

  // ------------------------------------------------------------------ derived stats
  const owned = id => !!save.owned[id];
  const has = (id, n) => (save.bag[id] || 0) >= (n || 1);
  const isFriend = id => !!save.friends[id];
  const setDone = id => { const s = D.STICKER_SETS.find(x => x.id === id); return s && s.items.every(([k]) => save.stickers[k] > 0); };
  function setBonus(key) { let v = 0; for (const s of D.STICKER_SETS) if (s.bonus[key] && setDone(s.id)) v += s.bonus[key]; return v; }
  function stat(id) {
    if (id === 'happy') return save.happy;
    let v = save.stats[id] || 0;
    for (const slot of Object.keys(save.equip)) { const it = D.ITEMS[save.equip[slot]]; if (it && it.stats && it.stats[id] && slot !== 'ride') v += it.stats[id]; }
    for (const s of D.STICKER_SETS) if (s.bonus.stats && s.bonus.stats[id] && setDone(s.id)) v += s.bonus.stats[id];
    if (G.rpg) v += G.rpg.bonus('stat_' + id);  // charms, talents, faction rewards
    for (const id2 of Object.keys(save.owned)) { const it = D.ITEMS[id2]; if (it && it.type === 'furniture' && it.stats && it.stats[id]) v += it.stats[id]; }
    return v;
  }
  G.stat = stat;
  G.level = () => levelOf(save.xp);
  G.maxEnergy = () => 100 + Math.floor(stat('fit')) * 2 + (save.maxE || 0) + setBonus('energy') + (isFriend('kim') ? 10 : 0) + (G.hero ? G.hero.energyBonus() : 0);  // + liberated Tom Hearton's
  G.discount = () => Math.min(0.4, Math.min(0.25, stat('style') * 0.006) + (G.rpg ? G.rpg.bonus('discount') : 0));
  G.relMul = () => 1 + stat('charm') * 0.03;
  G.happyMul = () => 0.8 + save.happy / 250;
  G.incomeMul = id => (1 + stat('smarts') * 0.02) * G.happyMul() * (1 + setBonus('income') + (isFriend('priya') ? 0.1 : 0) + (isFriend('tomas') && FOOD_BIZ.has(id) ? 0.15 : 0) + (G.rpg ? G.rpg.bonus('income') : 0));
  G.xpMul = () => (1 + stat('smarts') * 0.01 + setBonus('xp') + (isFriend('okafor') ? 0.1 : 0)) * D.TUNE.player.xpGain * (G.story ? G.story.xpMul() : 1);   // xpGain 0.5: levels come half as fast (2026-12-24)
  G.foodMul = () => 1 + setBonus('food') + (isFriend('benny') ? 0.2 : 0);
  G.priceOf = id => {
    const it = D.ITEMS[id];
    let p = it.p * (1 - G.discount());
    if (it.type === 'vehicle' && isFriend('dmitri')) p *= 0.9;
    return Math.round(p);
  };
  // How fast you are. Everything you own and train adds up to `more`, but each bit adds less than the one before and it never passes
  // D.TUNE.speed.cap (2026-12-26, the user: "they need to be progressively harder to get because the player gets a bit too fast at
  // some point"). Short boosts come on top, up to `top`.
  function speedMul() {
    const ride = save.equip.ride, SP = D.TUNE.speed;
    let more = Math.min(0.4, stat('fit') * 0.01) + setBonus('speed') + (G.rpg ? G.rpg.bonus('speed') : 0);
    if (!ride || ride === 'bicycle') for (const sl of Object.keys(save.equip)) { const it = sl !== 'ride' && D.ITEMS[save.equip[sl]]; if (it && it.type === 'gear' && it.speed) more += it.speed; }  // shoes, a fitness band
    if (ride && isFriend('kai')) more += 0.05;
    let m = 1 + D.calc.speedMore(more);
    if (G.fun) m *= G.fun.speedMul();
    if (G.hero) m *= G.hero.speedMul();  // main character mode
    if (G.chaos) m *= G.chaos.speedMul();  // lag spikes, gliding
    if (!ride) m = Math.min(m, SP.top);
    if (rt.spent && !ride) m *= 0.8;
    if (G.wild) m *= G.wild.speedMul();   // out of stamina: a slow walk
    if (G.moves) m *= G.moves.speedMul();   // goo puddles, a web round your feet
    if (G.wacky) m *= G.wacky.speedMul();   // house-sized legs
    if (G.story) m *= G.story.speedMul();   // still running from the snail
    if (G.super) m *= G.super.speedMul();   // an open odd can
    return m;
  }
  G.speedMul = speedMul;
  G.happyTarget = function () {
    const apt = D.APARTMENTS[G.bestTier()] || D.APARTMENTS[0];
    let furn = 0;
    for (const id of Object.keys(save.owned)) { const it = D.ITEMS[id]; if (it && (it.type === 'furniture') && it.happy) furn += it.happy; }
    const t = 35 + apt.happy + Math.min(25, furn) + (save.partner ? 8 : 0) + (save.married ? 6 : 0) + save.kids.length * 6 +
      Math.min(10, Object.keys(save.friends).length * 2) + save.pets.length * (isFriend('ollie') ? 6 : 4) + setBonus('happy') + (G.fun ? G.fun.happyBonus() : 0) + (G.rpg ? G.rpg.bonus('happy') : 0);
    return clamp(t, 0, 100);
  };

  // ------------------------------------------------------------------ economy + progress
  function log(text, e) { save.log.unshift({ d: save.day, h: Math.floor(save.clock), t: text, e: e || '•' }); if (save.log.length > 40) save.log.length = 40; }
  G.log = log;
  const LUCKY = /^(mayhem|car stunt|demolition|tip for|for the photo|for another photo|sky hoop|from the mystery crate|in the hat|a gift|from the six-seven)/;
  // Everything you EARN goes through here: cft-bank.js shares it out (savings, investments, Nonna Rosa's kitchen). Returns what reached the pocket
  const earn = G.earn = n => { const v = n > 0 && G.bank ? G.bank.take(n) : n; save.money = Math.max(0, save.money + v); return v; };
  function addMoney(n, why) {
    if (n > 0 && G.life && LUCKY.test(why || '')) n = Math.ceil(n * G.life.pay());   // a new life counts its dollars (D.LIFE.PAY)
    earn(n);
    if (n > 0) save.counters.earned = (save.counters.earned || 0) + n;
    if (why) U.feed(n < 0 ? '💸' : G.bank && G.bank.rosa() ? '🫙' : '💵', (n >= 0 ? '+' : '') + fmt$(n) + ' ' + why);
    U.hud.bump('money');
    dirty();
  }
  // What n XP really pays, with every multiplier in it: the ONE function behind addXp and every number on a card (2026-12-25)
  G.xpPay = (n, src) => Math.round(n * G.xpMul() * (G.rpg ? G.rpg.xpMul(src) : 1));
  // src: 'quest' (mission rewards: never doubled by rest, as in WoW), 'monster', 'explore', or nothing (pickups, jobs...). Returns what you got.
  function addXp(n, src) {
    if (G.fun && G.fun.dying && src !== 'quest') return 0;   // a blackout pays nothing
    const before = levelOf(save.xp);
    let gain = G.xpPay(n, src);
    if (G.rpg && src !== 'quest') gain += G.rpg.rested(gain);
    save.xp += gain;
    const after = levelOf(save.xp);
    if (after > before) {
      G.sfx.level();
      U.banner('Level ' + after + '!', G.rpg ? G.rpg.levelText(after) : 'You\'re getting better at city life.', 'level');
      if (G.rpg) G.rpg.onLevel(after);
      if (G.hero) G.hero.event('level', { lv: after });
      log('Reached level ' + after, '⭐');
      save.energy = G.maxEnergy();
    }
    U.hud.bump('xp');
    return gain;
  }
  function addStat(id, n, quiet) {
    const before = Math.floor(save.stats[id]);
    save.stats[id] = Math.round((save.stats[id] + n) * 100) / 100;
    const st = D.STATS.find(s => s.id === id);
    if (Math.floor(save.stats[id]) > before && st) { U.feed(st.e, st.name + ' ' + Math.floor(stat(id)) + '!'); G.sfx.pick(); }
    else if (!quiet && st) U.feed(st.e, '+' + n + ' ' + st.name);
  }
  function addHappy(n) { save.happy = clamp(save.happy + n, 0, 100); }
  function addEnergy(n) { save.energy = clamp(save.energy + n, 0, G.maxEnergy()); if (n > 0 && G.fun && G.fun.heal) G.fun.heal(n * 0.7); }  // food heals too
  function addRel(id, n) {
    if (!D.CAST[id]) return;
    const before = save.rel[id] || 0;
    save.rel[id] = clamp(before + n * (n > 0 ? G.relMul() : 1), 0, 100);
    if (D.FRIENDS.includes(id) && before < 60 && save.rel[id] >= 60 && !save.friends[id]) makeFriend(id);
  }
  function makeFriend(id) {
    if (save.friends[id]) return;
    save.friends[id] = true;
    save.rel[id] = Math.max(save.rel[id] || 0, 60);
    const c = D.CAST[id];
    U.banner('🤝 New friend!', c.n + ' · ' + (D.FRIEND_PERKS[id] || ''), 'friend');
    log('Became friends with ' + c.n, '🤝');
  }
  function giveItem(id, n) { save.bag[id] = (save.bag[id] || 0) + n; if (save.bag[id] <= 0) delete save.bag[id]; }
  function addSticker(rare) {
    const pool = STICKERS.filter(s => !s.feat && (rare ? true : (!s.rare || Math.random() < 0.15 + setBonus('luck'))));
    const s = pick(pool);
    const isNew = !(save.stickers[s.id] > 0);
    save.stickers[s.id] = (save.stickers[s.id] || 0) + 1;
    U.feed(s.e, (isNew ? 'New sticker: ' : 'Sticker: ') + s.n);
    const set = D.STICKER_SETS.find(x => x.id === s.set);
    if (isNew && setDone(set.id)) { U.banner('🎴 Set complete!', set.n + ' · ' + set.bonusText, 'level'); log('Completed sticker set ' + set.n, '🎴'); G.sfx.done(); }
    return s;
  }
  function giveSticker(id) { // a specific sticker (mission rewards)
    const s = STICKERS.find(x => x.id === id);
    if (!s) return null;
    const isNew = !(save.stickers[s.id] > 0);
    save.stickers[s.id] = (save.stickers[s.id] || 0) + 1;
    const set = D.STICKER_SETS.find(x => x.id === s.set);
    if (isNew && setDone(set.id)) { U.banner('🎴 Set complete!', set.n + ' · ' + set.bonusText, 'level'); log('Completed sticker set ' + set.n, '🎴'); G.sfx.done(); }
    return s;
  }
  function giveGear(id) {   // somebody hands you something to wear: it goes straight on, what was there goes to the wardrobe
    const it = D.ITEMS[id], was = wornIn(it.slot); save.owned[id] = true; wearShop(id);
    log('Got the ' + it.n, it.e); return () => U.banner(it.e + ' ' + it.n + '!', U.itemLine(it) + (was && was.id !== id ? ' · ' + was.n + ' went to your wardrobe' : ''), 'done');
  }
  G.giveGear = giveGear;
  G.addSticker = addSticker; G.giveSticker = giveSticker; G.addMoney = addMoney; G.addXp = addXp; G.addStat = addStat; G.addHappy = addHappy; G.addEnergy = addEnergy;
  G.addRel = addRel; G.giveItem = giveItem; G.makeFriend = makeFriend; G.has = has; G.owned = owned; G.isFriend = isFriend; G.setDone = setDone;
  G.payOf = r => { const o = D.calc.pay(r || {}, G.level()), k = G.life ? G.life.pay() : 1; if (o.money > 0 && k < 1) o.money = Math.max(5, Math.round(o.money * k / 5) * 5); return o; };   // the ONE answer to "what does this mission or job pay?": every offer shows it, applyReward pays it (D.TUNE.pay)
  function applyReward(r, title) {
    r = G.payOf(r);
    const parts = [];
    if (r.money) { addMoney(r.money); parts.push('💵 ' + fmt$(r.money)); }
    if (r.xp) parts.push('⭐ ' + addXp(r.xp, 'quest') + ' XP');
    for (const k of Object.keys(r.stats || {})) { addStat(k, r.stats[k], true); const st = D.STATS.find(s => s.id === k); parts.push(st.e + ' +' + r.stats[k] + ' ' + st.name); }
    if (r.own && D.ITEMS[r.own] && !save.owned[r.own]) {   // a present to keep; it goes into your hand when that hand is weaker
      save.owned[r.own] = true; const nw = D.ITEMS[r.own], cur = wornIn(nw.slot), cw = cur && cur.src !== 'loot' && D.ITEMS[cur.id]; parts.push(nw.e + ' ' + nw.n);
      if (!cur || (cw && cw.weapon && nw.weapon && cw.weapon.dmg < nw.weapon.dmg)) wearShop(r.own);
    }
    for (const k of Object.keys(r.items || {})) { giveItem(k, r.items[k]); if (r.items[k] > 0) parts.push(D.ITEMS[k].e + ' ' + D.ITEMS[k].n); }
    for (const k of Object.keys(r.rel || {})) { addRel(k, r.rel[k]); parts.push('❤️ ' + D.CAST[k].n); }
    if (r.happy) { addHappy(r.happy); parts.push('😊 +' + r.happy); }
    if (r.sticker) { const s = giveSticker(r.sticker); if (s) parts.push(s.e + ' ' + s.n + ' sticker'); }
    if (r.energy) addEnergy(r.energy);
    if (r.friend) makeFriend(r.friend);
    if (r.partner) { save.partner = r.partner; save.rel[r.partner] = Math.max(save.rel[r.partner] || 0, 80); log('Started dating ' + D.CAST[r.partner].n, '💘'); refreshFollowers(); }
    if (r.engaged) { save.engaged = true; log('Got engaged!', '💍'); }
    if (r.married) { save.married = true; log('Got married!', '💒'); }
    if (r.kid) rt.naming = bornKid();
    return parts;
  }
  function bornKid() {
    const used = save.kids.map(k => k.name);
    const dflt = D.KID_NAMES.find(n => !used.includes(n)) || 'Kiddo';
    const kid = { name: dflt, born: save.day, seed: Math.random() * 1e6 | 0 };
    save.kids.push(kid);
    log('Welcome, baby ' + kid.name + '!', '👶');
    return U.ask('Name your baby', dflt).then(n => { if (n && n.trim()) { kid.name = n.trim().slice(0, 20); log('The baby is named ' + kid.name, '👶'); } refreshFollowers(); dirty(); });
  }

  // ------------------------------------------------------------------ text tokens
  G.text = function (s, ctx) {
    if (!s) return '';
    const bf = save.pref === 'bf';
    const kid = save.kids[0] ? save.kids[0].name : 'the kid';
    const biz = Object.keys(save.biz)[0];
    return String(s).replace(/\{(\w+)\}/g, (m, k) => {
      switch (k) {
        case 'name': return save.name;
        case 'place': return (ctx && ctx.place) || 'the spot';
        case 'home': return save.apt.label || 'home';
        case 'street': return (W && W.streetAt(W.player.pos.x, W.player.pos.z)) || 'this street';
        case 'pt': return bf ? 'boyfriend' : 'girlfriend';
        case 'he': return bf ? 'he' : 'she';
        case 'He': return bf ? 'He' : 'She';
        case 'him': return bf ? 'him' : 'her';
        case 'his': return bf ? 'his' : 'her';
        case 'kid': return kid;
        case 'biz': return biz ? (save.biz[biz].name || BIZ[biz].n) : 'your business';
        case 'n': return ctx && ctx.n != null ? ctx.n : '';
        default: return m;
      }
    });
  };

  // ------------------------------------------------------------------ positions + places
  const GT = D.TUNE.goal;
  const xz = ll => W.toXZ(ll.lat, ll.lon);
  const ll = (x, z) => W.toLL(x, z);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const P = () => W.player.pos;
  G.xz = xz; G.ll = ll;
  function vplacePins() {
    return save.vplaces.map(v => { let p = rt.vpins.get(v.id); if (!p) { const q = xz(v); p = { id: v.id, kind: v.kind, name: v.name, x: q.x, z: q.z, pin: { x: q.x, z: q.z, yaw: 0 }, virtual: true }; rt.vpins.set(v.id, p); } return p; });
  }
  G.allPlaces = () => W.places.concat(vplacePins());
  function placesOf(kind) { return G.allPlaces().filter(p => p.kind === kind); }
  G.placesOf = placesOf;
  function usedBuildings() {
    const out = [];
    for (const id of Object.keys(save.biz)) out.push(xz(save.biz[id]));
    for (const h of homes()) if (h.tier > 0) out.push(xz(h));
    for (const v of save.vplaces) out.push(xz(v));
    for (const q of W.places) if (q.made) out.push(q);
    return out;
  }
  // A building near (x, z) facing a street, not used by anything else: {b, wall, street}
  function freeBuilding(x, z, rmin, rmax, filter) {
    const used = usedBuildings();
    const list = W.buildingsNear(x, z, rmax).filter(b => {
      const d = Math.hypot(b.cx - x, b.cz - z);
      return d >= rmin && b.area > 60 && (!filter || filter(b)) && !used.some(u => Math.hypot(u.x - b.cx, u.z - b.cz) < 25);
    }).sort((a, b) => Math.hypot(a.cx - x, a.cz - z) - Math.hypot(b.cx - x, b.cz - z));
    for (const b of list.slice(0, 30)) { const w = W.wallSpot(b); if (w) return { b, wall: w, street: w.street }; }
    return null;
  }
  function createVirtual(kind, x, z) {
    const fb = kind === 'club' && G.club && freeBuilding(x, z, 40, 600, G.club.good) || freeBuilding(x, z, 60, 450) || freeBuilding(x, z, 10, 900);
    let pin = fb ? fb.street : W.randomWalkSpot(x, z, 60, 400);
    if (!pin) pin = openSpot(x, z, 40, 400);
    const k = D.KINDS[kind] || { fake: ['The ' + kind] };
    const used = new Set(save.vplaces.map(v => v.name));
    let name = k.fake.find(n => !used.has(n)) || (k.fake[0] + ' ' + (save.vplaces.length + 1));
    const p = ll(pin.x, pin.z);
    const v = { id: 'v' + (save.vplaces.length + 1) + '-' + kind, kind, name, lat: p.lat, lon: p.lon };
    save.vplaces.push(v);
    dirty();
    return vplacePins().find(q => q.id === v.id);
  }
  G.makePlace = createVirtual;   // one more made-up place of a kind near (x, z) (cft-club.js)
  // Ground you can always walk to, about min to max metres from (x, z): a pavement, else any street, else open ground close by,
  // else the very spot. Never null (2026-12-25, toxic round 3: a goal must always have a place).
  function openSpot(x, z, min, max) {
    const s = W.randomWalkSpot(x, z, min || 0, max || 300) || W.randomWalkSpot(x, z, 0, 600) || W.nearestWalk(x, z, 600);
    if (s) return { x: s.x, z: s.z };
    for (let r = Math.min(min || 4, 40); r > 1; r *= 0.7) for (let a = 0; a < 6.28; a += 0.4) { const q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; if (W.clearAt(q.x, q.z, 0.6)) return q; }
    return { x, z };
  }
  G.openSpot = openSpot;
  // Finds a place of a kind near (x, z). opts.min/max distances, opts.random among the nearest few.
  function findPlace(kind, x, z, o) {
    o = o || {};
    const min = o.min == null ? 30 : o.min, max = o.max || 1000;
    const c = placesOf(kind).map(p => [Math.hypot(p.pin.x - x, p.pin.z - z), p]).sort((a, b) => a[0] - b[0]);
    let good = c.filter(e => e[0] >= min && e[0] <= max);
    if (!good.length) good = c.filter(e => e[0] <= 1800);
    if (o.inside) { const own = good.filter(e => o.inside(e[1].pin.x, e[1].pin.z)); if (own.length) good = own; else if (good.length && o.inside(x, z)) good = []; }   // in its own block, or a made-up one here
    const real = good.filter(e => !e[1].made);  // missions go to real places from the map whenever there is one; made-up shops fill the gaps
    if (real.length && kind !== 'club') good = real;   // the nearest club is the one with the neon you can see
    if (good.length) return (o.random ? good[Math.floor(Math.random() * Math.min(4, good.length))] : good[0])[1];
    return createVirtual(kind, x, z);
  }
  G.findPlace = findPlace;
  function tallest(x, z, r) {
    const bs = W.buildingsNear(x, z, r).sort((a, b) => b.h - a.h);
    for (const b of bs.slice(0, 8)) { const w = W.wallSpot(b); if (w) return { x: w.street.x, z: w.street.z, b, h: b.h }; }
    return null;
  }
  // The highest street within 900 m of home (real heights from the hills map). Kept in the save, per home.
  function hilltop(m) {   // m: a mission of another block looks round there instead
    const b = m && G.blocks && G.blocks.on() ? G.blocks.of(m.id) : null, over = b && b !== 'home' && G.blocks.at(b);
    const key = over ? 'hill@' + over : 'hill@' + save.apt.lat.toFixed(4) + ',' + save.apt.lon.toFixed(4);
    if (save.spots[key]) return save.spots[key];
    const h = over ? P() : homeSpot();
    W.registerAround(h.x, h.z, 900);
    let best = null, seen = 0, known = 0;
    for (const s of W.subs()) {
      if (!s.reg) continue;
      for (const sg of s.walk) {
        const x = (sg.x1 + sg.x2) / 2, z = (sg.z1 + sg.z2) / 2;
        if (Math.hypot(x - h.x, z - h.z) > 900 || W.heightAt(x, z)) continue;
        const e = W.elevAt(x, z);
        seen++;
        if (e === e) { known++; if (!best || e > best.e) best = { x, z, e }; }
      }
    }
    if (!best) return null;
    const sure = known >= seen * 0.8; // hills not loaded everywhere yet (you're far from home): don't remember this one
    const home = W.elevAt(h.x, h.z), up = home === home ? Math.round(best.e - home) : null;
    const st = W.streetAt(best.x, best.z), near = st ? null : W.nearestWalk(best.x, best.z, 250, true), nst = near && W.streetAt(near.x, near.z);
    const name = (st ? 'the top of ' + st : nst ? 'the hilltop above ' + nst : 'the highest spot around') + ' (' + Math.round(best.e) + ' m above the sea' + (up > 0 ? ', ' + up + ' m above home' : '') + ')';
    const spot = Object.assign(ll(best.x, best.z), { name, kind: 'hilltop' });
    if (sure) { save.spots[key] = spot; dirty(); }
    return spot;
  }
  G.hilltop = hilltop;
  // Target spec -> {lat, lon, name, kind}
  // Every mission lives in a block (cft-blocks.js): people stand at "park#care" there, and a place that is not looked for yet (you are
  // two blocks away) is the block itself until you are in it: kind 'block', replaced in updateMissions
  const atOf = (m, at) => (G.blocks ? G.blocks.token(m, at) : at);
  G.giverSpot = m => spotOf(m.giver, atOf(m, m.at));
  function resolveTarget(spec, m, step) { const far = G.blocks && G.blocks.far(m, spec); if (far) return far; return freeSpot(resolveTarget0(spec, m, step)); }
  // Every mission place must be somewhere you can walk to (2026-12-24, the user: "gets stuck inside the building ...
  // making it inaccessible"): a target inside a footprint moves to the nearest street, once that street is loaded.
  function freeSpot(t) {
    if (!t || !W || t.free) return t;
    const q = xz(t);
    if (W.clearAt(q.x, q.z, 0.4)) return t;
    const w = W.nearestWalk(q.x, q.z, 90) || W.nearestWalk(q.x, q.z, 250);
    if (w) Object.assign(t, ll(w.x, w.z));
    else if (dist(q, P()) < 200) { const s = openSpot(P().x, P().z, 20, 200); Object.assign(t, ll(s.x, s.z)); }   // you are there and no street is: a place near you
    return t;
  }
  G.freeSpot = freeSpot;
  // the ones already running (older saves, or buildings that loaded later)
  function freeTargets() {
    for (const id of G.openMissions()) { const m = getM(id), sp = m && save.spots[m.giver + '@' + atOf(m, m.at)]; if (sp) freeSpot(sp); }   // and the people with a mission for you
    for (const id of G.activeMissions()) { const ms = save.m[id]; if (ms.tg && ms.tg.lat != null) { const a = ms.tg.lat, b = ms.tg.lon; freeSpot(ms.tg); if (a !== ms.tg.lat || b !== ms.tg.lon) { rt.goalDirty = true; dirty(); } } }
  }
  G.freeTargets = freeTargets;
  function resolveTarget0(spec, m, step) {
    const p = P();
    const mk = (x, z, name, kind) => Object.assign(ll(x, z), { name, kind });
    if (spec === 'hilltop') { const t = hilltop(m); if (t) return Object.assign({}, t); spec = 'park'; }
    if (spec === 'giver') { const s = G.giverSpot(m); return s ? Object.assign({}, s) : mk(p.x, p.z, 'here', 'here'); }
    if (spec === 'who') { const key = save.castAt[step.who]; const s = key && save.spots[key]; return s ? Object.assign({}, s) : resolveTarget('giver', m, step); }
    if (spec === 'home') { const a = homeSpot(); return mk(a.x, a.z, save.apt.label || 'home', 'home'); }
    if (spec === 'here') return mk(p.x, p.z, W.streetAt(p.x, p.z) || 'here', 'here');
    if (spec === 'addr') {
      const far = reachOf(step), hns = W.housenumbersNear(p.x, p.z, far).filter(h => { const d = Math.hypot(h.x - p.x, h.z - p.z); return d > 80 && d <= far; });   // against the clock: only as far as you can make it
      if (hns.length) {
        const h = pick(hns), w = W.nearestWalk(h.x, h.z, 40) || h;
        const st = W.streetAt(h.x, h.z) || W.streetAt(w.x, w.z);
        return mk(w.x, w.z, h.t + (st ? ' ' + st : ''), 'addr');
      }
      const r = openSpot(p.x, p.z, Math.min(100, far * 0.6), Math.min(400, far));
      return mk(r.x, r.z, 'the blue door on ' + (W.streetAt(r.x, r.z) || 'the next street'), 'addr');
    }
    if (spec === 'tall') { const t = tallest(p.x, p.z, 700) || tallest(p.x, p.z, 1500); if (t) return mk(t.x, t.z, 'the tallest building around (' + Math.round(t.h) + ' m)', 'tall'); }
    if (spec === 'water') {
      const w = W.waterNear(p.x, p.z, 1500);
      if (w) return mk(w.x, w.z, 'the water by ' + (W.streetAt(w.x, w.z) || 'the shore'), 'water');
      const a = W.areaNear(p.x, p.z, 900, ['park', 'wood', 'grass']);
      if (a) return mk(a.x, a.z, 'the pond in the park', 'water');
      spec = 'park';
    }
    if (spec === 'spot') { const r = openSpot(p.x, p.z, 150, 350); return mk(r.x, r.z, W.streetAt(r.x, r.z) || 'the alley', 'spot'); }
    if (spec === 'park' && !placesOf('park').some(q => dist(q.pin, p) < 1200)) {
      const a = W.areaNear(p.x, p.z, 1200, ['park', 'wood', 'grass', 'playground']);
      if (a) return mk(a.x, a.z, 'the park near ' + (W.streetAt(a.x, a.z) || 'here'), 'park');
    }
    if (spec === 'landmark' && !placesOf('landmark').some(q => dist(q.pin, p) < 1500)) {
      const mu = placesOf('museum').find(q => dist(q.pin, p) < 1500);
      if (mu) return mk(mu.pin.x, mu.pin.z, mu.name, 'museum');
      const t = tallest(p.x, p.z, 900);
      if (t) return mk(t.x, t.z, 'the tallest tower around', 'tall');
    }
    if (D.KINDS[spec]) { const pl = findPlace(spec, p.x, p.z, { min: spec === 'club' ? 0 : 40, random: step && step.do === 'deliver' }); return mk(pl.pin.x, pl.pin.z, pl.name, spec); }
    const r = openSpot(p.x, p.z, 40, 200); return mk(r.x, r.z, 'somewhere', 'spot');
  }
  // how far away (as the crow flies) the next address of a timed step may be: D.TUNE.goal.pace x the seconds you have per address
  function reachOf(step) {
    if (!step || !step.time) return 450;
    const ms = step.ms, legs = Math.max(1, (step.n || (step.kinds && step.kinds.length) || 1) - (ms && +ms.p || 0)), left = ms && ms.left != null ? ms.left : step.time;
    return clamp(left / legs * GT.pace, GT.nearest, 450);
  }
  G.resolveTarget = resolveTarget;
  // Where a cast member stands for missions given at a kind of place (stable per save)
  function spotOf(who, at) {
    if (at === 'home') { const h = homeDoor(), off = 4 + (hash(who.length * 7 + who.charCodeAt(0)) - 0.5) * 3, k = Math.hypot(h.x - h.wx, h.z - h.wz) > 4 ? 0.6 : 0; return Object.assign(ll(h.wx + h.ux * off + (h.x - h.wx) * k, h.wz + h.uz * off + (h.z - h.wz) * k), {   // on the pavement of your house, a few steps ahead of you when you step out
      name: save.apt.label, kind: 'home', home: true }); }
    const key = who + '@' + at;
    if (!save.spots[key]) {
      if (!W) return null;
      const p = P(), q = G.blocks ? G.blocks.place(at) : { at, blk: null };
      if (G.blocks && G.blocks.away(q.blk)) return G.blocks.stop(q.blk);   // not looked for yet
      const pl = findPlace(q.at, p.x, p.z, { min: q.at === 'club' ? 0 : 20, max: 900, inside: G.blocks && G.blocks.on() && G.blocks.inside(q.blk) });
      const a = ll(pl.pin.x, pl.pin.z);
      save.spots[key] = freeSpot({ lat: a.lat, lon: a.lon, name: pl.name, kind: q.at });
      dirty();
    }
    return save.spots[key];
  }
  G.spotOf = spotOf;
  // ---- your homes (2026-12-30, the user: "i don't know where my home is anymore... I would like to keep every property i buy"): save.homes is
  // every place you have, save.apt the one you live in. A row = {id, tier, lat, lon, label, bh}. 'couch' = Cousin Max's, always there.
  function homes() {
    if (!Array.isArray(save.homes)) {
      const c = save.home; save.homes = [{ id: 'couch', tier: 0, lat: c.lat, lon: c.lon, label: c.short || c.label }];
      if (save.apt.tier > 0) { save.apt.id = 'h1'; save.homes.push(Object.assign({}, save.apt)); } else save.apt.id = 'couch';
      // until today a new place replaced the old one: what the diary still knows comes back as a set of keys (G.claimHome), free
      const mine = save.apt.label; save.deeds = [];
      for (const l of save.log || []) { const m = /^Moved to a (.+?) at (.+)$/.exec(l.t || ''), a = m && D.APARTMENTS.find(q => q.n === m[1]); if (a && a.tier > 0 && !(a.tier === save.apt.tier && m[2] === mine)) save.deeds.push({ tier: a.tier, label: m[2] }); }
      dirty();
    }
    return save.homes;
  }
  G.homes = homes;
  G.bestTier = () => homes().reduce((a, h) => Math.max(a, h.tier), save.apt.tier || 0);
  // Where a home is: {x, z} the street in front of it, {bx, bz} the raw address, ok = its streets are there. While the map round it is still
  // loading the answer is only for now (once a second again): the nearest street LOADED used to be remembered for good, up to 160 m
  // from the house, and the flag with the door stood there (2026-12-30: "i can't come back home").
  const homeAt = new Map();
  function spotOfHome(h) {
    const key = h.lat + ',' + h.lon; let o = homeAt.get(key);
    if (o && (o.ok || rt.t - o.t < 1 && rt.t >= o.t)) return o;
    const a = xz(h), st = W.loadStatus(a.x, a.z, 90), w = W.nearestWalk(a.x, a.z, 80, true) || W.nearestWalk(a.x, a.z, 160);
    o = { x: w ? w.x : a.x, z: w ? w.z : a.z, bx: a.x, bz: a.z, ok: !!w && st.total > 0 && st.built === st.total, t: rt.t || 0, key };
    homeAt.set(key, o); return o;
  }
  const homeSpot = () => spotOfHome(save.apt);
  G.homeSpot = homeSpot;
  // Your front door (2026-12-25): homeSpot() is the middle of the street; this is the open ground right before the wall of the
  // house. E opens Home only here. {x, z} the door, {wx, wz} the pavement where you step out, {ux, uz} the way you look then.
  function doorOf(home) {
    const h = spotOfHome(home);
    if (h.door) return h.door;
    const w = W.nearestWalk(h.bx, h.bz, 300) || { x: h.x, z: h.z, yaw: 0 }, d = Math.hypot(h.bx - h.x, h.bz - h.z);
    const reach = (ux, uz) => { for (let r = 1; r < 18; r += 0.5) if (!W.clearAt(h.x + ux * r, h.z + uz * r, 0.4)) return r - 0.5; return 99; };   // metres of open ground that way
    let ux = (h.bx - h.x) / (d || 1), uz = (h.bz - h.z) / (d || 1), r = 0;
    if (d > 1.5) { r = reach(ux, uz); if (r > 18) r = d; }   // an address out in the open: on to the wall behind it
    else { ux = Math.cos(w.yaw); uz = -Math.sin(w.yaw); const a = reach(ux, uz), b = reach(-ux, -uz); if (b < a) { ux = -ux; uz = -uz; } r = Math.min(a, b); if (r > 18) r = 5; }   // the address is on the street itself: the nearer wall
    const k = r > 2 ? (r - 0.8) / r : 1;
    h.door = { x: h.x + ux * r, z: h.z + uz * r, wx: w.x, wz: w.z, ux: -Math.sin(w.yaw), uz: -Math.cos(w.yaw), fx: h.x + ux * r * k, fz: h.z + uz * r * k, ok: h.ok };   // fx, fz: the flag, beside the door
    return h.door;
  }
  const homeDoor = () => doorOf(save.apt);
  G.doorOf = doorOf;
  G.homeDoor = homeDoor;

  // ------------------------------------------------------------------ missions
  function getM(id) { return MISSION[id] || save.dyn[id]; }
  G.getM = getM;
  G.activeMissions = () => Object.keys(save.m).filter(id => save.m[id].s === 'active' && getM(id));
  // the campaign (cft-camp.js) keeps the map tidy: 1 mission first, then 3, never more than 5 on the map (open + active)
  G.openMissions = () => { let all = Object.keys(save.m).filter(id => save.m[id].s === 'open' && getM(id)); if (G.blocks) all = G.blocks.pick(all); return G.camp ? G.camp.capOpen(all) : all; };
  // the story has started (the first mission is done), or the campaign's opening chaos is running
  G.storyOn = () => !!((save.m['c1-couch'] && save.m['c1-couch'].s === 'done') || (G.camp && G.camp.inIntro()));
  // a crazy thing from the campaign's list (D.CAMPAIGN.WILD) is switched on: every finished mission adds one
  G.allow = f => !G.camp || G.camp.allow(f);
  G.refreshAvailability = () => refreshAvailability();
  function refreshAvailability() {
    let added = 0;
    for (const m of D.MISSIONS) if (!save.m[m.id] && reqMet(save, m)) { save.m[m.id] = { s: 'open' }; added++; }
    if (added) { dirty(); rt.actorTimer = 0; }
    return added;
  }
  function accept(id) {
    const m = getM(id);
    save.m[id] = { s: 'active', st: 0, d: save.day };
    if (!save.track || !save.m[save.track] || save.m[save.track].s !== 'active') save.track = id;
    log('Started: ' + m.title, '📜');
    if (m.req && m.req.gear && G.aim && !G.aim.guns().includes(m.req.gear)) G.aim.addGun(m.req.gear, 'found');   // a lesson about shooting starts with a shooter
    beginStep(id);
    dirty();
  }
  G.accept = accept;
  G.track = id => { save.track = id; rt.pinGoal = null; if (save.marks) save.marks.nav = null; dirty(); updateBeam(); };
  // Map markers (2026-12-02, play-test 25-26): save.marks.list [{lat, lon}] (numbered 1..9 in order), save.marks.nav =
  // the one you're heading to. It outranks the tracked mission for the gold arrow; within 12 m you've arrived.
  G.markAt = (x, z) => { const m = G.marks(); m.list.push(ll(x, z)); if (m.list.length > 9) m.list.shift(); m.nav = m.list.length - 1; if (save.track) m.back = save.track; save.track = null; rt.pinGoal = null; dirty(); updateBeam(); };
  G.marks = () => save.marks || (save.marks = { list: [], nav: null });
  function navGoal() {
    const m = save.marks, mk = m && m.nav != null ? m.list[m.nav] : null;
    if (!mk) return null;
    const q = xz(mk);
    if (dist(q, P()) < 12) { const n = m.nav + 1; m.nav = null; if (!save.track && m.back && save.m[m.back] && save.m[m.back].s === 'active') save.track = m.back; m.back = null; dirty(); U.toast(mk.label ? '📍 You made it: ' + mk.label + '!' : '📍 You made it to marker ' + n + '!'); return null; }
    return { x: q.x, z: q.z, label: mk.label || 'Marker ' + (m.nav + 1), e: mk.e || '📍', mark: true };
  }
  G.abandon = id => {
    const m = getM(id);
    endStepRuntime(id);
    if (save.dyn[id]) { delete save.dyn[id]; delete save.m[id]; } else save.m[id] = { s: 'open' };
    if (save.track === id) save.track = G.activeMissions()[0] || null;
    // take back quest items
    for (const st of m.steps) if (st.item && D.ITEMS[st.item].type === 'quest') delete save.bag[st.item];
    refreshFollowers(); clearMissionPickups(id); dirty();
  };
  function curStep(id) { const ms = save.m[id], m = getM(id); return ms && m && ms.s === 'active' ? m.steps[ms.st] : null; }
  G.curStep = curStep;
  // is an active mission counting this right now? (the world then makes sure there is something to count)
  G.wants = key => G.activeMissions().some(id => { const q = curStep(id); return !!q && q.do === 'count' && q.key === key; });
  const onFootish = () => W.ride().mode !== 'drive';
  const counter = k => save.counters[k] || 0;
  function bump(k, n) { save.counters[k] = counter(k) + (n || 1); }
  G.bump = bump;
  // A trail of things to pick up (the first mission, 2026-12-25): the first one a few steps from (c.x, c.z), then one after the
  // other along the pavement, each in plain sight of the one before (no wall between them) and further from the start.
  function coinTrail(c, n, o) {   // o: other distances {first, gap} (layThings)
    const T = Object.assign({}, D.TUNE.trail, o), out = [], walls = (a, b) => { const L = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z)); let road = 0; for (let i = 1; i < L; i++) { const x = a.x + (b.x - a.x) * i / L, z = a.z + (b.z - a.z) * i / L; if (!W.clearAt(x, z, 0.3)) return -1; if (W.onStreet(x, z)) road++; } return road; };
    // the good places for the next one, best first and well apart
    const nexts = (at, dir, gap) => {
      const good = [];
      const look = (x, z) => {
        const d = Math.hypot(x - at.x, z - at.z);
        if (d < gap * 0.6 || d > gap * 1.15 || W.onStreet(x, z) || !W.clearAt(x, z, 0.8) || W.carAt(x, z, 0.8) || out.some(q => Math.hypot(q.x - x, q.z - z) < T.gap * 0.6)) return;
        const r = walls(at, { x, z }); if (r < 0) return;
        good.push({ x, z, v: Math.abs(d - gap) * 0.5 + (dir ? (1 - ((x - at.x) * dir.x + (z - at.z) * dir.z) / d) * 9 : 0) + r * 0.8 + (T.wall - wallGap(x, z)) * 7 + (W.propNear(x, z, 1.3) ? 5 : 0) + (T.mix ? Math.random() * T.mix : 0) });
      };
      for (const s of W.subsNear(at.x, at.z, gap * 1.3)) for (const g of s.walk || []) {
        const dx = g.x2 - g.x1, dz = g.z2 - g.z1, L = Math.hypot(dx, dz) || 1, off = g.w / 2 + 1.2;
        const m = ((at.x - g.x1) * dx + (at.z - g.z1) * dz) / L; if (m < -gap * 1.2 || m > L + gap * 1.2) continue;
        for (let t = Math.max(0, m - gap * 1.2); t <= Math.min(L, m + gap * 1.2); t += 2) { const x = g.x1 + dx / L * t, z = g.z1 + dz / L * t; if (g.car) for (const sd of [1, -1]) look(x - dz / L * off * sd, z + dx / L * off * sd); else for (const o of [0, 1.3, -1.3]) look(x - dz / L * o, z + dx / L * o); }
      }
      const pick4 = []; for (const q of good.sort((a, b) => a.v - b.v)) if (pick4.length < 4 && pick4.every(o => Math.hypot(o.x - q.x, o.z - q.z) > 5)) pick4.push(q);
      return pick4;
    };
    let longest = [], tries = 0;
    const walk = (at, dir) => {
      if (out.length > longest.length) longest = out.slice();
      if (out.length >= n) return true;
      for (const q of nexts(at, dir, out.length ? T.gap : T.first)) {
        if (++tries > 60) return false;
        const d = Math.hypot(q.x - at.x, q.z - at.z); out.push({ x: q.x, z: q.z });
        if (walk(q, { x: (q.x - at.x) / d, z: (q.z - at.z) / d })) return true;
        out.pop();   // a dead end: back one step and round another corner
      }
      return false;
    };
    walk({ x: c.x, z: c.z }, null);
    return longest;   // shorter than n only where nothing else is in sight: the rest is scattered around, as before
  }
  G.coinTrail = coinTrail;
  // The things of a collect step (toxic round 4, N2): all of them at once, one line along the pavement, some over a parked car, a bench
  // or on a low roof beside it. D.TUNE.things. -> [{x, z}], never empty, each at most ~110 m from the one before.
  const TH = D.TUNE.things;
  function layThings(c, n) {
    const gap = clamp(TH.span / Math.max(1, n), TH.step[0], TH.step[1]), out = n > 1 ? coinTrail(c, n, { first: Math.min(TH.start, gap), gap, mix: TH.mix }) : [], free = (x, z, d) => out.every(q => Math.hypot(q.x - x, q.z - z) > d);
    while (out.length < n) {   // no more pavement in sight: round the next corner
      const a = out[out.length - 1] || c, s = W.randomWalkSpot(a.x, a.z, gap * 0.7, gap * 1.6, (x, z) => free(x, z, gap * 0.6) && Math.hypot(x - c.x, z - c.z) < TH.span && wallGap(x, z) >= 2) || W.randomWalkSpot(a.x, a.z, 10, 110, (x, z) => free(x, z, 8) && wallGap(x, z) >= 1) || openSpot(a.x, a.z, 10, 110);
      out.push({ x: s.x, z: s.z });
    }
    const max = Math.ceil(n / 3), look = Math.min(TH.look, gap * 0.85), used = { car: 0, prop: 0, roof: 0 }, far = (i, x, z) => out.every((q, j) => j === i || Math.hypot(q.x - x, q.z - z) > 6);
    for (let i = n > 2 ? 1 : n; i < n; i++) {
      const q = out[i], r = !used.roof && lowRoof(q.x, q.z), k = !r && used.car < max && W.nearestCar(q.x, q.z, look), b = !r && !k && used.prop < max && PERCH.map(e => W.nearestKind(q.x, q.z, look, e)).find(e => e && far(i, e.x, e.z)), t = r || k || b;
      if (!t || !far(i, t.x, t.z) || Math.abs(W.surfaceAt(t.x, t.z) - W.groundAt(t.x, t.z)) > 0.6) continue;
      q.x = t.x; q.z = t.z; used[r ? 'roof' : k ? 'car' : 'prop']++;
    }
    return out;
  }
  G.layThings = layThings;
  const PERCH = ['bench', 'hydrant', 'box', 'bin', 'picnic', 'couch', 'mushroom', 'planter', 'boxplanter', 'crates', 'aframe', 'cafe', 'news'];   // what throws you up when you land on it
  // a flat roof near (x, z) that a double jump reaches from open ground beside it: a spot just inside its edge, or null
  function lowRoof(x, z) {
    for (let r = 3; r <= TH.look; r += 1.5) for (let a = 0; a < 6.28; a += 0.5) {
      const ux = Math.cos(a), uz = Math.sin(a), h = W.roofAt(x + ux * r, z + uz * r); if (h == null) continue;
      const q = { x: x + ux * (r + 1.2), z: z + uz * (r + 1.2) }, f = { x: x + ux * (r - 2.2), z: z + uz * (r - 2.2) };
      if (h - W.groundAt(f.x, f.z) > TH.roof || !W.clearAt(f.x, f.z, 0.7) || W.carAt(f.x, f.z, 0.5)) continue;
      if ([[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(o => Math.abs((W.roofAt(q.x + o[0], q.z + o[1]) || -99) - h) < 0.2)) return q;
    }
    return null;
  }
  // the nearest flat roof you can climb on to from open ground (5 to 12 m high, room to stand on): {x, z, y, fx, fz (the foot of the wall)}, or null
  function climbRoof(x, z) {
    for (const [lo, hi] of [[5, 10.5], [3.5, 14]]) for (let R = 10; R <= 90; R += 3) for (let k = 0, n = Math.ceil(R * 0.8); k < n; k++) {
      const a = k * 6.283 / n, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, h = W.roofAt(px, pz); if (h == null) continue;
      const up = h - W.groundAt(px, pz); if (up < lo || up > hi || [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(o => { const q = W.roofAt(px + o[0], pz + o[1]); return q == null || Math.abs(q - h) > 0.25; })) continue;
      for (let b = 0; b < 8; b++) { const ux = Math.cos(b * 0.785), uz = Math.sin(b * 0.785); let d = 2; while (d < 9 && W.roofAt(px + ux * d, pz + uz * d) != null && Math.abs(W.roofAt(px + ux * d, pz + uz * d) - h) < 0.3) d += 0.5; if (d >= 9) continue;
        const fx = px + ux * (d + 1.6), fz = pz + uz * (d + 1.6); if (W.clearAt(fx, fz, 1) && !W.carAt(fx, fz, 1) && W.nearestWalk(fx, fz, 14)) return { x: px, z: pz, y: h, fx, fz }; }
    }
    return null;
  }
  G.climbRoof = climbRoof;
  // how high above the ground a mission's thing hangs at (x, z): on a low roof, over a car or a bench, else 0. Asked again all the time: the car drove off = it comes down
  function perchAt(x, z) {
    const r = W.roofAt(x, z); if (r != null) { const h = r - W.surfaceAt(x, z); return h < TH.roof + 1 ? Math.max(0, h) : 0; }
    if (W.carAt(x, z, 0.2)) return TH.over;
    const e = W.propNear(x, z, 0.5); return e && PERCH.includes(e.k) ? TH.over : 0;
  }
  function spawnThing(type, x, z, id, i) {
    const k = spawnPickup(type, x, z, id, i), st = curStep(id); if (st && st.trail) { if (W.carAt(x, z, 0.2)) { k.gy += TH.over; if (k.beam) k.beam.position.y = k.gy; } return k; }   // never inside a car: on its roof
    k.lift = perchAt(x, z); k.gy += k.lift; if (k.beam) k.beam.position.y = k.gy; return k;
  }
  // done: how many you have already (a life saved before 2026-12-25 only knew the number)
  function layItems(id, done) {
    const ms = save.m[id], step = curStep(id), m = getM(id), p = P(); let c = p;
    if (step.near === 'giver') { const s = rt.actors.get(m.giver + '@' + atOf(m, m.at)) || G.giverSpot(m); if (s) c = s.obj ? { x: s.x, z: s.z } : xz(s); }
    let items = null;
    if (step.roof) { const r = climbRoof(p.x, p.z); items = [r || W.randomWalkSpot(p.x, p.z, 15, 60, (x, z) => wallGap(x, z) > 2) || openSpot(p.x, p.z, 15, 80)]; items[0].how = r ? 'top' : 'hole'; }   // no roof you could climb near here: the manhole throws you up to it
    else if (step.trail) {   // the first mission: its own five moments
      items = coinTrail(c, step.n);
      for (let i = items.length; i < step.n; i++) items.push(W.randomWalkSpot(c.x, c.z, 45, 280, (x, z) => items.every(q => Math.hypot(q.x - x, q.z - z) > 35) && wallGap(x, z) >= D.TUNE.trail.wall) ||
        W.randomWalkSpot(c.x, c.z, 20, 500, (x, z) => wallGap(x, z) > 2) || openSpot(c.x, c.z, 20, 500));
      if (G.camp && G.camp.coinMoments) G.camp.coinMoments(items);   // each coin its own little moment: q.how (cft-camp.js)
    } else if (step.far && step.n === 1) items = [W.randomWalkSpot(c.x, c.z, TH.far[0], TH.far[1], (x, z) => wallGap(x, z) >= D.TUNE.trail.wall) || openSpot(c.x, c.z, 40, TH.far[1])];
    else { items = layThings(c, step.n - (done || 0)); for (let i = 0; i < (done || 0); i++) items.push({ x: p.x, z: p.z, got: 1 }); }
    ms.items = items.map(q => { const a = ll(q.x, q.z), it = [Math.round(a.lat * 1e6) / 1e6, Math.round(a.lon * 1e6) / 1e6, q.got || 0]; if (q.how) it.push(q.how); return it; });   // [3]: the moment it waits in
    spawnMissionPickups(id);
  }
  // how far a spot is from the walls around it, in steps up to D.TUNE.trail.wall (mission things keep that far away where the street allows it)
  const wallGap = (x, z) => { const m = D.TUNE.trail.wall; for (const g of [m, m * 0.75, m * 0.5]) if (W.clearAt(x, z, g)) return g; return 0.8; };
  G.beginStep = id => beginStep(id);   // the goal sweep test
  // "Reach Style 5" with Style 20 was over before it began (2026-12-28, the user: "i just started it and it auto finished"): the goal is
  // at least one more than you have now. Happiness goes up and down by itself, so it keeps its number.
  const statGoal = step => step.stat === 'happy' ? step.n : Math.max(step.n, Math.floor(stat(step.stat)) + 1);
  function beginStep(id) {
    const ms = save.m[id], m = getM(id), step = m.steps[ms.st];
    if (!step) return completeMission(id);
    ms.p = 0; ms.tg = null; ms.items = null; ms.armed = false; ms.b = 0; ms.t0 = rt.t;
    ms.left = step.time && (step.do === 'deliver' || step.do === 'visit') ? step.time : null; ms.wait = 0;   // seconds on the clock (a race and a chase have their own)
    const p = P();
    switch (step.do) {
      case 'collect': {
        if (D.PICKUPS[step.what]) layItems(id);
        break;
      }
      case 'deliver': giveItem(step.item, step.n || 1); ms.tg = resolveTarget(step.to, m, Object.assign({ ms }, step)); ms.d0 = Math.round(dist(xz(ms.tg), P())); break;
      case 'visit': ms.p = []; if (step.time) visitPlan(step); break;
      case 'walk': ms.b = W.player.footMoved; break;
      case 'stat': ms.b = statGoal(step); break;
      case 'chat': ms.b = counter('chats'); break;
      case 'rush': ms.b = counter('rush'); break;
      case 'tag': ms.b = counter('tags'); break;
      case 'defend': ms.b = counter('defends'); ensureRival(); break;
      case 'count': ms.b = step.abs ? 0 : counter(step.key); break;
      case 'race': { const c = (save.races || {})[raceKey(id)], a = c && dist(xz(c.s), p) < 250 ? { lat: c.s.lat, lon: c.s.lon } : ll(p.x, p.z); ms.tg = Object.assign(a, { name: 'the start line', kind: 'race' }); break; }   // a race you know near here: the same course, so your best time means something
      case 'chase': ms.tg = resolveTarget(step.at === 'here' ? 'here' : step.at, m, step); break;
      case 'escort': ms.tg = resolveTarget(step.to, m, step); startEscort(id, step); break;
      case 'story': if (step.at) ms.tg = resolveTarget(step.at, m, step); if (G.story) G.story.begin(id, step, ms); break;   // cft-story.js
      case 'talk': case 'choice':
        if (step.at === 'here') ms.tg = resolveTarget('here', m, step);
        else {
          const key = step.who + '@' + atOf(m, step.at); let t = save.spots[key];
          if (!t) { t = resolveTarget(step.at, m, step); if (t.kind !== 'block') t = save.spots[key] = { lat: t.lat, lon: t.lon, name: t.name, kind: step.at }; }
          ms.tg = Object.assign({}, t);
          save.castAt[step.who] = key;
        }
        break;
      case 'buy': ms.b = counter('buy_' + step.item); break;
      case 'go': case 'photo': case 'pay': case 'dance': case 'quiz': case 'sleep': {
        const spec = step.do === 'sleep' ? 'home' : (step.to || step.at || step.of || 'giver');
        ms.tg = resolveTarget(spec, m, step);
        break;
      }
      default: break;
    }
    if (ms.tg && step.do !== 'escort') ms.tg.r = step.do === 'go' || step.do === 'deliver' ? 8 : 10;
    ms.had = met(step, ms) ? 1 : 0;   // done before it was asked
    dirty();
    updateBeam();
    // steps that happen right where you are
    if ((step.at === 'here' && ['talk', 'pay', 'dance', 'quiz'].includes(step.do))) setTimeout(() => { if (alive && save.m[id] && save.m[id].st === ms.st) triggerStep(id); }, 600);
  }
  // Several places against the clock: every kind gets a place you can reach in time, a made-up shop where the real one is too far
  function visitPlan(step) {
    const far = reachOf(step), at = { x: P().x, z: P().z }, todo = step.kinds.slice();
    while (todo.length) {
      let k = null, b = null, bd = 1e9;
      for (const q of todo) for (const pl of placesOf(q)) { const d = dist(pl.pin, at); if (d < bd) { bd = d; b = pl; k = q; } }
      if (!b || bd > far) { k = todo[0]; b = createVirtual(k, at.x, at.z); }
      todo.splice(todo.indexOf(k), 1); at.x = b.pin.x; at.z = b.pin.z;
    }
  }
  // Which steps have a place in the city: for these there is always a goal
  const PLACED = new Set(['collect', 'deliver', 'visit', 'go', 'photo', 'pay', 'dance', 'quiz', 'sleep', 'talk', 'choice', 'race', 'chase', 'escort']);
  G.needsPlace = step => !!step && (PLACED.has(step.do) || step.do === 'story' && !!step.at);
  const okLL = q => !!q && isFinite(q.lat) && isFinite(q.lon) && q.lat != null && q.lon != null;
  // Things to pick up (2026-12-25, toxic round 3: "the library lost the book"). A thing that also lies around by itself (a book, a
  // coffee) used to be left to luck: with none within 600 m there was no arrow, for minutes. Now the step always has one, and
  // things made for a mission come back when they are gone, stand in a wall or sank into a hill that loaded later.
  function keepPickups(id) {
    const ms = save.m[id], step = curStep(id), p = P(); if (!ms || rt.saying === id || !step || step.do !== 'collect' || !D.PICKUPS[step.what]) return;
    if (!ms.items) {
      if (ms.p >= step.n) return;
      layItems(id, clamp(+ms.p || 0, 0, step.n)); rt.goalDirty = true; dirty(); return;
    }
    ms.items.forEach((q, i) => {
      if (q[2] || q[3]) return;   // [3]: it waits in its own little moment (cft-camp.js looks after it)
      let k = rt.pickups.find(o => o.mission === id && o.idx === i && !o.dead); if (k && (k.pull || G.snag && G.snag.moving(k))) return;
      const a = isFinite(q[0]) && isFinite(q[1]) && q[0] != null ? xz({ lat: q[0], lon: q[1] }) : null;
      if (!a || (dist(a, p) < 150 && !W.clearAt(a.x, a.z, 0.4) && !(W.roofAt(a.x, a.z) != null && perchAt(a.x, a.z) > 0))) {
        const c = a || p, w = a && W.nearestWalk(a.x, a.z, 120), s = w && W.clearAt(w.x, w.z, 0.4) ? w : openSpot(c.x, c.z, 20, 200), l = ll(s.x, s.z);
        q[0] = Math.round(l.lat * 1e6) / 1e6; q[1] = Math.round(l.lon * 1e6) / 1e6; dirty();
        if (k) { removePickup(k); rt.pickups.splice(rt.pickups.indexOf(k), 1); k = null; }
      }
      if (!k) { const b = xz({ lat: q[0], lon: q[1] }); spawnThing(step.what, b.x, b.z, id, i); rt.goalDirty = true; }
      else if (dist(k, p) < 150) { const u = step.trail ? 0 : perchAt(k.x, k.z), g = W.surfaceAt(k.x, k.z) + u; if (Math.abs(g - k.gy) > (u !== (k.lift || 0) ? 0.2 : 1) && Math.abs(W.groundAt(k.x, k.z) + u - k.gy) > 0.2) { k.gy = g; k.lift = u; if (k.beam) k.beam.position.y = g; } }
    });
  }
  // A step that lost its goal gets its place again (the watchdog in goalTick, and the once-a-second check in updateMissions)
  function placeAgain(id) {
    const ms = save.m[id], step = curStep(id), m = getM(id); if (!step) return;
    if (step.do === 'collect') { if (ms.items && !ms.items.length) ms.items = null; keepPickups(id); }
    else if (step.do === 'visit') { if (!Array.isArray(ms.p)) ms.p = []; }
    else if (!okLL(ms.tg)) {
      let t = null; const spec = step.do === 'sleep' ? 'home' : step.to || step.at || step.of || (step.do === 'race' ? 'here' : 'giver');
      try { t = resolveTarget(spec, m, Object.assign({ ms }, step)); } catch (e) { console.warn('goal', id, e); }
      if (!okLL(t)) { const s = openSpot(P().x, P().z, 40, 200); t = Object.assign(ll(s.x, s.z), { name: 'the spot', kind: 'spot' }); }
      if (step.do === 'talk' || step.do === 'choice') { const key = step.who + '@' + atOf(m, step.at); if (step.at !== 'here' && t.kind !== 'block') { save.spots[key] = { lat: t.lat, lon: t.lon, name: t.name, kind: step.at }; save.castAt[step.who] = key; } }
      ms.tg = Object.assign({}, t); if (step.do !== 'escort') ms.tg.r = step.do === 'go' || step.do === 'deliver' ? 8 : 10;
      rt.actorTimer = 0; dirty();
    }
    rt.goalDirty = true;
  }
  G.placeAgain = placeAgain;
  function endStepRuntime(id) {
    if (G.story) G.story.endAct(id);
    if (rt.escorts[id]) { delete rt.escorts[id]; refreshFollowers(); }
    if (rt.race && rt.race.mission === id) stopRace();
    if (rt.chase && rt.chase.mission === id) stopChase();
  }
  // Is what this step asks for the case right now? (steps about what you have, are or did)
  function met(step, ms) {
    switch (step.do) {
      case 'buy': return owned(step.item) || has(step.item) || counter('buy_' + step.item) > ms.b || !!D.ITEMS[step.item].pet && save.pets.some(q => q.kind === D.ITEMS[step.item].pet);
      case 'have': return save.money >= step.money;
      case 'level': return G.level() >= step.n;
      case 'own': return ownCount(step) >= (step.n || 1);
      case 'stat': return stat(step.stat) >= (ms.b || step.n);
      case 'count': return counter(step.key) - (ms.b || 0) >= step.n;
      default: return false;
    }
  }
  // Such a step is done. It was so before anybody asked (ms.had)? Then the giver says so first (2026-12-29, the user: "the person should
  // say 'seems you already did it!' and then the mission completes. right now it jumps to mission complete too fast")
  const telling = new Set();
  async function finish(id) {
    const ms = save.m[id], m = getM(id), at = ms.st, l = ms.had && MISSION[id] && D.ALREADY[m.giver];
    if (telling.has(id)) return;
    if (l) {
      if (rt.busy || U.talking() || (G.cine && G.cine.playing)) return;   // the scene that gave you the mission ends first
      telling.add(id);
      try { await sayLines({ who: m.giver, raw: [l[Math.floor(hash(id.length * 31 + at + id.charCodeAt(id.length - 1)) * l.length)]], ctx: {}, kind: 'say', m, actor: G.actorOf(m.giver, 14) }); } finally { telling.delete(id); }
      if (!alive || save.m[id] !== ms || ms.s !== 'active' || ms.st !== at) return;
    }
    return completeStep(id);
  }
  async function completeStep(id, quiet) {
    const ms = save.m[id], m = getM(id), step = m.steps[ms.st];
    const act = G.doing ? (step.do === 'visit' ? G.doing.now && G.doing.now.promise : G.doing.done(id, step, ms)) : null;   // what you do is there to see (cft-doing.js)
    endStepRuntime(id);
    clearMissionPickups(id);
    if (step.item && step.do === 'deliver') delete save.bag[step.item];
    ms.st++;
    ms.left = null; ms.items = null; ms.p = 0;   // the next step begins after the talk: with the old things still in it, a second collect step was over before it began
    G.sfx.pick();
    let shown = null;   // it's yours before the scene (a reload can't lose it), the banner comes after
    if (step.get) { if (step.get.energy) addEnergy(step.get.energy); if (step.get.money) addMoney(step.get.money); if (step.get.gear) shown = giveGear(step.get.gear); }
    if (act) await act;
    if (step.say && !quiet) { rt.saying = id; try { await sayLines({ who: m.giver, raw: step.say, ctx: { place: ms.tg && ms.tg.name }, kind: 'say', m: MISSION[id] ? m : null }); } finally { rt.saying = null; } }
    if (shown) shown();
    if (ms.st >= m.steps.length) return completeMission(id);
    U.feed('✅', G.text(G.hintText(step.text || 'Step done'), { place: ms.tg && ms.tg.name, n: '' }));
    beginStep(id);
    if (G.jokes && !(curStep(id) || {}).roof) G.jokes.next(id, step.do);   // on the way to the next one
  }
  G.completeStep = completeStep;
  async function completeMission(id) {
    const m = getM(id), ms = save.m[id];
    ms.s = 'done'; ms.done = save.day;
    const hush = /^z-/.test(id);   // the last three are quiet ones: no confetti, no shouting (cft-life.js)
    if (!hush) G.sfx.done();
    const parts = applyReward(m.reward || {}, m.title);
    if (rt.naming) { dirty(true); await rt.naming; rt.naming = null; }   // first the name, in peace: the scene took the keys while you typed (2026-12-30)
    if (G.rpg && MISSION[id]) G.rpg.questDone(m);  // a reward to choose from three
    if (MISSION[id]) bump('missions'); else bump('jobs');
    if (G.color) G.color.mission(MISSION[id] ? id : null);   // the block's green (cft-color.js)
    if (m.rush && !m.steps.some(x => x.do === 'deliver')) bump('rush');
    log('Completed: ' + m.title, '🏆');
    if (save.track === id) save.track = G.activeMissions()[0] || null;
    updateBeam();
    if (!hush) U.confetti();
    if (m.outro && m.outro.length) await sayLines({ who: m.giver, raw: m.outro, kind: 'outro', m: MISSION[id] ? m : null, first: m.first });
    if (hush) U.feed('🌅', m.title); else U.banner('🏆 ' + m.title, parts.join(' · ') || 'Mission complete!', 'done');
    if (G.hero && !hush) G.hero.event('mission', { m });
    if (G.story) G.story.onMission(m); if (G.tale) G.tale.onMission(m);
    if (save.dyn[id]) { delete save.dyn[id]; delete save.m[id]; }
    refreshAvailability();
    dirty(true);
  }
  // Too late with an odd job (or a rush hour): it is over, for half the pay and a kind word (toxic round 3: "the two-minute
  // pizza, now in its fourth hour": it used to start again, silently, with a new address). A story mission starts its clock again.
  function lateJob(id) {
    const m = getM(id), ms = save.m[id], step = curStep(id), late = step.late || (m.rush ? ['⏱️ Rush hour is over', 'The last ones came to the door themselves. Not bad at all!'] : ['⏱️ A bit late, still kind', 'They met you half way and said thank you.']);
    endStepRuntime(id); clearMissionPickups(id);
    if (step.item) giveItem(step.item, -Math.max(0, (step.n || 1) - (+ms.p || 0)));
    const tried = !step.item || !ms.tg || ms.d0 == null || +ms.p > 0 || dist(xz(ms.tg), P()) < ms.d0 * GT.tried;   // you did set off
    const r = m.reward || {}, parts = tried ? applyReward({ money: r.money, xp: r.xp, job: r.job, share: GT.late }, m.title) : [];
    log('Late, but done: ' + m.title, '⏱️');
    delete save.dyn[id]; delete save.m[id];
    if (save.track === id) save.track = G.activeMissions()[0] || null;
    U.banner(late[0], late[1] + ' ' + (tried ? (GT.late === 0.5 ? 'Half pay: ' : 'Your pay: ') + parts.join(' · ') : 'No pay this time: it never left your street.'), 'late');
    updateBeam(); dirty(true);
  }
  // seconds left on a mission's clock, null = no clock (or a race / chase, which shows its own)
  G.stepClock = id => { const ms = save.m[id], q = curStep(id); return q && q.time && ms.left != null && !ms.wait ? Math.max(0, ms.left) : null; };
  function failStep(id, why) {
    const ms = save.m[id];
    if (!ms) return;
    G.sfx.fail();
    endStepRuntime(id);
    const step = curStep(id);
    if (step && (step.do === 'deliver' || step.do === 'visit') && save.track !== id) { if (step.do === 'deliver') giveItem(step.item, -Math.max(0, (step.n || 1) - (+ms.p || 0))); beginStep(id); ms.wait = 1; return; }   // not the one you follow: no fuss, a fresh clock that waits for you
    U.banner('⏱️ ' + (why || 'Out of time!'), step && step.do === 'race' ? 'Press ' + (U.canvas.parentElement.classList.contains('touch') ? 'the Talk button' : 'E') + ': back on the start line at once.' : step && step.do === 'chase' ? 'Go back to the marker and press E to try again.' : 'No harm done. A fresh clock starts now!', 'fail');
    if (step && step.do === 'deliver') { delete save.bag[step.item]; beginStep(id); }
    else if (step && step.do === 'visit') beginStep(id);
    else ms.armed = false;
    dirty();
  }
  G.failStep = failStep;
  // Runs the interactive part of a step (dialog, quiz, dance, payment, photo...). Returns when done.
  // Face to face before anyone speaks (2026-12-16, the user: "when getting a mission, move the main character directly in
  // front of the mission giver with a gap between them"): the moment you press E, not only when the voiced scene starts.
  function faceGiver(obj) {   // -> stop(): the talk is over (cft-cine.js Cn.frame keeps you both in the picture meanwhile)
    const no = () => {}; if (!obj || !W.stageBefore || Math.hypot(obj.position.x - P().x, obj.position.z - P().z) > 14) return no;
    if (!W.stageBefore(obj)) return no;
    W.cam.yaw = W.player.face + 0.5;   // over your shoulder
    return G.cine ? G.cine.frame(obj) : no;
  }
  async function triggerStep(id) {
    const ms = save.m[id], m = getM(id), step = curStep(id);
    if (!step || rt.busy) return;
    const place = ms.tg && ms.tg.name;
    if (step.when && !inWindow(step.when)) { U.toast(G.text('Come back between ' + fmtH(step.when[0]) + ' and ' + fmtH(step.when[1]) + '.')); return; }
    const done = ['talk', 'choice', 'quiz', 'dance', 'pay'].includes(step.do) ? faceGiver(G.actorOf(step.who || m.giver, 14)) : () => {};
    rt.busy = true;
    try {
      if (step.do === 'choice') { if (G.story) await G.story.choice(id, step, place); }
      else if (step.do === 'talk') {
        // without a question it plays like every other mission scene, voice and all (2026-12-25: these were silent)
        const ok = !step.ask && step.say ? (await sayLines({ who: step.who || m.giver, raw: step.say, ctx: { place }, kind: 'say', m: MISSION[id] ? m : null, actor: G.actorOf(step.who || m.giver, 14) }), true) : await U.dialog({ who: step.who, lines: (step.say || []).map(l => G.text(l, { place })), ask: step.ask ? {
          q: G.text(step.ask.q), opts: step.ask.opts.map(o => ({ t: G.text(o[0]), need: o[1], reply: G.text(o[2], { place }), good: o[3] })) } : null });
        if (step.ask && !ok) { addRel(step.who, -2); return; }
        if (step.who && D.CAST[step.who]) addRel(step.who, 3);
        await completeStep(id, true);
      } else if (step.do === 'photo') {
        await takePhoto(G.text(m.title) + ' · ' + (place || ''));
        bump('photos');
        if (isFriend('noor')) addMoney(25, 'from Noor');
        await completeStep(id);
      } else if (step.do === 'pay') {
        const amt = step.money;
        if (save.money < amt) { U.toast('You need ' + fmt$(amt) + '. You have ' + fmt$(save.money) + '.'); return; }
        const yes = await U.confirm(G.text(step.text, { place }), 'Pay ' + fmt$(amt));
        if (!yes) return;
        addMoney(-amt, ''); G.sfx.cash();
        await completeStep(id);
      } else if (step.do === 'dance') {
        const sc = await U.dance(step.n || 8, (step.speed || 1) * (isFriend('zoe') ? 0.85 : 1), step.title, { who: G.actorOf(step.who || m.giver, 14), lift: step.gain === 'fit' });
        if (sc >= 0.7) { addStat(step.gain || 'charm', 0.25, true); await completeStep(id); } else { U.banner('So close!', 'You hit ' + Math.round(sc * 100) + '%. You need 70%. Try again!', 'fail'); }
      } else if (step.do === 'quiz') {
        const ok = await U.quiz(step.qs, step.need || Math.ceil(step.qs.length * 0.7), D.CAST[m.giver]);
        if (ok) { addStat('smarts', 0.5, true); await completeStep(id); }
      } else if (step.do === 'sleep') {
        await sleep();
      } else if (step.do === 'race') {
        if (!rt.race) startRace(raceOf(id));
      } else if (step.do === 'chase') {
        if (!rt.chase) startChase({ mission: id, who: step.who, time: step.time, speed: step.speed, ride: step.ride });
      }
    } finally { rt.busy = false; done(); }
  }
  G.triggerStep = triggerStep;
  const fmtH = h => String(Math.floor(h) % 24).padStart(2, '0') + ':00';
  function inWindow(w) { const h = save.clock; return w[0] <= w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1]; }
  G.inWindow = inWindow;

  // Passive progress checks + arrival checks for every active mission
  function updateMissions(dt, still) {   // still: a window or a scene is open, the clocks wait
    if (G.doing && G.doing.now && G.doing.now.block) return;   // you are just handing something over
    rt.missionTimer -= dt;
    const slow = rt.missionTimer <= 0;
    if (slow) rt.missionTimer = 0.5;
    const p = P();
    for (const id of G.activeMissions()) {
      const ms = save.m[id], step = curStep(id), m = getM(id);
      if (!step) continue;
      if (step.time && ms.left != null) {
        if (ms.wait && save.track === id) ms.wait = 0;
        if (!still && !ms.wait) ms.left -= dt;
        if (ms.left <= 0) { if (m.job || m.rush) lateJob(id); else failStep(id, 'Out of time!'); continue; }
      }
      if (ms.tg && ms.tg.kind === 'block') {   // on the way to its block: once you are in it (and its streets are there) the real place
        if (slow && !G.blocks.away(G.blocks.of(id))) { const l = W.loadStatus(p.x, p.z, 200); if (l.total && l.built === l.total) { ms.tg = null; placeAgain(id); } }
        continue;
      }
      if (slow && step.do === 'collect') keepPickups(id);
      const tg = ms.tg && xz(ms.tg);
      const who = tg && targetXZ(id), near = r => tg && Math.min(dist(tg, p), dist(who, p)) < (r || ms.tg.r || 8) * (save.equip.ride && W.ride().mode === 'drive' ? 1.6 : 1);
      switch (step.do) {
        case 'go':
          if (near()) {
            if (step.when && !inWindow(step.when)) { if (!ms.whenNote) { ms.whenNote = 1; U.toast('Come back between ' + fmtH(step.when[0]) + ' and ' + fmtH(step.when[1]) + '.'); } break; }
            if (step.family && !followersOk()) { if (!ms.famNote) { ms.famNote = 1; U.toast('Bring the family! Phone → People → bring them along.'); } break; }
            completeStep(id);
          } else ms.whenNote = ms.famNote = 0;
          break;
        case 'deliver':
          if (near()) {
            ms.p++; giveItem(step.item, -1); G.sfx.coin(); U.feed(D.ITEMS[step.item].e, 'Delivered! (' + ms.p + '/' + (step.n || 1) + ')');
            if (m.rush) bump('rush');
            if (ms.p >= (step.n || 1)) completeStep(id); else { if (G.doing) G.doing.done(id, step, ms); ms.tg = resolveTarget(step.to, m, Object.assign({ ms }, step)); ms.tg.r = 8; updateBeam(); dirty(); if (G.jokes) G.jokes.fetched(id); }
          }
          break;
        case 'visit':
          if (slow) for (const k of step.kinds) {
            if (ms.p.includes(k)) continue;
            const pl = placesOf(k).find(q => dist(q.pin, p) < 10);
            if (pl) { ms.p.push(k); U.feed(D.KINDS[k].e, 'Visited ' + pl.name + ' (' + ms.p.length + '/' + step.kinds.length + ')'); G.sfx.pick(); if (G.doing) G.doing.done(id, step, ms, k); if (k === 'metro' && metroOpen(pl)) visitMetro(pl); updateBeam(); dirty(); if (G.jokes) G.jokes.fetched(id); }
          }
          if (ms.p.length >= step.kinds.length) completeStep(id);
          break;
        case 'collect':
          if (rt.saying === id) break;
          if (ms.items) { if (ms.items.every(q => q[2]) && (!step.trail || W.player.grounded)) completeStep(id); }   // the trail's last coin is up in the air: enjoy the flight first
          else if (ms.p >= step.n) completeStep(id);
          break;
        case 'buy': case 'have': case 'level': case 'own': if (slow && met(step, ms)) finish(id); break;
        case 'stat': if (slow && met(step, ms)) finish(id); break;
        case 'walk': if (slow && W.player.footMoved - ms.b >= step.m) completeStep(id); break;
        case 'chat': if (slow && counter('chats') - ms.b >= step.n) completeStep(id); break;
        case 'rush': if (slow && counter('rush') - ms.b >= step.n) completeStep(id); break;
        case 'tag': if (slow && counter('tags') - ms.b >= step.n) completeStep(id); break;
        case 'defend': if (slow && counter('defends') - ms.b >= 1) completeStep(id); break;
        case 'count': if (slow && met(step, ms)) finish(id); break;
        case 'escort': {
          const e = rt.escorts[id];
          if (!e) { if (slow) startEscort(id, step); break; }
          const ed = Math.hypot(e.obj.position.x - p.x, e.obj.position.z - p.z);
          const inCar = save.equip.ride && W.ride().mode === 'drive';
          if (near(14)) {
            if (step.when && !inWindow(step.when)) { if (!ms.whenNote) { ms.whenNote = 1; U.toast('Wait here until ' + fmtH(step.when[0]) + '... or come back later.'); } break; }
            if (ed < 10 || inCar) completeStep(id);
            else if (slow) U.prompt('Wait for ' + e.name + '!');
          } else if (ed > 22 && slow && !inCar) { if (!ms.waitNote || rt.t - ms.waitNote > 8) { ms.waitNote = rt.t; U.toast('Slow down, ' + e.name + ' can\'t keep up!'); } }
          break;
        }
        case 'story': if (G.story) G.story.step(id, step, ms, dt); break;
        default: break;
      }
    }
  }
  function followersOk() { return (!save.partner || save.settings.follow.partner) && (!save.kids.length || save.settings.follow.kids); }
  function ownCount(step) {
    switch (step.what) {
      case 'apt': return G.bestTier() >= step.n ? step.n : 0;
      case 'biz': return Object.keys(save.biz).length;
      case 'bizid': return save.biz[step.id] ? 1 : 0;
      case 'turf': return Object.values(save.turf).filter(t => t.own).length;
      case 'friends': return Object.keys(save.friends).length;
      case 'kids': return save.kids.length;
      case 'managers': return Object.values(save.biz).filter(b => b.mgr).length;
      case 'upgrades': return Object.values(save.biz).reduce((a, b) => a + (b.lvl || 1) - 1, 0);
      case 'stickers': return Object.keys(save.stickers).filter(k => save.stickers[k] > 0).length;
      case 'sets': return D.STICKER_SETS.filter(s => setDone(s.id)).length;
      default: return 0;
    }
  }
  G.ownCount = ownCount;
  // The arrow's goal: {x, z, label, e}
  // Where the target of a step really is: a person stands on a free bit of kerb near their planned place (W.standSpot), so the
  // arrow, the ring and the maps ask the person, and the plan only while nobody is there yet (2026-12-25)
  function targetXZ(id) {
    const ms = save.m[id], step = curStep(id), m = getM(id);
    if (!ms || !ms.tg || !step) return null;
    const q = xz(ms.tg), spec = step.to || step.at || step.of || 'giver';
    const key = step.do === 'talk' || step.do === 'choice' ? step.who + '@' + atOf(m, step.at) : spec === 'giver' ? m.giver + '@' + atOf(m, m.at) : spec === 'who' ? save.castAt[step.who] : null;
    const a = key && !['race', 'chase', 'escort', 'sleep'].includes(step.do) && step.at !== 'here' && rt.actors.get(key);
    return a ? { x: a.x, z: a.z, person: true } : q;
  }
  G.targetXZ = targetXZ;
  function stepGoal(id) {
    const ms = save.m[id], step = curStep(id);
    if (!step) return null;
    const p = P();
    const at = (q, label, e) => q ? Object.assign({ label, e }, q.x != null ? q : xz(q)) : null;
    const nearestPick = type => nearestOf('pk' + id, rt.pickups.filter(k => !k.dead && k.type === type && (!k.mission || k.mission === id)), self);
    switch (step.do) {
      case 'collect': {
        if (ms.items && step.trail && G.camp && G.camp.coinGoal) { const g = G.camp.coinGoal(id); if (g) return at({ x: g.x, z: g.z }, g.label, g.e); }
        if (ms.items) {
          const sg = G.snag && G.snag.goal(id); if (sg) return at(sg, D.PICKUPS[step.what].n, D.PICKUPS[step.what].e);
          const L = ms.items.filter(o => !o[2]), of = o => dist(xz({ lat: o[0], lon: o[1] }), p); let q = nearestOf('it' + id, L, o => xz({ lat: o[0], lon: o[1] }));
          if (q && of(L[0]) < of(q) * 2 + 6) q = L[0];   // along the line, so none is left behind at its start
          return at(q && xz({ lat: q[0], lon: q[1] }), D.PICKUPS[step.what].n, D.PICKUPS[step.what].e); }
        const k = nearestPick(step.what); return k ? at({ x: k.x, z: k.z }, D.PICKUPS[step.what].n, D.PICKUPS[step.what].e) : null;
      }
      case 'visit': {
        const pl = stickPlace('v' + id, step.kinds.filter(k => !ms.p.includes(k)), 1200, !!step.time);
        return pl ? { x: pl.pin.x, z: pl.pin.z, label: pl.name, e: D.KINDS[pl.kind].e } : null;
      }
      case 'buy': {
        if (owned(step.item) || has(step.item)) return null;
        const kind = Object.keys(D.KINDS).find(k => D.KINDS[k].sells.includes(step.item));
        if (!kind) return null;
        const pl = stickPlace('b' + id, [kind], 1500), f = frontOf(pl);
        return { x: f.x, z: f.z, label: pl.name, e: D.ITEMS[step.item].e };
      }
      case 'tag': case 'own': {
        if (step.do === 'tag' || step.what === 'turf') { const t = nearestTagTarget(step.do === 'tag'); if (t) return t; }
        if (step.what === 'apt' || step.what === 'bizid' || step.what === 'biz' || step.what === 'managers' || step.what === 'upgrades') return null;
        return null;
      }
      case 'defend': { const r = rivalTarget(); return r; }
      case 'rush': { const b = nearestBiz(); return b ? { x: b.x, z: b.z, label: b.name, e: BIZ[b.id].e } : null; }
      case 'sleep': { const h = homeDoor(); return { x: h.x, z: h.z, label: 'home', e: '🏠' }; }
      case 'race': if (rt.race && rt.race.mission === id) { const c = rt.race.cps[rt.race.i]; return c ? { x: c.x, z: c.z, label: 'Checkpoint ' + (rt.race.i + 1) + '/' + rt.race.cps.length, e: '🏁' } : null; } return at(ms.tg, 'Start line', '🏁');
      case 'chase': if (rt.chase && rt.chase.mission === id) return { x: rt.chase.obj.position.x, z: rt.chase.obj.position.z, label: rt.chase.name, e: '🏃' }; return at(ms.tg, ms.tg && ms.tg.name, '❗');
      case 'count': return countGoal(step);
      case 'chat': return pedGoal(q => !(q.chatted && rt.t - q.chatted < 60), 'someone to talk to', '💬');
      case 'stat': return step.stat === 'cred' ? nearestTagTarget() : { style: 1, smarts: 1, happy: 1 }[step.stat] ? shopGoal({ style: 'clothes', smarts: 'books', happy: 'park' }[step.stat]) : null;
      case 'have': case 'level': return giverGoal();   // money and levels come from missions
      case 'story': return G.story ? G.story.goal(id, step, ms) : null;
      default: return ms.tg ? at(targetXZ(id), ms.tg.name, stepIcon(step)) : null;
    }
  }
  G.stepGoal = stepGoal;
  // Where a "do this n times" step can be done next (2026-12-16, the user: "quite often the arrow doesn't show where to go
  // next like in the flirt mission or the fight a monster mission"): the nearest figment, stranger, shop, car, ramp... It
  // sticks to the one it chose until that is gone or another is much closer, so the arrow doesn't jump about.
  const G_STICK = {};
  function nearestOf(key, list, posOf) {
    const p = P();
    let b = null, bd = 1e9;
    for (const o of list || []) { const q = posOf(o), d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 1e9; if (d * (G_STICK[key] === o ? 0.6 : 1) < bd) { bd = d * (G_STICK[key] === o ? 0.6 : 1); b = o; } }
    G_STICK[key] = b;
    return b;
  }
  const self = o => o;
  // the nearest place of these kinds, and it stays that one until another is much closer; any = made-up shops count like real ones
  function stickPlace(key, kinds, max, any) {
    const p = P(), list = [], was = G_STICK[key];
    if (was && kinds.includes(was.kind) && placesOf(was.kind).includes(was)) list.push(was);
    for (const k of kinds) { let b = null; if (any) for (const q of placesOf(k)) if (!b || dist(q.pin, p) < dist(b.pin, p)) b = q; list.push(b || findPlace(k, p.x, p.z, { min: 0, max })); }
    return nearestOf(key, list, q => q.pin);
  }
  const goalAt = (q, label, e) => (q ? { x: q.x, z: q.z, label, e } : null);
  // Where you stand to walk into a shop (2026-12-25): right before the wall its sign hangs on. {x, z} the spot, wall = that wall, or
  // null for a place without one you can walk up to (a park, a metro entrance): then it's the place's pin on the pavement.
  const fronts = new Map();
  function frontOf(pl) {
    const o = fronts.get(pl.id); if (o && rt.t - o.t < 4 && rt.t >= o.t) return o;
    const w = pl.kind === 'metro' ? null : W.wallOf(pl), q = { t: rt.t, x: pl.pin.x, z: pl.pin.z, wall: null };
    if (w) {
      const x = w.x + w.nx * 1.1, z = w.z + w.nz * 1.1, L = Math.hypot(pl.pin.x - x, pl.pin.z - z); let free = W.clearAt(x, z, 0.5);
      for (let i = 1; i < L && free; i++) if (!W.clearAt(x + (pl.pin.x - x) * i / L, z + (pl.pin.z - z) * i / L, 0.3)) free = false;
      if (free) { q.x = x; q.z = z; q.wall = { x: w.x, z: w.z, nx: w.nx, nz: w.nz, ux: w.ux, uz: w.uz, hw: w.w / 2 }; }
    }
    if (!q.wall && pl.kind !== 'metro' && W.onStreet(q.x, q.z)) {   // its mark is on the road: the nearest free ground beside it
      out: for (let r = 2; r < 11; r += 1.5) for (let a = 0; a < 6.28; a += 0.52) { const x = pl.pin.x + Math.cos(a) * r, z = pl.pin.z + Math.sin(a) * r; if (!W.onStreet(x, z) && W.clearAt(x, z, 0.6)) { q.x = x; q.z = z; break out; } }
    }
    if (fronts.size > 400) fronts.clear();
    fronts.set(pl.id, q); return q;
  }
  G.frontOf = frontOf;
  // metres to a shop's front (its whole width counts), 99 = E doesn't reach it: from the road, from behind the wall
  function toFront(pl, p) {
    if (Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z) > 40) return 99;
    if (pl.kind === 'metro') return !(pl.spot || pl.noStairs) || p.y - W.standAt(p.x, p.z) > 1.2 ? 99 : 0.7 + 0.8 * Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z);   // at the top of its stairs, never from a roof
    const f = frontOf(pl), w = f.wall, pin = Math.hypot(pl.pin.x - p.x, pl.pin.z - p.z);
    if (W.onStreet(p.x, p.z) && !W.onStreet(f.x, f.z)) return 99;
    if (!w) return 0.7 + 0.8 * Math.hypot(f.x - p.x, f.z - p.z);
    const a = (p.x - w.x) * w.ux + (p.z - w.z) * w.uz, b = (p.x - w.x) * w.nx + (p.z - w.z) * w.nz;
    return Math.min(b < -0.3 ? 99 : Math.hypot(Math.max(0, Math.abs(a) - w.hw), b) + Math.min(w.hw, Math.abs(a)) * 0.1, pin < 1.5 && !W.onStreet(p.x, p.z) ? pin + 1.4 : 99);   // or right on its mark on the map
  }
  function shopGoal(kind) { const pl = stickPlace('s' + kind, [kind], 1500), f = pl && frontOf(pl); return pl ? { x: f.x, z: f.z, label: pl.name || D.KINDS[kind].n, e: D.KINDS[kind].e } : null; }
  function pedGoal(ok, label, e) { const b = nearestOf('ped', W.peds().filter(q => q.obj.visible !== false && ok(q)), q => q.obj.position); return b ? goalAt(b.obj.position, label, e) : null; }
  const giverGoal = () => nearGiver();
  function carGoal() { const p = P(), c = W.nearestCar && W.nearestCar(p.x, p.z, 260); return goalAt(c, 'a parked car', '🚗'); }
  // a made-up shop you can prank now: not one that has banned you, not an occupied one
  const prankable = pl => !!(G.fun && G.fun.canPrank(pl) && !G.fun.shopGate(pl) && !(G.hero && G.hero.placeGate(pl)));
  G.prankable = prankable;
  function countGoal(step) {
    const F = G.fun, k = step.key, p = P(), driving = W.ride().mode === 'drive';
    if (!F) return null;
    const foe = ok => { const b = nearestOf('foe', F.monsters.filter(m => !m.dead && ok(m)), self); return b ? goalAt(b, b.def.n, b.def.e) : null; };
    const anyFoe = () => foe(m => !m.guard) || foe(m => Math.hypot(m.x - p.x, m.z - p.z) < 900);
    const outposts = kind => { const pl = G.hero && nearestOf('out', G.hero.occupied(kind), q => q.pin); return pl ? goalAt(pl.pin, pl.name, '😈') : null; };
    const ramp = mega => { if (!driving) return carGoal(); const c = G.stunt && nearestOf('ramp', G.stunt.courses.filter(q => !q.out && (!mega || q.kind === 'mega')), self); return c ? goalAt(c, 'a ramp', c.K.e) : null; };
    switch (k) {
      case 'films': case 'samfilm': case 'filmdates': return G.cinema ? G.cinema.goal() : shopGoal('cinema');
      case 'clubsongs': case 'danceoffs': return G.club ? G.club.goal() : shopGoal('club');
      case 'bonks': case 'dodges': case 'perfectdodges': case 'opened': case 'maincharacter': return anyFoe();
      case 'sat_with': return G.life ? G.life.goal() : null;
      case 'bonk_gull': return foe(m => m.kind === 'gull');
      case 'boss': return foe(m => m.def.boss);
      case 'shots': return Object.keys(save.owned).some(i => save.owned[i] && D.ITEMS[i] && D.ITEMS[i].weapon && /^(proj|shot)$/.test(D.ITEMS[i].weapon.ranged || '')) ? anyFoe() : shopGoal('toys');
      case 'weapons': return shopGoal('bakery');
      case 'flirts': case 'sweet': return pedGoal(q => !q.flirted && !F.noFlirt(q), 'a stranger', '😘');
      case 'helped': case 'crowned': return goalAt(nearestOf('folk', F.folk.filter(a => !a.up), self), 'someone on the street', '🧡');
      case 'escapes': { // while the owner is after you there is nowhere to go but away
        if (F.chasers.length) return null;
        const pl = nearestOf('prank', W.places.filter(q => q.virtual && Math.hypot(q.pin.x - p.x, q.pin.z - p.z) < 900 && prankable(q)), q => q.pin);
        return pl ? goalAt(frontOf(pl), pl.name, '🤡') : null;
      }
      case 'slides': return goalAt(nearestOf('peel', F.peels, self), 'a banana peel', '🍌');
      case 'bounces': return goalAt(nearestOf('pad', F.pads, self), 'a trampoline', '🤸') || carGoal();
      case 'borrowed': return driving ? null : carGoal();
      case 'carsmash': if (!driving) return carGoal(); // falls through
      case 'scrap':
      case 'smash': return goalAt(W.nearestSmash && W.nearestSmash(p.x, p.z, 120), 'something to smash', '💥');
      case 'liberated': return outposts(null);
      case 'lib_hearton': return outposts('hearton');
      case 'lib_grocery': return outposts('grocery');
      case 'ufos': return F.event && F.event.id === 'ufo' && F.event.x != null ? goalAt(F.event, 'the UFO', '🛸') : null;
      case 'fires_out': return G.camp ? goalAt(nearestOf('fire', G.camp.fires, self), 'a fire', '🔥') : null;
      case 'megas': return G.camp ? goalAt(nearestOf('mega', G.camp.megas.filter(m => !m.dead), self), 'a MEGA figment', '🦖') : null;
      case 'secrets': { const got = (save.camp && save.camp.secrets) || {}; return G.camp ? goalAt(nearestOf('secret', (G.camp.spots || []).filter(q => !got[q.id]), self), 'a secret', '✨') : null; }
      case 'magnetpicks': return G.magnet() ? goalAt(nearestOf('pick', rt.pickups.filter(q => !q.dead && !q.mission), self), 'something to pull in', '🧲') : null;
      case 'views': return G.wild && G.wild.unseen ? goalAt(nearestOf('view', G.wild.unseen(), self), 'a rooftop antenna', '📡') : null;
      case 'dex': return G.chaos ? goalAt(nearestOf('dex', G.chaos.unsnapped(), self), 'a creature to photograph', '📸') : null;
      case 'hoops': return G.chaos ? goalAt(nearestOf('hoop', G.chaos.hoops, self), 'a sky hoop', '⭕') : null;
      case 'airtime': return G.chaos && G.chaos.summary().fly ? null : shopGoal('hardware');
      case 'stunts': case 'firerings': case 'flips': return ramp(false);
      case 'megarings': return ramp(true);
      case 'chunkkicks': case 'houses_down': { const b = W.standingNear(p.x, p.z, 60)[0], w = b && G.wreck && G.wreck.wallPoint(b, p.x, p.z); return w ? goalAt({ x: w.x, z: w.z }, 'a wall to knock on', '🧱') : null; }
      default: return null;
    }
  }
  function stepIcon(step) {
    return { go: '📍', deliver: D.ITEMS[step.item] ? D.ITEMS[step.item].e : '📦', talk: '💬', choice: '💬', photo: '📸', pay: '💳', dance: '💃', quiz: '❓', escort: '🚶', sleep: '😴' }[step.do] || '⭐';
  }
  G.stepIcon = stepIcon;
  // A nice description of a step for the HUD
  // Only the hint for what you play on: a "(phone: ...)" tail is for fingers, the part with the keys for a keyboard. The
  // written lines stay as they are (their voice files are named after them); this is only what is shown (2026-12-25).
  const KEYS = /\b(W|A|S|D|E|F|G|Q|R|C|T|V|Shift|Space|Tab|mouse|click|press|\(\d\))\b/;
  G.hintText = function (t) {
    const two = /^(.*?\()([^();]*); phone: ([^)]*)(\).*)$/.exec(t);   // "do it (keys; phone: fingers)": one of the two
    if (two) return two[1] + (U.canvas.parentElement.classList.contains('touch') ? two[3] : two[2]) + two[4];
    const m = /^(.*?)\s*\(phone: ([^)]*)\)(.*)$/.exec(t), th = U.canvas.parentElement.classList.contains('touch');
    if (!m) return th ? t.replace(/ \((?:hold|press|tap) [A-Z](?: or [A-Z])*\)/g, '').replace('C (🔨 on a phone), look, click', '🔨, look, tap') : t.replace(/ \(🔨 on a phone\)/, '');
    if (!th) return m[1] + m[3];
    const i = m[1].indexOf(': '), a = m[1].slice(0, i), b = m[1].slice(i + 2);   // "Low roll: keys (phone: fingers)" or "keys: shoot 4 times (phone: fingers)"
    const what = i < 0 ? '' : KEYS.test(a) ? b.charAt(0).toUpperCase() + b.slice(1) : a;
    return (what ? what + ': ' : '') + m[2] + m[3];
  };
  G.stepText = function (id) { const p = G.stepParts(id); return p[0] + (p[1] ? ' · ' + p[1] : ''); };
  // the same in two parts for the goal card: what to do, and how far you are ("0/3")
  G.stepParts = function (id) {
    const ms = save.m[id], step = curStep(id);
    if (!step) return ['', ''];
    let n = '', c = '';
    if (step.do === 'deliver') n = (step.n || 1) - ms.p;
    if (step.do === 'story' && G.story) n = G.story.left(id, step, ms);
    let t = G.text(G.hintText(step.text || step.do), { place: ms.tg && ms.tg.name, n });
    if (step.trail && ms.items && G.camp && G.camp.coinGoal) { const g = G.camp.coinGoal(id); if (g) t = g.e + ' ' + g.label; }   // what to do for this very coin
    if (step.do === 'collect') c = ms.items ? ms.items.filter(q => q[2]).length + '/' + step.n : Math.min(ms.p, step.n) + '/' + step.n;
    if (step.do === 'visit') c = ms.p.length + '/' + step.kinds.length;
    if (step.do === 'walk') c = Math.min(step.m, Math.round(W.player.footMoved - ms.b)) + '/' + step.m + ' m';
    if (step.do === 'chat') c = Math.min(step.n, counter('chats') - ms.b) + '/' + step.n;
    if (step.do === 'rush') c = Math.min(step.n, counter('rush') - ms.b) + '/' + step.n;
    if (step.do === 'count' && step.n > 1) c = Math.max(0, Math.min(step.n, counter(step.key) - (ms.b || 0))) + '/' + step.n;
    if (step.do === 'have') c = fmt$(Math.min(save.money, step.money)) + '/' + fmt$(step.money);
    if (step.do === 'stat') { c = Math.floor(stat(step.stat)) + '/' + (ms.b || step.n); if (ms.b > step.n) t = t.replace(String(step.n), ms.b); }
    if (step.do === 'level') c = G.level() + '/' + step.n;
    if (step.do === 'own' && step.n > 1) c = Math.min(ownCount(step), step.n) + '/' + step.n;
    if (step.when) t += ' · ' + fmtH(step.when[0]) + '–' + fmtH(step.when[1]);
    return [t, c];
  };

  // ------------------------------------------------------------------ escorts + followers
  // Which Actor Troop character plays a mission giver (D.CAST_MODELS[..].giver; 2026-11-24). Nobody plays the giver
  // whose character you chose to be (they keep their built look), and Sam as a boyfriend keeps his own look.
  function castModelFor(id) {
    const M = D.CAST_MODELS || {};
    if (id === 'sam' && save.pref === 'bf') return null;
    for (const k in M) if (M[k].giver === id) return save.look && save.look.model === k ? null : k;
    return null;
  }
  G.castModelFor = castModelFor;
  const dressed = (look, id) => W.tailor ? W.tailor.style(look, id) : look;   // their own clothes (cft-cast-outfits.js)
  function castLook(id) {
    const c = D.CAST[id];
    if (!c) return W.randomLook(id.length * 977);
    if (id === 'sam' && save.pref === 'bf' && c.lookB) { const l = Object.assign(W.randomLook(5), c.lookB); W.crowdFor(l, null, { match: true, own: D.OWN_LOOK['sam:bf'] }); return dressed(l, id); }
    const look = Object.assign(W.randomLook(id.length * 131 + id.charCodeAt(0)), c.look || {}), mid = castModelFor(id);
    const own = D.OWN_LOOK[id];
    if (mid) { look.model = mid; look.h = 1; if (own && W.modelsOn()) W.ownHair(look, own); }   // the model has its own height
    else if (!c.kid) W.crowdFor(look, c.elder ? 'elder' : null, { match: true, own });   // no Actor Troop model: the closest townsperson
    return dressed(look, id);
  }
  G.castLook = castLook;
  G.bossObj = crew => { const id = 'crew:' + crew.id, l = Object.assign(W.randomLook(crew.id.length * 99), crew.look); W.crowdFor(l, null, { match: true, own: D.OWN_LOOK[id] }); return W.person(dressed(l, id)); };   // a crew's boss, in the clothes of the crew
  // after you change who you are: the givers are made again (one of them may get a model back, or lose it)
  G.refreshCast = () => { faces.clear(); for (const a of rt.actors.values()) W.scene.remove(a.obj); rt.actors.clear(); rt.actorTimer = 0; refreshFollowers(); };
  // Faces (2026-12-25, "Cousin Max has two heads"): a head shot of the very figure that stands in the street, one per person,
  // taken once (W.headShot) and kept. The emoji only holds the place until then. Key = a D.CAST id, 'me' for you, or the name of
  // a crew boss, a sweetheart or somebody of the street folk. G.face(key, emoji) -> HTML that fills itself in.
  // People within D.TUNE.faces.near metres get theirs before you talk to them; a list that shows somebody who isn't on the
  // street asks for one, and that figure is made for the picture only.
  const faces = new Map(), faceWant = new Set(); let faceT = 2, faceBusy = false;   // faces: key -> {url, cv, n}, or {no: tries}
  const esc1 = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const faceKey = k => { if (k !== 'me') return k; const l = playerLook(); return 'me|' + ['skin', 'hair', 'shirt', 'style', 'wild', 'glasses', 'beard', 'model', 'hat', 'crown', 'beanie', 'phones', 'dye', 'dyeM'].map(q => l[q]).join(); };
  G.faceOf = k => { const f = faces.get(faceKey(k)); return f && f.url ? f : null; };
  G.face = (k, e) => {
    if (!k || (D.CAST[k] && D.CAST[k].animal)) return esc1(e);
    const f = G.faceOf(k); if (f) return '<img class="cft-fimg" alt="" src="' + f.url + '">';
    faceWant.add(k);
    return '<bdi data-face="' + esc1(k) + '">' + esc1(e) + '</bdi>';
  };
  // everybody on the street who has a name: [key, figure, name label, its words without the emoji]
  function facePeople() {
    const out = [], F = G.fun, b = W.myBody && W.myBody();
    for (const a of rt.actors.values()) { const c = D.CAST[a.who]; if (a.who === 'boss') out.push([crewAt(a.turf).boss, a.obj, a.nm, crewAt(a.turf).boss]); else if (c && !c.animal) out.push([a.who, a.obj, a.nm, c.n]); }
    if (rt.chase && rt.chase.crew) out.push([rt.chase.name, rt.chase.obj, rt.chase.tag, rt.chase.name]);
    if (F && F.sweet) for (const a of F.sweet.values()) out.push([a.c.name, a.obj, a.tag, a.c.name, '💕 ']);
    if (F && F.folk) for (const a of F.folk) out.push([a.d.n, a.fig, a.tag, a.d.n]);
    if (b) out.push(['me', b]);
    return out.filter(q => q[1] && q[1].userData.kind === 'person');
  }
  function tagFace(q) { const f = G.faceOf(q[0]), l = q[2]; if (!f || !l || l.userData.face === f.url) return; l.userData.face = f.url; W.relabel(l, (q[4] || '') + q[3], { size: 34, height: 0.5, bg: 'rgba(255,255,255,.92)', fg: '#1f1a3d', border: '#1f1a3d', face: f.cv, faceKey: q[0] }); }
  function updateFaces(dt) {
    faceT -= dt; if (faceT > 0 || faceBusy || !W.headShot) return;
    const T = D.TUNE.faces, p = P(), F = G.fun;
    faceT = T.every;
    if (F && F.monsters && F.monsters.some(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < T.calm)) return;   // never in a fight
    const all = facePeople();
    for (const q of all) tagFace(q);
    const left = q => { const f = faces.get(faceKey(q)); return !f || (f.no && f.no < 6); };
    let hit = null, made = null, bd = T.near;
    for (const q of all) { if (!left(q[0])) continue; const u = q[1].userData; if (u.model && !faceWant.has(q[0])) { u.seenFor = (u.seenFor || 0) + 1; if (u.seenFor < 5) continue; }   // let the street draw them first: their shaders and textures are ready then
      const w = q[1].getWorldPosition(new W.THREE.Vector3()), d = faceWant.has(q[0]) ? -1 : Math.hypot(w.x - p.x, w.z - p.z); if (d < bd && (q[0] !== 'me' || faceWant.has('me'))) { bd = d; hit = q; } }
    if (!hit) for (const k of faceWant) { const c = D.CAST[k]; if (!c || c.animal || (G.story && G.story.castObj(k)) || !left(k)) { if (!all.some(q => q[0] === k)) faceWant.delete(k); continue; } made = W.person(castLook(k)); hit = [k, made]; break; }
    if (!hit) return;
    faceBusy = true;
    const key = faceKey(hit[0]);
    const shoot = async () => {
      if (made) { made.position.set(p.x, -60, p.z); made.visible = true; W.scene.add(made); W.animate(made, 0, 0.016); for (let i = 0; i < 60 && made.userData.modelId && !made.userData.model; i++) await new Promise(res => setTimeout(res, 150)); await W.preUpload(made); }
      else await W.preUpload(hit[1]);
      return W.headShot(hit[1]);
    };
    shoot().then(cv => {
      if (made) W.scene.remove(made);
      faceBusy = false;
      if (!cv) { const f = faces.get(key) || { no: 0 }; f.no++; faces.set(key, f); return; }
      const f = { cv, url: cv.toDataURL('image/png') }; faces.set(key, f); faceWant.delete(hit[0]);
      for (const el of root.querySelectorAll('[data-face]')) if (el.dataset.face === hit[0]) el.outerHTML = '<img class="cft-fimg" alt="" src="' + f.url + '">';
      if (!made) tagFace(hit);
    }, () => { faceBusy = false; if (made) W.scene.remove(made); });
  }
  G.facesTest = { faces, updateFaces, facePeople };   // tests
  function makeCastObj(id) {
    const c = D.CAST[id], own = G.story && G.story.castObj(id);
    if (own) return own;   // you (better lit), a snail, a goose
    if (c && c.animal) return W.animal(c.animal, c.color);
    if (id === 'kid' || (id && id.startsWith('kid:'))) {
      const k = save.kids[id === 'kid' ? 0 : +id.split(':')[1]] || { seed: 1, name: 'Kid' };
      return W.realPerson(Object.assign(W.randomLook(k.seed), { h: id === 'kid' && save.m['c8-school'] ? 0.68 : 0.5, hat: null, bag: null }), 'kid');
    }
    const o = W.person(castLook(id)); if (c && c.big) o.scale.multiplyScalar(c.big); return o;   // Tiny is not (cft-club.js)
  }
  G.makeCastObj = makeCastObj;
  function startEscort(id, step) {
    const who = step.who === 'kid' ? 'kid' : step.who;
    const existing = rt.followers.find(f => f.who === who);
    const obj = existing ? existing.obj : makeCastObj(who);
    obj.userData.maxSpeed = step.speed || null;
    const name = who === 'kid' ? (save.kids[0] ? save.kids[0].name : 'the kid') : D.CAST[who].n;
    rt.escorts[id] = { who, obj, name };
    refreshFollowers();
  }
  // Rebuilds who walks behind you: escorts first, then partner, kids, pets, one friend. A baby is only there while its stroller is (cft-doing.js pramTick):
  // its figure is never shown, but it is somebody who can scream (cft-family.js)
  G.isBaby = i => D.calc.baby(save, i);
  function refreshFollowers() {
    if (!W) return;
    const list = [], seen = new Set();
    const keep = new Map(rt.followers.map(f => [f.who, f.obj]));
    const add = (who, mk) => { if (seen.has(who) || list.length >= 6) return; seen.add(who); list.push({ who, obj: keep.get(who) || mk() }); };
    for (const id of Object.keys(rt.escorts)) { const e = rt.escorts[id]; add(e.who, () => e.obj); }
    const f = save.settings.follow;
    if (save.partner && f.partner) add(save.partner, () => makeCastObj(save.partner));
    if (f.kids) save.kids.forEach((k, i) => (!G.isBaby(i) || (G.doing && G.doing.babyOut())) && add(i === 0 ? 'kid' : 'kid:' + i, () => makeCastObj(i === 0 ? 'kid' : 'kid:' + i)));
    if (f.pets) save.pets.forEach((p, i) => add('pet:' + i, () => W.animal(p.kind, p.kind === 'dog' ? 0xf0e6d6 : 0xff9a3d)));
    if (f.friend && save.friends[f.friend]) add(f.friend, () => makeCastObj(f.friend));
    for (const e of list) { const i = e.who === 'kid' ? 0 : /^kid:/.test(e.who) ? +e.who.slice(4) : -1; if (i >= 0) e.obj.userData.tucked = G.isBaby(i) && !rt.escorts[e.who]; }
    for (const e of list) if (!Object.values(rt.escorts).some(x => x.who === e.who)) e.obj.userData.maxSpeed = null;
    rt.followers = list;
    W.setFollowers(list.map(e => e.obj));
    rt.actorTimer = 0;
  }
  G.refreshFollowers = refreshFollowers;

  // ------------------------------------------------------------------ race + chase
  function raceAlong(o, step, car) {
    if (!W.wayStep) return []; W.wayStep(12); const net = W.wayNet();   // you have only just arrived: the nearest streets first, once
    const see = (x, z, a, b) => { const L = Math.hypot(a - x, b - z) || 1, nx = -(b - z) / L * 1.3, nz = (a - x) / L * 1.3; return !W.houseBetween(x, z, a, b) && !W.houseBetween(x + nx, z + nz, a + nx, b + nz) && !W.houseBetween(x - nx, z - nz, a - nx, b - nz); };
    const L = net.course(o.x, o.z, { n: o.n, min: step[0], max: step[1], car, see, ok: (x, z) => W.clearAt(x, z, 1.6), score: o.hill ? (x, z) => W.groundAt(x, z) : null }), out = [];
    L.forEach((c, i) => {   // on foot they stand on the pavement
      const q = { x: c.x, z: c.z, g: c.g }, a = out[i - 1] || o, b = L[i + 1], r = c.s.w / 2 + 1.4;
      if (!car && c.s.street) for (const sd of [1, -1]) { const x = c.x - c.s.uz * r * sd, z = c.z + c.s.ux * r * sd; if (W.clearAt(x, z, 1.2) && !W.onStreet(x, z) && see(a.x, a.z, x, z) && (!b || see(x, z, b.x, b.z))) { q.x = x; q.z = z; break; } }
      out.push(q);
    });
    return out;
  }
  // Races (toxic round 4, N12): the course is laid when you come to the start line, so its three times can be read before the start.
  // save.races[key] = {s, c (the course), m (best medal, 1 bronze .. 3 gold), t (best time)}: the same race near here is the same course.
  const RC = D.TUNE.race, MEDAL = [null, ['🥉', 'Bronze'], ['🥈', 'Silver'], ['🥇', 'Gold']];
  const raceKey = id => { const m = getM(id); return m && m.job ? 'job-' + m.title : id; };
  const raceOf = id => { const q = curStep(id), a = xz(save.m[id].tg); return { mission: id, key: raceKey(id), n: q.n, time: q.time, ride: q.ride, hill: q.hill, x: a.x, z: a.z }; };
  const wrongRide = (need, mode) => need === 'foot' && mode !== 'foot' ? 'This race is on foot. Press V to get off.' : need === 'drive' && mode !== 'drive' ? 'You need a scooter or a car for this race. Press V to ride.' : need === 'ride' && mode !== 'ride' ? 'Boards, kick scooters and bikes only! Press V to change ride.' : null;
  // the course from (o.x, o.z): {cps, len, s: the start line}; nothing laid = no cps
  function planRace(o) {
    const cps = [], R = save.races || (save.races = {}), old = R[o.key], drive = o.ride === 'drive' || (o.ride !== 'foot' && o.ride !== 'ride' && W.ride().mode === 'drive'), step = o.ride === 'drive' ? [90, 170] : [50, 110];
    if (old && old.c.length === o.n && dist(xz(old.s), o) < 8) cps.push(...old.c.map(c => Object.assign(xz(c), { g: c.g })));
    else {
      // along the streets, each checkpoint in plain sight of the one before (toxic round 3, M3); the old throw of the dice only
      // while the streets aren't known yet
      const laid = raceAlong(o, step, drive); let px = o.x, pz = o.z;
      if (laid.length > 1) cps.push(...laid);
      else for (let i = 0; i < o.n; i++) {
        const ok = (x, z, sg) => (o.ride !== 'drive' || sg.car) && cps.every(c => Math.hypot(c.x - x, c.z - z) > 45) && Math.hypot(o.x - x, o.z - z) > 30 * Math.min(i, 2);
        let s = null;
        if (o.hill) { // uphill race: of a dozen candidates, the highest one
          for (let k = 0; k < 12; k++) { const c = W.randomWalkSpot(px, pz, step[0], step[1], ok); if (c && (!s || W.groundAt(c.x, c.z) > W.groundAt(s.x, s.z))) s = c; }
        } else s = W.randomWalkSpot(px, pz, step[0], step[1], ok);
        if (!s) break;
        cps.push({ x: s.x, z: s.z, g: Math.hypot(s.x - px, s.z - pz) * 1.2 });
        px = s.x; pz = s.z;
      }
      if (cps.length && o.key) R[o.key] = { s: ll(o.x, o.z), c: cps.map(c => Object.assign(ll(c.x, c.z), { g: Math.round(c.g) })), m: 0, t: 0 };
    }
    return { cps, len: cps.reduce((n, c) => n + c.g, 0), s: { x: o.x, z: o.z } };
  }
  // the medal times in seconds, [0, bronze, silver, gold], for what you ride (a vehicle at its own full speed; what you wear and learnt makes you faster than that)
  function raceMedals(o, plan, run, mode) {
    const g = Math.round(plan.len / (run * RC.pace[mode]) + plan.cps.length * RC.turn);
    return [0, Math.max(o.time || 0, Math.ceil(g * RC.bronze)), Math.ceil(g * RC.silver), g];
  }
  const rideRun = () => (W.ride().mode === 'foot' ? D.WALK.run : W.ride().run || 15);
  const medalLine = t => [3, 2, 1].map(i => MEDAL[i][0] + ' ' + U.fmtRace(t[i])).join('  ');
  // on the start button: the times to beat, and your best one
  function raceTimes(id) {
    const o = raceOf(id), at = o.key + Math.round(o.x) + ',' + Math.round(o.z), c = rt.course && rt.course.at === at ? rt.course : null;
    if (!c && !(rt.t < (rt.courseT || 0))) { rt.courseT = rt.t + 3; const p = planRace(o); if (p.cps.length) { p.at = at; rt.course = p; } }   // laid once; the streets aren't there yet: again in 3 s
    const p = rt.course && rt.course.at === at ? rt.course : null; if (!p || wrongRide(o.ride, W.ride().mode)) return '';
    const b = (save.races[o.key] || {}).t;
    return ' · ' + medalLine(raceMedals(o, p, rideRun(), W.ride().mode)) + (b ? ' · your best ' + U.fmtRace(b, 1) : '');
  }
  function startRace(o) {
    stopRace(); rt.again = null;
    const no = wrongRide(o.ride, W.ride().mode); if (no) { U.toast(no); if (o.plan) rt.again = o.back; return; }
    const at = o.key + Math.round(o.x) + ',' + Math.round(o.z), plan = o.plan || (rt.course && rt.course.at === at ? rt.course : planRace(o)), cps = plan.cps;
    if (!cps.length) { U.toast('No room for a race here. Try a different spot.'); return; }
    const THREE = W.THREE;
    const meshes = cps.map((c, i) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.22, 8, 28), new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffc21f : 0x6b4eff, transparent: true, opacity: 0.9 }));
      ring.position.y = 2.8; g.add(ring);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 60, 8, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: 0x6b4eff, transparent: true, opacity: 0.25, depthWrite: false }));
      g.add(beam);
      const num = W.label(String(i + 1), { bg: '#6b4eff', size: 48, height: 1.1 }); num.position.y = 5.8; g.add(num);
      g.position.set(c.x, W.standAt(c.x, c.z), c.z);
      W.scene.add(g);
      return g;
    });
    { const c = cps[0], q = P(), y = Math.atan2(-(c.x - q.x), -(c.z - q.z)); W.cam.yaw = W.player.face = W.player.heading = y; W.player.moveYaw = null; }   // looking at the first checkpoint
    const n = o.quick ? 1 : 3, p = P(), run = rideRun(), mode = W.ride().mode, rec = (save.races || {})[o.key];
    rt.race = { mission: o.mission, o, plan, cps, meshes, i: 0, t0: rt.t + n, onWin: o.onWin, onFail: o.onFail, ride: o.ride, sx: p.x, sz: p.z,
      run, mode, medals: raceMedals(o, plan, run, mode), best: (rec && rec.t) || 0, hill: !!o.hill, e0: W.elevAt(o.x, o.z) };
    rt.race.time = rt.race.medals[1];
    const own = rt.race; U.countdown(() => { if (rt.race === own) own.t0 = rt.t; }, n);
    updateBeam();
  }
  // "try again" (one key): back on the start line, looking down the course, a short countdown
  function raceAgain() {
    const a = rt.again; if (!a) return;
    const s = a.plan.s, c = a.plan.cps[0], o = Object.assign({}, a.o, { plan: a.plan, quick: true, back: a });
    if (!wrongRide(o.ride, W.ride().mode)) W.teleport(s.x, s.z, Math.atan2(-(c.x - s.x), -(c.z - s.z)));
    startRace(o);
  }
  function stopRace() {
    if (!rt.race) return;
    for (const m of rt.race.meshes) W.scene.remove(m);
    rt.race = null; U.timer(null); U.raceClock(null); updateBeam();
  }
  function updateRace(dt) {
    if (rt.again) rt.again.left -= dt;
    const r = rt.race; if (!r) { if (rt.raceEnd > 0 && (rt.raceEnd -= dt) <= 0) U.raceClock(null); return; }
    const p = P(), now = W.ride(), T = r.medals;
    r.meshes.forEach((m, i) => { m.visible = i >= r.i; m.children[0].material.color.setHex(i === r.i ? 0xffc21f : 0x6b4eff); m.children[0].rotation.y = rt.t * 1.5; });
    if (rt.t < r.t0) {   // nobody leaves the line before GO
      if (Math.hypot(p.x - r.sx, p.z - r.sz) < 4) { p.x = r.sx; p.z = r.sz; W.player.vel.x = W.player.vel.z = 0; W.player.speed = 0; }
      U.raceClock({ t: null, line: medalLine(T) + (r.best ? '  ·  best ' + U.fmtRace(r.best, 1) : '') }); return;
    }
    const no = wrongRide(r.ride, now.mode), run = rideRun();
    if (no) { if (!r.told) { r.told = true; U.toast(no); } } else r.told = false;
    if (run > r.run + 0.5) { r.run = run; r.mode = now.mode; const q = raceMedals(r.o, r.plan, run, now.mode); T[2] = Math.min(T[2], q[2]); T[3] = Math.min(T[3], q[3]); }   // something faster half way: its times count
    const t = rt.t - r.t0, left = r.time - t, next = t <= T[3] ? 3 : t <= T[2] ? 2 : 1;
    U.raceClock({ t, low: left <= 10, line: '🏁 ' + r.i + '/' + r.cps.length + '  ·  ' + MEDAL[next][0] + ' ' + U.fmtRace(T[next]) });
    const c = r.cps[r.i];
    if (c && !no && Math.hypot(c.x - p.x, c.z - p.z) < (now.mode === 'drive' ? 7 : 5)) {
      r.i++; G.sfx.tick();
      const up = r.hill ? W.elevAt(c.x, c.z) - r.e0 : NaN;
      U.feed('🏁', 'Checkpoint ' + r.i + '/' + r.cps.length + (up === up ? ' · ⛰️ ' + (up >= 0 ? '+' : '') + Math.round(up) + ' m' : ''));
      updateBeam();
      if (r.i >= r.cps.length) { wonRace(r, t, next); return; }
    }
    if (left <= 0) {
      stopRace(); rt.again = { o: r.o, plan: r.plan, left: RC.again, text: medalLine(T) };
      if (r.onFail) r.onFail(); else if (r.mission) failStep(r.mission, 'Too slow!'); else U.banner('⏱️ Too slow!', 'Your medal stays yours.', 'late');
    }
  }
  // over the line: the medal, its extra pay (racing again pays only what is better than before) and your best time
  function wonRace(r, t, medal) {
    const id = r.mission, rec = (save.races || {})[r.o.key] || {}, was = r.o.rerun ? rec.m || 0 : 0, best = !rec.t || t < rec.t, share = Math.max(0, RC.pay[medal] - RC.pay[was]);
    stopRace(); bump('races');
    if (best) rec.t = Math.floor(t * 10) / 10; rec.m = Math.max(rec.m || 0, medal);
    const parts = share > 0 ? applyReward({ money: 1, xp: 1, share }) : [], T = r.medals;
rt.raceEnd = RC.show; U.raceClock({ big: MEDAL[medal][0] + ' ' + U.fmtRace(t, 1), line: MEDAL[medal][1] + '!' + (best ? ' Your best time' : ' Your best: ' + U.fmtRace(rec.t, 1)) + (medal < 3 ? '  ·  ' + MEDAL[medal + 1][0] + ' ' + U.fmtRace(T[medal + 1]) : '') + (parts.length ? '  ·  ' + parts.join(' · ') : '') });   // where the clock was: a banner would wait behind the level-up
    if (medal < 3) rt.again = { o: { key: r.o.key, n: r.o.n, time: r.o.time, ride: r.o.ride, hill: r.o.hill, x: r.o.x, z: r.o.z, rerun: true }, plan: r.plan, left: RC.againWin, win: true, text: MEDAL[medal + 1][0] + ' ' + U.fmtRace(T[medal + 1]) };
    G.sfx.done(); dirty();
    if (r.onWin) r.onWin(); else if (id) completeStep(id);
  }
  const CH = D.TUNE.chase;
  // Whoever stood here is the one who runs: the same figure, from the same place (2026-12-30, the user: "the character disappears and then
  // appears running away 40 meters out"). Out of the street's own list, without the name and the mark over the head.
  function takeFigure(who, key) {
    const p = P(); let hit = null, bd = 60;
    for (const a of rt.actors.values()) { const d = Math.hypot(a.x - p.x, a.z - p.z); if ((key ? a.key === key : a.who === who) && d < bd) { bd = d; hit = a; } }
    if (hit) { rt.actors.delete(hit.key); hit.obj.remove(hit.nm); if (hit.mark) hit.obj.remove(hit.mark); return hit.obj; }
    const f = who && G.story && G.story.figs && G.story.figs[who];
    if (f && Math.hypot(f.x - p.x, f.z - p.z) < bd) { delete G.story.figs[who]; return f.obj; }
    return null;
  }
  // nobody to be seen yet: a free place a few steps in front of you
  function inSight() {
    const p = P(), y = W.cam.yaw;
    for (const d of [8, 10, 6]) for (const a of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) { const x = p.x - Math.sin(y + a) * d, z = p.z - Math.cos(y + a) * d; if (W.clearAt(x, z, 0.5) && !W.houseBetween(p.x, p.z, x, z)) return { x, z }; }
    return W.randomWalkSpot(p.x, p.z, 5, 16) || W.randomWalkSpot(p.x, p.z, 5, 35);
  }
  rt.ran = [];   // who ran and is done with it: caught (gets their breath back) or away (runs on until you can't see them)
  function dropRan(r) { const i = rt.ran.indexOf(r); if (i >= 0) rt.ran.splice(i, 1); W.scene.remove(r.obj); }
  function updateRan(dt) {
    const p = P();
    for (const r of rt.ran.slice()) {
      const o = r.obj.position, d = Math.hypot(o.x - p.x, o.z - p.z), man = r.fig.userData.kind === 'person'; r.t += dt;
      if (r.away) { runOn(r, 11, dt); if (d > 60 || r.t > 20) dropRan(r); continue; }
      if (!r.fig.userData.cine) { r.obj.rotation.y += turnTo(r.obj, p.x - o.x, p.z - o.z) * Math.min(1, dt * 6); W.animate(r.fig, 0, dt, r.wheels ? 'pedal' : man && W.poses && W.poses.cHips ? 'cHips' : null); }
      if (!rt.busy && !W.cine && (r.t > 3 && d > 30 || r.t > 60)) dropRan(r);
    }
  }
  const turnTo = (obj, dx, dz) => { const a = Math.atan2(-dx, -dz) - obj.rotation.y; return Math.atan2(Math.sin(a), Math.cos(a)); };
  // one step along the streets, away from you; from the pavement into the street in a glide, round the corners in a turn
  function runOn(c, sp, dt) {
    const p = P(), o = c.obj.position;
    c.v += (sp - c.v) * Math.min(1, dt * 5);
    W.agentAdvance(c.a, c.v * dt, false, (opts, ex, ez) => {
      let best = opts[0], bd = -1;
      for (const op of opts) {
        const sg = op[0], fx = op[1] > 0 ? sg.x2 : sg.x1, fz = op[1] > 0 ? sg.z2 : sg.z1;
        const sc = Math.hypot(fx - p.x, fz - p.z) + Math.random() * 25;
        if (sc > bd) { bd = sc; best = op; }
      }
      return best;
    });
    const q = W.agentPoint(c.a), L = Math.hypot(c.ox, c.oz), k = L > 0.05 ? Math.max(0, 1 - 4.5 * dt / L) : 0; c.ox *= k; c.oz *= k;
    const x = q.x + c.ox, z = q.z + c.oz;
    o.set(x, k ? W.standAt(x, z) : q.y, z);
    c.obj.rotation.y += turnTo(c.obj, q.ux, q.uz) * Math.min(1, dt * 10);
    W.animate(c.fig, c.v, dt, c.wheels ? 'pedal' : null); if (c.wheels) W.rollRide(c.wheels, dt, c.v, c.fig.userData.phase);
  }
  function startChase(o) {
    stopChase(true);
    const p = P(), was = takeFigure(o.who, o.key);
    for (const r of rt.ran.slice()) if (o.turf ? r.turf === o.turf : r.who === o.who) dropRan(r);
    const s = was ? { x: was.position.x, z: was.position.z } : o.from || inSight() || { x: p.x + 8, z: p.z };
    let a = W.agentOn(s.x, s.z, false);
    if (!a && o.from) { const q = W.randomWalkSpot(p.x, p.z, 4, 80); a = q && W.agentOn(q.x, q.z, false); }
    if (!a) { U.toast('Nowhere to run here!'); return; }
    let obj = was || o.obj || makeCastObj(o.who), fig = obj, wheels = null; const face0 = was ? was.rotation.y : Math.atan2(s.x - p.x, s.z - p.z);
    if (o.ride) { fig = obj; fig.rotation.set(0, 0, 0); obj = W.rider(fig, o.ride, 0xe8453c); wheels = obj.userData.wheels; }   // the bike thief is on the bike (2026-12-29)
    obj.position.set(s.x, W.standAt(s.x, s.z), s.z); obj.rotation.y = face0;
    W.scene.add(obj); if (!was) W.burst(s.x, obj.position.y + 1, s.z, '💨', 6, { spread: 2, up: 2 });
    let q0 = W.agentPoint(a);
    if (q0.ux * (s.x - p.x) + q0.uz * (s.z - p.z) < 0) { a.dir = -a.dir; a.t = a.sg.L - a.t; q0 = W.agentPoint(a); }   // away from you
    const far = Math.hypot(s.x - q0.x, s.z - q0.z) > 25;
    const name = o.name || (D.CAST[o.who] ? D.CAST[o.who].n : 'them');
    W.say(obj, o.taunt || 'Catch me if you can!', 2.5);
    rt.chase = { mission: o.mission, who: o.who, obj, fig, wheels, a, speed: o.speed || 6.5, time: o.time || 60, t0: rt.t, name, onWin: o.onWin, onFail: o.onFail,
      crew: o.crew, turf: o.turf, need: o.grabs || 1, got: 0, v: 0, ox: far ? 0 : s.x - q0.x, oz: far ? 0 : s.z - q0.z, wind: CH.wait, dash: o.crew ? CH.dash : CH.off, burst: o.crew ? CH.burst : Math.max(CH.offBurst, (o.speed || 0) * 1.1) };
    if (o.crew) {   // his name over his head, and the one who stood here is the one who runs (2026-12-30: there were two of him)
      const c = rt.chase; c.tag = W.label('⚔️ ' + name, { size: 38, height: 0.6, bg: '#ffc21f', fg: '#1f1a3d', border: '#1f1a3d', depthTest: false }); c.tag.position.y = (0.7 + 1.75 * W.CHAR_K) / (obj.scale.y || 1); obj.add(c.tag);
      rt.actorTimer = 0;
    }
    updateBeam();
  }
  // caught: they stay where you got them. Not caught (or you gave it up): they run on, out of sight
  function stopChase(gone, caught) {
    const c = rt.chase; if (!c) return;
    if (gone) W.scene.remove(c.obj); else { if (c.tag) c.obj.remove(c.tag); rt.ran.push(Object.assign(c, { t: 0, away: !caught })); }
    rt.chase = null; if (c.crew) rt.actorTimer = 0; U.timer(null); updateBeam();
  }
  function updateChase(dt) {
    updateRan(dt);
    const c = rt.chase; if (!c) return;
    const p = P(), o = c.obj.position;
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (c.wind > 0) {   // first they look at you and say so, then they turn on their heel
      c.wind -= dt; c.t0 += dt; const q = W.agentPoint(c.a), off = c.wind < 0.4;
      c.obj.rotation.y += (off ? turnTo(c.obj, q.ux, q.uz) : turnTo(c.obj, p.x - o.x, p.z - o.z)) * Math.min(1, dt * 9);
      W.animate(c.fig, 0, dt, c.wheels ? 'pedal' : !off && c.fig.userData.kind === 'person' ? 'wave' : null);
      if (c.wind <= 0) W.burst(o.x, o.y + 0.3, o.z, '💨', 5, { spread: 1.8, up: 1.4 });
      return;
    }
    // a burst when he sets off and after a grab, then he tires; never faster than somebody who runs, except in the burst
    c.dash = Math.max(0, c.dash - dt); const tired = c.crew ? Math.max(0.72, 1 - (rt.t - c.t0) * CH.tire) : 1;
    const you = c.crew ? clamp((W.ride().mode === 'drive' ? 12.5 : W.ride().run * speedMul()) / 12.5, 1, 1.9) : 1;   // skates on? he hurries too
    const sp = you * (c.dash > 0 ? c.burst : c.speed * tired) * (c.dash > 0 ? 1 : d < 8 ? 1.15 : d > 45 ? 0.55 : 1);
    if (c.crew && (c.puff = (c.puff || 0) - dt) <= 0) { c.puff = c.dash > 0 ? 0.12 : 0.55; W.burst(o.x, o.y + 0.9, o.z, c.crew.e, 1, { spread: 1.6, up: 2.4, size: 0.4 }); }
    runOn(c, sp, dt);
    const left = c.time - (rt.t - c.t0);
    U.timer((c.wheels ? '🚲 ' : '🏃 ') + Math.round(d) + ' m' + (c.need > 1 ? '  ' + '●'.repeat(c.got) + '○'.repeat(c.need - c.got) : ''), Math.max(0, left));
    const got = d < 2.4 + (save.equip.ride ? 1 : 0) && c.dash <= 0 && Math.abs(o.y - p.y) < 3;
    if (got && ++c.got < c.need) {   // the first grab: out of the coat and off, in a cloud of his crew
      c.dash = CH.dash; G.sfx.pick(); W.burst(o.x, o.y + 1.2, o.z, c.crew ? c.crew.e : '💨', 12, { spread: 4.5, up: 5, size: 0.6 }); W.pop(o.x, o.y + 2.6, o.z, CH.slip[c.got % CH.slip.length], '#ffc21f', 1.2);
      W.say(c.obj, c.crew && c.crew.slip || 'Not so fast!', 1.8); return;
    }
    if (got) { const cb = c.onWin, id = c.mission; G.sfx.done(); U.feed('🙌', 'Caught ' + c.name + '!'); stopChase(false, true); if (cb) cb(); else if (id) completeStep(id); return; }
    if (left <= 0) { const cb = c.onFail, id = c.mission; stopChase(); if (cb) cb(); else if (id) failStep(id, c.name + ' got away!'); }
  }

  // ------------------------------------------------------------------ pickups
  const TOKEN_GEO_KEY = 'tokenGeo';
  const matCache = new Map();
  function tokenMats(type) {
    if (matCache.has(type)) return matCache.get(type);
    const THREE = W.THREE, pk = D.PICKUPS[type];
    const face = new THREE.MeshBasicMaterial({ map: W.emojiTex(pk.e, pk.bg, '#ffffff') });
    const rim = new THREE.MeshLambertMaterial({ color: new THREE.Color(pk.bg).multiplyScalar(0.8) });
    const m = [rim, face, face];
    matCache.set(type, m);
    return m;
  }
  function tokenGeo() {
    if (!rt[TOKEN_GEO_KEY]) {
      const geo = rt[TOKEN_GEO_KEY] = new W.THREE.CylinderGeometry(0.62, 0.62, 0.12, 28).rotateX(Math.PI / 2);
      // a cylinder's caps carry their picture a quarter turn round, so every token lay on its side (2026-12-16): the two
      // faces get their picture upright and the right way round from the front and from the back
      const P = geo.attributes.position, N = geo.attributes.normal, U2 = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) if (Math.abs(N.getZ(i)) > 0.9) U2.setXY(i, 0.5 + Math.sign(N.getZ(i)) * P.getX(i) / 1.24, 0.5 + P.getY(i) / 1.24);
    }
    return rt[TOKEN_GEO_KEY];
  }
  // the soft light round a thing to pick up: the token itself is only plate size (toxic round 4, L7)
  const GLOW = {};
  function glow(mission) {
    const THREE = W.THREE, k = mission ? 'glowMission' : 'glow';
    if (!GLOW[k] || GLOW[k].w !== W) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
      GLOW[k] = { w: W, m: new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: mission ? 0xff8ab0 : 0xffd98a, transparent: true, opacity: mission ? 0.6 : 0.35, depthWrite: false, blending: THREE.AdditiveBlending }) };
    }
    const s = new THREE.Sprite(GLOW[k].m); s.scale.setScalar(LT[k] / LT.pickSize); return s;
  }
  function spawnPickup(type, x, z, mission, idx) {
    const THREE = W.THREE;
    const mesh = W.bits ? W.bits.thing(D.PICKUPS[type].e) : new THREE.Mesh(tokenGeo(), tokenMats(type)), gy = W.surfaceAt(x, z);   // the thing itself in 3D (it was a disc with its picture)
    mesh.position.set(x, gy + LT.pickHigh, z); mesh.scale.setScalar(LT.pickSize); mesh.add(glow(!!mission));
    W.scene.add(mesh);
    let beam = null;
    if (mission || type === 'gem' || type === 'pack' || type === 'cash' || D.PICKUPS[type].beam) {
      beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, mission ? 70 : 30, 8, 1, true).translate(0, mission ? 35 : 15, 0),
        new THREE.MeshBasicMaterial({ color: mission ? 0xff5c8a : 0xffd84a, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.set(x, gy, z);
      W.scene.add(beam);
    }
    const k = { type, x, z, gy, mesh, beam, mission, idx, phase: Math.random() * 6.28, dead: 0, sz: LT.pickSize, hi: LT.pickHigh };
    rt.pickups.push(k);
    if (D.PICKUPS[type].wallet) G.dropped(k);
    return k;
  }
  G.spawnPickup = spawnPickup;
  // something that fell out of a pocket (your wallet, the coin thief's coin): hand size, low, and the beam still shows where (2026-12-25)
  G.dropped = k => { k.sz = LT.dropSize; k.hi = LT.dropHigh; k.mesh.scale.setScalar(k.sz); k.mesh.position.y = k.gy + k.hi; return k; };
  // What a fight (or a smashed piñata) leaves behind (2026-12-25, toxic round 2: "loot the size of a fridge that just hangs
  // there"): a third of the size, low, no beam, and after half a second it flies to you. o.from {x, z} = it pops out of there,
  // o.r = it comes from further away (a MEGA is big). Numbers: D.TUNE.loot.
  const LT = D.TUNE.loot;
  G.spawnLoot = spawnPickup.loot = function (type, x, z, o) {
    const k = spawnPickup(type, x, z); o = o || {};
    if (k.beam) { W.scene.remove(k.beam); k.beam = null; }
    k.mesh.clear();   // no glow: it comes to you by itself
    k.loot = rt.t; k.lr = o.r || LT.r; k.fx = o.from ? o.from.x : x; k.fz = o.from ? o.from.z : z;
    k.mesh.scale.setScalar(LT.size); k.mesh.position.set(k.fx, k.gy + LT.high, k.fz);
    return k;
  };
  function removePickup(k) { W.scene.remove(k.mesh); if (k.beam) W.scene.remove(k.beam); }
  function spawnMissionPickups(id) {
    const ms = save.m[id], step = curStep(id);
    if (!ms || !ms.items || !step) return;
    clearMissionPickups(id);
    ms.items.forEach((q, i) => { if (!q[2] && !q[3]) { const a = xz({ lat: q[0], lon: q[1] }); spawnThing(step.what, a.x, a.z, id, i); } });
  }
  function clearMissionPickups(id) {
    for (let i = rt.pickups.length - 1; i >= 0; i--) { const k = rt.pickups[i]; if (k.mission === id) { removePickup(k); rt.pickups.splice(i, 1); } }
  }
  const PICK_W = Object.keys(D.PICKUPS).filter(k => D.PICKUPS[k].w > 0);
  function randomType() {
    const luck = setBonus('luck');
    const want = new Set(), trail = G.activeMissions().some(id => { const s = curStep(id); return s && s.trail; });   // no loose coins beside the trail: which one counts must be clear
    for (const id of G.activeMissions()) { const s = curStep(id); if (s && s.do === 'collect' && D.PICKUPS[s.what].w > 0) want.add(s.what); }
    let tot = 0;
    const w = PICK_W.map(k => { let v = D.PICKUPS[k].w; if (want.has(k)) v *= trail ? 0 : 4; if (luck && (k === 'gem' || k === 'pack' || k === 'cash')) v *= 1 + luck * 4; if (k === 'spray' && Object.keys(save.turf).length) v *= 1.5; tot += v; return v; });
    let r = Math.random() * tot;
    for (let i = 0; i < PICK_W.length; i++) { if (r < w[i]) return PICK_W[i]; r -= w[i]; }
    return 'coin';
  }
  // the magnet (2026-12-25): the strongest one you wear, in metres (0 = none)
  G.magnet = () => { let m = G.super ? G.super.magnet() : 0; for (const sl of Object.keys(save.equip)) { const it = sl !== 'ride' && D.ITEMS[save.equip[sl]]; if (it && it.type === 'gear' && it.magnet > m) m = it.magnet; } return m; };
  let pickTimer = 0;
  function managePickups(dt) {
    const p = P();
    pickTimer -= dt;
    if (pickTimer <= 0) {
      pickTimer = 0.8;
      for (let i = rt.pickups.length - 1; i >= 0; i--) { const k = rt.pickups[i]; if (!k.mission && !k.dead && dist(k, p) > 600) { removePickup(k); rt.pickups.splice(i, 1); } }
      const live = rt.pickups.filter(k => !k.mission && !k.dead && !k.loot).length;
      const want = W.TOUCH ? 22 : 26;
      for (let t = 0; t < (live < 8 ? 6 : 2) && live + t < want; t++) {
        const s = W.randomWalkSpot(p.x, p.z, live < 6 ? 15 : 60, 360, (x, z) => rt.pickups.every(k => k.dead || Math.hypot(k.x - x, k.z - z) > 30));
        if (s) spawnPickup(randomType(), s.x, s.z);
      }
    }
    const reach = save.equip.ride ? (W.ride().mode === 'drive' ? 3.2 : 2.2) : 1.6;
    const tt = rt.t, mag = G.magnet();
    for (let i = rt.pickups.length - 1; i >= 0; i--) {
      const k = rt.pickups[i];
      if (k.dead) {
        k.dead += dt; const t = k.dead / 0.35;
        k.mesh.position.y = k.gy + (k.loot ? LT.high : k.hi) + t * 2.2; k.mesh.scale.setScalar(Math.max(0.01, 1 - t) * (k.loot ? LT.size : k.sz)); k.mesh.rotation.y += dt * 30;
        if (t >= 1) { removePickup(k); rt.pickups.splice(i, 1); }
        continue;
      }
      if (k.mission && G.snag && G.snag.moving(k)) continue;   // it is busy putting up a fight (cft-snag.js)
      k.mesh.rotation.y = tt * 2.6 + k.phase;
      const age = k.loot ? tt - k.loot : 0;
      if (k.loot) {
        if (age > LT.life) { k.dead = 0.0001; continue; }
        const q = Math.min(1, age / LT.wait);   // out of the figment in a little arc
        k.mesh.position.set(k.fx + (k.x - k.fx) * q, k.gy + LT.high + Math.sin(q * Math.PI) * LT.hop + Math.sin(tt * 3 + k.phase) * 0.05, k.fz + (k.z - k.fz) * q);
        if (age < LT.wait) continue;
      } else k.mesh.position.y = k.gy + k.hi + Math.sin(tt * 3 + k.phase) * 0.14 * k.sz;
      const far = Math.hypot(k.x - p.x, k.z - p.z);
      if (k.mission && G.snag && G.snag.guards(k)) { if (far < D.TUNE.snag.near && Math.abs(p.y - k.gy) < 2.6) G.snag.reached(k); continue; }   // no magnet, no walking past: you have to win it
      const mg = k.loot ? Math.max(k.lr, mag * LT.magnet) + (W.player.speed || 0) * 0.6 : mag;   // loot comes by itself; a magnet makes it come from further, and pulls the street's things too
      if (mg && (far < (k.pull ? mg * 2.5 : mg) && Math.abs(p.y - k.gy) < (k.pull ? 20 : 7) || k.pull && k.mission)) {   // it lets go of the ground, then flies faster and faster (always faster than you)
        if (!k.pull) { k.pull = 0.0001; if (k.beam) { W.scene.remove(k.beam); k.beam = null; } }
        k.pull += dt; const v = Math.min(far, (3 + k.pull * 26 + (W.player.speed || 0)) * dt);
        if (far > 0.01) { k.x -= (k.x - p.x) / far * v; k.z -= (k.z - p.z) / far * v; }
        k.gy += (p.y - k.gy) * Math.min(1, dt * 7);
        k.mesh.position.x = k.x; k.mesh.position.z = k.z; k.mesh.rotation.y += k.pull * 14;
      } else if (k.pull) { k.pull = 0; k.gy = W.surfaceAt(k.x, k.z); }   // you got away (a teleport, a rooftop): it drops where it is; a mission's thing never gives up
      if (Math.hypot(k.x - p.x, k.z - p.z) < Math.max(reach, k.reach || 0) && p.y - k.gy < 2.6 && p.y - k.gy > -1.5) { if (k.pull && mag) bump('magnetpicks'); collect(k); }
    }
  }
  function collect(k) {
    k.dead = 0.0001;
    if (k.beam) { W.scene.remove(k.beam); k.beam = null; }
    const pk = D.PICKUPS[k.type];
    bump('pickups'); bump('pk_' + k.type);
    if (k.mission) {
      const ms = save.m[k.mission];
      if (ms && ms.items && ms.items[k.idx]) { ms.items[k.idx][2] = 1; U.feed(pk.e, pk.n + ' (' + ms.items.filter(q => q[2]).length + '/' + ms.items.length + ')'); G.sfx.pick(); dirty(); if (G.jokes) G.jokes.fetched(k.mission); }
      const st = curStep(k.mission); if (!st || (!st.trail && !pk.w)) return;   // a real coin, book, rose... keeps doing what it does
    } else for (const id of G.activeMissions()) { const s = curStep(id); if (s && s.do === 'collect' && s.what === k.type) {
      const it = save.m[id].items;
      if (!it) { save.m[id].p++; continue; }
      if (it.some(q => q.length > 3)) continue;   // coins that wait in their own little moments (cft-camp.js): only those count, the arrow and the card say which
      let j = it.length - 1; while (j >= 0 && it[j][2]) j--;   // a coin found on the way counts too: the trail gets one shorter at the far end
      if (j >= 0) { it[j][2] = 1; U.feed(pk.e, pk.n + ' (' + it.filter(q => q[2]).length + '/' + it.length + ')'); for (const q of rt.pickups) if (q.mission === id && q.idx === j && !q.dead) q.dead = 0.0001; rt.goalDirty = true; }
    } }
    if (pk.loot) { bump('chests'); if (G.rpg) G.rpg.drop('chest'); }
    if (pk.wallet && G.fun) G.fun.gotWallet();
    if (pk.money) { const amt = Math.round(rnd(pk.money[0], pk.money[1]) * (1 + G.level() * 0.06) * (1 + (G.rpg ? G.rpg.bonus('coin') : 0))); earn(amt); bump('coins', k.type === 'coin' ? 1 : 0); U.feed(pk.e, '+' + fmt$(amt)); U.hud.bump('money'); G.sfx.coin(); }
    if (pk.energy) { addEnergy(pk.energy * G.foodMul()); U.feed(pk.e, '+' + Math.round(pk.energy * G.foodMul()) + ' ⚡'); G.sfx.pick(); }
    if (pk.stat) { addStat(pk.stat, 0.25); G.sfx.pick(); }
    if (pk.item) giveItem(pk.item, 1);
    if (pk.xp) { U.feed(pk.e, '+' + addXp(pk.xp) + ' XP'); G.sfx.pick(); }
    if (pk.sticker) { addSticker(); G.sfx.pick(); }
    if (pk.happy) addHappy(pk.happy);
    if (pk.camp && G.camp) G.camp.collect(k);  // ammo crates, water and lightning orbs, extinguishers (cft-camp.js)
    if (!pk.xp && Math.random() < D.TUNE.player.xpGain) save.xp += 1;
    dirty();
  }

  // ------------------------------------------------------------------ cast actors in the world (mission givers)
  function actorSpots() {
    // key -> {who, x, z, open: [ids], active: [ids]}
    const out = new Map();
    const add = (who, at, id, kind) => {
      if (rt.followers.some(f => f.who === who)) return;  // walking with you
      if (rt.ran.some(r => r.away && r.who === who)) return;  // still running from you
      const s = spotOf(who, at);
      if (!s || s.kind === 'block') return;
      const key = who + '@' + (at === 'home' ? 'home' : at);
      let e = out.get(key);
      if (!e) { const q = xz(s); e = { key, who, x: q.x, z: q.z, open: [], active: [], place: s.name }; out.set(key, e); }
      e[kind].push(id);
    };
    for (const id of G.openMissions()) { const m = getM(id); add(m.giver, atOf(m, m.at), id, 'open'); }
    for (const id of G.activeMissions()) {
      const step = curStep(id), m = getM(id), ms = save.m[id];
      if (!step) continue;
      if ((step.do === 'talk' || step.do === 'choice') && step.at !== 'here' && ms.tg) {
        if (rt.followers.some(f => f.who === step.who)) continue;
        if (ms.tg.kind === 'block') continue;   // they wait in their block
        const key = step.who + '@' + atOf(m, step.at), q = xz(step.at === 'home' ? spotOf(step.who, 'home') : ms.tg);
        let e = out.get(key);
        if (!e) { e = { key, who: step.who, x: q.x, z: q.z, open: [], active: [], place: ms.tg.name }; out.set(key, e); }
        e.active.push(id);
      }
      if (['quiz', 'dance', 'pay'].includes(step.do) && step.at === 'giver') add(m.giver, atOf(m, m.at), id, 'active');
      if (step.do === 'go' && (step.to === 'giver' || step.to === 'who')) add(step.to === 'who' ? step.who : m.giver, step.to === 'who' ? (save.castAt[step.who] || '').split('@')[1] || atOf(m, m.at) : atOf(m, m.at), id, 'active');
    }
    // turf bosses
    for (const tid of Object.keys(save.turf)) {
      const t = save.turf[tid];
      if (t.own || !t.spots || !t.tags || t.tags.some(x => !x) || rt.chase && rt.chase.turf === tid || rt.ran.some(r => r.away && r.turf === tid)) continue;
      const c = turfMid(tid);
      const w = W.nearestWalk(c.x, c.z, 200);
      if (!w) continue;
      out.set('boss@' + tid, { key: 'boss@' + tid, who: 'boss', turf: tid, x: w.x, z: w.z, open: [], active: [], place: t.name });
    }
    return out;
  }
  // Nobody vanishes in front of you (2026-12-28, the user: "when you answer test or questions the asker disappears right after the last
  // question"): a person whose business with you is over finishes talking and stays until you walk away. Not when they come along with
  // you, run from you, or stand at another spot close by, and a beaten boss goes.
  function stays(a, spots) {
    if (a.who === 'boss' || rt.followers.some(f => f.who === a.who) || Object.values(rt.escorts).some(e => e.who === a.who) || rt.chase && rt.chase.who === a.who || G.story && G.story.figs && G.story.figs[a.who]) return false;
    const d = Math.hypot(a.x - P().x, a.z - P().z);
    if ((rt.busy || U.talking() || W.cine) && d < 60) return true;
    return d < D.TUNE.near.stays && ![...spots.values()].some(s => s.who === a.who);
  }
  function updateActors(dt) {
    updateFaces(dt);
    rt.actorTimer -= dt;
    const p = P();
    if (rt.actorTimer <= 0) {
      rt.actorTimer = 1;
      freeTargets();
      const spots = actorSpots();
      rt.spots = spots;
      // px, pz = the planned place, x, z = where the person really stands: everything that points at people reads x, z
      // (2026-12-25: this list is rebuilt every second and used to go back to the plan, so the ring stood on an empty kerb)
      const stand = (s, a) => { s.x = a.x; s.z = a.z; };
      for (const s of spots.values()) { s.px = s.x; s.pz = s.z; }
      for (const [key, a] of rt.actors) {
        const s = spots.get(key);
        if (s) stand(s, a);
        a.leaving = !s && stays(a, spots);
        if (a.leaving) { a.open = []; a.active = []; a.markShow = false; continue; }
        if (!s || Math.hypot(a.x - p.x, a.z - p.z) > 300) { W.scene.remove(a.obj); rt.actors.delete(key); if (s) { s.x = s.px; s.z = s.pz; } }
      }
      for (const [key, s] of spots) {
        if (rt.actors.has(key) || Math.hypot(s.x - p.x, s.z - p.z) > 240) continue;
        let obj, name, e;
        const ran = s.who !== 'boss' && rt.ran.find(r => !r.away && !r.wheels && r.who === s.who && Math.hypot(r.obj.position.x - s.x, r.obj.position.z - s.z) < 60);   // you just caught them: they are standing right there
        if (ran) { rt.ran.splice(rt.ran.indexOf(ran), 1); obj = ran.obj; name = D.CAST[s.who].n; e = D.CAST[s.who].e; }
        else if (s.who === 'boss') { const crew = crewAt(s.turf); obj = G.bossObj(crew); name = crew.boss; e = crew.e; }
        else { obj = makeCastObj(s.who); name = D.CAST[s.who].n; e = D.CAST[s.who].e; }
        // a fixed place on the pavement in front of their spot, facing the street (2026-11-24: the old random nudge put
        // givers inside shops); people sharing a spot stand a slot apart along the kerb
        const slot = Math.floor(hash(s.key.length * 31 + s.key.charCodeAt(0) * 7 + (s.key.charCodeAt(2) || 0)) * 5) - 2;
        const st = ran ? { x: obj.position.x, z: obj.position.z, yaw: obj.rotation.y, onStreet: true } : W.standSpot ? W.standSpot(s.x, s.z, slot) : { x: s.x, z: s.z, yaw: 0, onStreet: true };
        s.x = st.x; s.z = st.z;
        obj.position.set(s.x, W.surfaceAt(s.x, s.z), s.z);
        obj.rotation.y = st.yaw; obj.userData.standYaw = st.yaw;
        const nm = W.label(e + ' ' + name, { size: 34, height: 0.5, bg: 'rgba(255,255,255,.92)', fg: '#1f1a3d', border: '#1f1a3d' });
        nm.position.y = (0.6 + 1.75 * W.CHAR_K) / (obj.scale.y || 1); obj.add(nm);
        const mark = W.label('!', { bg: '#ffc21f', fg: '#1f1a3d', size: 60, height: 0.9, border: '#1f1a3d', depthTest: false });
        mark.position.y = (1.45 + 1.75 * W.CHAR_K) / (obj.scale.y || 1); obj.add(mark);
        W.scene.add(obj);
        rt.actors.set(key, { key, obj, x: s.x, z: s.z, who: s.who, turf: s.turf, nm, mark, phase: Math.random() * 6, slot, fixed: st.onStreet });
        rt.goalDirty = true;
      }
      // people close together: each one's name and mark gets its own height, so they never cover each other (2026-12-16)
      const tiers = [...rt.actors.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
      tiers.forEach((a, i) => { const used = new Set(tiers.slice(0, i).filter(b => Math.hypot(a.x - b.x, a.z - b.z) < 5).map(b => b.tier)); a.tier = 0; while (used.has(a.tier)) a.tier++; });
      for (const [key, a] of rt.actors) {
        const s = spots.get(key); if (!s) continue;   // leaving
        const walled = !!W.clearAt && (!W.clearAt(a.x, a.z, 0.4) || W.covered(a.x, a.z));   // a building that loaded after they were placed
        if ((!a.fixed || walled) && W.standSpot && !a.obj.userData.cine) {   // no street was loaded when they appeared: find their place now
          const st = W.standSpot(s.px, s.pz, a.slot);
          if (st.onStreet || (walled && W.clearAt(st.x, st.z, 0.4))) { a.x = st.x; a.z = st.z; a.fixed = st.onStreet; a.obj.position.set(st.x, W.surfaceAt(st.x, st.z), st.z); a.obj.rotation.y = a.obj.userData.standYaw = st.yaw; stand(s, a); rt.goalDirty = true; }
        }
        a.open = s.open; a.active = s.active; a.place = s.place;
        const show = s.open.length || s.active.length || s.who === 'boss';
        a.mark.visible = !!show && !W.cine; a.markShow = !!show;
        if (show) {
          const txt = s.who === 'boss' ? '⚔️' : s.active.length ? '💬' : '!';
          if (a.markTxt !== txt) {
            a.obj.remove(a.mark);
            a.mark = W.label(txt, { bg: txt === '!' ? '#ffc21f' : '#ffffff', fg: '#1f1a3d', size: 60, height: 0.9, border: '#1f1a3d', depthTest: false });
            a.mark.position.y = (1.45 + 1.75 * W.CHAR_K) / (a.obj.scale.y || 1); a.obj.add(a.mark); a.markTxt = txt;
          }
        }
      }
    }
    for (const a of rt.actors.values()) {
      const d = Math.hypot(a.x - p.x, a.z - p.z);
      const u = a.obj.userData;
      a.obj.rotation.y = d < 12 ? Math.atan2(p.x - a.x, p.z - a.z) + Math.PI : u.standYaw != null ? u.standYaw : a.obj.rotation.y;   // idle: facing the street
      if (d < 14 && W.moodRest) W.moodRest(a.obj, a.open && a.open.length ? 'smile' : 'calm');
      if (!u.cine) {   // in a cut-scene cft-cine.js animates them (talking, the mouth)
        if (u.cheerT > 0) u.cheerT -= dt;   // just accepted a mission: arms up!
        W.animate(a.obj, 0, dt, u.cheerT > 0 ? 'cheer' : d < 6 && (a.open && a.open.length) ? 'wave' : null);
      }
      a.nm.visible = d < 45 && !W.cine;   // no name tags or ! marks in the shot
      if (a.mark && a.markShow !== undefined) a.mark.visible = a.markShow && !W.cine;
      const up = (a.tier || 0) * 1.55;
      a.nm.position.y = (0.6 + up + 1.75 * W.CHAR_K) / (a.obj.scale.y || 1);
      if (a.mark) { a.mark.renderOrder = 20 + (a.tier || 0) * 0.1; a.mark.position.y = (1.45 + up + 1.75 * W.CHAR_K) / (a.obj.scale.y || 1) + Math.sin(rt.t * 3 + a.phase) * 0.12; const s = Math.max(0.9, d / 30); a.mark.scale.set(0.9 * s * a.mark.material.map.userData.aspect, 0.9 * s, 1); }
    }
  }

  // ------------------------------------------------------------------ voiced mission scenes (cft-cine.js)
  // Story and side missions play as voiced cut-scenes; odd jobs and everything else keep the dialogue box.
  function sayLines(o) {
    if (G.cine && o.m) return G.cine.play(o);
    return U.dialog({ who: o.who, lines: o.raw.map(l => G.text(l, o.ctx)) });
  }
  // the figure of a cast member near you (a mission giver standing at their spot, or someone walking with you)
  G.actorOf = function (who, maxD) {
    if (!who) return null;
    const p = P();
    let best = null, bd = maxD || 40;
    for (const a of rt.actors.values()) if (a.who === who) { const d = Math.hypot(a.obj.position.x - p.x, a.obj.position.z - p.z); if (d < bd) { bd = d; best = a.obj; } }
    if (best) return best;
    for (const r of rt.ran) if (r.who === who && !r.away && !r.wheels && Math.hypot(r.obj.position.x - p.x, r.obj.position.z - p.z) < bd) return r.obj;
    const f = rt.followers.find(x => x.who === who);
    return f && f.obj.userData && f.obj.userData.kind === 'person' && Math.hypot(f.obj.position.x - p.x, f.obj.position.z - p.z) < (maxD || 40) ? f.obj : null;
  };

  // ------------------------------------------------------------------ talking to people
  async function talkTo(a) {
    if (rt.busy) return;
    if (a.who === 'boss') return challengeBoss(a.turf);
    const who = a.who, c = D.CAST[who];
    for (const id of (a.active || [])) {  // steps waiting for this person
      const step = curStep(id);
      if (step && ['talk', 'choice', 'quiz', 'dance', 'pay'].includes(step.do)) return triggerStep(id);
    }
    const done = faceGiver(a.obj);
    rt.busy = true;
    try {
      const opts = [];
      for (const id of (a.open || [])) opts.push({ t: '📜 ' + getM(id).title, v: 'm:' + id });
      opts.push({ t: '💬 Chat', v: 'chat' });
      if (Object.keys(save.bag).some(k => D.ITEMS[k] && D.ITEMS[k].type === 'gift')) opts.push({ t: '🎁 Give a gift', v: 'gift' });
      if (save.friends[who] && who !== save.partner) opts.push({ t: save.settings.follow.friend === who ? '👋 Stop hanging out' : '🤝 Hang out (follow me)', v: 'hang' });
      opts.push({ t: 'Bye', v: 'bye' });
      const v = await U.choose({ who, text: greet(who), opts });
      if (v && v.startsWith('m:')) {
        const id = v.slice(2), m = getM(id);
        if (m.pref && !save.pref) {
          const pv = await U.choose({ who, text: G.text('Rosa: Before I play matchmaker... who catches your eye, {name}?'), opts: [{ t: '💗 A girlfriend', v: 'gf' }, { t: '💙 A boyfriend', v: 'bf' }] });
          save.pref = pv === 'bf' ? 'bf' : 'gf';
        }
        const place = m.steps[0] && (m.steps[0].at || m.steps[0].to);
        const placeName = place && D.KINDS[place] ? 'a ' + D.KINDS[place].n.toLowerCase() + ' nearby' : 'a spot nearby';
        await sayLines({ who, raw: m.intro, ctx: { place: placeName }, vplace: placeName, kind: 'intro', m: MISSION[id] ? m : null, actor: a.obj, chapter: G.cine && MISSION[id] ? G.cine.chapterFor(m) : null });
        const ok = await U.choose({ who, text: '📜 ' + m.title + rewardLine(m.reward), opts: [{ t: '✅ Let\'s do it', v: 'y' }, { t: 'Maybe later', v: 'n' }] });
        if (ok === 'y') { accept(id); U.toast('📜 New mission: ' + m.title); if (a.obj && a.obj.userData) a.obj.userData.cheerT = 1.3; }
      } else if (v === 'chat') {
        const last = save.counters['chat_' + who] || -999;
        if (save.gameMin - last > 60) { addRel(who, 2); save.counters['chat_' + who] = save.gameMin; }
        await U.dialog({ who, lines: [chatLine(who)] });
      } else if (v === 'gift') { await giveGift(who); }
      else if (v === 'hang') { save.settings.follow.friend = save.settings.follow.friend === who ? null : who; refreshFollowers(); U.toast(save.settings.follow.friend ? c.n + ' is hanging out with you.' : c.n + ' heads off.'); }
    } finally { rt.busy = false; done(); }
    dirty();
  }
  G.talkTo = talkTo;
  function rewardLine(r) {
    r = G.payOf(r); const parts = [];
    if (r.money) parts.push(fmt$(r.money));
    if (r.xp) parts.push(G.xpPay(r.xp, 'quest') + ' XP');
    for (const k of Object.keys(r.stats || {})) parts.push(D.STATS.find(s => s.id === k).e);
    if (r.friend) parts.push('🤝');
    if (r.partner) parts.push('💘');
    if (r.kid) parts.push('👶');
    return parts.length ? '\nReward: ' + parts.join(' · ') : '';
  }
  function greet(who) {
    const r = save.rel[who] || 0, c = D.CAST[who];
    if (who === save.partner) return c.n + ': ' + pick(['Hey you! 💕', 'There you are!', 'Missed you today.', 'What are we doing tonight?']);
    if (save.friends[who]) return c.n + ': ' + pick(['Hey, friend!', 'Good to see you!', 'What\'s up?']);
    if (r > 30) return c.n + ': ' + pick(['Oh hi!', 'Hello again!', 'Nice to see you.']);
    return c.n + ' · ' + c.role;
  }
  function chatLine(who) {
    const lines = {
      max: ['I wrote a song about pigeons. It\'s mostly cooing.', 'You can crash on the couch any time, you know.', 'Have you eaten? Rosa will ask. Have an answer ready.'],
      rosa: ['Eat something. You look thin.', 'In my day, this whole street was bakeries.', 'Meatball says hi. He doesn\'t, he\'s a cat. But he thinks it.'],
      kim: ['Drop and give me twenty! Kidding. Unless...', 'Hydrate!', 'Your form is improving, penguin.'],
      okafor: ['Did you know the first public library opened in 1833?', 'Reading is a superpower.', 'Curiosity never retires.'],
      priya: ['Spend less than you earn. That\'s the whole secret.', 'Compound interest is magic.', 'Never invest in anything you can\'t explain to Rosa.'],
      sam: ['I saved you a tulip.', 'You make the boring parts of the day fun.', 'Want to get dinner later?'],
    };
    return (D.CAST[who] ? D.CAST[who].n + ': ' : '') + pick(lines[who] || ['Beautiful day in the neighbourhood!', 'Thanks for everything, really.', 'See you around!']);
  }
  async function giveGift(who) {
    const gifts = Object.keys(save.bag).filter(k => D.ITEMS[k] && D.ITEMS[k].type === 'gift');
    const v = await U.choose({ who, text: 'Which gift?', opts: gifts.map(k => ({ t: D.ITEMS[k].e + ' ' + D.ITEMS[k].n + ' ×' + save.bag[k], v: k })).concat([{ t: 'Never mind', v: '' }]) });
    if (!v) return;
    const it = D.ITEMS[v], liked = (D.CAST[who].likes || []).includes(v);
    giveItem(v, -1);
    addRel(who, it.rel * (liked ? 2 : 1));
    addHappy(1);
    await U.dialog({ who, lines: [D.CAST[who].n + ': ' + (liked ? 'Oh! I LOVE ' + it.n.toLowerCase() + '! How did you know?' : 'For me? Thank you, that\'s sweet.')] });
  }
  G.giveGift = giveGift;

  // ------------------------------------------------------------------ shops + services
  // Lasting boosts have a limit, however rich you are (D.TUNE.shop): each shop sells you the same one only so often, and there is
  // a most of what money can buy at all. save.boost = {at: {'shop|item': times}, energy, st: {stat: points}}. Food has no limit.
  const boosts = () => { const b = save.boost || (save.boost = {}); b.at = b.at || {}; b.st = b.st || {}; b.energy = b.energy || 0; return b; };
  const lasting = it => it.type === 'service' && !it.once && !!(it.maxEnergy || it.stats);
  const boostRoom = (b, k) => Math.max(0, k === 'energy' ? D.TUNE.shop.energy - b.energy : D.TUNE.shop.stat - (b.st[k] || 0));
  G.boostWhy = function (id, place) {   // why this shop has no more of it for you, or null
    const it = D.ITEMS[id]; if (!it || !lasting(it)) return null;
    const b = boosts(), n = b.at[(place && place.id || '') + '|' + id] || 0;
    if (it.maxEnergy ? !boostRoom(b, 'energy') : Object.keys(it.stats).every(k => !boostRoom(b, k))) return 'Most you can buy';
    return n >= (it.maxEnergy ? D.TUNE.shop.perStore : D.TUNE.shop.lessons) ? 'Try another shop' : null;
  };
  // adds what is still allowed; the points that were added
  function boughtStats(it, quiet) { const b = boosts(), got = {}; for (const k in it.stats || {}) { const n = Math.round(Math.min(it.stats[k], boostRoom(b, k)) * 100) / 100; if (n > 0) { b.st[k] = Math.round(((b.st[k] || 0) + n) * 100) / 100; got[k] = n; addStat(k, n, quiet); } } return got; }
  G.canBuy = function (id, place) {
    const it = D.ITEMS[id];
    if (!it) return 'Unknown item';
    if ((it.type === 'vehicle' || it.type === 'license' || it.type === 'furniture' || it.type === 'gear' || it.once) && owned(id)) return 'Owned';
    if (it.type === 'pet' && save.pets.some(p => p.kind === it.pet)) return 'Adopted';
    if (it.req && it.req.item && !owned(it.req.item)) return 'Needs ' + D.ITEMS[it.req.item].n;
    if (it.req && it.req.m && !(save.m[it.req.m] && save.m[it.req.m].s === 'done')) return 'Needs the "' + MISSION[it.req.m].title + '" mission';
    if (it.req && it.req.lvl && G.level() < it.req.lvl) return 'Needs level ' + it.req.lvl;
    if (it.apt && G.bestTier() < it.apt) return 'Needs a ' + D.APARTMENTS[it.apt].n.toLowerCase();
    if (!D.ITEMS[id].happy && !(D.ITEMS[id].energy > 0)) { const w = G.boostWhy(id, place); if (w) return w; }   // nothing else in it for you; a haircut still makes you happy
    if (save.money < G.priceOf(id)) return 'Not enough money';
    return null;
  };
  G.buy = function (id, place) {
    const why = G.canBuy(id, place), spent = G.boostWhy(id, place);
    if (why) { U.toast(why === 'Try another shop' ? 'You had that here already. Another shop can sell you one more.' : why === 'Most you can buy' ? 'That is the most money can buy. Missions and finds can still make you stronger.' : why); return false; }
    const it = D.ITEMS[id];
    let price = G.priceOf(id);
    if (isFriend('rosa') && place && (place.kind === 'bakery' || place.kind === 'cafe') && (it.type === 'food' || it.type === 'snack')) price = 0;
    save.money -= price;
    U.hud.bump('money');
    G.sfx.cash();
    bump('spent', price);
    bump('buy_' + id);
    switch (it.type) {
      case 'food': addEnergy((it.energy || 0) * G.foodMul()); if (it.happy) addHappy(it.happy); if (it.stats) boughtStats(it, true); U.feed(it.e, 'Yum! +' + Math.round((it.energy || 0) * G.foodMul()) + ' ⚡'); break;
      case 'snack': case 'gift': case 'quest': giveItem(it.give || id, 1); U.feed(it.e, it.n + ' added to your bag'); break;
      case 'gear': { save.owned[id] = true; if (G.aim && G.aim.isShooter(it.weapon)) { G.aim.addGun(id, 'bought'); if (it.happy) addHappy(it.happy); break; }   // shooters go on the slot-5 belt (2026-11-21)
        const was = wornIn(it.slot); wearShop(id); U.feed(it.e, (it.weapon ? 'Armed with: ' : 'Wearing ') + it.n + (it.weapon ? (it.weapon.ranged === 'proj' || it.weapon.ranged === 'shot' ? ' (hold the right button to aim, left click fires; ammo from crates)' : ' (F to bonk)') : '') + (was ? ' · ' + was.n + ' went to your wardrobe' : '')); if (it.happy) addHappy(it.happy); break; }
      case 'vehicle': save.owned[id] = true; setRide(id); U.banner(it.e + ' ' + it.n + '!', 'Press V (or the ride button) to hop on and off.', 'done'); log('Bought a ' + it.n, it.e); break;
      case 'furniture': save.owned[id] = true; if (it.energy) save.maxE = (save.maxE || 0) + it.energy; U.feed(it.e, it.n + ' delivered home. +' + it.happy + ' 😊 every day'); log('Bought ' + it.n, it.e); break;
      case 'pet': save.pets.push({ kind: it.pet, name: it.pet === 'dog' ? 'Biscuit' : 'Mochi', since: save.day }); addHappy(10); refreshFollowers(); U.banner(it.e + ' New best friend!', 'Your ' + it.pet + ' follows you everywhere.', 'friend'); log('Adopted a ' + it.pet, it.e); break;
      case 'license': save.owned[id] = true; U.banner('🪪 ' + it.n, 'You\'re licensed to ride!', 'done'); log('Got a ' + it.n, '🪪'); break;
      case 'service':
        if (it.once) { for (const k in it.stats || {}) addStat(k, it.stats[k]); }
        else if (lasting(it) && !spent) { const b = boosts(), at = (place && place.id || '') + '|' + id; b.at[at] = (b.at[at] || 0) + 1; boughtStats(it); }
        else if (spent) U.feed(it.e, 'Nice, but nothing new to learn here');
        if (it.happy) addHappy(it.happy);
        if (it.energy) addEnergy(it.energy);
        if (it.maxEnergy) { const n = Math.min(it.maxEnergy, boostRoom(boosts(), 'energy')); boosts().energy += n; save.maxE = (save.maxE || 0) + n; U.feed(it.e, '+' + n + ' max energy'); }
        if (it.sticker) addSticker();
        if (it.hours) advanceClock(it.hours);
        if (it.once) save.owned[id] = true;
        if (it.fortune && G.fun) G.fun.fortune();
        else if (!it.stats && !it.sticker) U.feed(it.e, it.n + '!');
        break;
      default: break;
    }
    dirty();
    return true;
  };
  G.passTime = h => advanceClock(Math.max(0, h));
  function advanceClock(h) { save.clock += h; save.gameMin += h * 60; accrue(h * 60); if (save.clock >= 24) newDay(); }

  // ------------------------------------------------------------------ rides + look
  function playerLook() {
    // you: a plain tee, jeans and the backpack you arrived with; shops change it (outfits, shoes, headphones...)
    const base = Object.assign(W.randomLook(77), { dress: false, hat: null, glasses: false, beard: false, shorts: false, stripes: null, logo: null, phones: null,
      scarf: null, collar: false, build: 1, h: 1, sleeve: 'short', bag: 0x6b4eff, shoe: 0xf2f2f2, silly: null }, save.look || {});
    if (base.style == null) base.style = base.long ? 1 : 0;
    if (base.pack === false) base.bag = null;
    const eq = save.equip, o = D.ITEMS[eq.body];  // shop gear by wardrobe slot (D.WEAR_SLOTS)
    if (o && o.color) base.shirt = o.color;
    if (eq.body === 'tee') base.logo = 0xffc21f;
    if (eq.body === 'jacket') { base.sleeve = 'long'; base.collar = true; }
    if (eq.body === 'outfit_date') { base.sleeve = 'long'; base.collar = true; base.scarf = 0xf4f1ea; }
    if (eq.body === 'suit') { base.sleeve = 'long'; base.tie = 0xe8453c; base.pants = 0x1f2937; base.shoe = 0x222222; }
    if (eq.body === 'designer') { base.sleeve = 'long'; base.stripes = 0xffc21f; base.pants = 0xf4f1ea; }
    const SHOE_COL = { sneakers1: 0x3aa6b9, sneakers2: 0xff8a3d, sneakers3: 0xe8453c, discoshoes: 0xff4fa3 };
    if (SHOE_COL[eq.feet]) base.shoe = SHOE_COL[eq.feet];
    if (eq.face === 'headphones') base.phones = 0xff5c8a;
    if (eq.face === 'fakenose' || eq.face === 'sunnies') base.glasses = true;
    if (eq.head === 'helmet') base.hat = 0xf2b134;
    if (eq.head === 'snapback') base.hat = 0xe8453c;
    if (G.rpg) Object.assign(base, G.rpg.lookParts());  // loot hats, jackets and shoes
    if (save.fun && save.fun.king) { base.crown = true; base.hat = null; base.beanie = null; }
    return base;
  }
  G.playerLook = playerLook;

  // ------------------------------------------------------------------ the wardrobe: one thing per slot
  // A slot holds a shop item (save.equip[slot] = item id) OR a loot piece (save.rpg.eq[slot] = loot id), never both.
  function wornIn(slot) {
    const lt = G.rpg && G.rpg.worn(slot);
    if (lt) return { src: 'loot', id: lt.id, it: lt, n: lt.n, e: lt.e, q: lt.q };
    const id = save.equip[slot], it = D.ITEMS[id];
    return it && it.type === 'gear' ? { src: 'shop', id, it, n: it.n, e: it.e } : null;
  }
  function wearShop(id) {
    const it = D.ITEMS[id];
    if (!it || it.type !== 'gear' || !owned(id)) return false;
    if (G.aim && G.aim.isShooter(it.weapon)) return G.aim.pickGun(id);   // shooters sit on their own belt, not in your hand
    if (G.rpg) G.rpg.unequip(it.slot, true);
    save.equip[it.slot] = id;
    if (it.slot !== 'weapon') W.setLook(playerLook());
    dirty();
    return true;
  }
  function takeOff(slot) {
    if (G.rpg && G.rpg.worn(slot)) G.rpg.unequip(slot);
    if (save.equip[slot]) { delete save.equip[slot]; if (slot !== 'weapon') W.setLook(playerLook()); }
    dirty();
  }
  // Everything that fits a slot: worn first, then shop gear you own, then loot in your bag (best first)
  function slotOptions(slot) {
    const out = [], cur = wornIn(slot);
    if (cur) out.push(Object.assign({ on: true }, cur));
    for (const id of Object.keys(save.owned)) { const it = D.ITEMS[id]; if (it && it.type === 'gear' && it.slot === slot && !(cur && cur.id === id) && !(G.aim && G.aim.isShooter(it.weapon))) out.push({ src: 'shop', id, it, n: it.n, e: it.e }); }
    if (G.rpg) for (const lt of G.rpg.spare(slot)) out.push({ src: 'loot', id: lt.id, it: lt, n: lt.n, e: lt.e, q: lt.q });
    return out;
  }
  // What a piece does, as numbers the wardrobe can compare (stats, armour, health, speed %, block %, bonk)
  function wearFx(o) {
    const f = {}, it = o && o.it;
    if (!it) return f;
    const add = (k, v) => { if (v) f[k] = Math.round(((f[k] || 0) + v) * 100) / 100; };
    if (o.src === 'shop') {
      for (const k in it.stats || {}) add(k, it.stats[k]);
      add('speed', D.calc.speedMore(it.speed || 0) * 100); add('magnet', it.magnet);
      if (it.weapon) add('bonk', it.weapon.dmg);
    } else {
      for (const k in it.st || {}) add(k, it.st[k]);
      add('armour', it.ar); add('life', it.lf); add('speed', (it.sp || 0) * 100); add('block', (it.blk || 0) * 100); add('bonk', it.dmg);
    }
    return f;
  }
  Object.assign(G, { wornIn, wearShop, takeOff, slotOptions, wearFx });
  function setRide(id) {
    if (id && !owned(id)) return;
    if (G.hero && G.hero.borrowed) G.hero.park();  // leave the borrowed car at the kerb
    save.equip.ride = id || null;
    if (id) save.equip.lastRide = id;
    const v = id ? D.VEHICLES[id] : null;
    W.setRide(v ? Object.assign({}, v, { kind: RIDE_KIND[id] }) : { mode: 'foot', walk: D.WALK.walk, run: D.WALK.run, jump: 8.5, radius: 0.4 });
    refreshFollowers();
    if (G.fun) G.fun.rideChanged();
    dirty();
  }
  G.setRide = setRide;
  G.offRide = function () { if (G.hero && G.hero.borrowed) { G.hero.park(); refreshFollowers(); } else if (save.equip.ride) setRide(null); };   // somebody takes you out of it
  G.toggleRide = function () {
    if (G.hero && G.hero.borrowed) { G.hero.park(); U.toast('🚗 Parked. Press E next to it to drive again.'); refreshFollowers(); return; }
    if (save.equip.ride) { setRide(null); U.toast('On foot'); return; }
    const best = save.equip.lastRide && owned(save.equip.lastRide) ? save.equip.lastRide : Object.keys(D.VEHICLES).filter(owned).pop();
    if (!best) { U.toast('No ride yet. Bike & board shops sell skateboards.'); return; }
    setRide(best); U.toast(D.ITEMS[best].e + ' ' + D.ITEMS[best].n);
  };

  // ------------------------------------------------------------------ homes
  function aptCandidates(tier) {
    const a = D.APARTMENTS[tier], p = P();
    let filter;
    if (a.pick === 'house') filter = b => (b.g || (b.area < 220 && b.h < 12)) && b.area > 50;
    else if (a.pick === 'tallest') filter = null;
    else filter = b => b.h >= (a.pick.hMin || 0) && b.h <= (a.pick.hMax || 999) && b.area >= (a.pick.aMin || 60);
    if (a.pick === 'tallest') {
      W.registerAround(p.x, p.z, 1500);
      const bs = W.buildingsNear(p.x, p.z, 1500).sort((x, y) => y.h - x.h).slice(0, 6);
      return bs.map(b => ({ b, wall: W.wallSpot(b) })).filter(e => e.wall);
    }
    const used = usedBuildings();
    const list = W.buildingsNear(p.x, p.z, 900).filter(b => filter(b) && !used.some(u => Math.hypot(u.x - b.cx, u.z - b.cz) < 25))
      .sort((x, y) => Math.hypot(x.cx - p.x, x.cz - p.z) - Math.hypot(y.cx - p.x, y.cz - p.z));
    const out = [];
    for (const b of list) { if (out.length >= 6) break; const w = W.wallSpot(b); if (w) out.push({ b, wall: w }); }
    return out;
  }
  function addressOf(x, z) {
    const hn = W.housenumbersNear(x, z, 40).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    const st = W.streetAt(x, z) || (hn ? W.streetAt(hn.x, hn.z) : '') || nearbyStreetName(x, z);
    if (st) return (hn ? hn.t + ' ' : '') + st;
    return hn ? 'number ' + hn.t + ' on a quiet street' : 'a quiet street';
  }
  // The closest named street within ~80 m (streetAt only looks 14 m around a point).
  function nearbyStreetName(x, z) {
    for (const r of [20, 40, 60, 80]) {
      for (let a = 0; a < 12; a++) {
        const n = W.streetAt(x + Math.cos(a * Math.PI / 6) * r, z + Math.sin(a * Math.PI / 6) * r);
        if (n) return n;
      }
    }
    return '';
  }
  G.addressOf = addressOf;
  G.moveHome = async function (tier, claim) {   // claim: the number of a set of keys you had before (save.deeds)
    const a = D.APARTMENTS[tier], free = claim != null, cost = free ? 0 : a.cost, had = homes().length;
    if (save.money < cost) { U.toast('You need ' + fmt$(a.cost) + '.'); return; }
    const cands = aptCandidates(tier);
    if (!cands.length) { U.toast('The movers couldn\'t find a building like that nearby. Try another neighbourhood street.'); return; }
    let i = 0;
    for (;;) {
      const c = cands[i % cands.length];
      const addr = addressOf(c.wall.street.x, c.wall.street.z);
      const floor = c.b.h > 12 ? ', floor ' + Math.max(2, Math.floor(c.b.h / 3.3)) : '';
      const v = await U.choose({ who: null, title: a.e + ' ' + a.n, text: 'The movers found a place at ' + addr + floor + ' (' + Math.round(Math.hypot(c.b.cx - P().x, c.b.cz - P().z)) + ' m away, ' + Math.round(c.b.h) + ' m tall).\n' + (free ? 'You paid for one before, so this one is yours.' + (a.rent ? ' ' + fmt$(a.rent) + ' rent per day.' : '') : a.rent ? fmt$(a.cost) + ' to move in, ' + fmt$(a.rent) + ' rent per day.' : 'Buy it for ' + fmt$(a.cost) + '. No rent!') + (had > 1 ? '\nYour other homes stay yours.' : ''),
        opts: [{ t: '🔑 Take it', v: 'y' }].concat(cands.length > 1 ? [{ t: '🔄 Show another', v: 'next' }] : []).concat([{ t: 'Cancel', v: 'n' }]) });
      if (v === 'next') { i++; continue; }
      if (v !== 'y') return;
      save.money -= cost; if (free) save.deeds.splice(claim, 1);
      const q = ll(c.wall.street.x, c.wall.street.z);
      let n = 1; while (homes().some(h => h.id === 'h' + n)) n++;
      save.apt = { id: 'h' + n, tier, lat: q.lat, lon: q.lon, label: addr, bh: Math.round(c.b.h) }; homes().push(Object.assign({}, save.apt));
      placeHomeFlag(); G.goHome(save.apt.id);   // the arrow shows the way to the new door
      addHappy(a.happy);
      G.sfx.done(); U.confetti();
      U.banner(a.e + ' Home sweet home!', a.n + ' at ' + addr + '. Follow the arrow, press E at the door.', 'done');
      log('Moved to a ' + a.n + ' at ' + addr, a.e);
      dirty(true);
      return;
    }
  };
  // a flag at every home of yours: pink 🏠 where you live, violet for the others. They follow the door, once a second.
  const flags = new Map();
  function homeFlag(live, e) {
    const THREE = W.THREE, col = live ? 0xff5c8a : 0x8b6bff, g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7, 8).translate(0, 3.5, 0), W.seeThrough(new THREE.MeshLambertMaterial({ color: 0xeeeeee })));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.3).translate(1, 0, 0), new THREE.MeshBasicMaterial({ map: W.emojiTex(e, live ? '#ff5c8a' : '#8b6bff'), side: THREE.DoubleSide, transparent: true })); W.seeThrough(cloth.material);
    cloth.position.y = 6.3;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 90, 10, 1, true).translate(0, 45, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: live ? 0.3 : 0.14, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(pole, cloth, beam); g.userData.cloth = cloth; W.scene.add(g); return g;
  }
  function placeHomeFlag() {
    const want = new Set();
    for (const h of homes()) {
      const live = h.id === save.apt.id, key = h.id + (live ? '+' : '');
      if (h.id === 'couch' && !live) continue;   // Max's couch is only on the phone
      want.add(key); let f = flags.get(key); if (!f) flags.set(key, f = homeFlag(live, live ? '🏠' : D.APARTMENTS[h.tier].e));
      const o = doorOf(h); f.position.set(o.fx, W.standAt(o.fx, o.fz), o.fz); f.visible = o.ok || Math.hypot(o.x - P().x, o.z - P().z) > 60;
    }
    for (const [k, f] of flags) if (!want.has(k)) { W.scene.remove(f); f.traverse(o => { if (o.geometry) o.geometry.dispose(); }); flags.delete(k); }
  }
  // ---- what the phone does with them
  G.liveAt = function (id) { const h = homes().find(q => q.id === id); if (!h || h.id === save.apt.id) return; save.apt = Object.assign({}, h); placeHomeFlag(); U.toast(D.APARTMENTS[h.tier].e + ' You live at ' + h.label + ' now.'); log('Moved back to ' + h.label, D.APARTMENTS[h.tier].e); dirty(true); };
  G.giveUpHome = async function (id) {   // rented places only
    const h = homes().find(q => q.id === id), a = h && D.APARTMENTS[h.tier]; if (!h || !a.rent || h.id === save.apt.id) return;
    if (await U.choose({ who: null, title: a.e + ' ' + a.n, text: 'Hand back the keys of ' + h.label + '? You save ' + fmt$(a.rent) + ' a day.', opts: [{ t: 'Hand them back', v: 'y' }, { t: 'Keep it', v: 'n' }] }) !== 'y') return;
    save.homes = homes().filter(q => q !== h); placeHomeFlag(); dirty(true);
  };
  G.goHome = function (id) { const h = homes().find(q => q.id === id); if (!h) return; const o = doorOf(h); save.track = null; G.marks().nav = null; rt.pinGoal = Object.assign(ll(o.x, o.z), { name: h.id === save.apt.id ? 'Home' : D.APARTMENTS[h.tier].n, home: id }); rt.goalDirty = true; dirty(); return h; };
  G.taxiFare = h => { const d = dist(xz(h), P()); return Math.round(5 + d / 1000 * 3); };
  G.taxiHome = async function (id) {
    const h = homes().find(q => q.id === id); if (!h) return; const pay = G.taxiFare(h);
    if (save.money < pay) { U.toast('The taxi costs ' + fmt$(pay) + '.'); return; }
    if (rt.race || rt.chase || (G.fun && (G.fun.dying || G.fun.chasers.length))) { U.toast('Not now!'); return; }
    if (G.hero && G.hero.borrowed) G.hero.park(); save.money -= pay; G.sfx.cash();
    await travel(xz(h), '🚕 ' + h.label + ', please!'); homeAt.delete(h.lat + ',' + h.lon); const o = doorOf(h); W.teleport(o.wx, o.wz, Math.atan2(-(o.x - o.wx), -(o.z - o.wz))); placeHomeFlag();
  };
  G.claimHome = i => { const q = (homes(), save.deeds || [])[i]; if (q) G.moveHome(q.tier, i); };
  G.enterHome = h => (G.home ? G.home.enter(h) : U.homePanel());

  // ------------------------------------------------------------------ businesses
  G.bizIncome = id => { const b = save.biz[id], d = BIZ[id]; return b ? d.income * (1 + 0.6 * ((b.lvl || 1) - 1)) * G.incomeMul(id) : 0; };
  G.bizCap = id => G.bizIncome(id) * 4;
  G.upgradeCost = id => { const b = save.biz[id], d = BIZ[id]; return Math.round(d.cost * [0.5, 1, 2, 4][(b.lvl || 1) - 1]); };
  G.managerCost = id => Math.round(BIZ[id].cost * 0.8 + 100);
  G.buyBiz = async function (id) {
    const d = BIZ[id];
    if (save.biz[id]) return;
    if (save.money < d.cost) { U.toast('You need ' + fmt$(d.cost) + '.'); return; }
    const p = P();
    const fb = freeBuilding(p.x, p.z, 15, 350) || freeBuilding(p.x, p.z, 0, 800);
    if (!fb) { U.toast('No free storefront nearby. Walk to a busier street and try again.'); return; }
    const addr = addressOf(fb.street.x, fb.street.z);
    const name = await U.ask('Name your ' + d.n.toLowerCase() + ' (opening at ' + addr + ')', save.name + '\'s ' + d.n);
    if (name == null) return;
    save.money -= d.cost;
    const q = ll(fb.street.x, fb.street.z), w = ll(fb.wall.x, fb.wall.z);
    save.biz[id] = { lvl: 1, mgr: false, name: (name || d.n).slice(0, 32), lat: q.lat, lon: q.lon, wlat: w.lat, wlon: w.lon, nx: fb.wall.nx, nz: fb.wall.nz, till: 0, earned: 0, since: save.day, addr };
    G.sfx.done(); U.confetti();
    U.banner(d.e + ' Grand opening!', save.biz[id].name + ' at ' + addr, 'done');
    log('Opened ' + save.biz[id].name, d.e);
    addXp(Math.min(2000, 30 + d.cost / 50));
    buildBizSign(id);
    dirty(true);
  };
  G.upgradeBiz = function (id) {
    const b = save.biz[id];
    if (!b || b.lvl >= 5) return;
    const c = G.upgradeCost(id);
    if (save.money < c) { U.toast('You need ' + fmt$(c) + '.'); return; }
    save.money -= c; b.lvl++;
    G.sfx.cash(); U.feed(BIZ[id].e, BIZ[id].up[b.lvl - 2] + '! Level ' + b.lvl);
    log(b.name + ': ' + BIZ[id].up[b.lvl - 2], '⬆️');
    buildBizSign(id); dirty(true);
  };
  G.hireManager = function (id) {
    const b = save.biz[id], c = G.managerCost(id);
    if (!b || b.mgr) return;
    if (save.money < c) { U.toast('You need ' + fmt$(c) + '.'); return; }
    save.money -= c; b.mgr = true;
    if (b.till) { addMoney(b.till, 'from the till'); b.till = 0; }
    U.feed('🧑‍💼', 'Manager hired at ' + b.name); log('Hired a manager at ' + b.name, '🧑‍💼'); dirty(true);
  };
  G.collectTill = function (id) {
    const b = save.biz[id];
    if (!b || b.till < 1) return;
    const amt = Math.floor(b.till);
    b.till -= amt; b.earned += amt;
    addMoney(amt, 'from ' + b.name); G.sfx.cash(); if (G.hero) G.hero.did('biz');
  };
  function accrue(min) { // business + turf income for `min` game minutes
    for (const id of Object.keys(save.biz)) {
      const b = save.biz[id], inc = G.bizIncome(id) * min / 60;
      if (b.mgr) { earn(inc); b.earned += inc; bump('earned', inc); }
      else b.till = Math.min(G.bizCap(id), (b.till || 0) + inc);
    }
    const turfInc = G.turfIncome() * min / 60;
    if (turfInc) { earn(turfInc); bump('earned', turfInc); }
  }
  G.startRush = function (id) {
    const b = save.biz[id], d = BIZ[id];
    if (!b) return;
    if (b.rushDay === save.day) { U.toast('One rush hour per day per business. Come back tomorrow!'); return; }
    if (G.activeMissions().some(x => x.startsWith('rush-'))) { U.toast('Finish your current rush first!'); return; }
    b.rushDay = save.day;
    const item = d.deliver === 'lemonade' || d.deliver === 'coffee' ? 'package' : d.deliver === 'dog' ? null : d.deliver;
    const mid = 'rush-' + id + '-' + save.day;
    const tip = Math.round(G.bizIncome(id) * 0.6 + 15);
    const steps = item ? [{ do: 'deliver', item, to: 'addr', n: 3, time: 200, text: 'Rush hour! Deliver 3 orders ({n} left)' }]
      : [{ do: 'escort', who: 'rex', to: 'park', text: 'Walk a customer\'s dog to {place}' }];
    save.dyn[mid] = { id: mid, title: d.e + ' Rush hour at ' + b.name, giver: 'priya', at: 'home', intro: [], steps, outro: [], reward: { money: tip * 3, xp: 40 + Math.round(tip / 4) }, rush: id };
    save.track = mid;
    accept(mid);
    U.banner(d.e + ' Rush hour!', 'Orders are flying in. Follow the arrow!', 'level');
  };
  function nearestBiz() {
    const p = P(); let best = null, bd = 1e9;
    for (const id of Object.keys(save.biz)) { const q = xz(save.biz[id]); const d = dist(q, p); if (d < bd) { bd = d; best = { id, x: q.x, z: q.z, name: save.biz[id].name }; } }
    return best;
  }
  function buildBizSign(id) {
    const b = save.biz[id], d = BIZ[id], THREE = W.THREE;
    const old = rt.signs.get(id);
    if (old) W.scene.remove(old);
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#6b4eff'; g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#ffc21f'; g.fillRect(0, 140, 512, 20);
    g.font = '84px "cft-emoji","Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textBaseline = 'middle'; g.fillText(d.e, 18, 76);
    g.fillStyle = '#fff'; g.font = '800 44px Fredoka, Nunito, system-ui'; g.fillText(b.name.slice(0, 18), 122, 60, 375);
    g.font = '700 26px Nunito, system-ui'; g.fillStyle = '#ffe9a8'; g.fillText('★'.repeat(b.lvl) + '  open', 124, 112);
    const tex = new THREE.CanvasTexture(c);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.06, 0.12), [new THREE.MeshLambertMaterial({ color: 0x3d2a9e }), new THREE.MeshLambertMaterial({ color: 0x3d2a9e }),
      new THREE.MeshLambertMaterial({ color: 0x3d2a9e }), new THREE.MeshLambertMaterial({ color: 0x3d2a9e }), new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]); sign.material.forEach(m => W.seeThrough(m));
    const grp = new THREE.Group();
    sign.position.y = 3.3; grp.add(sign);
    const coin = W.emojiSprite('💰', 1.1); coin.position.y = 4.6; grp.add(coin); grp.userData.coin = coin;
    const w = xz({ lat: b.wlat, lon: b.wlon });
    grp.position.set(w.x + b.nx * 0.25, W.groundAt(w.x + b.nx * 1.5, w.z + b.nz * 1.5), w.z + b.nz * 0.25);
    grp.rotation.y = Math.atan2(b.nx, b.nz);
    W.scene.add(grp);
    rt.signs.set(id, grp);
  }
  function updateSigns() {
    for (const [id, g] of rt.signs) {
      const b = save.biz[id]; if (!b) continue;
      g.userData.coin.visible = !b.mgr && b.till > G.bizCap(id) * 0.15;
      g.userData.coin.position.y = 4.6 + Math.sin(rt.t * 3) * 0.15;
    }
  }

  // ------------------------------------------------------------------ turf
  const turfIdOf = (x, z) => Math.floor((x + TURF / 2) / TURF) + '_' + Math.floor((z + TURF / 2) / TURF);
  G.turfIdOf = turfIdOf;
  function turfIJ(id) { const [i, j] = id.split('_').map(Number); return { i, j }; }
  function turfBounds(id) { const { i, j } = turfIJ(id); return { x0: i * TURF - TURF / 2, z0: j * TURF - TURF / 2, x1: i * TURF + TURF / 2, z1: j * TURF + TURF / 2 }; }
  // What a block looks like on the map and where its boss waits: the few houses its posters hang on (2026-12-30, the user: "isn't a
  // block just a few houses?"), not the whole 300 m square of the grid it was found in.
  function turfBox(id) {
    const t = save.turf[id]; if (!t || !t.spots) return turfBounds(id);
    const q = t.spots.map(s => xz({ lat: s[0], lon: s[1] })), X = q.map(a => a.x), Z = q.map(a => a.z), m = 18;
    return { x0: Math.min(...X) - m, z0: Math.min(...Z) - m, x1: Math.max(...X) + m, z1: Math.max(...Z) + m };
  }
  G.turfBounds = turfBox;
  function turfCenter(id) { const { i, j } = turfIJ(id); return { x: i * TURF, z: j * TURF }; }
  function turfMid(id) { const b = turfBox(id); return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }; }
  const turfRing = id => { const { i, j } = turfIJ(id); return Math.max(Math.abs(i), Math.abs(j)); };
  G.turfRing = turfRing;
  function turfCrew(id) { if (id === '0_0') return 'grannies'; const { i, j } = turfIJ(id); return D.CREWS[Math.floor(hash(i * 7349 + j * 9157 + 11) * D.CREWS.length)].id; }
  G.turfCrew = turfCrew;
  G.turfIncome = () => Object.keys(save.turf).filter(t => save.turf[t].own).reduce((a, t) => a + (15 + 10 * turfRing(t)) * (1 + stat('cred') * 0.02), 0) * (1 + (G.rpg ? G.rpg.bonus('turf') : 0));
  G.turfNeed = id => 1 + turfRing(id) * 3;
  // the crew that holds a block now (a rival may have taken it: 2026-12-30, the boss on the street was another one than in the fight)
  function crewAt(id) { const t = save.turf[id]; return CREW[t && t.crew || turfCrew(id)]; }
  // Every boss who waits for you: all four posters of the block tagged, not beaten yet. ok = you have the street cred. Ready ones first, then the
  // nearest (2026-12-30, the user: "i have tagged a lot of walls, make sure the player can identify which bosses are waiting"). Maps, phone, arrow.
  G.bosses = function () {
    const p = P(), cred = stat('cred'), out = [];
    for (const id of Object.keys(save.turf)) {
      const t = save.turf[id]; if (t.own || !t.spots || !t.tags || t.tags.length < 4 || t.tags.some(x => !x) || rt.chase && rt.chase.turf === id) continue;
      const c = crewAt(id), at = (rt.spots && rt.spots.get('boss@' + id)) || turfMid(id), need = G.turfNeed(id);
      out.push({ id, x: at.x, z: at.z, n: c.boss, e: c.e, crew: c, ch: c.ch, block: t.name, need, ok: cred >= need, d: Math.hypot(at.x - p.x, at.z - p.z) });
    }
    return out.sort((a, b) => b.ok - a.ok || a.d - b.d);
  };
  G.goBoss = function (id) { const b = G.bosses().find(q => q.id === id); if (!b) return null; save.track = null; G.marks().nav = null; rt.pinGoal = Object.assign(ll(b.x, b.z), { name: 'Challenge ' + b.n, boss: id }); rt.goalDirty = true; dirty(); return b; };
  // A poster can be tagged only if the player can stand within reach (3.5 m) of it: free ground just outside the wall,
  // a clear straight walk from the street, and still close enough after the walls push the player out.
  // (A spot on Notre-Dame Ouest in Old Montreal sat where an attached building covered the ground, Nov 2026.)
  function spotReachable(w) {
    for (const out of [1.2, 2]) {
      const ox = w.x + w.nx * out, oz = w.z + w.nz * out;
      if (W.heightAt(ox, oz)) continue;
      const sx = w.street.x, sz = w.street.z, n = Math.max(2, Math.ceil(Math.hypot(sx - ox, sz - oz) / 1.5));
      let clear = true;
      for (let i = 1; i < n && clear; i++) if (W.heightAt(ox + (sx - ox) * i / n, oz + (sz - oz) * i / n)) clear = false;
      if (!clear) continue;
      const pos = { x: ox, z: oz };
      W.collide(pos);
      if (Math.hypot(pos.x - w.x, pos.z - w.z) < 3) return true;
    }
    return false;
  }
  G.spotReachable = spotReachable;
  // Wall spots in a turf that can hold a poster, in a fixed order for that turf.
  function turfWalls(id) {
    const bnd = turfBounds(id), c = turfCenter(id);
    const bs = W.buildingsNear(c.x, c.z, TURF * 0.75).filter(b => b.cx > bnd.x0 + 10 && b.cx < bnd.x1 - 10 && b.cz > bnd.z0 + 10 && b.cz < bnd.z1 - 10 && b.area > 80)
      .sort((a, b) => hash(Math.round(a.cx * 3 + a.cz * 7)) - hash(Math.round(b.cx * 3 + b.cz * 7)));
    const out = [];
    for (const b of bs) {
      const w = W.wallSpot(b);
      if (!w || Math.hypot(w.street.x - w.x, w.street.z - w.z) > 25 || !spotReachable(w)) continue;
      out.push(w);
    }
    return out;
  }
  const spotRow = s => { const a = ll(s.x, s.z); return [Math.round(a.lat * 1e6) / 1e6, Math.round(a.lon * 1e6) / 1e6, Math.round(s.nx * 100) / 100, Math.round(s.nz * 100) / 100]; };
  // Saves made before the reach check can hold a spot nobody can get to: once the area is loaded, move those posters.
  function fixTurfSpots(id, t) {
    rt.spotsOk = rt.spotsOk || {};
    if (rt.spotsOk[id]) return;
    const bad = [];
    let looked = 0;
    t.spots.forEach((s, k) => {
      if (t.tags[k]) return;
      const q = xz({ lat: s[0], lon: s[1] }), st = W.nearestWalk(q.x, q.z, 40);
      if (!st || !W.buildingsNear(q.x, q.z, 30).length) return;  // not loaded yet: look again later
      looked++;
      if (!spotReachable({ x: q.x, z: q.z, nx: s[2], nz: s[3], street: st })) bad.push(k);
    });
    if (!looked) return;
    rt.spotsOk[id] = true;
    if (!bad.length) return;
    const taken = t.spots.filter((s, k) => bad.indexOf(k) < 0).map(s => xz({ lat: s[0], lon: s[1] }));
    const mid = turfMid(id), walls = turfWalls(id).sort((a, b) => Math.hypot(a.x - mid.x, a.z - mid.z) - Math.hypot(b.x - mid.x, b.z - mid.z));
    for (const w of walls) {
      if (!bad.length) break;
      if (taken.some(s => Math.hypot(s.x - w.x, s.z - w.z) < D.TUNE.turf.gap)) continue;
      t.spots[bad.shift()] = spotRow(w);
      taken.push(w);
    }
    for (const [k, m] of rt.posters) if (k.indexOf(id + ':') === 0) { W.scene.remove(m); rt.posters.delete(k); }
    dirty();
  }
  // Four walls on houses next to each other: the tightest group in the square, wider only where houses are few.
  function closeWalls(id) {
    const walls = turfWalls(id), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    for (const reach of D.TUNE.turf.reach) {
      let best = null, bs = 1e9;
      for (const a of walls.slice(0, 40)) {
        const got = [a];
        for (const w of walls.filter(w => w !== a && far(w, a) <= reach).sort((u, v) => far(u, a) - far(v, a))) { if (got.every(g => far(g, w) >= D.TUNE.turf.gap)) got.push(w); if (got.length === 4) break; }
        if (got.length === 4 && far(got[3], a) < bs) { bs = far(got[3], a); best = got; }
      }
      if (best) return best;
    }
    return null;
  }
  // Makes sure a turf has its 4 crew posters (on real walls) once the area is loaded.
  function ensureTurf(id) {
    let t = save.turf[id];
    if (t && t.spots && t.near) { fixTurfSpots(id, t); return t; }
    rt.turfFail = rt.turfFail || {};
    if (rt.turfFail[id] && rt.t - rt.turfFail[id] < 20) return null;
    rt.turfFail[id] = rt.t;
    const spots = closeWalls(id);
    if (!spots) return t && t.spots ? t : null;
    // a block from an older save: its posters move together, and what you tagged stays tagged
    if (t && t.spots) { const n = t.tags.filter(Boolean).length; t.tags = [0, 1, 2, 3].map(k => k < n ? 1 : 0); for (const [k, m] of rt.posters) if (k.indexOf(id + ':') === 0) { W.scene.remove(m); rt.posters.delete(k); } }
    const names = {};
    for (const s of spots) { const n = W.streetAt(s.street.x, s.street.z); if (n) names[n] = (names[n] || 0) + 1; }
    const top = Object.keys(names).sort((a, b) => names[b] - names[a])[0];
    t = save.turf[id] = Object.assign(save.turf[id] || {}, {
      name: (top ? top.replace(/^(Rue|Avenue|Boulevard|Street|St\.?|Avenue de la|Rue de la|Rue du|Rue des)\s+/i, '') : 'Block ' + id) + ' block',
      crew: (t && t.crew) || turfCrew(id), own: !!(t && t.own), tags: (t && t.tags) || (t && t.own ? [1, 1, 1, 1] : [0, 0, 0, 0]),
      spots: spots.map(spotRow), near: 1,
    });
    dirty();
    return t;
  }
  let turfTimer = 0;
  function updateTurf(dt) {
    turfTimer -= dt;
    if (turfTimer > 0) return;
    turfTimer = 1.2;
    if (!(save.m['c6-luna'] && save.m['c6-luna'].s !== 'open')) { for (const [k, m] of rt.posters) { W.scene.remove(m); rt.posters.delete(k); } return; }
    const p = P(), here = turfIdOf(p.x, p.z);
    const { i, j } = turfIJ(here);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const id = (i + a) + '_' + (j + b), c = turfCenter(id);
      if (Math.hypot(c.x - p.x, c.z - p.z) < 420) ensureTurf(id);
    }
    if (!rt.bossTold) { rt.bossTold = true; const n = G.bosses().filter(b => b.ok).length; if (n) U.feed('⚔️', n === 1 ? 'A boss is waiting for you: ⚔️ on the map' : n + ' bosses are waiting for you: ⚔️ on the map, 🏳️ Turf on the phone'); }
    // posters within 260 m
    const want = new Set();
    for (const id of Object.keys(save.turf)) {
      const t = save.turf[id];
      if (!t.spots) continue;
      t.spots.forEach((s, k) => {
        const q = xz({ lat: s[0], lon: s[1] });
        if (Math.hypot(q.x - p.x, q.z - p.z) > 260) return;
        const key = id + ':' + k + ':' + (t.tags[k] ? 1 : 0) + (t.rival === k ? 'r' : '');
        want.add(key);
        if (!rt.posters.has(key)) rt.posters.set(key, makePoster(t, k, q, s[2], s[3]));
      });
    }
    for (const [k, m] of rt.posters) if (!want.has(k)) { W.scene.remove(m); rt.posters.delete(k); }
  }
  const posterTex = new Map(), TAGW = 512, TAGH = 680;
  // What you spray: the game's own icon (2026-12-30, the user: "the symbol i should be tagging with should be the icon of the app"),
  // with the soft edge, the specks and the drips of a spray can, and your name under it.
  const POST_Y = 2.4;   // its middle: above the stone base of the houses
  let artP = null, artName = '';
  function tagArt() {
    const who = (save.name || 'You').slice(0, 10); if (artP && artName === who) return artP; artName = who;
    return artP = new Promise(res => {
      const im = new Image(), done = ok => {
        const c = document.createElement('canvas'); c.width = TAGW; c.height = TAGH; const g = c.getContext('2d');
        let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        for (let i = 0; i < 90; i++) { const a = R() * 6.283, x = 256 + Math.cos(a) * (165 + R() * 50), y = 250 + Math.sin(a) * (165 + R() * 50), r = 26 + R() * 34, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 3 ? 'rgba(107,78,255,.5)' : 'rgba(255,92,138,.5)'); q.addColorStop(1, 'rgba(107,78,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
        for (let i = 0; i < 26; i++) { const x = 30 + i / 25 * 452, y = 545 + Math.sin(i * 2.1) * 26, q = g.createRadialGradient(x, y, 10, x, y, 92); q.addColorStop(0, i % 4 ? 'rgba(107,78,255,.95)' : 'rgba(150,90,255,.95)'); q.addColorStop(1, 'rgba(107,78,255,0)'); g.fillStyle = q; g.fillRect(x - 92, y - 92, 184, 184); }   // over the crew's name
        for (let i = 0; i < 160; i++) { const a = R() * 6.283, d = 195 + R() * R() * 90; g.fillStyle = ['#6b4eff', '#ff5c8a', '#ffc21f', '#ffffff'][i % 4]; g.beginPath(); g.arc(256 + Math.cos(a) * d, 250 + Math.sin(a) * d, 1 + R() * 3.4, 0, 6.3); g.fill(); }
        for (const [x, l, w, col] of [[118, 92, 11, '#ff5c8a'], [176, 48, 8, '#ff5c8a'], [262, 74, 10, '#1f1a3d'], [346, 112, 12, '#ff5c8a'], [402, 40, 7, '#6b4eff']]) { g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, 410, w, l, w / 2); g.arc(x, 410 + l, w * 0.72, 0, 6.3); g.fill(); }
        if (ok) g.drawImage(im, 66, 60, 380, 380); else { g.fillStyle = '#6b4eff'; g.fillRect(66, 60, 380, 380); }
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#1f1a3d'; g.fillStyle = '#ffc21f'; g.font = '800 84px Fredoka, Nunito, sans-serif'; g.lineWidth = 20; g.strokeText(who, 256, 556, 470); g.fillText(who, 256, 556, 470);
        g.fillStyle = '#fff'; g.font = '700 44px Fredoka, Nunito, sans-serif'; g.lineWidth = 13; g.strokeText('was here ★', 256, 632); g.fillText('was here ★', 256, 632); res(c);
      };
      im.onload = () => done(true); im.onerror = () => done(false); im.src = '_/theme/icon.svg';
    });
  }
  // The can (or the sponge, on a rival's tag) goes over the wall in rows, and what it passes changes. Real time, like U.progress.
  async function paintWall(id, k, sponge) {
    const t = save.turf[id], s = t.spots[k], q = xz({ lat: s[0], lon: s[1] }), nx = s[2], nz = s[3], p = P(), T = W.tagPose, art = await tagArt();
    const old = posterTexture(t.rival === k ? t.rivalCrew || t.crew : t.crew).image, key = [...rt.posters.keys()].find(x => x.startsWith(id + ':' + k + ':')), mesh = key && rt.posters.get(key);
    const c = document.createElement('canvas'); c.width = TAGW; c.height = TAGH; const g = c.getContext('2d'), m = document.createElement('canvas'); m.width = TAGW; m.height = TAGH; const mg = m.getContext('2d'), l = document.createElement('canvas'); l.width = TAGW; l.height = TAGH; const lg = l.getContext('2d');
    const tex = new W.THREE.CanvasTexture(c), draw = () => { g.drawImage(old, 0, 0, TAGW, TAGH); lg.globalCompositeOperation = 'source-over'; lg.clearRect(0, 0, TAGW, TAGH); lg.drawImage(art, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(m, 0, 0); g.drawImage(l, 0, 0); tex.needsUpdate = true; };
    draw(); if (mesh) mesh.material.map = tex;
    const x0 = p.x, z0 = p.z, x1 = q.x + nx * 0.95, z1 = q.z + nz * 0.95, face = Math.atan2(nx, nz), yaw0 = W.cam.yaw, turn = Math.atan2(Math.sin(face + 0.5 - yaw0), Math.cos(face + 0.5 - yaw0));
    const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, cols = [0x6b4eff, 0x6b4eff, 0xffffff, 0xff5c8a, 0xffc21f], ROWS = 5, COME = 0.35, RATTLE = sponge ? 0 : 0.5, PAINT = 1.9, was = W.controls.enabled;
    const y0 = W.groundAt(q.x + nx, q.z + nz) + POST_Y, rx = Math.cos(face), rz = -Math.sin(face); let lx = null, ly = 0, hiss = 0, rattle = 0, fx = 0, last = performance.now(), dead = false;
    W.controls.enabled = false; T.sponge = !!sponge; T.x = T.y = 0; T.shake = sponge ? 0 : 1; T.col = cols[0]; T.on = true; rt.painting = true;
    try {
      await new Promise(res => {
        const t1 = performance.now(), tick = () => {
          const now = performance.now(), e = (now - t1) / 1000, dt = Math.min(0.1, (now - last) / 1000), go = ease(e / COME); last = now; if (dead || !alive || !rt.painting) return res();
          p.x = x0 + (x1 - x0) * go; p.z = z0 + (z1 - z0) * go; W.player.face = face; W.cam.yaw = yaw0 + turn * ease(e / 0.6);
          const f = (e - COME - RATTLE) / PAINT; T.shake = f < 0 && !sponge ? 1 : Math.max(0, T.shake - dt * 8);
          if (f < 0 && !sponge && G.chaos) { rattle -= dt; if (rattle <= 0 && e > 0.1) { rattle = 0.075; G.chaos.synth.noise(0.03, 0.09, 3800 + Math.random() * 1500, 6); } }
          if (f >= 0) {
            const v = Math.min(1, f) * ROWS, row = Math.min(ROWS - 1, v | 0), u = v - row, sx = (row % 2 ? 1 - u : u) * TAGW, sy = (row + 0.5) / ROWS * TAGH + Math.sin(u * 19) * 14;
            mg.fillStyle = '#000'; const n = lx == null ? 1 : Math.max(1, Math.ceil(Math.hypot(sx - lx, sy - ly) / 26)); if (lx == null) { lx = sx; ly = sy; }
            for (let i = 1; i <= n; i++) { const X = lx + (sx - lx) * i / n, Y = ly + (sy - ly) * i / n, r = 112, h = mg.createRadialGradient(X, Y, 30, X, Y, r); h.addColorStop(0, 'rgba(0,0,0,.95)'); h.addColorStop(1, 'rgba(0,0,0,0)'); mg.fillStyle = h; mg.fillRect(X - r, Y - r, r * 2, r * 2); }
            lx = sx; ly = sy; draw(); T.x += ((sx / TAGW - 0.5) * 2 - T.x) * Math.min(1, dt * 20); T.y += ((0.5 - sy / TAGH) * 2 - T.y) * Math.min(1, dt * 14); T.col = cols[row];
            hiss -= dt; fx -= dt; const wx = q.x + nx * 0.12 + rx * (sx / TAGW - 0.5) * 1.7, wz = q.z + nz * 0.12 + rz * (sx / TAGW - 0.5) * 1.7, wy = y0 + (0.5 - sy / TAGH) * 2.25;
            if (hiss <= 0 && G.chaos && f < 1) { hiss = sponge ? 0.2 : 0.11; G.chaos.synth.noise(sponge ? 0.12 : 0.2, 0.05, sponge ? 900 : 5200 + Math.random() * 1200, sponge ? 1.2 : 0.6); }
            if (fx <= 0 && f < 1) { fx = 0.03; W.paintMist(wx, wy, wz, sponge ? 0xffffff : cols[row]); }
          }
          if (f >= 1.12) return res(); requestAnimationFrame(tick);
        }; tick();
      });
    } finally { dead = true; T.on = false; rt.painting = false; W.controls.enabled = was; }
    setTimeout(() => tex.dispose(), 2500);   // the finished poster has its own picture by then
  }
  function posterTexture(kind) {
    if (posterTex.has(kind)) return posterTex.get(kind);
    const c = document.createElement('canvas'), mine = kind.startsWith('mine:'); c.width = mine ? TAGW : 256; c.height = mine ? TAGH : 340;
    const g = c.getContext('2d');
    if (mine) {   // your tag, sprayed over what the crew had there
      const t = new W.THREE.CanvasTexture(c), under = posterTexture(kind.slice(5)).image; posterTex.set(kind, t);
      g.drawImage(under, 0, 0, TAGW, TAGH); tagArt().then(art => { g.drawImage(art, 0, 0); t.needsUpdate = true; });
      return t;
    } else {
      const crew = CREW[kind];
      g.fillStyle = crew.color; g.fillRect(0, 0, 256, 340);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(12, 12, 232, 316);
      g.font = '140px "cft-emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(crew.e, 128, 130);
      g.fillStyle = '#fff'; g.font = '800 30px Fredoka, Nunito, sans-serif';
      const words = crew.n.replace('The ', '').split(' ');
      g.fillText(words.slice(0, 2).join(' '), 128, 255); if (words.length > 2) g.fillText(words.slice(2).join(' '), 128, 292);
    }
    const t = new W.THREE.CanvasTexture(c);
    posterTex.set(kind, t);
    return t;
  }
  function makePoster(t, k, q, nx, nz) {
    const THREE = W.THREE;
    const rival = t.rival === k;
    const tagged = t.tags[k] && !rival;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.25), new THREE.MeshBasicMaterial({ map: posterTexture(tagged ? 'mine:' + t.crew : rival ? t.rivalCrew || t.crew : t.crew), side: THREE.DoubleSide }));
    m.position.set(q.x + nx * 0.1, W.groundAt(q.x + nx, q.z + nz) + POST_Y, q.z + nz * 0.1);
    m.rotation.y = Math.atan2(nx, nz);
    W.scene.add(m);
    return m;
  }
  // One block at a time: the one you started (else the nearest), then its boss, and only then another block. It used to be the nearest
  // poster of ANY block, which led from one half-done block into the next (2026-12-30, the user: "i seem to have tagged 20 posters").
  function nearestTagTarget(tagOnly) {
    const p = P(); let id = null, bd = 1e9, boss = null, bb = 1e9;
    for (const x of Object.keys(save.turf)) {
      const t = save.turf[x]; if (!t.spots || t.own) continue;
      const n = t.tags.filter(Boolean).length, d = dist(turfMid(x), p);
      if (n === t.spots.length) { if (d < bb && stat('cred') >= G.turfNeed(x)) { bb = d; boss = x; } continue; }
      const v = n && d < 1500 ? d - 1e6 : d; if (v < bd) { bd = v; id = x; }
    }
    if (boss && (!tagOnly || !id)) { const c = (rt.spots && rt.spots.get('boss@' + boss)) || turfMid(boss); return { x: c.x, z: c.z, label: 'Challenge ' + CREW[save.turf[boss].crew].boss, e: '⚔️' }; }
    if (!id) return null;
    const t = save.turf[id], n = t.tags.filter(Boolean).length; let best = null; bd = 1e9;
    t.spots.forEach((s, k) => { if (t.tags[k]) return; const q = xz({ lat: s[0], lon: s[1] }), d = dist(q, p); if (d < bd) { bd = d; best = { x: q.x, z: q.z, label: 'Tag the ' + CREW[t.crew].n + ' poster (' + (n + 1) + '/' + t.spots.length + ')', e: '🎨' }; } });
    return best;
  }
  function rivalTarget() {
    for (const id of Object.keys(save.turf)) { const t = save.turf[id]; if (t.own && t.rival != null) { const s = t.spots[t.rival]; const q = xz({ lat: s[0], lon: s[1] }); return { x: q.x, z: q.z, label: 'Clean the rival tag', e: '🧽' }; } }
    return null;
  }
  G.rivalTarget = rivalTarget;
  function ensureRival() {
    if (rivalTarget()) return;
    const owned = Object.keys(save.turf).filter(id => save.turf[id].own);
    if (!owned.length) return;
    const p = P();
    owned.sort((a, b) => dist(turfCenter(a), p) - dist(turfCenter(b), p));
    const id = owned.find(x => x !== '0_0') || owned[0];
    const t = save.turf[id];
    t.rival = Math.floor(Math.random() * 4); t.rivalDay = save.day;
    t.rivalCrew = D.CREWS[Math.floor(Math.random() * D.CREWS.length)].id;
    U.banner('🚨 ' + CREW[t.rivalCrew].n + ' tagged ' + t.name + '!', 'Clean it before midnight tomorrow or lose the block.', 'fail');
    log(CREW[t.rivalCrew].n + ' tagged ' + t.name, '🚨');
    turfTimer = 0;
  }
  async function tagSpot(id, k) {
    const t = save.turf[id];
    if (t.own) {
      if (t.rival === k) {
        rt.busy = true;
        try { await paintWall(id, k, true); } finally { rt.busy = false; }
        t.rival = null; delete t.rivalCrew; bump('defends'); addStat('cred', 0.5); G.sfx.done(); U.feed('🧽', 'Clean! ' + t.name + ' is safe.'); turfTimer = 0; dirty();
      }
      return;
    }
    if (t.tags[k]) return;
    const free = isFriend('luna') && Math.random() < 0.34;
    if (!free && !has('spray')) { U.toast('You need a spray can 🎨. Find them on the street or buy them at hardware and gift shops.'); return; }
    rt.busy = true;
    try { await paintWall(id, k); } finally { rt.busy = false; }
    if (!free) giveItem('spray', -1);
    t.tags[k] = 1; bump('tags'); addStat('cred', 0.25, true); G.sfx.pick();
    const n = t.tags.filter(Boolean).length;
    U.feed('🎨', 'Tagged! ' + n + '/4 in ' + t.name);
    if (n === 4) {
      const need = G.turfNeed(id), ok = stat('cred') >= need;
      U.banner('⚔️ ' + CREW[t.crew].boss + ' wants a word', ok ? 'All four posters are yours. Find the boss in ' + t.name + ': the ⚔️ on your map.' : 'All four posters are yours. The boss talks to you from Street cred ' + need + '.', 'level');
      if (ok && !save.track && !rt.pinGoal && !(save.marks && save.marks.nav != null)) G.goBoss(id);   // nothing else to follow: the arrow leads there
    }
    turfTimer = 0; rt.actorTimer = 0;
    dirty();
  }
  async function challengeBoss(id) {
    const t = save.turf[id], crew = CREW[t.crew], ring = turfRing(id);
    rt.busy = true;
    let res = null;
    try {
      const need = G.turfNeed(id);
      const v = await U.choose({ who: null, name: crew.boss, e: crew.e, text: crew.taunt + '\n\nThis block needs Street cred ' + need + '. You have ' + Math.floor(stat('cred')) + '.',
        opts: [{ t: '⚔️ Challenge (' + { race: 'race', dance: 'dance-off', quiz: 'quiz', chase: 'chase', cred: 'cred check' }[crew.ch] + ')', v: 'go' }, { t: 'Not yet', v: 'n' }] });
      if (v !== 'go') return;
      if (stat('cred') < need) { await U.dialog({ who: null, name: crew.boss, e: crew.e, lines: [crew.boss + ': Come back when the street knows your name. (Street cred ' + need + ')'] }); return; }
      if (crew.ch === 'dance') res = (await U.dance(10 + ring * 2, 1 + ring * 0.08 * (isFriend('zoe') ? 0.85 : 1), null, { who: (rt.actors.get('boss@' + id) || {}).obj })) >= 0.7;
      else if (crew.ch === 'quiz') res = await U.quiz(bossQuiz(crew), 3, { n: crew.boss, e: crew.e });
      else if (crew.ch === 'cred') res = true;
      else if (crew.ch === 'race') { const a = rt.actors.get('boss@' + id); startRace({ key: 'turf-' + crew.id, n: 4 + ring, time: 60 + ring * 12, x: a ? a.x : P().x, z: a ? a.z : P().z, onWin: () => winTurf(id), onFail: () => U.banner(crew.boss + ' wins this time', 'Try again: back on the start line at once, or talk to them later.', 'fail') }); return; }
      else if (crew.ch === 'chase') { { const a = rt.actors.get('boss@' + id); startChase({ obj: a ? null : G.bossObj(crew), key: 'boss@' + id, crew, turf: id, from: a ? { x: a.x, z: a.z } : null, grabs: CH.grabs, name: crew.boss, taunt: 'Catch me if you can!', speed: Math.min(CH.max, CH.base + ring * CH.ring), time: CH.time, onWin: () => winTurf(id), onFail: () => U.banner(crew.boss + ' got away', 'Back on the old corner in a moment. Talk to them to try again.', 'fail') }); } return; }
    } finally { rt.busy = false; }
    if (res) winTurf(id); else if (res === false) U.banner(crew.boss + ' wins this round', 'Try again when you\'re ready.', 'fail');
  }
  // Questions for a quiz: first those you have not had, then the ones you had longest ago (2026-12-30, the user: "i keep answering the same
  // questions to beat local bosses"). save.quiz = short marks of the last ones asked, oldest first.
  const quizMark = q => { let h = 7; for (const c of q[0]) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
  G.quizPick = function (pool, n) {
    const had = save.quiz = save.quiz || [], at = new Map(had.map((k, i) => [k, i]));
    const l = pool.map(q => { const k = quizMark(q); return { q, k, a: at.has(k) ? at.get(k) : -1, r: Math.random() }; }).sort((a, b) => a.a - b.a || a.r - b.r).slice(0, n);
    save.quiz = had.filter(k => !l.some(e => e.k === k)).concat(l.map(e => e.k)).slice(-D.QUIZ_KEEP);
    dirty(); return l.map(e => e.q).sort(() => Math.random() - 0.5);
  };
  // a boss asks half about what they love, half about anything
  const bossQuiz = crew => { const own = { latte: 'coffee', oldmoney: 'posh', grannies: 'granny' }[crew.id]; return own ? G.quizPick(D.QUIZ[own], 2).concat(G.quizPick(D.QUIZ.trivia, 2)) : D.QUIZ.trivia; };
  function winTurf(id) {
    const t = save.turf[id], crew = CREW[t.crew];
    t.own = true; t.since = save.day; t.rival = null;
    bump('turfs');
    addStat('cred', 2, true); addXp(150 + turfRing(id) * 80); addHappy(3);
    G.sfx.done(); U.confetti();
    U.banner('🏳️‍🌈 ' + t.name + ' is yours!', crew.boss + ': ' + crew.lose + ' · +' + fmt$(15 + 10 * turfRing(id)) + '/hour', 'done');
    log('Took over ' + t.name + ' from ' + crew.n, '🏳️');
    turfTimer = 0; rt.actorTimer = 0;
    dirty(true);
  }

  // ------------------------------------------------------------------ metro
  const metroAt = m => Object.assign({ id: m.id, name: m.name }, xz(m));   // a station in the save, in metres
  // the stations you can ride to from here (pl = the one you stand in): each station once, never this one
  G.rides = function (pl) {
    const out = [], here = pl && Object.assign({ id: pl.id, name: pl.name }, pl.pin), st0 = here && (pl.st || W.stationOf(here));
    for (const m of save.metro) {
      const q = metroAt(m), st = W.stationOf(q);
      if (here && (m.id === pl.id || (st && st === st0) || W.sameMetro(here, q))) continue;
      if (!out.some(o => o.st ? o.st === st : W.sameMetro(o.q, q))) out.push({ m, q, st });
    }
    return out.map(o => o.m);
  };
  function visitMetro(pl) {
    if (save.metro.some(m => m.id === pl.id || (pl.st && W.stationOf(metroAt(m)) === pl.st))) return;
    const a = ll(pl.pin.x, pl.pin.z);
    save.metro.push({ id: pl.id, name: (G.fun && G.fun.stationName ? G.fun.stationName(pl) : pl.name) || W.streetAt(pl.pin.x, pl.pin.z) || 'Station', lat: a.lat, lon: a.lon });
    if (save.metro.length > 48) { const i = save.metro.findIndex(m => !m.blk); if (i >= 0) save.metro.splice(i, 1); }   // never a ticket
    U.feed('🚇', 'Station unlocked: ' + (pl.name || 'Metro'));
    dirty();
  }
  G.visitMetro = visitMetro;
  // One freed station is nowhere to go: its nearest neighbour opens as well (toxic round 4). Asked every second (cft-fun guardTick),
  // so it also comes when that neighbour's part of the map loads later, and for an older save with one station.
  G.secondStation = function () {
    if (!save.metro.length || G.rides(null).length !== 1) return null;
    const a = metroAt(save.metro[0]), sa = W.stationOf(a);
    let st = null, bd = 1e9; for (const q of W.stations()) { const d = Math.hypot(q.main.x - a.x, q.main.z - a.z); if (q !== sa && !(q.pl && q.pl.virtual) && d > 150 && d < bd) { bd = d; st = q; } }
    if (!st) return null;
    const at = st.pl && st.pl.spot ? st.pl.pin : st.main, l = ll(at.x, at.z), name = st.name || W.streetAt(at.x, at.z) || 'Next stop';
    save.metro.push({ id: st.main.id, name, lat: l.lat, lon: l.lon, gift: 1 });
    dirty(true); return name;
  };
  const metroOpen = pl => !G.fun || G.fun.metroOpen(pl);  // a guardian holds every station until you beat it
  G.metroTo = async function (st) {
    const fare = isFriend('bouchard') ? 0 : 3;
    if (save.money < fare) { U.toast('A ride costs $3.'); return; }
    save.money -= fare;
    await travel(xz(st), null, st);
  };
  async function travel(q, msg, station) {   // station: a row of save.metro, you come up beside its stairs
    for (const k of rt.pickups) if (k.loot && !k.dead) { if (G.fun && G.fun.dying) k.dead = 0.0001; else collect(k); }   // off on the metro: what the fight left is yours; blacked out: it's gone (D.TUNE.blackout: dying pays nothing)
    state = 'loading';
    U.loading(msg || '🚇 Riding the metro...');
    W.teleport(q.x, q.z);
    const t0 = performance.now();
    while (alive) {
      W.pumpAt(q.x, q.z, 40);
      const st = W.loadStatus(q.x, q.z, 200);
      if ((st.total && st.built === st.total && !st.pending) || performance.now() - t0 > 30000) break;
      U.loading(msg || '🚇 Riding the metro...', false, st.total ? st.built / st.total : null);
      await new Promise(r => requestAnimationFrame(r));
    }
    const w = W.nearestWalk(q.x, q.z, 80);
    if (w) W.teleport(w.x, w.z);
    if (station) {
      for (let i = 0; i < 2; i++) {   // the map point may be a street away from the entrance: load there too
        W.settleMetros(); const at = W.stationOf(metroAt(station)), pl = at && at.pl;
        if (!pl || (i && !pl.spot)) break;
        if (!pl.spot) { W.teleport(at.main.x, at.main.z); for (let k = 0; k < 240 && !pl.spot && alive; k++) { W.pumpAt(at.main.x, at.main.z, 40); at.wait = 0; W.settleMetros(); await new Promise(r => requestAnimationFrame(r)); } if (!pl.spot) { if (w) W.teleport(w.x, w.z); break; } }
        const s = pl.spot, x = pl.pin.x + s.ux * 0.5, z = pl.pin.z + s.uz * 0.5; W.teleport(x, z, Math.atan2(-s.ux, -s.uz)); break;
      }
    }
    advanceClock(0.25);
    U.loading(null);
    state = 'play';
    rt.actorTimer = 0; rt.giver = null;   // somewhere else: who is near is a new question
  }
  G.travel = travel;

  // ------------------------------------------------------------------ time
  function newDay() {
    while (save.clock >= 24) {
      save.clock -= 24; save.day++;
      const rent = Math.round(homes().reduce((a, h) => a + D.APARTMENTS[h.tier].rent, 0) * (isFriend('max') ? 0.8 : 1));
      const parts = [];
      if (rent) {
        if (save.money >= rent) { save.money -= rent; parts.push('rent ' + fmt$(-rent)); }
        else if (save.money + (save.savings || 0) >= rent) { save.savings -= rent - save.money; save.money = 0; parts.push('rent ' + fmt$(-rent) + ' (the bank helped)'); }   // your earnings may all go to the bank or to Rosa
        else { save.money = 0; addHappy(-10); parts.push('rent was late 😟'); log('Couldn\'t pay the rent', '😟'); }
      }
      if (G.bank) G.bank.newDay(parts);   // interest, and the day of the fund
      // rival tags expire into lost blocks
      for (const id of Object.keys(save.turf)) {
        const t = save.turf[id];
        if (t.own && t.rival != null && save.day - t.rivalDay >= 2) { t.own = false; t.tags = [1, 1, 1, 1]; t.tags[t.rival] = 0; t.crew = t.rivalCrew || t.crew; t.rival = null; log('Lost ' + t.name + ' to ' + CREW[t.crew].n, '💔'); parts.push('lost ' + t.name + '!'); }
      }
      const owned = Object.keys(save.turf).filter(id => save.turf[id].own && id !== '0_0');
      if (owned.length && Math.random() < 0.25 && !rivalTarget()) {
        const id = pick(owned), t = save.turf[id];
        t.rival = Math.floor(Math.random() * 4); t.rivalDay = save.day; t.rivalCrew = D.CREWS[Math.floor(Math.random() * D.CREWS.length)].id;
        parts.push('🚨 rivals tagged ' + t.name);
        log(CREW[t.rivalCrew].n + ' tagged ' + t.name, '🚨');
      }
      const earned = Math.round((save.counters.earned || 0) - (save.counters.earnedAtDay || 0));
      save.counters.earnedAtDay = save.counters.earned || 0;
      if (G.fun) G.fun.newDay(parts);
      if (G.story) G.story.newDay(parts);   // the villains' one move a day (cft-story.js)
      if (earned > 0) parts.unshift('earned ' + fmt$(earned));
      U.banner('☀️ Day ' + save.day, parts.join(' · ') || 'A brand new day in the neighbourhood.', 'day');
      save.jobs = { day: 0, list: [] };
    }
    dirty(true);
  }
  // o (cft-rest.js): hours (else until 7:00), fill (how much energy and health it gives, 1), rough (not in your bed: no double XP, no mission step), text
  async function sleep(o) {
    o = o || {}; const h = save.clock, fill = o.fill || 1;
    const until = 7, add = o.hours || (h < until ? until - h : 24 - h + until);
    await U.fade(() => { advanceClock(add); save.energy = Math.max(save.energy, G.maxEnergy() * fill); if (!o.rough) addHappy(2); }, o.text || 'Zzz...', '😴');
    if (G.rpg && !o.rough) G.rpg.onSleep();
    if (G.fun) G.fun.heal(G.fun.maxHp() * fill);
    if (G.rest) G.rest.woke(o);
    if (o.rough) { dirty(true); return; }
    if (G.life) G.life.woke();
    for (const id of G.activeMissions()) { const s = curStep(id); if (s && s.do === 'sleep') await completeStep(id); }
  }
  G.sleep = sleep;

  // ------------------------------------------------------------------ odd jobs
  G.jobs = function () {
    if (save.jobs.day !== save.day) {
      save.jobs = { day: save.day, list: [] };
      const pool = D.JOBS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      save.jobs.list = pool.map((j, i) => ({ i, t: j.t, e: j.e, steps: j.steps, w: D.calc.jobW(j), taken: false }));
    }
    return save.jobs.list;
  };
  G.takeJob = function (i) {
    const j = G.jobs()[i];
    if (!j || j.taken) return;
    if (G.activeMissions().filter(x => x.startsWith('job-')).length >= 2) { U.toast('Two jobs at a time, max!'); return; }
    j.taken = true;
    const id = 'job-' + save.day + '-' + i;
    save.dyn[id] = { id, title: j.e + ' ' + j.t, giver: 'priya', at: 'home', intro: [], steps: JSON.parse(JSON.stringify(j.steps)), outro: [], reward: { job: j.w || 1 }, job: true };
    save.track = id;
    accept(id);
  };

  // ------------------------------------------------------------------ photos
  async function takePhoto(caption) {
    await G.aimCamera();
    G.sfx.snap();
    U.flash();
    const url = await W.snapshot(320, 200);
    if (url && opts.onPhoto) opts.onPhoto(url, { caption, day: save.day, street: W.streetAt(P().x, P().z) });
    return url;   // the Dex keeps its own copy (cft-chaos.js snap)
  }
  G.takePhoto = takePhoto;
  // You really take the picture (2026-12-29, the user: "make the character perform the animated action of taking a picture"): turn to what
  // the camera sees, both hands lift it to the eye; the promise is the moment to press the button, a moment later it goes down again
  let camOff = 0;
  G.aimCamera = async function () {
    if (W.ride().mode !== 'foot' || !W.player.grounded || W.cine) return;
    if (W.pose !== 'photo') { W.pose = 'photo'; W.holdUp('camera'); }
    W.player.face = W.player.heading = W.cam.yaw; clearTimeout(camOff);
    camOff = setTimeout(() => { if (W.pose === 'photo') W.pose = null; W.holdUp(null); }, 1250);
    await new Promise(r => setTimeout(r, 520));
  };
  // P / the 📸 hotbar button (2026-12-18, the user: "taking a picture should be the button P, its own control icon"):
  // a creature close by -> the Dex snap (pays like E does); anything else -> a free photo for the Album
  let photoT = 0;
  G.photo = function () {
    if (rt.t < photoT) return;
    photoT = rt.t + 1.2;
    const c = G.chaos && G.chaos.snapTarget && G.chaos.snapTarget(P());
    if (c) { G.chaos.snap(c); return; }
    const street = W.streetAt(P().x, P().z);
    takePhoto('📸 ' + (street || 'Out and about') + ' · day ' + save.day).then(url => {
      if (!url) return;
      bump('photos');
      U.feed('📸', 'Photo saved to your Album' + (street ? ' (' + street + ')' : ''));
    }).catch(() => {});
  };

  // ------------------------------------------------------------------ interaction (E)
  function findInteraction() {
    const a = rt.race ? null : rt.again, id = a && a.o.mission, s = id ? curStep(id) : null;
    if (a && (a.left <= 0 || (id && !(s && s.do === 'race')))) { rt.again = null; return findNear(); }
    const go = a && { t: (a.win ? '🏁 Race again for ' : '🏁 Try again · ') + a.text, fn: raceAgain };
    return go && !a.win ? go : findNear() || go;   // missed: first of all back to the line. Won: only when nothing else is here
  }
  // Everything E could do here, the likeliest first (2026-12-29, the user: "if there is more than one things that has an E action at the same spot
  // there should be a way to choose which one it is"): two shops behind one front, somebody at your door, a car by the cinema. The first one
  // carries the list (`all`) and G.interact asks. Alone on purpose: what can't wait (a snag, a rooftop, a ringing phone, getting out of a car)
  function findNear() {
    const L = findAll(), seen = {}, all = L.filter(x => x && !seen[x.t] && (seen[x.t] = 1)).slice(0, 7);
    return all.length > 1 ? { t: all[0].t + '  · or ' + (all.length - 1) + ' more', fn: all[0].fn, all } : all[0] || null;
  }
  function findAll() {
    const L = [], add = x => { if (x) L.push(x); }, p = P(), sit = G.life && G.life.interaction(p);
    if (sit) return [sit];
    const twi = G.tower && G.tower.interaction(p); if (twi && twi.only) return [twi];   // where shall the Tower stand? (cft-tower.js)
    const hand = G.story && G.story.interaction(p); if (hand && hand.only) return [hand];   // something to get hold of: before talking to whoever walks with you (the big knob, cft-encore.js)
    const sni = G.snag && G.snag.interaction(p);   // a thing that puts up a fight: E is part of it
    if (sni) return [sni];
    if (G.snag && G.snag.ownsE(p)) return [];   // you are hammering E in a game: a passer-by must not start a talk
    const rfi = G.roofs && G.roofs.interaction(p);   // up on a roof next to something weird: before the shop far below (cft-roofs.js)
    if (rfi) return [rfi];
    // mission steps with a target here
    for (const id of G.activeMissions()) {
      const step = curStep(id), ms = save.m[id];
      if (!step) continue;
      if ((step.do === 'race' || step.do === 'chase') && !(rt.race && rt.race.mission === id) && !(rt.chase && rt.chase.mission === id) && ms.tg && dist(xz(ms.tg), p) < 12)
        add({ t: step.do === 'race' ? '🏁 Start the race' + raceTimes(id) : '❗ Start the chase', fn: () => triggerStep(id) });
      if (['photo', 'pay', 'dance', 'quiz'].includes(step.do) && step.at !== 'giver' && ms.tg && dist(xz(ms.tg), p) < (step.do === 'photo' ? 16 : 10))
        add({ t: { photo: '📸 Take a photo', pay: '💳 ' + G.text(step.text, { place: ms.tg.name }), dance: step.act || '💃 Dance!', quiz: '❓ Start' }[step.do], fn: () => triggerStep(id) });
      if (step.do === 'sleep' && dist(homeDoor(), p) < 7) add({ t: '😴 Sleep', fn: () => triggerStep(id) });
    }
    // in a car (borrowed or your own): E gets you out, as it got you in (2026-12-02, play-test 24)
    if (W.ride().mode === 'drive') return L.length ? L : [{ t: '🚪 Get out', fn: () => G.toggleRide() }];
    // posters come before the shop behind them, the people and the cars (2026-12-30, the user: "had an issue tagging a wall when it was
    // on a cafe"): E, then E again paints. With an angry shopkeeper after you there is nothing to choose: E paints at once.
    const wall = posterNear(p);
    if (wall) { add(wall); if (G.fun && G.fun.chasers.length) return L; }
    // people with missions
    let best = null, bd = 99;   // somebody with something to say is heard from further away, so they win over your own door
    for (const a of rt.actors.values()) { if (a.leaving) continue; const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < bd && d < ((a.open && a.open.length) || (a.active && a.active.length) || a.who === 'boss' ? D.TUNE.near.talk : 3.6)) { bd = d; best = a; } }
    if (best) add({ t: '💬 Talk to ' + (best.who === 'boss' ? crewAt(best.turf).boss : D.CAST[best.who].n), fn: () => talkTo(best) });
    const don = G.wacky && G.wacky.faced(p);   // you look the Don in the eye: he comes before shops and cars (cft-wacky.js)
    if (don) return [don];
    if (twi) return [twi]; const pai = G.parade && G.parade.interaction && G.parade.interaction(p); if (pai) return [pai];   // the lift of the Tower; the planner's whistle (cft-parade.js)
    const spi = G.surprise && G.surprise.interaction(p); if (spi) return [spi];   // a ringing phone box, a hand in a manhole (cft-surprise.js)
    const sti = G.story && G.story.interaction(p);   // a beige sheet, a sunset lamp, a friend with a trumpet (cft-story.js)
    add(sti);
    // street folk, sweethearts, a flash mob (cft-fun.js)
    const fi = G.fun && G.fun.interaction(p);
    add(fi);
    // your businesses
    for (const bid of Object.keys(save.biz)) { const q = xz(save.biz[bid]); if (bizNear(save.biz[bid], q, p)) add({ t: BIZ[bid].e + ' ' + save.biz[bid].name + (save.biz[bid].till >= 1 ? ' · ' + fmt$(save.biz[bid].till) : ''), fn: () => U.bizPanel(bid) }); }
    // home: at the door, never from the road
    if (!G.dreaming()) for (const q of homes()) {
      const h = doorOf(q), live = q.id === save.apt.id; if (q.id === 'couch' && !live && save.apt.tier === 0) continue;
      if (Math.min(Math.hypot(h.x - p.x, h.z - p.z), Math.hypot(h.fx - p.x, h.fz - p.z)) < D.TUNE.near.home && (!W.onStreet(p.x, p.z) || W.onStreet(h.x, h.z))) add({ t: live ? '🏠 Go inside' : D.APARTMENTS[q.tier].e + ' Go inside: ' + D.APARTMENTS[q.tier].n, fn: () => G.enterHome(q) });
    }
    // a parked car you're touching: borrow it (GTA-style; cft-hero.js)
    const onFootNow = W.ride().mode === 'foot';
    const pcar = G.hero && onFootNow && !save.equip.ride && W.borrowable(p.x, p.z, 1.3);
    if (pcar) add({ t: '🚗 Borrow this car', fn: () => G.hero.borrow(pcar) });
    // shops
    const shops = []; let pd = D.TUNE.near.shop;   // at its front, never from the road (2026-12-25); more than one in the same place: all of them
    for (const q of G.allPlaces()) { const d = toFront(q, p); if (d < D.TUNE.near.shop) { shops.push({ q, d }); if (d < pd) pd = d; } }
    shops.sort((a, b) => a.d - b.d);
    if (G.wants('escapes') && onFootish()) {   // Prank War: a shop you can prank wins over a real one next door, and E goes straight to the prank
      let pr = null, rd = D.TUNE.near.shop;
      for (const q of W.places) { const d = q.virtual ? toFront(q, p) : 99; if (d < rd && prankable(q)) { rd = d; pr = q; } }
      if (pr && !G.fun.chasers.length) add({ t: '🤡 Prank ' + pr.name, fn: () => G.fun.prank(pr) });
    }
    const ped0 = shops.length && facedPed(p, pd);   // somebody you look at, nearer than the shop: people first
    if (ped0) add(ped0);
    for (const { q: pl, d } of shops) { if (d < pd + D.TUNE.near.also) add(shopHere(pl)); }
    const pcar2 = G.hero && onFootNow && !save.equip.ride && W.borrowable(p.x, p.z, 2.4);
    if (pcar2 && !L.length) add({ t: '🚗 Borrow this car', fn: () => G.hero.borrow(pcar2) });
    // followers you can talk to
    if (!L.length) for (const f of rt.followers) { if (D.CAST[f.who] && !D.CAST[f.who].animal && Math.hypot(f.obj.position.x - p.x, f.obj.position.z - p.z) < 2.6) { const fw = f.who; add({ t: '💬 Talk to ' + D.CAST[fw].n, fn: () => talkTo({ who: fw, open: G.openMissions().filter(id => getM(id).giver === fw), active: G.activeMissions().filter(id => { const s = curStep(id); return s && s.who === fw && s.do === 'talk'; }) }) }); break; } }
    // a creature to photograph, a porta-potty to hide in, the six-seven crew (cft-chaos.js): after shops, people with
    // missions and cars, so a passing crab never steals E from a shop door
    const wi = G.wild && G.wild.interaction(p);  // a rooftop antenna to tune in (cft-wild.js)
    add(wi);
    const ki = G.camp && G.camp.interaction(p);  // hydrants (water), secrets (cft-camp.js)
    add(ki);
    const wk = G.wacky && G.wacky.interaction(p);  // the Don, the meatball (cft-wacky.js)
    add(wk);
    const nb = !L.length && G.rest && G.rest.interaction(p);  // a nap on a bench (cft-rest.js)
    add(nb);
    const ci = G.chaos && G.chaos.interaction(p);
    if (ci && (!L.length || !/^📸/.test(ci.t))) add(ci);   // a photo has its own button (P)
    // people on the street
    if (!L.length) add(pedTalk(W.nearestPed(p.x, p.z, 2.6)));
    return L;
  }
  // E at this place's front
  function shopHere(pl) {
    if (pl.kind === 'metro' && metroOpen(pl)) visitMetro(pl);
    const gate = G.fun && G.fun.shopGate(pl); // a made-up shop that banned you after a prank
    if (gate) return gate;
    if (pl.kind === 'cinema' && G.cinema) return G.cinema.interaction(pl);
    if (pl.kind === 'club' && G.club) return G.club.interaction(pl);
    const og = G.hero && G.hero.placeGate(pl); // Tom Hearton's / groceries: occupied, or a free treat once liberated
    if (og) return og;
    const k = D.KINDS[pl.kind];
    if (pl.kind === 'metro') return metroOpen(pl) ? { t: '🚇 Ride the metro', fn: () => U.metroPanel(pl) } : { t: '🚇 ' + (G.fun ? G.fun.stationName(pl) : pl.name || 'Metro') + ': a guardian blocks the stairs', fn: () => U.toast('Beat the guardian here and this station joins your metro network.') };
    if (pl.kind === 'community' && G.taxman && G.taxman.canGive()) return { t: '🫙 Nonna Rosa\'s jar: give', fn: () => U.givePanel() };
    if (pl.kind === 'bank') return { t: '🏦 ' + (pl.name || 'Bank'), fn: () => U.bankPanel(pl) };
    if (k && k.sells.length) return { t: k.e + ' ' + (pl.name || k.n), fn: () => { if (G.color) G.color.visit(pl); U.shopPanel(pl); } };   // walking in counts for the colour blocks
    return null;
  }
  function facedPed(p, shopD) {
    const ped = W.nearestPed(p.x, p.z, Math.min(shopD, D.TUNE.near.face)), o = ped && ped.obj.position; if (!o) return null;
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
    return -(dx * Math.sin(W.player.face) + dz * Math.cos(W.player.face)) / d > 0.82 ? pedTalk(ped) : null;
  }
  function pedTalk(ped) {
    if (ped && rt.chatCooldown <= 0) {
      const survey = G.activeMissions().some(id => { const s = curStep(id); return s && s.do === 'chat'; });
      if (!G.fun || survey) return { t: '💬 Say hi', fn: () => chatPed(ped) };
      return { t: '💬 Talk to a stranger', fn: () => G.fun.pedMenu(ped) };
    }
    return null;
  }
  // at your own shop: its wall, or its mark on the pavement
  function bizNear(b, q, p) { const w = b.wlat != null ? xz({ lat: b.wlat, lon: b.wlon }) : q, r = D.TUNE.near.shop; return Math.hypot(q.x - p.x, q.z - p.z) < 1.5 || (!W.onStreet(p.x, p.z) && Math.hypot(w.x - p.x, w.z - p.z) < r + 1); }
  function chatPed(ped) {
    if (ped.chatted && rt.t - ped.chatted < 60) { W.say(ped.obj, pick(['We already talked!', 'Hi again!', ':)']), 2, true); return; }
    ped.chatted = rt.t; rt.chatCooldown = 1;
    bump('chats'); if (G.doing) setTimeout(() => G.doing && G.doing.signed(ped), 0);
    const near = G.allPlaces().filter(q => q.name && !q.virtual).sort((a, b) => dist(a.pin, P()) - dist(b.pin, P()))[Math.floor(Math.random() * 5)];
    const said = W.crowd && Math.random() < 0.45 ? W.crowd.words(ped) : pick(D.CHATTER); let line = said.replace('{place}', near ? near.name : 'the café on the corner'); const filled = line;
    for (const id of G.activeMissions()) { const s = curStep(id); if (s && s.do === 'chat') { line = pick(['Save the park? Of course I\'ll sign!', 'Sure, happy to help!', 'Here you go! ✍️', 'Count me in!', 'Absolutely!']); break; } }
    if (G.life && Math.random() < 0.6) line = (G.life.street() || line).replace('{name}', save.name);   // how they see you these days
    W.holdPed(ped, 3, Math.random() < 0.5 ? 'wave' : null);
    W.say(ped.obj, line, 3.2, true, line === filled ? said : null);
    addStat('charm', 0.05, true);
    const r = Math.random();
    if (r < 0.2) addMoney(Math.ceil(rnd(1, 3)), 'tip');
    else if (r < 0.23) addSticker();
    dirty();
  }
  function posterNear(p) {   // the nearest poster in reach that you can do something with
    let best = null, bd = 3.5;
    for (const id of Object.keys(save.turf)) {
      const t = save.turf[id]; if (!t.spots) continue;
      for (let k = 0; k < 4; k++) {
        const clean = t.own && t.rival === k; if (!clean && (t.own || t.tags[k])) continue;
        const s = t.spots[k], q = xz({ lat: s[0], lon: s[1] }), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > bd) continue;
        bd = d; best = { t: clean ? '🧽 Clean the rival tag' : '🎨 Tag the poster (' + (save.bag.spray || 0) + ' 🎨)', fn: () => tagSpot(id, k) };
      }
    }
    return best;
  }
  G.peek = () => findInteraction();
  G.attack = yaw => (G.fun && state === 'play' ? G.fun.attack(yaw) : false);   // yaw: face that way first (left click)
  G.chatPed = chatPed;
  G.interact = function () { if (rt.busy || U.isOpen() || state !== 'play') return; const it = findInteraction(); rt.interact = it; if (!it) return; if (!it.all) return it.fn();
    U.choose({ title: 'What would you like to do?', text: '', quick: true, opts: it.all.map((x, i) => ({ t: x.t, v: i })) }).then(async i => {
      for (let n = 0; rt.busy && n < 20; n++) await new Promise(r => setTimeout(r, 100));   // something else had the floor for a moment: your choice still counts
      if (i != null && !rt.busy && state === 'play') it.all[i].fn(); });   // E again = the first one
  };

  // ------------------------------------------------------------------ the beam over the tracked goal
  function updateBeam() {
    if (!W) return;
    const THREE = W.THREE;
    if (!rt.beam) {
      // light, not plastic (2026-12-15): the beam fades out upwards, the ring is a thin bright line with a soft glow inside
      // and a pulse that runs outwards; both add light, so the street stays visible through them
      const g = new THREE.Group(), col = { value: new THREE.Color(0x8a72ff) };
      const add = fs => new THREE.ShaderMaterial({ uniforms: { col, t: holoT }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = position; vN = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); vV = -m.xyz; gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform vec3 col; uniform float t; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { ' + fs + ' }' });
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 60, 20, 1, true).translate(0, 30, 0), add(
        'float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.2) * 0.62 * pow(1.0 - vP.y / 60.0, 2.0) * (0.85 + 0.15 * sin(vP.y * 3.0 - t * 5.0)); gl_FragColor = vec4(col, a * 0.6 * smoothstep(3.0, 14.0, length(vV)));')));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 3.4, 56, 1).rotateX(-Math.PI / 2), add(
        'float r = length(vP.xz); float l = exp(-abs(r - 2.6) * 26.0) * 1.2 + exp(-abs(r - 2.6) * 5.0) * 0.3 * step(r, 2.6) + exp(-abs(r - 0.5 - 2.1 * fract(t * 0.5)) * 12.0) * 0.35 * (1.0 - fract(t * 0.5));' +
        'float k = atan(vP.z, vP.x) * 7.0 + t * 0.8; l *= 0.72 + 0.28 * smoothstep(-0.2, 0.2, sin(k * 2.0)); gl_FragColor = vec4(col, clamp(l, 0.0, 1.0) * 0.7);'));
      ring.position.y = 0.3; g.add(ring);
      W.scene.add(g); rt.beam = g;
    }
    rt.goalDirty = true;
  }
  // ------------------------------------------------------------------ the way (toxic round 3, M3 + M7)
  // Which goal is active comes from currentGoal (rt.goal); this finds the way to it over the streets (cft-streets.js net,
  // W.wayStep), a millisecond a frame, and says where the arrow points (aim), how far it really is (left) and the line for the maps
  // (map). No way (yet), up on a roof, in the air, or the goal in plain sight: straight at it, as before.
  G.way = (() => {
    const T = D.TUNE.way, Y = { line: null, len: 0, to: null, rest: null, car: false, i: 0, k: 1, at: null, off: 0, straight: true, left: 0, real: 0, pts: null, aim: null, ms: 0, onNew: null, asked: -99, found: 0 };
    let job = null, jobTo = null, others = [], guest = null, tickT = 0, version = -1, failed = null, highT = 0, seen = 0, lastG = null, foeT = -99, foes = false, check = false, blocked = false, fresh1 = false, show = null;
    const now = () => performance.now() / 1000, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), news = () => { if (Y.onNew) Y.onNew(); };
    const drop = () => { const had = Y.line; Y.line = Y.to = Y.rest = Y.at = Y.pts = null; check = false; if (had) news(); };
    const lineOf = (pts, from, car) => CFTStreets.wayLine(pts, { from, foot: !car, clear: (x, z) => W.clearAt(x, z, 0.4) }), lenOf = L => { let n = 0; for (let i = 1; i < L.length; i++) n += D2(L[i - 1], L[i]); return n; };
    function ask(g, car) {
      const net = W.wayNet(), p = P(); if (!net || !net.version) return;
      const a = { x: p.x, z: p.z }; let b = { x: g.x, z: g.z }, rest = null;
      if (!W.wayHas(b.x, b.z) || !net.near(b.x, b.z, 90, car, 1).length) {   // beyond the loaded city: to the last street on this side of it
        const L = D2(a, b); let q = null;
        for (let d = Math.min(L - 50, 1000); d > 120; d -= 50) { const x = a.x + (b.x - a.x) * d / L, z = a.z + (b.z - a.z) * d / L; if (W.wayHas(x, z) && net.near(x, z, 60, car, 1).length) { q = { x, z }; break; } }
        if (!q) return; rest = b; b = q;
      }
      Y.asked = now(); version = net.version;
      jobTo = { g: { x: g.x, z: g.z, label: g.label }, a, b, rest, car, t: 0, slow: 0, n: 0 };
      job = net.find(a, b, { car, R: rest ? 60 : 90, wall: W.houseBetween, dir: car && Math.abs(W.player.speed) > 3 ? { x: -Math.sin(W.player.heading), z: -Math.cos(W.player.heading) } : null });
    }
    function done(r) {
      const J = jobTo; job = null; Y.last = { ms: J.t, slow: J.slow, frames: J.n, seen: r ? r.seen : 0, len: r ? Math.round(r.len) : 0, air: Math.round(D2(J.a, J.b)) };
      if (!r) { failed = { x: J.a.x, z: J.a.z, v: version, g: J.g }; drop(); return; }
      const line = lineOf(r.pts, J.a, J.car), e = line[line.length - 1];
      if (!J.rest && D2(e, J.g) > 1) line.push({ x: J.g.x, z: J.g.z });
      if (line.length < 2) { failed = { x: J.a.x, z: J.a.z, v: version, g: J.g }; drop(); return; }   // you are there already
      const len = lenOf(line);
      // toxic round 4 (N10, "the distance is guessing"): you keep the way you are on, unless you left it or the new one is really shorter
      if (Y.line && Y.at && !J.rest && !Y.rest && D2(Y.to, J.g) < 6 && Y.off <= T.off && len >= Y.real * T.better && !(blocked && len <= Y.real + 5)) return;
      const air = D2(J.a, J.b);
      if (!J.rest && air < 150 && len > air * 3.5 + 40) { failed = { x: J.a.x, z: J.a.z, v: version, g: J.g }; drop(); return; }   // round the whole block to a yard next door: just point at it
      fresh1 = !Y.line || Y.off > T.off;   // the first way to this goal, or you left the old one: the number is simply right
      Object.assign(Y, { line, len, pts: r.pts, to: J.g, rest: J.rest, car: J.car, i: 0, k: 1, at: null }); Y.found++; failed = null; follow(); news();
    }
    // where you are on the line, how far is left, which corner is next
    function follow() {
      const p = P(), L = Y.line; let b = null, bs = 1e9, run = 0; const was = Y.at ? Y.at.run : 0;
      for (let i = 0; i + 1 < L.length; i++) {
        const a = L[i], c = L[i + 1], l = D2(a, c) || 1e-3, t = clamp(((p.x - a.x) * (c.x - a.x) + (p.z - a.z) * (c.z - a.z)) / l / l, 0, 1), x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, off = Math.hypot(x - p.x, z - p.z), s = off + (Y.at ? 0.12 : 0.03) * Math.abs(run + t * l - was);
        if (s < bs) { bs = s; b = { x, z, i, run: run + t * l, off }; } run += l;
      }
      if (!b) { drop(); return; }   // a way of one point (you stand on it): nothing to follow
      Y.at = b; Y.off = b.off;
      const pass = Y.car ? T.passCar + Math.abs(W.player.speed || 0) * T.passSpeed : T.pass;
      if (b.i + 1 < Y.k - 1) Y.k = b.i + 1;   // you went back
      Y.k = Math.max(Y.k, b.i + 1); while (Y.k < L.length - 1 && D2(p, L[Y.k]) < pass) Y.k++;
      Y.real = Y.left = (b.off > 6 ? b.off : 0) + Y.len - b.run + (Y.rest ? D2(L[L.length - 1], Y.rest) * T.detour : 0);
    }
    // the number on the card falls steadily: a difference that isn't your doing (the goal comes in sight, another way, streets that
    // loaded meanwhile) melts away while you move. Another goal, the first way to it or a way you left: right at once.
    function steady(raw, d, g) {
      const p = P(), q = show, moved = q ? Math.hypot(p.x - q.x, p.z - q.z) : 0;
      if (!q || fresh1 || moved > 12 || Math.hypot(q.gx - g.x, q.gz - g.z) > 6) show = { x: p.x, z: p.z, gx: g.x, gz: g.z, raw, off: 0 };
      else {
        const jump = raw - q.raw; if (Math.abs(jump) > moved * 1.6 + 2) q.off -= jump;
        q.off -= Math.sign(q.off) * Math.min(Math.abs(q.off), moved * T.ease); q.off = clamp(q.off, d - raw, raw);
        q.x = p.x; q.z = p.z; q.gx = g.x; q.gz = g.z; q.raw = raw;
      }
      fresh1 = false; return raw + show.off;
    }
    function look(g) {
      const p = P(), car = W.ride().mode === 'drive', t = now(), d = D2(p, g), net = W.wayNet && W.wayNet();
      const same = Y.to && D2(Y.to, g) < 6, moving = Y.to && Y.to.label === g.label && D2(Y.to, g) < 60;
      if (Y.to && !same && !moving) { drop(); seen = 0; }
      if (!lastG || D2(lastG, g) > 60) seen = 0; lastG = { x: g.x, z: g.z };   // another goal: that you saw the last one says nothing
      const h = !car && p.y > W.groundAt(p.x, p.z) + 4 && (!W.player.grounded || !!W.player.climb || W.roofAt(p.x, p.z) != null);
      highT = clamp(highT + (h ? 0.1 : -0.1), 0, 0.6);
      const high = highT > 0.3;
      if (Y.line && Y.car !== car) {   // you got in or out: the same way, on the road or along the pavement; a much shorter one may still take over
        const L = lineOf(Y.pts, p, car); if (!Y.rest && D2(L[L.length - 1], Y.to) > 1) L.push({ x: Y.to.x, z: Y.to.z });
        if (L.length > 1) { Y.line = L; Y.len = lenOf(L); Y.k = 1; Y.at = null; check = true; news(); } Y.car = car;
      }
      if (Y.line) follow();
      blocked = !!Y.line && Y.off > 8 && W.houseBetween(p.x, p.z, Y.at.x, Y.at.z) > 2;
      if (!job && !high && d > T.near && net) {
        const gap = t - Y.asked > T.again, fresh = net.version !== version;
        if (!Y.line) { if (!failed || D2(failed.g, g) > 6 || (gap && (fresh || D2(failed, p) > 40) && t - Y.asked > 4)) ask(g, car); }
        else if (gap && (!same || check || Y.off > T.off || blocked || (Y.rest && fresh && t - Y.asked > 3) || (Y.rest && Y.len - Y.at.run < 200 && t - Y.asked > 5))) { check = false; ask(g, car); }
      }
      const L = d || 1, back = Math.min(2.5, d / 2), inSight = d < (rt.race ? 180 : car ? T.sightCar : T.sight) && !W.houseBetween(p.x, p.z, g.x + (p.x - g.x) / L * back, g.z + (p.z - g.z) / L * back) && !(Y.line && Y.real > d * 2.2 + 20);
      if (inSight) seen = t;
      Y.sight = t - seen < 0.8;
      Y.straight = !Y.line || high || d < T.near || Y.sight;
      Y.left = steady(Y.straight ? d : Y.real, d, g);
      Y.aim = Y.straight || Y.k >= Y.line.length ? { x: g.x, z: g.z } : Y.line[Y.k];
    }
    // M7: the arrow and the pin step aside while figments fight you or you are building; not in a race or a chase, and not when
    // the figment itself is where you should go and it isn't here yet
    function aside(g) {
      const p = P(), F = G.fun, C = G.camp, t = rt.t; let hit = false, own = null;
      if (F && W.ride().mode !== 'drive' && !(C && C.calmBefore && C.calmBefore())) {
        for (const m of F.monsters) { if (m.dead) continue; const d = D2(m, p), mad = m.mad > t || m.wind > 0 || m.mv; if (d < (foes || mad ? T.fightOut : T.fight)) hit = true; if (g && D2(m, g) < 3) own = d; }
        for (const m of (C && C.megas) || []) { if (m.dead) continue; const d = D2(m, p); if (d < T.megaOut) hit = true; if (g && D2(m, g) < 6) own = d - m.r; }
      }
      foes = hit; if (hit) foeT = t; if (foeT > t) foeT = -99;
      Y.fight = t - foeT < T.back && !rt.race && !rt.chase && !(own != null && own > 11);
      Y.build = !!(G.build && G.build.on && G.build.on()); if (Y.build) buildT = t; if (buildT > t) buildT = -99;
      Y.hide = Y.fight || t - buildT < T.back;
    }
    let buildT = -99;
    Y.tick = function (dt) {
      const t0 = performance.now(), g = rt.goal; tickT -= dt;
      if (!g) { job = null; failed = null; if (Y.to) drop(); Y.aim = null; }
      if (tickT <= 0) { tickT = 0.1; aside(g); if (g) look(g); }
      if (job) {
        const a = performance.now(); let r = null; do r = job.next(); while (!r.done && performance.now() - a < T.frameMs);
        const ms = performance.now() - a; jobTo.t += ms; jobTo.n++; jobTo.slow = Math.max(jobTo.slow, ms);
        if (r.done) done(r.value);
      } else if (guest || others.length) {   // somebody else's way (Rex): only while yours is not being worked out, the net does one search at a time
        guest = guest || others.shift(); const a = performance.now(), net = W.wayNet && W.wayNet();
        if (!guest.job) guest.job = net && net.version ? net.find(guest.a, guest.b, { car: false, R: 60, wall: W.houseBetween }) : [][Symbol.iterator]();
        let r; do r = guest.job.next(); while (!r.done && performance.now() - a < T.frameMs);
        if (r.done) { const q = guest; guest = null; q.cb(r.value || null); }
      } else if (W.wayStep) W.wayStep(T.frameMs);
      Y.ms = performance.now() - t0; if (Y.onMs) Y.onMs(Y.ms);
      if (g) g.d = Y.aim ? Y.left : D2(g, P());
    };
    // the way on foot from a to b for somebody else: cb({pts, len}) or cb(null), some frames later
    Y.ask = (a, b, cb) => { others.push({ a, b, cb, job: null }); };
    // the line for the maps: from you to the goal, a race's checkpoints one after the other
    Y.map = function () {
      const g = rt.goal, p = P(); if (!g) return null;
      let pts = null, rest = null;
      if (Y.line && Y.at && !(Y.sight && D2(p, g) < 40)) { pts = Y.line.slice(Y.at.i + 1); if (Y.off > 3) pts.unshift({ x: Y.at.x, z: Y.at.z }); if (Y.off < T.off) pts.unshift({ x: p.x, z: p.z }); rest = Y.rest; }
      else if (Y.sight) pts = [{ x: p.x, z: p.z }, { x: g.x, z: g.z }];
      if (!pts) return null;
      if (rt.race) pts = pts.concat(rt.race.cps.slice(rt.race.i + 1));
      return { pts, rest, color: g.mark ? '#ff3d8b' : '#6b4eff' };
    };
    return Y;
  })();
  // The mission arrow (2026-12-16, the user: "make the arrow more 3d"; before: one flat quad): a solid glassy arrow, a round
  // gold shaft with ring ridges and a blue cone, lit from above with a hot rim, light running up it towards the tip. It is
  // drawn over the city (no depth test), so its two convex halves are sorted by hand: the one further away first. The nose
  // lifts when it points away from you and dips when it points at you, so you always see its length and not its back end.
  const holoT = { value: 0 };
  function makeArrow() {
    const THREE = W.THREE, g = new THREE.Group();
    const mat = (c0, c1) => new THREE.ShaderMaterial({ uniforms: { t: holoT, c0: { value: new THREE.Color(c0) }, c1: { value: new THREE.Color(c1) } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vV; varying vec3 vW; void main() { vP = position; vN = normalize(normalMatrix * normal); vW = normalize(mat3(modelMatrix) * normal); vec4 m = modelViewMatrix * vec4(position, 1.0); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; varying vec3 vW; uniform vec3 c0, c1; uniform float t;
        void main() {
          vec3 n = normalize(vN), v = normalize(vV); float f = 1.0 - max(dot(n, v), 0.0);
          float sky = 0.5 + 0.5 * normalize(vW).y;                                     // bright on top, deep underneath: it has a body
          vec3 h = normalize(v + normalize(vec3(-0.45, 0.8, 0.5)));
          float spec = pow(max(dot(n, h), 0.0), 60.0) + 0.35 * pow(max(dot(n, h), 0.0), 9.0);
          float run = (1.0 - smoothstep(0.0, 0.6, abs(fract(vP.z * 1.15 + t * 1.1) - 0.5) * 2.0));   // light running to the tip (-z), soft on both sides
          vec3 c = mix(c1, c0, smoothstep(0.12, 0.85, sky)) * (0.62 + 0.62 * sky);
          c += c0 * run * 0.5 + c0 * pow(f, 2.4) * 1.15 + vec3(1.0) * (spec * 0.85 + pow(f, 6.0) * 0.35);
          gl_FragColor = vec4(c, 0.97);
        }` });
    // the shaft: turned on a lathe (a rounded end, three ridges), the head: a fat cone with a rounded rim and nose
    const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).rotateX(-Math.PI / 2);
    const shaft = new THREE.Mesh(lathe([[0, -0.82], [0.07, -0.815], [0.115, -0.79], [0.14, -0.74], [0.14, -0.62], [0.158, -0.60], [0.158, -0.56], [0.14, -0.54], [0.14, -0.42], [0.158, -0.40], [0.158, -0.36], [0.14, -0.34], [0.14, 0.3]], 28), mat(0xffcf3a, 0xc96a00));
    const head = new THREE.Mesh(lathe([[0, 0.2], [0.33, 0.2], [0.385, 0.215], [0.405, 0.25], [0.395, 0.295], [0.04, 1.0], [0.02, 1.025], [0, 1.03]], 32), mat(0x4f9dff, 0x1230b8));
    for (const m of [shaft, head]) { m.frustumCulled = false; m.castShadow = false; g.add(m); }
    g.rotation.order = 'YXZ';
    g.userData = { shaft, head, tilt: 0 };
    W.scene.add(g);
    rt.arrow = g;
  }
  // 2026-12-28 (the user: "the arrow jiggles when the player is running", "point directly to the location not to how to get there"):
  // it hung where you were a frame ago; now it is placed after you and the camera moved. It points straight at the goal; the maps
  // still draw the way over the streets (G.way).
  function updateArrow(dt) {
    G.parts.call('dance', 'tick', dt);
    if (!rt.arrow) makeArrow();
    const p = P(), g = rt.goal, a = rt.arrow, u = a.userData;
    a.visible = !!g && !W.cine && !(G.snag && G.snag.g && G.snag.g.kind !== 'run') && !(G.payback && G.payback.fighting());   // a mission cut-scene: no arrow in the shot, nor in front of the game you are playing (cft-snag.js)
    if (!a.visible) return;
    const ease = k => 1 - Math.exp(-k * dt), to = g, yaw1 = Math.atan2(-(to.x - p.x), -(to.z - p.z)); u.yaw = u.yaw == null ? yaw1 : u.yaw + Math.atan2(Math.sin(yaw1 - u.yaw), Math.cos(yaw1 - u.yaw)) * ease(13);   // turning over smoothly
    const yaw = u.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    a.position.set(p.x, p.y + (W.ride().mode === 'drive' ? 3.3 : 1.05 + 1.7 * W.CHAR_K), p.z);
    const c = W.camera.position, dx = a.position.x - c.x, dy = a.position.y - c.y, dz = a.position.z - c.z, L = Math.hypot(dx, dy, dz) || 1;
    const away = (dx * fx + dz * fz) / L;   // 1 = points away from the camera, -1 = at it
    u.tilt += (away * 0.62 - u.tilt) * ease(10);
    a.rotation.set(u.tilt, yaw, 0);
    // 2026-12-24: about the same size on screen wherever the camera is (it filled half the picture up close), and gone while you aim
    u.k = (u.k == null ? 1 : u.k) + ((W.aiming || G.way.hide ? 0 : 1) - (u.k == null ? 1 : u.k)) * ease(13);
    const s = (W.ride().mode === 'drive' ? 0.74 : 0.52) * Math.min(1, L / (W.ride().mode === 'drive' ? 7 : 5)) * u.k;
    if (u.k < 0.03) { a.visible = false; return; }
    a.scale.setScalar(s);
    const near = away * Math.cos(u.tilt) + dy / L * Math.sin(u.tilt) < 0;   // the head is the nearer half
    u.shaft.renderOrder = near ? 10 : 11; u.head.renderOrder = near ? 11 : 10;
  }
  function currentGoal() {
    if (rt.race) { const c = rt.race.cps[rt.race.i]; return c ? { x: c.x, z: c.z, label: 'Checkpoint ' + (rt.race.i + 1), e: '🏁' } : null; }
    if (rt.chase) return { x: rt.chase.obj.position.x, z: rt.chase.obj.position.z, label: rt.chase.name, e: '🏃' };
    const dog = G.finder && G.finder.goal(); if (dog) return dog;   // Rex runs, you follow (cft-finder.js)
    const wreck = !save.track && !rt.pinGoal && !(save.marks && save.marks.nav != null) && G.villains && G.villains.hunting(); if (wreck) return G.villains.goal();   // what to smash next (the Villain Dex)
    const nav = navGoal();
    if (nav) return nav;
    const id = save.track;
    if (id && save.m[id] && save.m[id].s === 'active') return stepGoal(id);
    if (rt.pinGoal) {
      if (rt.pinGoal.boss) { const b = G.bosses().find(z => z.id === rt.pinGoal.boss); if (b) return { x: b.x, z: b.z, label: 'Challenge ' + b.n, e: '⚔️' }; rt.pinGoal = null; return nearGiver() || (G.blocks && G.blocks.goal()); }
      const q = xz(rt.pinGoal);
      if (dist(q, P()) < 10) rt.pinGoal = null;
      else return { x: q.x, z: q.z, label: rt.pinGoal.name || 'Your pin', e: '📍' };
    }
    return nearGiver() || (G.blocks && G.blocks.goal());
  }
  // Nothing followed: the nearest person with a mission. It stays that person until they have none left; a nearer one takes over
  // at most every D.TUNE.goal.swap seconds (2026-12-25, toxic round 3: Max, Kim and Mo in 3 seconds while driving), and only
  // while you stand still. After a mission, a marker or a race it starts afresh with the nearest one (2026-12-26: 1.1 km away).
  function nearGiver() {
    const p = P(), was = rt.giver, d = s => Math.hypot(s.x - p.x, s.z - p.z), list = rt.spots ? [...rt.spots.values()].filter(s => s.open.length) : [];
    if (!list.length) return null;
    const fresh = !was || rt.t - was.seen > GT.stale || rt.t < was.seen, moves = Math.abs(W.player.speed || 0) > 0.5 || Math.hypot(W.player.vel.x, W.player.vel.z) > 0.5;
    if (was) was.seen = rt.t; if (moves || rt.giverStill == null) rt.giverStill = rt.t;
    let s = !fresh && list.find(q => q.key === was.key);
    const story = G.life && G.life.next && G.life.next(), lead = story && list.find(q => q.open.includes(story));
    if (lead) { rt.giver = { key: lead.key, t: rt.t, seen: rt.t }; return { x: lead.x, z: lead.z, label: D.CAST[lead.who].n + ' has a mission', e: '!' }; }   // the last chapter leads you on
    const best = list.reduce((a, b) => (d(b) < d(a) ? b : a));
    if (!s || (best !== s && rt.t - was.t >= GT.swap && rt.t - rt.giverStill >= GT.still && d(best) < d(s) * 0.8)) { s = best; rt.giver = { key: s.key, t: rt.t, seen: rt.t }; }
    return { x: s.x, z: s.z, label: (s.who === 'boss' ? 'Boss' : D.CAST[s.who].n) + ' has a mission', e: '!' };
  }
  // once per goal update: the goal, never a broken one, and the watchdog: a followed step without one gets its place again
  function goalTick(dt) {
    let g = currentGoal(); if (g && !isFinite(g.x + g.z)) g = null;
    const id = save.track, step = !g && id && save.m[id] ? curStep(id) : null;
    if (step && G.needsPlace(step)) { rt.lostT = (rt.lostT || 0) + dt; if (rt.lostT >= GT.again) { rt.lostT = 0; placeAgain(id); g = currentGoal(); if (g && !isFinite(g.x + g.z)) g = null; } }
    else rt.lostT = 0;
    rt.goal = g;
  }
  G.currentGoal = currentGoal;

  // ------------------------------------------------------------------ saving
  function dirty(now) { rt.dirtyT = now ? 0.1 : Math.max(rt.dirtyT, 0) || 4; if (now) rt.dirtyT = 0.1; }
  G.dirty = dirty;
  // The fever dream (the opening's storm, 2026-11-27, the user: "let's not save anything they do at that point"):
  // nothing is written while it runs. Closing the game mid-dream comes back to the life as it was before it (the dream
  // starts again). G.dreaming() is also read by the achievement / banner gates (cft-rpg tick, cft-ui U.banner).
  G.dreaming = () => !!(G.camp && G.camp.inIntro && G.camp.inIntro());
  function doSave(reason) {
    if (!save || !W || state === 'start') return;
    if (G.dreaming()) return;
    const p = P(), a = ll(p.x, p.z);
    save.pos = { lat: Math.round(a.lat * 1e6) / 1e6, lon: Math.round(a.lon * 1e6) / 1e6, yaw: Math.round(W.player.face * 100) / 100 };
    save.updated = Date.now();
    save.walked = Math.round(W.player.footMoved);
    if (opts.onSave) { try { opts.onSave(save, reason); } catch (e) { console.warn(e); } }
  }
  G.saveNow = doSave;

  // ------------------------------------------------------------------ main loop
  // how you look when nothing special happens (cft-faces.js): hurt, worn out, on your guard, flying, having a good day
  let moodT = 0;
  function moodTick(dt) {
    if ((moodT -= dt) > 0 || !W.moodRest) return; moodT = 0.3;
    const F = G.fun, p = P(), hp = F && F.hp ? F.hp() / Math.max(1, F.maxHp()) : 1, foe = F && F.monsters && F.monsters.some(m => !m.dead && Math.hypot(m.x - p.x, m.z - p.z) < 11);
    W.moodRest(null, F && F.dying ? 'sad' : hp < 0.3 ? 'worried' : foe ? 'firm' : W.fly && W.fly.k > 0.4 || W.tether ? 'joy' : save.energy < 12 || (G.rest && G.rest.level() > 1) ? 'tired' : W.ride().kind ? 'smile' : save.happy > 70 ? 'smile' : save.happy < 25 ? 'sad' : 'calm');
  }
  function tick(dt, paused) {
    rt.t += dt; moodTick(dt);
    if (!paused) {
      save.clock += dt / 60; save.gameMin += dt;
      save.playMs += dt * 1000;
      accrue(dt);
      if (save.clock >= 24) newDay();
      const running = W.player.running && !save.equip.ride;
      const E = D.TUNE.energy, full = G.maxEnergy(), you = W.player;
      save.energy = clamp(save.energy - (running ? E.run * (1 - (G.rpg ? G.rpg.bonus('drain') : 0)) : E.idle) * (G.rest ? G.rest.drain() : 1) * dt, 0, full);
      rt.restT = running || you.climb || you.dodge || (W.swinging && W.swinging()) ? 0 : (rt.restT || 0) + dt;   // a breather: the first part comes back by itself
      if (rt.restT > E.wait && save.energy < full * E.upTo) save.energy = Math.min(full * E.upTo, save.energy + full * E.upTo / E.secs * dt);
      if (save.energy <= 0) rt.spent = true; else if (save.energy >= full * E.again) rt.spent = false;
      W.noRun = !!rt.spent && !save.equip.ride;
      if (rt.spent && !(rt.t - rt.tiredNote < 240)) { rt.tiredNote = rt.t; U.toast('😮‍💨 Out of breath! Walk a few seconds and it comes back. Coffee ☕ and food fill the whole bar.'); }
      const target = G.happyTarget();
      save.happy += clamp(target - save.happy, -1, 1) * dt / 40;
      W.speedMul = speedMul();
      rt.chatCooldown -= dt;
    }
    W.dayNo = save.day; W.wetMode = save.settings.wet || 'auto';   // wet streets (W.wetness)
    W.setClock(G.show && G.show.now && G.show.now.hour != null ? G.show.now.hour : save.clock);   // a big scene has its own hour
    G.parts.call('learn', 'tick', dt);
    music(dt);
    managePickups(dt);
    updateActors(dt);
    updateMissions(dt, paused || rt.busy);
    if (paused) { if (rt.race) rt.race.t0 += dt; if (rt.chase) rt.chase.t0 += dt; }   // reading the phone costs no time
    updateRace(paused || rt.busy ? 0 : dt);
    updateChase(paused ? 0 : dt);
    updateTurf(dt);
    updateSigns();
    G.parts.tick(dt, paused, rt.busy);
    rt.promptTimer -= dt;
    if (rt.promptTimer <= 0) { rt.promptTimer = 0.15; rt.interact = (paused || rt.busy) ? null : findInteraction(); U.prompt(rt.interact ? rt.interact.t : null); }
    // goal beam + arrow
    rt.goalT = (rt.goalT || 0) - dt;
    if (rt.goalT <= 0 || rt.goalDirty) { const past = 0.25 - rt.goalT; rt.goalT = 0.25; rt.goalDirty = false; goalTick(past); }
    if (rt.beam) { rt.beam.visible = !!rt.goal && !rt.race && !W.cine; if (rt.goal) rt.beam.position.set(rt.goal.x, W.groundAt(rt.goal.x, rt.goal.z), rt.goal.z); }
    holoT.value = rt.t;
    G.way.tick(dt);
    W.afterCamera = updateArrow;
    for (const f of flags.values()) f.userData.cloth.rotation.y = Math.sin(rt.t * 2) * 0.25;
    if ((rt.flagT = (rt.flagT || 0) - dt) <= 0) { rt.flagT = 1; placeHomeFlag(); }
    if (rt.dirtyT > 0) { rt.dirtyT -= dt; if (rt.dirtyT <= 0) doSave('auto'); }
    rt.saveTimer += dt;
    if (rt.saveTimer > 25) { rt.saveTimer = 0; doSave('timer'); }
    if (Math.floor(rt.t) % 2 === 0 && refreshAvailability.t !== Math.floor(rt.t)) { refreshAvailability.t = Math.floor(rt.t); refreshAvailability(); }
  }
  // one step of the world. Super visibility (cft-focus.js): while you aim everything but you stands still, a frame of next to nothing
  function step(dt, paused, o) {
    if (G.focus && G.focus.update()) { tick(1e-5, paused); G.focus.live(dt); o.still = true; } else tick(dt, paused);
    if (G.taxman && G.taxman.frozen()) o.life = false;   // he saws your money in half: people and cars stand still (cft-taxman.js)
    W.frame(dt, o);
  }
  G.step = step;
  const WARM = !/[?&]nowarm=1/.test(location.search);
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    let dt = Math.min(0.05, (window.CFTMotion ? window.CFTMotion.clock(now - rt.last) : now - rt.last) / 1000);   // without the timer's wobble
    rt.last = now;
    if (rt.hitstop > 0) { rt.hitstop -= dt; dt *= 0.06; }
    if (rt.slowmo > 0) { rt.slowmo -= dt; dt *= rt.slowK || 0.3; }  // slow motion: a perfect dodge, a shot high in the air (cft-wild.js)  // hit-stop: the action freezes for a blink on a big hit (cft-chaos.js sets it)
    if (!W || state === 'start') return;
    // nothing of this is seen (the loading screen covers it all), and each first draw built its shader while the page stood still; worse, with one lamp
    // instead of the later four, so all were built twice: a first visit waited a minute (2027-01-01). Now W.warmUp queues them all at once.
    if (state === 'loading') { W.render(WARM && !W.softwareGL && W.warmMs == null); return; }
    if (G.inside && G.inside.on) { G.inside.frame(dt); return; }   // in a room: the city sleeps
    const paused = U.isOpen();
    W.controls.enabled = !paused && !rt.busy;
    step(dt, paused, { simulate: !paused && (!rt.busy || rt.painting), render: !(window.CFT_TEST && window.CFT_TEST.norender) });
    U.hud.frame(dt);
  }
  G.stepSim = function (n, render, step) { const h = step || 1 / 30; for (let i = 0; i < n; i++) { tick(h, false); W.frame(h, { budget: 1e9, render: !!render }); } };

  // graphics choice: save.settings.gfx {preset, sw}. Before 2026-12-24 it was settings.quality (auto / high / medium / low).
  const GFX_OLD = { high: 'gorgeous', medium: 'pretty', low: 'potato', auto: 'auto' };
  // Since 2026-12-25 everything is on until you choose otherwise ({preset: 'gorgeous', def: true}). A save still on the old
  // default, Auto, moves over once (v 2 = chosen in the new panel, so a new Auto stays Auto); a preset somebody picked stays.
  G.gfxOf = () => {
    const s = save.settings, g = s.gfx || { preset: GFX_OLD[s.quality] || 'auto' };
    return g.preset === 'auto' && g.v !== 2 ? { preset: 'gorgeous', sw: Object.assign({}, g.sw), def: true } : { preset: 'auto', sw: {}, ...g };
  };
  G.setGfx = o => {
    const was = G.gfxOf(), n = Object.assign({}, was, o, { v: 2 }); n.def = !!was.def && !o.preset;   // a switch keeps the default's care for speed, a preset is your word
    save.settings.gfx = n;
    if (W && W.setGfx) W.setGfx(n); G.dirty(); return n;
  };

  // a style over the picture, for testing (cft-looks.js): save.settings.style {id, k}
  G.styleOf = () => Object.assign({ id: null, k: 1 }, save.settings.style);
  G.setStyle = o => { const n = Object.assign(G.styleOf(), o), L = W && W.post && W.post.looks; if (L) L.set(n.id, n.k); if (n.id || save.settings.style) save.settings.style = n; return n; };
  G.nextStyle = d => { const L = W && W.post && W.post.looks; if (!L) return; const l = [null].concat(L.list.map(q => q.id)), i = (l.indexOf(L.id) + d + l.length) % l.length, q = L.list[i - 1]; G.setStyle({ id: l[i] }); dirty(); if (U.gfxSync) U.gfxSync(); U.toast(q ? q.e + ' ' + q.n + ' (' + i + ' of ' + L.list.length + ')' : '🚫 No style'); };

  // ------------------------------------------------------------------ start
  // A phone that runs out of memory kills the page without a word, and the switches can't be reached. So a full-city start on a
  // phone leaves a note, taken away after 10 s of play or when the page closes normally; finding the note = go light once.
  const boot = {
    K: 'cityfuntime.gfxboot',
    died() { try { return localStorage.getItem(this.K) === '1'; } catch (e) { return false; } },   // no storage: no note, the full city
    begin() { try { localStorage.setItem(this.K, '1'); } catch (e) { return; } addEventListener('pagehide', () => this.done(), { once: true }); },
    done() { try { localStorage.removeItem(this.K); } catch (e) { /* nothing was stored */ } },
  };
  async function startWorld() {
    // The full city everywhere. On phones Smooth and Potato build the light one ('low', built once), and so does a phone whose
    // last start never got through (the browser killed the page: BOOT below); everything else changes live (W.setGfx).
    // ?gfx=low|gorgeous|pretty|smooth|potato (or the older medium, high) tries one without saving it
    const qs = (/[?&]gfx=(\w+)/.exec(location.search) || [])[1], gx = G.gfxOf();
    const phone = matchMedia('(pointer: coarse)').matches, died = phone && boot.died();
    const q = qs === 'low' ? 'low' : qs ? 'high' : opts.quality || (phone && (gx.preset === 'smooth' || gx.preset === 'potato' || died) ? 'low' : 'high');
    if (phone) { if (q === 'high') boot.begin(); else boot.done(); }
    W = G.W = window.CFTWorld.create({ canvas: U.canvas, quality: q, tune: D.TUNE });
    W.onSlow = (lv, n) => { if (n === 1 && !rt.gfxTold) { rt.gfxTold = true; U.gfxNudge(); } };
    W.setGfx(qs && qs !== 'low' ? { preset: GFX_OLD[qs] || qs } : gx);
    G.setStyle(G.styleOf());
    W.touchUI.joy = U.joy; W.touchUI.knob = U.knob; W.uiK = U.k;
    W.feet = G.sfx.feet;   // footsteps, jumps, landings (cft-world updatePlayer calls it)
    // made-up shops in real buildings (the same building always gets the same shop) and the signs on every place
    const mixTotal = D.SHOP_MIX.reduce((a, m) => a + m[1], 0);
    W.makeShop = seed => {
      let r = hash(seed + 11) * mixTotal, kind = D.SHOP_MIX[0][0];
      for (const m of D.SHOP_MIX) { if (r < m[1]) { kind = m[0]; break; } r -= m[1]; }
      return { kind, name: D.shopName(kind, hash(seed + 23)) };
    };
    // every Tim Hortons on the map is shown as Tom Hearton's (the user's request, for legal reasons), and is an outpost
    // and every other real shop's name is nudged by about two letters (D.nudgeName, also for legal reasons)
    W.placeFix = pl => {
      if (!pl.name) return;
      if (D.HEARTON_RE.test(pl.name)) {
        if (['cafe', 'fastfood', 'bakery', 'restaurant'].includes(pl.kind) || !pl.kind) { pl.name = 'Tom Hearton\'s'; pl.kind = 'hearton'; return; }
        pl.name = pl.name.replace(/tim\s*hortons?/ig, 'Tom Hearton\'s');
      }
      if (pl.kind === 'club' && !pl.made && D.CLUB) { pl.name = D.CLUB.nameAt(pl.pin.x, pl.pin.z); return; }   // a real club gets a made-up name
      if (!D.NUDGE_KEEP.has(pl.kind)) pl.name = D.nudgeName(pl.name).replace(/Tom H\w+ton's/g, 'Tom Hearton\'s');
    };
    W.signList = () => G.allPlaces();
    W.onMetro = (pl, was) => {   // its entrance got its place: a mission that points at the old map point follows
      fronts.delete(pl.id);
      for (const id of G.activeMissions()) { const t = save.m[id].tg; if (t && t.kind === 'metro' && t.lat != null) { const q = xz(t); if (Math.hypot(q.x - was.x, q.z - was.z) < 20 || pl.st.members.some(e => Math.hypot(e.x - q.x, e.z - q.z) < 20)) { Object.assign(t, ll(pl.pin.x, pl.pin.z)); rt.goalDirty = true; } } }
    };
    W.signInfo = pl => {
      const k = D.KINDS[pl.kind];
      if (!k || (pl.kind === 'cinema' && G.cinema) || (pl.kind === 'club' && G.club)) return null;   // a cinema has its marquee, a club its neon
      for (const id of Object.keys(save.biz)) if (dist(xz(save.biz[id]), pl.pin) < 16) return null; // your own sign hangs there
      const info = { e: k.e, name: pl.name || k.n, col: D.SIGN_COLS[pl.kind] || '#6b4eff' };
      return G.hero ? G.hero.signInfo(pl, info) : info;
    };
    W.setOrigin(save.home.lat, save.home.lon);
    W.setLook(playerLook());
    setRide(save.equip.ride || null);
    W.setClock(save.clock);
    state = 'loading';
    const start = save.pos ? xz(save.pos) : xz(save.apt);
    W.teleport(start.x, start.z, save.pos ? save.pos.yaw : 0);
    U.loading('Loading your neighbourhood...');
    const t0 = performance.now();
    let ok = false, lastBuilt = -1, lastProg = t0;
    while (alive) {
      W.pumpAt(start.x, start.z, 50);
      const st = W.loadStatus(start.x, start.z, 260);
      if (st.total && st.built === st.total && !st.pending) { ok = true; break; }
      if (st.built !== lastBuilt) { lastBuilt = st.built; lastProg = performance.now(); }
      U.loading(st.errors && !st.total ? 'The map server isn\'t answering. Retrying...' : 'Loading your neighbourhood... ' + st.built + ' / ' + Math.max(st.total, 1) + ' blocks', false, st.total ? st.built / st.total * (WARM && !W.softwareGL ? 0.4 : 1) : null);   // one bar for both halves: the map, then the shaders (Kyle: "it goes backwards")
      // give up only when nothing has arrived for 30 s (a slow computer still building is not a broken map), or after 150 s
      if (performance.now() - lastProg > 30000 || performance.now() - t0 > 150000) break;
      await new Promise(r => requestAnimationFrame(r));
    }
    if (!alive) return;
    if (!ok) { U.loading('Sorry, the map couldn\'t load. Check your internet connection and try again.', true); return; }
    const w = W.nearestWalk(start.x, start.z, 300);
    if (w) W.teleport(w.x, w.z, save.pos ? save.pos.yaw : w.yaw);
    W.player.footMoved = save.walked || 0;
    placeHomeFlag();
    for (const id of Object.keys(save.biz)) buildBizSign(id);
    G.parts = window.CFTParts.run(G, { bump, bumpTo: (k, n) => { save.counters[k] = n; }, bumpMax: (k, n) => { if (n > counter(k)) bump(k, n - counter(k)); }, spawnPickup, chatPed, collect, travel,
      setBusy: v => { rt.busy = !!v; }, setState: v => { state = v; } });   // everything that plugs into G: one table (cft-parts.js)
    // driving into things smashes them (borrowed cars and your own rides alike)
    W.onDriveHit = (e, speed, dir) => { if (G.fun) G.fun.smashProp(e, speed > 9 ? 99 : speed * 0.5, dir, true); };
    W.setLook(playerLook());
    refreshAvailability();
    refreshFollowers();
    for (const id of G.activeMissions()) if (save.m[id].p === undefined) beginStep(id);
    for (const id of G.activeMissions()) { const s = curStep(id); if (s && s.do === 'collect' && save.m[id].items) spawnMissionPickups(id); if (s && s.time && save.m[id].left == null && (s.do === 'deliver' || s.do === 'visit')) save.m[id].left = s.time; delete save.m[id].deadline; }   // the clock goes on where it stood (it is in the save)
    updateBeam();
    // offline earnings from managed businesses
    if (G.rpg) G.rpg.offline((Date.now() - (save.updated || Date.now())) / 60000);  // time away = rested XP
    const away = Math.min(480, (Date.now() - (save.updated || Date.now())) / 60000);
    let off = 0;
    if (away > 2) for (const id of Object.keys(save.biz)) if (save.biz[id].mgr) off += G.bizIncome(id) * away / 60;
    // draw one of everything once while the loading screen is up, so the GPU builds its shaders now and not mid-play
    // (2026-12-18: first-time shaders froze the game for 2-5 s; cft-world W.warmUp)
    if (WARM && !W.softwareGL) {   // software rendering: each shader takes seconds, skip
      U.loading('Warming up the city...', false, 0.4); const warmBar = setInterval(() => { if (alive && state === 'loading') U.loading('Warming up the city...', false, 0.4 + 0.6 * ((W.warmInfo || {}).part || 0)); }, 250);
      const extra = [];
      try { if (G.fun && W.foePlate) extra.push(W.foePlate()); } catch (e) { /* no plate */ }
      if (G.moves) extra.push(G.moves.sample());
      if (G.wacky) extra.push(G.wacky.sample());
      if (G.story) extra.push(G.story.sample());
      if (G.roofs) extra.push(G.roofs.sample());
      if (G.house) extra.push(G.house.sample());   // the chunks' wall + weird materials and the round
      if (G.build) extra.push(G.build.sample());
      if (G.babies) await new Promise(r => { const t = setTimeout(r, 6000); G.babies.sample(o => { if (o) extra.push(o); clearTimeout(t); r(); }); });
      const ms = await W.warmUp(extra, 9000); clearInterval(warmBar);
      if (!alive) return;
      W.warmMs = Math.round(ms);   // the stall test (tools/live/perfrun.js) reports it
    }
    U.loading(null);
    state = 'play';
    W.resize();
    if (phone) setTimeout(() => { if (alive) boot.done(); }, 10000);
    if (died && W.perf().low) U.toast('The full graphics were too much for this phone last time, so this is the lighter city. Open the game again to retry.');
    if (U.applySettings) U.applySettings();  // the saved map size
    if (off > 1) { earn(off); U.banner('🧑‍💼 Welcome back!', 'Your managers earned ' + fmt$(off) + ' while you were away.', 'done'); }
    if (save.camp && save.camp.intro === 'todo' && /[?&]nointro=1/.test(location.search)) save.camp.intro = 'done';  // the test harness skips the opening
    if (G.camp && G.camp.introPending()) G.camp.startIntro();   // a new game: five immortal minutes of chaos first
    else if (!save.m['c1-couch'] || save.m['c1-couch'].s === 'open') U.keysCard();
    else U.banner('☀️ Day ' + save.day, 'Welcome back, ' + save.name + '!', 'day');
    dirty();
  }

  U.onReady = async function () {
    if (opts.save) { save = G.save = migrate(opts.save); }
    else {
      const r = await U.startScreen(opts.me);
      if (!r || !alive) return;
      save = G.save = newSave(r);
      save.camp = { intro: 'todo' };   // only new games get the campaign's opening (old saves start with it done)
      log('Arrived in the city with $20 and a backpack', '🧳');
    }
    startWorld();
  };
  G.reset = function () { try { if (save.learn) sessionStorage.setItem('cft.learn', JSON.stringify(save.learn)); } catch (e) { /* blocked: connect the lessons again */ } if (opts.onReset) opts.onReset(); };
  G.exit = function () { doSave('exit'); if (opts.onExit) opts.onExit(); };
  raf = requestAnimationFrame(frame);
  U.init();

  window.__cft = G;
  return {
    G,
    destroy() {
      if (save && state === 'play') doSave('exit');
      alive = false;
      window.removeEventListener('storage', onBalance);
      // one part that breaks on the way out must not stop the rest, nor "Start over" (2026-12-27: a new life crashed here).
      // tools/quick.py leaves the game once and fails on a LEAVING line
      const off = (n, fn) => { try { fn(); } catch (e) { console.error('LEAVING ' + n, e); } };
      off('music', () => { offVolume(); if (window.ArkMusic) window.ArkMusic.stop(); });
      if (G.parts) G.parts.destroy(off);
      cancelAnimationFrame(raf);
      off('world', () => { if (W) W.destroy(); });
      off('screen', () => U.destroy());
      if (window.__cft === G) delete window.__cft;
    },
  };
}

// the same on the Quests pages: what a mission pays (G.xpPay while a game runs, else the plain rate)
const xpPay = (s, n) => (window.__cft && window.__cft.xpPay ? window.__cft.xpPay(n, 'quest') : Math.round(n * D.TUNE.player.xpGain * (1 + (((s && s.stats) || {}).smarts || 0) * 0.01)));
const payOf = (s, r) => D.calc.pay(r || {}, levelOf((s && s.xp) || 0));
window.CFTGame = { xpPay, payOf, mount, newSave, migrate, summary, missionBoard, levelOf, xpAt, reqMet, STICKERS, MISSION, BIZ, CREW, fmt$ };
})();
