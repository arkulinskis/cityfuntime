// The long game (cft-rpg.js), run inside the game page by tools/live/game_test.py after funtest.js, or alone with --rpg.
// Loot and rarity, charms and their stats, the pity timer, talents and their effects, rested XP, discovery XP and treasure
// chests, reputation from what you do, achievements and titles, rare monsters, mission reward choices, the phone apps, the save.
// Results in window.__rpgOut, done flag window.__rpgDone.
window.__rpgOut = []; window.__rpgDone = false;
(async () => {
  const out = window.__rpgOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, R = G.rpg, X = D.RPG;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true });
  async function drain(choose) {
    for (let i = 0; i < 60; i++) {
      await sleep(70);
      const a = document.querySelector('.cft-askf'), c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (a) { a.querySelector('button[type=submit]').click(); continue; }
      if (c) { const opts = [...c.querySelectorAll('[data-k]')]; const pk = choose ? opts.find(o => choose.test(o.textContent)) : null; (pk || opts[0]).click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(120); if (!document.querySelector('.cft-ov')) return; }
    }
  }
  const c = k => s.counters[k] || 0;
  const rand = Math.random;
  try {
    U.closeAll(); await drain(); G.rt.busy = false;
    for (const id of G.activeMissions()) G.abandon(id);
    ok(!!R && !!s.rpg, 'the long game is attached (G.rpg, save.rpg)');
    if (!s.m['c1-couch'] || s.m['c1-couch'].s !== 'done') s.m['c1-couch'] = { s: 'done', done: 1 };

    // ---------- loot
    const before = s.rpg.loot.length;
    const made = []; for (let q = 0; q <= 5; q++) made.push(R.make(q, 10));
    ok(made.every((it, q) => it.q === q && it.n && it.e), 'items in six qualities: ' + made.map(it => X.QUALITY[it.q].n + ' "' + it.n + '"').join(', '));
    ok(Object.keys(made[0].st).length === 0 && made[0].v > 0, 'junk has no stats but sells');
    const sum = it => Object.values(it.st).reduce((a, b) => a + b, 0);
    ok(sum(made[2]) < sum(made[3]) && sum(made[3]) < sum(made[4]) && sum(made[4]) < sum(made[5]), 'better quality, bigger stats: ' + made.slice(1).map(sum).map(v => v.toFixed(1)).join(' < '));
    ok(!!made[4].px && !!made[5].px && !made[3].px, 'Epic and Legendary items carry a perk (' + R.perkText(made[5]) + ')');
    const hi = R.make(3, 30), lo = R.make(3, 2);
    ok(sum(hi) > sum(lo) * 2, 'item level scales the stats (level 2: ' + sum(lo).toFixed(1) + ', level 30: ' + sum(hi).toFixed(1) + ')');
    s.rpg.eq = {}; R.mark();
    const charm0 = G.stat('charm');
    const it = R.add(R.make(2, 10, { focus: 'charm' }), 'test'); R.mark();
    ok(s.rpg.eq.c1 === it.id, 'a charm goes straight into an empty slot');
    ok(Math.abs(G.stat('charm') - charm0 - it.st.charm) < 0.01, 'wearing it adds its stat (Charm ' + charm0.toFixed(1) + ' -> ' + G.stat('charm').toFixed(1) + ')');
    let qs = [0, 0, 0, 0, 0, 0], drops = 0;
    s.rpg.pity = 0;
    for (let i = 0; i < 400; i++) { const d = R.drop('monster'); if (d) { drops++; qs[d.q]++; } if (s.rpg.loot.length > 25) R.sellJunk(); while (s.rpg.loot.length > 25) R.sell(s.rpg.loot.find(x => !Object.values(s.rpg.eq).includes(x.id)).id, true); }
    ok(drops > 50 && drops < 160, 'monsters drop loot about one time in five: ' + drops + ' of 400');
    ok(qs[0] > 0 && qs[2] > 0 && qs[3] > 0, 'qualities from monsters: ' + qs.map((n, q) => X.QUALITY[q].n + ' ' + n).join(', '));
    s.rpg.pity = X.PITY; Math.random = () => 0.999;  // the unluckiest rolls possible
    const pity = R.drop('chest'); Math.random = rand;
    ok(pity && pity.q >= 3, 'the pity timer: after ' + X.PITY + ' drops without one, the next is Rare or better');
    const r3 = R.drop('rare'), b4 = R.drop('boss');
    ok(r3.q >= 3 && b4.q >= 4, 'rare monsters drop Rare+, King Blob Epic+');
    const cash0 = s.money; R.add(R.make(0, 5), 'test'); R.add(R.make(0, 5), 'test');
    const sold = R.sellJunk();
    ok(sold > 0 && s.money === cash0 + sold && !s.rpg.loot.some(x => x.q === 0), 'sell junk: +' + G.fmt$(sold));
    while (s.rpg.loot.length < X.BAG) R.add(R.make(1, 3), 'test');
    const n0 = s.rpg.loot.length; R.add(R.make(4, 10), 'test');
    ok(s.rpg.loot.length === n0 && s.rpg.loot.some(x => x.q === 4), 'a full bag sells the worst item to make room for a better one');
    s.rpg.loot = s.rpg.loot.filter(x => x.q >= 3 || Object.values(s.rpg.eq).includes(x.id)); R.mark();

    // ---------- talents
    s.xp = Math.max(s.xp, G.xpAt(12)); s.rpg.tal = {}; R.mark();
    const pts = R.points();
    ok(pts === G.level() - 1, 'a talent point per level: ' + pts + ' at level ' + G.level());
    ok(!R.learn('mogul'), 'a fifth-tier talent is locked until the branch has 12 points');
    ok(X.BRANCHES.every(b => { const t = X.TALENTS.filter(q => q.b === b.id && q.tier === 1); return t.length && t.every(q => q.act && !/%/.test(q.d)); }), 'every branch starts with new things to do, not percentages');
    ok(/Cash Splash|Swoon Punch|Bowling Dodge/.test(R.levelText(3)) && /Character/.test(R.levelText(3)), 'level up says what the point can buy: ' + R.levelText(3).slice(0, 90));
    s.rpg.tal = { pinch: 1, feet: 2 }; R.mark(); ok(R.learn('pinch') && s.rpg.tal.pinch === 2 && R.bonus('coin') > 0 && !R.learn('haggle'), 'an old save keeps its points and can go on with a talent it has'); s.rpg.tal = {}; R.mark();
    { // the moves themselves
      const F = G.fun, p = W.player.pos, foe = (d, o) => { const m = F.spawnMonster('bin', p.x + d, p.z, Object.assign({ hp: 500 }, o)); m.stun = 0; return m; }, clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
      const home = G.homeSpot(); let sp = null; for (let i = 0; i < 900 && !sp; i++) { const q = W.randomWalkSpot(home.x, home.z, 30, 300); if (q && [0, 1, 2, 3, 4, 5, 6, 7].every(a => [2, 4, 6, 8].every(d => W.clearAt(q.x + Math.cos(a * 0.785) * d, q.z + Math.sin(a * 0.785) * d, 0.6)))) sp = q; }
      if (sp) W.teleport(sp.x, sp.z, 0); G.setRide(null); W.cam.yaw = 0; sim(20); clear();
      R.learn('splash'); let m = foe(2.5), h0 = m.hp; W.onJump2(); ok(m.hp < h0 && m.stun > 0.5, 'Cash Splash: a double jump blows them away (' + (h0 - m.hp).toFixed(1) + ' damage)'); clear();
      R.learn('swoon'); m = foe(2); const m2 = foe(3.5), big = foe(0.5, { champ: true }); R.onFinisher(m); ok(m2.stun > 1 && big.stun > 0.4 && big.stun < m2.stun, 'Swoon Punch: the ones beside it stop for ' + m2.stun.toFixed(1) + ' s, a champion for ' + big.stun.toFixed(1)); clear();
      const dash = () => { W.teleport(sp ? sp.x : p.x, sp ? sp.z : p.z, 0); sim(10); const x = p.x; W.dodge(1, 0, 1, true); sim(30); return Math.abs(p.x - x); }, d0 = dash(); R.learn('bowl'); const d1 = dash(); W.teleport(sp ? sp.x : p.x, sp ? sp.z : p.z, 0); sim(10); m = foe(2.5); h0 = m.hp; W.dodge(1, 0, 1, true); sim(20);
      ok(d1 > d0 * 1.15 && m.hp < h0, 'Bowling Dodge: ' + d0.toFixed(1) + ' m -> ' + d1.toFixed(1) + ' m, and it knocks over what is in the way'); clear();
      const punch = secs => { clear(); const rnd0 = Math.random; Math.random = () => 0.999; try { W.player.face = -Math.PI / 2; const q = foe(1.6), a = q.hp; F.combo = 0; F.attack(); F.hold(true); sim(Math.round(secs * 30)); const b = q.hp; q.x = p.x + 1.6; q.z = p.z; W.player.face = -Math.PI / 2; F.hold(false); return [a - b, b - q.hp]; } finally { Math.random = rnd0; } };   // no lucky crits in here
      ok(punch(1)[1] === 0, 'holding the button does nothing before you learn it'); R.learn('charge'); const c = punch(1), c2 = punch(0.3); ok(c[1] > c[0] * 1.8 && c2[1] === 0, 'Charged Punch: ' + c[0].toFixed(1) + ' for a bonk, ' + c[1].toFixed(1) + ' when you hold a second and let go, nothing for a short hold'); clear();
      R.learn('fans'); s.fun.hp = 10; R.onRank(3); ok(s.fun.hp > 15, 'Fan Club: rank A brings a snack (health 10 -> ' + Math.round(s.fun.hp) + ')'); R.learn('pinata'); const n = G.rt.pickups.length; m = foe(3); R.onFinisher(m); ok(G.rt.pickups.length === n + 1, 'Piñata Punch: a finisher shakes a coin out'); clear();
      s.fun.hp = F.maxHp(); s.rpg.tal = {}; R.mark(); U.closeAll(); G.rt.busy = false;
    }
    for (const id of ['bowl', 'bowl', 'charge']) R.learn(id);
    sim(3); const sp0 = W.speedMul;
    R.learn('feet'); R.learn('feet'); R.learn('feet'); sim(3);
    ok(s.rpg.tal.feet === 3 && W.speedMul > sp0 * 1.04, 'Fleet Feet 3/3: speed x' + (W.speedMul / sp0).toFixed(3));
    R.learn('hands'); R.learn('hands'); R.learn('hands');
    ok(R.learn('wallet'), 'three points in a branch opened its second tier');
    const w = R.modWeapon({ dmg: 1, word: 'BONK!' });
    ok(w.dmg >= 1.3, 'Heavy Hands: bonks hit ' + Math.round(w.dmg * 100) + '%');
    ok(R.points() === pts - 10, 'points spent: ' + (pts - R.points()));
    s.money += 1000; R.respec();
    ok(R.points() === pts && !s.rpg.tal.feet, 'reset talents gives every point back (free the first time)');
    for (let i = 0; i < 9; i++) ['bowl', 'charge', 'hands', 'feet', 'wallet', 'scav', 'wind', 'bounty', 'crit'].some(id => R.learn(id));
    info('brawler build: ' + Object.keys(s.rpg.tal).map(k => k + ' ' + s.rpg.tal[k]).join(', ') + ' · crit ' + R.bonus('crit') + ' · loot +' + R.bonus('loot'));

    // ---------- rested XP
    s.rpg.rested = 0;
    R.offline(10 * 60);
    const pool = s.rpg.rested;
    ok(pool > 0, 'ten hours away: rested for ' + Math.round(pool) + ' XP');
    const xp0 = s.xp; G.addXp(20); const got = s.xp - xp0;
    G.addXp(20, 'quest'); const quest = s.xp - xp0 - got;
    ok(got >= quest * 1.9 && s.rpg.rested < pool, 'rested doubles monster / pickup XP (' + got + ') but not mission rewards (' + quest + ')');
    R.offline(24 * 60 * 30);
    ok(s.rpg.rested <= (G.xpAt(G.level() + 1) - G.xpAt(G.level())) * 1.5 + 1, 'rest tops out at one and a half levels');

    // ---------- discovery
    const st0 = s.rpg.streets.length, bl0 = s.rpg.blocks.length, xpd = s.xp;
    let far = null;  // a block nobody has walked yet
    for (let i = 0; i < 60 && !far; i++) { const q = W.randomWalkSpot(W.player.pos.x, W.player.pos.z, 300, 800); if (q && !s.rpg.blocks.includes(G.turfIdOf(q.x, q.z))) far = q; }
    far = far || { x: W.player.pos.x + 900, z: W.player.pos.z };
    W.teleport(far.x, far.z); sim(70);
    ok(s.rpg.blocks.length > bl0 && s.xp > xpd, 'a new block: discovery XP (' + (s.xp - xpd) + ')');
    info('streets discovered: ' + s.rpg.streets.length + ' (was ' + st0 + ')');
    const chest = G.rt.pickups.find(k => k.type === 'chest' && !k.dead);
    ok(!!chest, 'a treasure chest appears on the new block');
    if (chest) { const l0 = c('loot'); W.teleport(chest.x, chest.z); sim(4); ok(c('chests') >= 1 && c('loot') > l0, 'opening it gives loot'); }

    // ---------- reputation
    const r0 = s.rpg.rep.watch || 0;
    s.counters.bonks = c('bonks') + 60; sim(40);
    ok(s.rpg.rep.watch >= r0 + 700 * 0.99, 'bonking 60 monsters: +' + Math.round(s.rpg.rep.watch - r0) + ' with the Night Watch');
    ok(R.tier(X.FACTIONS[1]) >= 1 && R.bonus('dmg') > 0, 'Friendly with the Night Watch: bonks hit harder');
    s.rpg.rep.shops = 500; const s0 = 500; s.counters.pranks = c('pranks') + 1; sim(40);
    ok((s.rpg.rep.shops || 0) < s0, 'a prank costs standing with the Shopkeepers\' Guild (' + Math.round(s0) + ' -> ' + Math.round(s.rpg.rep.shops || 0) + ')');
    const nl = s.rpg.loot.length;
    s.counters.helped = c('helped') + 60; sim(40);
    ok(R.tier(X.FACTIONS[2]) >= 2 && s.rpg.loot.length > nl && s.rpg.loot.some(x => x.n === 'Mags\' Knitted Scarf'), 'Honored with the Street Folk: an Epic charm, Mags\' Knitted Scarf');
    s.counters.flirts = c('flirts') + 200; sim(40);
    ok(R.tier(X.FACTIONS[3]) === 4 && s.rpg.titles.includes('the Heartthrob'), 'Exalted with the Hearts Club: title "the Heartthrob" and a Legendary charm');

    // ---------- achievements and titles
    sim(80);
    ok(s.rpg.ach.m25 && s.rpg.ach.ex1 && R.achPoints() > 0, 'achievements land on their own: ' + Object.keys(s.rpg.ach).length + ' earned, ' + R.achPoints() + ' points');
    R.setTitle('the Heartthrob');
    ok(s.rpg.title === 'the Heartthrob', 'wearing a title');
    R.setTitle('the Emperor of Mars');
    ok(s.rpg.title === null, 'titles you have not earned cannot be worn');
    R.setTitle('the Heartthrob');

    // ---------- rare monsters
    const T = window.CFT_TEST; T.calm = false; T.outposts = false; s.clock = 13;
    const m = R.spawnRare(X.RARES[0]);
    ok(!!m && m.def.rare && m.def.n === X.RARES[0].n && m.hp > D.MONSTERS[m.kind].hp * 3, 'a rare monster: ' + (m && m.def.n) + ' (' + (m && m.hp) + ' hit points)');
    if (m) {
      const rr0 = c('rares'), l0 = s.rpg.loot.length;
      for (let i = 0; i < 80 && !m.dead; i++) { W.teleport(m.x + 1.2, m.z); W.player.face = W.player.heading = Math.atan2(-(m.x - W.player.pos.x), -(m.z - W.player.pos.z)); G.attack(); sim(14); }
      ok(m.dead && c('rares') === rr0 + 1 && s.rpg.rares[X.RARES[0].n], 'bonked the rare');
      ok(s.rpg.loot.length > l0 && s.rpg.loot[s.rpg.loot.length - 1].q >= 3, 'it dropped ' + (s.rpg.loot[s.rpg.loot.length - 1] || {}).n + ' (' + X.QUALITY[(s.rpg.loot[s.rpg.loot.length - 1] || { q: 0 }).q].n + ')');
    }
    T.calm = true;

    // ---------- level up, mission reward choice
    const lv = G.level();
    G.addXp(Math.ceil((G.xpAt(lv + 1) - s.xp + 5) / G.xpMul()), 'quest'); await sleep(100);
    ok(G.level() === lv + 1 && R.points() >= 1, 'level ' + (lv + 1) + ': a new talent point');
    const mis = D.MISSIONS.find(x => x.ch === 3);
    s.rpg.pending = [];
    R.questDone(mis);
    ok(s.rpg.pending.length === 1 && s.rpg.pending[0].items.length === 3 && s.rpg.pending[0].items.every(x => x.q >= 2), 'finishing "' + mis.title + '" offers three charms to choose from');
    R.questDone(D.MISSIONS.find(x => x.ch === 1));
    ok(s.rpg.pending.length === 1, 'chapter 1 missions (the tutorial) do not');
    const lb = s.rpg.loot.length;
    const pc = R.claim(); await drain(/Rare|Uncommon/); await pc;
    ok(s.rpg.pending.length === 0 && s.rpg.loot.length === lb + 1, 'picked a reward: it is in your bag');

    // ---------- the phone starts small (toxic round 2)
    { const keep = { apps: s.apps, spots: s.appSpots, all: s.settings.allApps, xp: s.xp, c: s.counters, day: s.day, m: s.m, st: s.stickers, rel: s.rel, fr: s.friends, ach: s.rpg.ach, turf: s.turf, biz: s.biz, fun: s.fun, money: s.money, pa: s.partner };
      const shown = () => { U.closeAll(); U.phone(); const l = [...document.querySelectorAll('.cft-app')].map(e => e.dataset.app); return l; };
      Object.assign(s, { apps: undefined, appSpots: undefined, xp: 0, counters: {}, day: 1, m: {}, stickers: {}, rel: {}, friends: {}, turf: {}, biz: {}, money: 20, partner: null, fun: { crushes: [], grudges: {}, folk: {}, folkAt: {}, feats: {}, hearts: 0 } }); s.rpg.ach = {}; s.settings.allApps = false;
      const a = shown(); ok(a.length === 9 && ['quests', 'map', 'hero', 'msgs', 'learn', 'settings'].every(k => a.includes(k)), 'a new phone has nine apps: ' + a.join(', '));
      ok(/Controls/.test(document.querySelector('[data-pbody]').textContent), 'help is there');
      const sw = document.querySelector('[data-set="allApps"]'); sw.click(); await sleep(60); ok(document.querySelectorAll('.cft-app').length === 27, '"Show all apps" shows the 27'); document.querySelector('[data-set="allApps"]').click(); U.closeAll();
      s.counters.bonks = 1; U.phone('foes'); { const l = shown(); ok(l.includes('foes') && l.filter(k => k !== 'foes').join() === a.join(), 'an app you opened from somewhere else stays on the phone, in its category, and nothing else moves: ' + l.join(', ')); }
      Object.assign(s, { apps: undefined, appSpots: undefined, xp: G.xpAt(12) }); ok(shown().length === 27, 'a save from before keeps every app');
      U.closeAll(); s.apps = keep.apps; s.appSpots = keep.spots; Object.assign(s, { xp: keep.xp, counters: keep.c, day: keep.day, m: keep.m, stickers: keep.st, rel: keep.rel, friends: keep.fr, turf: keep.turf, biz: keep.biz, fun: keep.fun, money: keep.money, partner: keep.pa }); s.rpg.ach = keep.ach; s.settings.allApps = keep.all;
      const far = U.mapView('all', 0.6).pins, near = U.mapView('all', 1).pins, fights = U.mapView('fight', 0.3).pins, shops = U.mapView('shop', 0.3).pins; U.mapView('all', 0.6);
      ok(far.length < near.length && !far.some(q => q.emoji === '💀' && q.kind === 'move' && !q.metro) && far.filter(q => !q.metro).length < 25 && far.some(q => q.metro), 'the map from afar: ' + far.filter(q => !q.metro).length + ' pins and the metro net (asked for 2027-01-01), zoomed in ' + near.length); ok(fights.every(q => q.kind === 'fight' || q.kind === 'keep' || !q.kind) && shops.filter(q => q.kind === 'shop').length > 5, 'the buttons: ' + fights.length + ' for fights, ' + shops.length + ' for shops, at any zoom');
    }
    // ---------- phone apps and HUD
    for (const app of ['hero', 'rep', 'ach']) { U.phone(app); await sleep(150); const b = document.querySelector('[data-pbody]'); ok(b && b.textContent.length > 200, 'the ' + app + ' app opens (' + b.textContent.length + ' characters)'); }
    U.phone('hero'); await sleep(100);
    const tb = document.querySelector('.cft-tal.can');
    if (tb) { const p0 = R.points(); tb.click(); await sleep(120); ok(R.points() === p0 - 1, 'tapping a talent learns it'); }
    const eb = document.querySelector('[data-act="equipc"]');
    if (eb) { const id = eb.dataset.id; eb.click(); await sleep(120); ok(Object.values(s.rpg.eq).includes(id), 'tapping Wear equips a charm from the bag'); }
    U.closeAll(); sim(10);
    ok(!!document.querySelector('[data-restbar]'), 'the XP bar shows rested XP ahead of it');

    // ---------- the save
    G.saveNow('now');
    const saved = JSON.parse(localStorage.getItem('cityfuntime.save.guest') || '{}');
    ok(saved.rpg && saved.rpg.loot.length === s.rpg.loot.length && saved.rpg.title === 'the Heartthrob' && !saved.rpg.streetSet, 'the long game is in the save (' + JSON.stringify(saved.rpg).length + ' characters)');
    ok(JSON.stringify(saved).length < 400000, 'the whole save stays small: ' + JSON.stringify(saved).length + ' characters');
    // ---------- you look like you (2026-12-25): the colours you chose are the ones you wear, and nobody else walks round in your body
    if (W.modelsOn() && Object.keys(W.crowdModels()).length && W.renderer.shadowMap.enabled) {
      const look0 = s.look, eq0 = s.equip, req0 = s.rpg.eq; s.equip = {}; s.rpg.eq = {};
      const see = async o => {   // -> the average colour of each painted part of the player's own picture
        s.look = Object.assign({ skin: 0xe9b98f, hair: 0x3a2618, shirt: 0xe8453c, style: 0, long: false }, o); W.setLook(G.playerLook());
        for (let i = 0; i < 100 && !W.meTest().ready; i++) await sleep(100);
        const t = W.meTest(), q = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0]); if (!t.paint || !t.map || !t.map.image.data) return null;
        for (const i of t.paint.idx) { const m = q[t.paint.part[i]]; for (let k = 0; k < 3; k++) m[k] += t.map.image.data[i * 4 + k]; m[3]++; }
        const col = t.hair && t.hair.geometry.attributes.color.array, avg = m => m.slice(0, 3).map(v => Math.round(v / m[3]));
        return { id: t.id, skin: avg(q[1]), shirt: avg(q[2]), top: col ? [0, 1, 2].map(k => { let v = 0; for (let i = k; i < col.length; i += 3) v += col[i]; return Math.round(v / (col.length / 3)); }) : [0, 0, 0] };
      };
      const a = await see({}), b2 = await see({ shirt: 0x2b6cb0, hair: 0xe1c06a, skin: 0x8d5a33 });
      ok(a && a.shirt[0] > a.shirt[1] * 2 && a.shirt[0] > a.shirt[2] * 2, 'a red shirt is red on you' + (a ? ' (' + a.id + ': ' + a.shirt + ')' : ''));
      ok(b2 && b2.shirt[2] > b2.shirt[0] * 2, 'and a blue one blue' + (b2 ? ' (' + b2.id + ': ' + b2.shirt + ')' : ''));
      ok(a && b2 && a.top[0] < 130 && b2.top[0] > 130 && b2.top[0] > a.top[0] * 1.6, 'dark brown hair stays dark brown, blond is blond (' + (a && a.top) + ' / ' + (b2 && b2.top) + ')');
      ok(a && b2 && a.skin[0] > b2.skin[0] * 1.2, 'and your skin is the one you picked (' + (a && a.skin) + ' / ' + (b2 && b2.skin) + ')');
      { let n = 0; const miss = []; for (const g of W.modelPeople) g.userData.model.obj.traverse(o => { const lo = o.isSkinnedMesh && W.lightSkin(o); if (!lo) return; n++; for (const a in o.geometry.attributes) if (!lo.attributes[a] && a !== 'cftSolid') miss.push(g.userData.modelId + ' ' + a); });
        ok(n > 0 && !miss.length, 'far away people keep everything their picture needs, or they turn brown all over (' + n + ' looked at) ' + miss.slice(0, 5).join(', ')); }
      const me = W.meTest().id; let twins = 0; for (let i = 0; i < 300; i++) if (W.crowdFor(W.randomLook(i * 13), 'walk') === me) twins++;
      ok(twins === 0, 'no new passer-by gets your body (' + me + ')');
      // what you pick for yourself is what you get (toxic round 2): the plain cut, not a wild one; glasses and a beard on every body
      const wear = async o => { await see(o); const h = W.meTest().hair; let gl = 0, bd = 0; W.myBody().traverse(q => { if (q.isBone && q.name === 'Head') for (const c of q.children) { if (c.isMesh && !c.userData.lod) gl++; if (c.children.some(x => x.userData.beard)) bd++; } }); return { h: h && h.userData.wild, gl, bd }; };
      const cuts = []; for (let k = 0; k < 9; k++) cuts.push(await wear({ style: k, long: [1, 2, 3, 6].includes(k), beard: k % 2 === 0, glasses: k % 3 === 0 }));
      const N = W.WILD_HAIR.length;
      ok(cuts.every((c, k) => c.h === N + k), 'Short is short: every Style gives its own plain cut (' + cuts.map(c => c.h).join() + ')');
      ok(cuts.every((c, k) => c.bd === (k % 2 === 0 ? 1 : 0)) && cuts.every((c, k) => c.gl === (k % 3 === 0 ? 1 : 0)), 'a beard and glasses show when ticked, and only then (' + cuts.map(c => c.bd + '' + c.gl).join() + ')');
      ok((await wear({ wild: 5 })).h === 5, 'a wild one is still yours when you pick it by name');
      let plain = 0; for (let i = 0; i < 300; i++) { const l = W.randomLook(i * 7); if (l.wild != null || l.me) plain++; } ok(!plain, 'passers-by keep the wild hair');
      s.look = look0; s.equip = eq0; s.rpg.eq = req0; W.setLook(G.playerLook());
    } else info('no realistic people here: the colour check is skipped');
    // ---------- everybody with a name has a look of their own (toxic round 3: Mo had Max's face): no body with the same hairdo twice
    if (W.modelsOn() && G.gfxOf().preset !== 'potato') {
      const seen = new Map(), twice = [], none = [], C = D.CAST;
      const put = (who, l) => { if (!l.model) { none.push(who); return; } const k = l.model + ' ' + (l.wash || '') + ' ' + (l.wild == null ? 'own' : l.wild); if (seen.has(k)) twice.push(who + ' = ' + seen.get(k)); seen.set(k, who); };
      for (const id of Object.keys(C)) { const c = C[id]; if (c.animal || c.me || c.model || c.tale) continue;   // the storybook people are puppets of their own (cft-tale.js)
        put(c.n, c.body ? { model: c.body, wash: 'story', wild: (c.look || {}).wild } : G.castLook(id)); }
      for (const c of D.CREWS) { const o = D.OWN_LOOK['crew:' + c.id]; put(c.boss, o ? { model: o.b, wild: o.w } : {}); }
      for (const d of D.STREETFOLK) { const o = D.OWN_LOOK['folk:' + d.id]; put('folk ' + d.n, o ? { model: o.b, wild: o.w } : {}); }
      ok(!twice.length && !none.length && seen.size > 45, seen.size + ' people with a name, no two look the same ' + twice.concat(none).join(', '));
      ok(Object.keys(D.OWN_LOOK).every(k => { const o = D.OWN_LOOK[k], hat = o.b === 'm5' || k === 'bouchard'; return (o.b ? !!D.CROWD_MODELS[o.b] : !!G.castModelFor(k) || (s.look && s.look.model)) && (!hat || o.w === 9 || o.w === 6); }), 'every look names a body that exists');
      ok(G.castLook('max').model !== G.castLook('busker').model && G.bossObj(D.CREWS[0]).userData.modelId === D.OWN_LOOK['crew:' + D.CREWS[0].id].b, 'Mo is not Max, and a crew boss wears their own look');
    }
    { const k = G.dropped(G.spawnPickup('coin', W.player.pos.x + 30, W.player.pos.z)), w = G.spawnPickup('wallet', W.player.pos.x + 32, W.player.pos.z); sim(3);
      ok([k, w].every(q => q.mesh.scale.x < 0.5 && q.mesh.position.y - q.gy < 0.8) && !!w.beam, 'the thief\'s coin and your wallet are hand size, and a beam shows the wallet'); k.dead = w.dead = 0.0001; }
    // ---------- faces and shop windows (toxic round 2): the picture on a card is the person in the street; a shop shows what it sells
    if (W.modelsOn() && W.headShot) {
      G.face('max', 'x'); for (let i = 0; i < 200 && !G.faceOf('max'); i++) { G.facesTest.updateFaces(9); await sleep(100); }
      ok(/^<img/.test(G.face('max', 'x')), 'Cousin Max: his card shows his own head, not an emoji');
      ok(G.face('max', 'x') === G.face('max', 'x') && G.facesTest.faces.size < 60, 'one picture per person, kept');
    }
    const wk = ['clothes', 'grocery', 'bakery', 'tech', 'jewelry', 'books', 'flowers', 'salon', 'toys', 'restaurant'].map(k => W.shopWin(k, 7)), seen = new Set(); for (let i = 0; i < 60; i++) seen.add(W.shopWin('mystery', i));
    ok(new Set(wk).size === 10 && W.shopWin('books', 1) === W.shopWin('books', 99), 'ten kinds of shop, ten different windows (' + wk.join() + ')');
    ok(seen.size >= 6 && W.shopWin('mystery', 5) === W.shopWin('mystery', 5), 'other shops vary, each always the same (' + seen.size + ' kinds)');
  } catch (e) { out.push('EXCEPTION ' + (e && e.stack || e)); }
  Math.random = rand;
  window.CFT_TEST.norender = false; window.CFT_TEST.calm = false;
  window.__rpgDone = true;
})();
true
