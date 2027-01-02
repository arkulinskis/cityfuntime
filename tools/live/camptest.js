// The campaign update (2026-11-18), run inside the game page by tools/live/game_test.py (in the full run, or alone with
// --camp): the redesigned HUD + map size, the crazy list (one more crazy thing per mission) and the mission cap (1, 3,
// never more than 5), the five-minute immortal opening and the trip home, ammo (crates, running out), the water /
// lightning / extinguisher powers, fire that spreads and hurts, lightning storms, MEGA figments (level-scaled health, weak
// spot, stomp), secrets in tight gaps between buildings, and the bouncy world (props, stomps, wall jumps, roofs).
// Results in window.__campOut, done flag window.__campDone.
window.__campOut = []; window.__campDone = false;
(async () => {
  const out = window.__campOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, K = G.camp, T = D.TUNE.camp;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, campaign: true, ammo: true });
  async function drain() {
    for (let i = 0; i < 60; i++) {
      await sleep(70);
      const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (c) { c.querySelector('[data-k]').click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(120); if (!document.querySelector('.cft-ov')) return; }
    }
  }
  const pp = W.player.pos, c = k => s.counters[k] || 0;
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); for (const f of K.fires.slice()) K.test.douse(f, 1e9); for (const m of K.megas.slice()) K.test.removeMega(m); };
  const face = (x, z) => { W.player.face = W.player.heading = Math.atan2(-(x - pp.x), -(z - pp.z)); };
  const openSpot = () => { for (let r = 0; r < 60; r += 4) for (let a = 0; a < 6.28; a += 0.5) { const x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r; let free = true; for (let d = 0; d < 14 && free; d += 1) if (W.heightAt(x + d, z) || W.heightAt(x, z + d)) free = false; if (free) return { x, z }; } return null; };
  const markDone = n => { let k = 0; for (const m of D.MISSIONS) { if (k >= n) break; s.m[m.id] = { s: 'done', done: 1 }; k++; } };
  try {
    ok(!!K, 'the campaign module is attached (G.camp)');
    await ready();
    for (const id of G.activeMissions()) G.abandon(id);

    // ---------- the HUD redesign + map size
    const need = ['.cft-me', '.cft-vitals', '[data-hpbar]', '[data-restbar]', '.cft-missions', '[data-mcount]', '.cft-hotbar', '[data-smartbtn]', '[data-bonk]', '[data-mms]', '[data-boro]', '[data-foe]', '[data-boss]', '.cft-swag'];
    const missing = need.filter(q => !document.querySelector(q));
    ok(!missing.length, 'the redesigned HUD has every piece (you, vitals, missions, hotbar, powers, map buttons, boss bar)' + (missing.length ? ': missing ' + missing.join(' ') : ''));
    ok(document.querySelectorAll('.cft-ring .v').length === 6 && document.querySelector('[data-ringhp]').style.strokeDasharray, 'health, energy, mood and the three colours wrap round the map');
    const mm = document.querySelector('[data-mmwrap]'), w0 = mm.getBoundingClientRect().width;
    const sz1 = U.mapSize('l'); await sleep(80); const w1 = mm.getBoundingClientRect().width;
    const sz2 = U.mapSize('s'); await sleep(80); const w2 = mm.getBoundingClientRect().width;
    ok(sz1 === 'l' && sz2 === 's' && w1 > w0 && w2 < w0 && s.settings.mapSize === 's', 'map size: small / medium / large changes the minimap (' + Math.round(w2) + ' < ' + Math.round(w0) + ' < ' + Math.round(w1) + ' px) and is saved');
    U.mapSize('m');
    ok(U.mapSize() === 'l' && U.mapSize() === 's' && U.mapSize() === 'm', 'N / the ⤢ button cycles the map size');
    const hb = document.querySelector('.cft-hotbar').getBoundingClientRect(), br = document.querySelector('.cft-btns').getBoundingClientRect();
    ok(hb.right <= br.left + 2 || hb.bottom <= br.top + 2, 'the hotbar does not overlap the action buttons');

    // ---------- the crazy list + the mission cap
    for (const m of D.MISSIONS) delete s.m[m.id];
    s.camp.seen = 0; G.stepSim(20);
    ok(!G.allow('critters') && !G.allow('night') && !G.allow('mega'), 'a calm world: nothing from the crazy list before the first mission');
    G.stepSim(70);   // refreshAvailability opens what's available
    const open0 = G.openMissions().length;
    ok(open0 === 1, 'only one mission on the map at the start (' + open0 + ')');
    const sp1 = D.LIFE.STAGES[0].spine, sp2 = D.LIFE.STAGES[1].spine, fin = l => { for (const id of l) s.m[id] = { s: 'done', done: 1 }; }; U.clearBanners(); s.life = { n: 1, start: { 1: 1 }, low: { 1: 1 } }; fin(sp1.slice(0, 2)); G.stepSim(70); ok(G.allow('critters') && !G.allow('night') && !G.allow('mega'), 'the first missions bring the animal neighbours, nothing dangerous');
    const open1 = G.openMissions().filter(id => G.MISSION[id]).length;
    ok(open1 === 2, 'then 2 missions on the map (' + open1 + ')');
    let saw = false; for (let i = 0; i < 40 && !saw; i++) { await sleep(200); G.stepSim(30); saw = /Meme chatter|Animal neighbours|Street toys/.test(document.querySelector('[data-banners]').textContent); }
    ok(saw, 'a banner announces the new crazy thing');
    s.life = { n: 2, start: { 2: 1 }, low: { 2: 1 }, end: { 1: 1 } }; fin(sp1); fin(sp2.slice(0, 5)); G.stepSim(70);
    const nOn = () => G.openMissions().filter(id => G.MISSION[id] && !G.MISSION[id].vil).length + G.activeMissions().filter(id => G.MISSION[id] && !G.MISSION[id].vil).length, shown = nOn();
    ok(shown <= 2 && shown >= 1, 'never more than 2 missions on the map in stage 2 (' + shown + ')');
    const first = G.openMissions().find(id => G.MISSION[id]); if (first) { G.accept(first); G.stepSim(5); ok(nOn() <= 2, 'taking a mission keeps the total at 2 or less (' + nOn() + ')'); G.abandon(first); }
    ok(G.allow('mega') && G.allow('day') && G.allow('fire') && !G.allow('storms'), 'near the end of stage 2: fires, day figments and a MEGA, but no storms yet'); G.stepSim(10);
    const mc = document.querySelector('[data-mcount]').textContent;
    ok(/A door that locks/.test(mc) && /loud/.test(mc), 'the HUD shows which need you are on and how loud it is: "' + mc + '"');
    U.phone('camp'); await sleep(150);
    ok(/What it takes/.test(document.querySelector('[data-pbody]').textContent), 'the Campaign phone app shows the pyramid and what it takes'); fin(D.LIFE.STAGES.slice(0, 4).flatMap(q => q.spine)); fin(D.LIFE.STAGES[4].spine.slice(0, 7)); s.life = { n: 5, start: { 5: 1 }, low: { 5: 1 } }; G.life.calc();
    await ready();

    // ---------- the opening: immortal, everything chases, then home
    const home = G.homeSpot();
    s.camp.intro = 'todo'; s.camp.left = D.CAMPAIGN.INTRO_SECS;
    const p0 = K.startIntro();
    for (let i = 0; i < 400 && s.camp.intro !== 'run'; i++) await sleep(150);
    for (let i = 0; i < 400 && G.state() !== 'play'; i++) await sleep(150);
    await p0;
    ok(s.camp.intro === 'run' && Math.hypot(pp.x - home.x, pp.z - home.z) < 70 && K.calmBefore() && s.camp.calm > D.CAMPAIGN.CALM_SECS - 5 && D.CAMPAIGN.CALM_SECS + D.CAMPAIGN.INTRO_SECS <= 40, 'the opening starts on your own street (' + Math.round(Math.hypot(pp.x - home.x, pp.z - home.z)) + ' m from home): ' + D.CAMPAIGN.CALM_SECS + ' quiet seconds, then ' + D.CAMPAIGN.INTRO_SECS + ' of ducks');
    const one = F.monsters.filter(m => m.introFoe); ok(one.length === 1 && one[0].kind === 'duck' && one[0].starer, 'in the quiet part there is one duck, and it looks at you');
    ok(['night', 'fire', 'mega', 'storms', 'events', 'critters', 'toys', 'chaosEvents', 'shooters'].every(k => !G.allow(k)), 'nothing else of the crazy city shows');
    ok(['[data-farhb]', '[data-smartbtn]', '[data-foamhb]', '[data-photo]', '[data-quaff]'].every(q => !document.querySelector(q).getBoundingClientRect().width) && !G.aim.wheel(true) && (G.aim.setAim(true), !G.aim.on()) && !document.querySelector('.cft-btns [data-build]').getBoundingClientRect().width && !G.build.toggle(true), 'just your fists: no weapons, powers, tools or building');
    await ready(); window.CFT_TEST.calm = false; window.CFT_TEST.moves = true;
    { const d = one[0], x0 = d.x, z0 = d.z, n0 = s.camp.calm; W.teleport(d.x + 2.5, d.z); for (let i = 0; i < 60; i++) { s.camp.calm = Math.max(s.camp.calm, 2); sim(1); } ok(d.starer && !d.mv && !(d.wind > 0) && Math.hypot(d.x - x0, d.z - z0) < 0.6, 'walk right up to it: it does nothing but look'); s.camp.calm = n0; }
    s.camp.calm = 0.1; sim(8);
    ok(!K.calmBefore() && !K.storm && !one[0].starer, 'then they come');
    ok(G.openMissions().length === 0, 'no missions on the map during the opening');
    const kinds = new Set(), sizes = [], known = new Set(), hp0 = F.hp(); let most = 0;
    for (let i = 0; i < 24 * 30; i++) { sim(1); for (const m of F.monsters) if (!known.has(m)) { known.add(m); if (m.introFoe) { kinds.add(m.kind); sizes.push(m.obj.userData.size); } } most = Math.max(most, F.monsters.filter(m => !m.dead).length); }
    ok(kinds.size === 1 && kinds.has('duck') && known.size === sizes.length, 'ducks and only ducks (' + sizes.length + ' of them' + [...known].filter(m => !m.introFoe).map(m => ', not one: ' + m.kind + (m.dead ? ' dead' : '')).join('') + ')');
    ok(most >= 12 && Math.max(...sizes) > 7 * Math.min(...sizes), 'monster overwhelm: ' + most + ' at once, from ' + Math.min(...sizes).toFixed(2) + ' to ' + Math.max(...sizes).toFixed(2) + ' in size');
    ok(!K.fires.length && !K.storm && !K.megas.length && !F.event && !G.chaos.pinatas.length, 'no fire, storm, MEGA, street event or piñata');
    ok(!document.querySelector('.cft-intro').hidden && /0:\d\d/.test(document.querySelector('.cft-intro b').textContent) && /bonked/.test(document.querySelector('[data-isub]').textContent), 'the countdown and your ducks show: ' + document.querySelector('.cft-intro b').textContent + ', ' + document.querySelector('[data-isub]').textContent);
    F.hurt(999); ok(F.hp() === hp0 && !F.dying, 'you can\'t die during the opening');
    { const m = F.monsters.find(x => x.introFoe && !x.dead), n0 = s.camp.ducks || 0; W.teleport(m.x + 1, m.z); for (let i = 0; i < 40 && (s.camp.ducks || 0) === n0; i++) { const t = F.monsters.filter(x => !x.dead).sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z))[0]; face(t.x, t.z); F.attack(); sim(12); } ok((s.camp.ducks || 0) > n0, 'bonking one counts (' + s.camp.ducks + ')'); }
    { const before = s.updated; G.saveNow('test'); ok(s.updated === before && G.dreaming(), 'nothing is saved during the dream'); }
    { let shown = 0; const ob = G.ui.banner; G.ui.banner('🏆 Test achievement', 'x', 'ach'); G.ui.banner('⭐ Level 2', 'x', 'level'); ok(!document.querySelector('.cft-banner') || !/Test achievement|Level 2/.test(document.body.textContent), 'no achievement or level banners during the dream'); }
    // things you 'get' in the dream: money, XP (levels), a weapon, loot, a sticker, a counter
    if (s.rpg && s.rpg.loot && s.rpg.loot.length > 10) { const keep = new Set(Object.values(s.rpg.eq || {})); s.rpg.loot = s.rpg.loot.filter((x, i) => keep.has(x.id) || i < 10); }   // room in the bag (the full run fills it)
    // compare with the game's own snapshot from when the dream began (things can already happen in the dream before this line)
    const sn = (K.dreamBefore && K.dreamBefore()) || (s.camp && s.camp.snap) || {}, before = sn.counters ? { loot: (sn.rpg && sn.rpg.loot || []).length, tshirt: !!(sn.owned || {}).w_tshirt, stickers: JSON.stringify(sn.stickers), bonks: (sn.counters || {}).bonks || 0 }
      : { loot: (s.rpg && s.rpg.loot || []).length, tshirt: !!s.owned.w_tshirt, stickers: JSON.stringify(s.stickers), bonks: c('bonks') };
    s.money += 777; s.xp = G.xpAt(6); s.owned.w_tshirt = true; s.equip.weapon = 'w_tshirt'; if (G.rpg) { G.rpg.drop('boss'); G.rpg.drop('chest'); } G.addSticker(); s.counters.bonks = (s.counters.bonks || 0) + 50;
    ok(G.level() >= 6 && (s.rpg.loot || []).length > before.loot, 'in the dream you level up and find things (level ' + G.level() + ', ' + (s.rpg.loot || []).length + ' loot)');
    s.camp.ducks = 18; U.toast('⚠️ STOMP! Jump (Space) or get out of the red ring.'); s.camp.left = 0.5; sim(10);
    for (let i = 0; i < 400 && s.camp.intro !== 'done'; i++) await sleep(150);
    window.CFT_TEST.calm = true;
    const typed = G.xz(s.home), dHome = Math.hypot(pp.x - typed.x, pp.z - typed.z);
    ok(s.camp.intro === 'done' && dHome < 45, 'when the clock runs out you wake up at the address you typed (' + Math.round(dHome) + ' m from ' + (s.home.short || s.home.label) + ')');
    let dream = false; for (let i = 0; i < 40 && !dream; i++) { await sleep(120); const d = document.querySelector('.cft-dlg'); if (d && /ducks/i.test(d.textContent)) dream = true; else if (d) d.click(); }
    ok(dream, 'Max tells you what you shouted about: ducks');
    ok(!/STOMP/.test(document.querySelector('[data-toast]').textContent + document.querySelector('[data-hype]').textContent + document.querySelector('[data-feed]').textContent), 'no dream warning stays on the screen while he talks');
    ok(s.xp === 0 && G.level() === 1 && s.money === 0, 'back to level 1 (no XP) with $0 (level ' + G.level() + ', $' + s.money + ')');
    ok(!!s.owned.w_tshirt === before.tshirt && s.equip.weapon !== 'w_tshirt' && (s.rpg.loot || []).length === before.loot && JSON.stringify(s.stickers) === before.stickers && (c('bonks') || 0) === before.bonks,
      'nothing from the dream is kept: weapon, loot, stickers and counters are back to what they were (tshirt ' + !!s.owned.w_tshirt + '/' + before.tshirt + ', weapon ' + s.equip.weapon + ', loot ' + (s.rpg.loot || []).length + '/' + before.loot + ', stickers ' + (JSON.stringify(s.stickers) === before.stickers) + ', bonks ' + c('bonks') + '/' + before.bonks + ')');
    ok(!F.monsters.some(m => m.introFoe) && !K.storm && document.querySelector('.cft-intro').hidden && Math.abs(s.clock - 8) < 0.5, 'and the world is peaceful: no figments, no storm, a calm morning');
    ok(!W.smashCount() && !G.wreck.downs.length && !G.wreck.test.wrongs.length && !G.chaos.mayhem().pts, 'the street is as it was: nothing smashed, no building down or dressed up, no rank left');
    for (let i = 0; i < 80 && !document.querySelector('.cft-choose'); i++) { await sleep(120); const d = document.querySelector('.cft-dlg'); if (d) d.click(); }
    const pickIt = document.querySelectorAll('.cft-choose [data-k]'), best = K.souvenirs(18);
    ok(pickIt.length === 3 && best.length === 3 && K.souvenirs(0)[0][0] !== best[0][0] && K.souvenirs(40) === best, 'then one thing followed you home: three to choose from, better ones for a better dream');
    if (pickIt[0]) pickIt[0].click(); await sleep(150);
    ok(s.owned[best[0][0]] && s.equip.weapon === best[0][0] && s.camp.gift == null && s.money === 0 && s.xp === 0, 'one press: it is yours and in your hand (' + best[0][0] + '), everything else is still gone');
    for (let i = 0; i < 80 && (!document.querySelector('.cft-keycard') || U.isOpen()); i++) { await sleep(120); const d = document.querySelector('.cft-dlg'); if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); } }
    ok(!!document.querySelector('.cft-keycard') && document.querySelectorAll('.cft-keycard [data-kk]').length <= 6 && !U.isOpen(), 'then six keys on a small card that blocks nothing (no help sheet)');
    await ready();
    clear();

    // ---------- the first mission: five coins, each its own moment; what a mission offers is what it pays
    { const m0 = JSON.parse(JSON.stringify(s.m)), seen0 = s.camp.seen; s.equip.weapon = null; delete s.owned[best[0][0]]; for (const m of D.MISSIONS) delete s.m[m.id]; s.m['c1-couch'] = { s: 'open' }; W.teleport(home.x, home.z); sim(20);
      window.CFT_TEST.moments = true; G.accept('c1-couch'); sim(5);
      const ms = s.m['c1-couch'], how = ms.items.map(q => q[3] || 'line'), at = i => G.xz({ lat: ms.items[i][0], lon: ms.items[i][1] }), rode = {}, said = {}, x0 = s.xp, lone = c('pickups');
      ok(how.length === 4 && how.includes('foe') && how.includes('line') && new Set(how).size === 4, 'the first mission lays four different coins: ' + how.join(', '));
      for (let i = 0; i < 4 && ms.st === 0; i++) {
        const q = ms.items && ms.items[i]; if (!q) break; const a = at(i); said[i] = G.stepText('c1-couch'); const g = G.stepGoal('c1-couch'); rode[i] = !!g && Math.hypot(g.x - a.x, g.z - a.z) < 12; W.teleport(a.x + 0.5, a.z + (how[i] === 'line' ? 0 : 4)); sim(4);
        if (how[i] === 'pinata') { const o = K.moments.get('c1-couch:' + i); if (o) G.chaos.pinataHit(o.pin, 9); }
        else if (how[i] === 'foe') { const o = K.moments.get('c1-couch:' + i); if (o) F.hitMonster(o.m, { dmg: 99, word: 'X' }, { x: 0, z: 1 }); }
        sim(3); const b = ms.items ? at(i) : a;
        W.teleport(b.x, b.z); if (how[i] === 'roof') { pp.y += 3; W.player.vy = 0; W.player.grounded = false; }
        for (let k = 0; k < 60 && !q[2]; k++) sim(1);
        ok(q[2] === 1 && rode[i], 'coin ' + (i + 1) + ' (' + how[i] + '): "' + said[i] + '", the arrow points at it, got it');
      }
      ok(c('pickups') - lone < 12, 'and no other coins lie in between');
      for (let k = 0; k < 80 && !(ms.st === 1 && ms.items); k++) { sim(5); await sleep(20); const d = document.querySelector('.cft-dlg'); if (d) d.click(); }
      { const q = ms.items && ms.items[0], a = q && at(0), y = q && W.roofAt(a.x, a.z), h = q ? y - W.groundAt(a.x, a.z) : 0; sim(5); const k = G.rt.pickups.find(o => o.mission === 'c1-couch'), m = K.roofMax();
        ok(!!q && q[3] === 'top' && h > 3.4 && h < 14.1 && !!k && Math.abs(k.gy - y) < 0.2, 'the fifth is on a roof you can climb: ' + h.toFixed(1) + ' m up, "' + G.stepText('c1-couch') + '"');
        ok(!!m && m.parent === W.scene && Math.abs(m.position.y - W.standAt(m.position.x, m.position.z)) < 0.3 && W.roofAt(m.position.x, m.position.z) == null, 'Max stands on the pavement below it');
        if (k) { W.teleport(a.x, a.z); sim(20); ok(!q[2], 'from the ground you can not take it'); pp.set(a.x, y + 0.4, a.z); W.player.vy = 0; for (let n = 0; n < 40 && !q[2]; n++) sim(1); } }
      for (let k = 0; k < 60 && ms.s === 'active'; k++) { sim(5); await sleep(20); }
      ok(ms.s === 'done' && s.xp - x0 >= G.xpPay(30, 'quest'), 'landed: mission done');
      window.CFT_TEST.moments = false; await ready();
      const x1 = s.xp, got = G.addXp(30, 'quest'); ok(got === s.xp - x1 && got === G.xpPay(30, 'quest') && got === window.CFTGame.xpPay(s, 30), 'one function says what XP pays, on the offer, the Quests page and in your account (30 -> ' + got + ')');
      for (const id of G.activeMissions()) G.abandon(id); for (const id in s.m) delete s.m[id]; Object.assign(s.m, m0); s.camp.seen = seen0; sim(20); await ready(); clear(); }
    const sp0 = W.randomWalkSpot(home.x, home.z, 160, 240) || { x: home.x + 180, z: home.z }; W.teleport(sp0.x, sp0.z); sim(40);

    // ---------- ammo
    s.owned.w_balloon = true; s.equip.weapon = 'w_balloon'; if (G.rpg) G.rpg.unequip('weapon');
    const open = openSpot(); if (open) { W.teleport(open.x, open.z); sim(5); }
    s.camp.ammo = 2; await ready(); G.attack(); sim(20);
    ok(s.camp.ammo === 1, 'a ranged shot uses ammo (2 -> ' + s.camp.ammo + ')');
    s.camp.ammo = 0; const shots0 = c('shots'); sim(20); G.attack(); sim(5);
    ok(s.camp.ammo === 0 && c('shots') === shots0, 'out of ammo: no shot (you bonk with it instead)');
    K.collect({ type: 'ammo' });
    ok(s.camp.ammo >= T.ammoCrate, 'an ammo crate refills (' + s.camp.ammo + ')');
    K.test.crates.forEach(k => { k.dead = 0.0001; }); K.test.crates.length = 0;   // the old ones were placed round where you stood before this test moved you
    sim(240);
    const cr = K.test.crates.filter(k => !k.dead);
    ok(cr.length > 0 && cr.every(k => Math.hypot(k.x - pp.x, k.z - pp.z) > T.crateMin * 0.7), 'ammo crates wait around town, away from you (' + cr.length + ', nearest ' + Math.round(Math.min(...cr.map(k => Math.hypot(k.x - pp.x, k.z - pp.z)))) + ' m)');
    s.equip.weapon = null;

    // ---------- powers
    clear(); await ready();
    const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face);
    info('before powers: state ' + G.state() + ', overlays ' + [...document.querySelectorAll('.cft-ov')].map(o => o.className).join('/') + ', busy ' + G.rt.busy + ', dying ' + !!F.dying + ', ride ' + W.ride().mode + ', cd ' + (K.test.pwCd ? K.test.pwCd() : '?'));
    let m = F.spawnMonster('brute', pp.x + fx * 5, pp.z + fz * 5, { hp: 400 });
    s.camp.elem = 3; const hpA = m.hp; K.power('water', true); sim(2);
    ok(m.wet > G.rt.t && m.hp < hpA && s.camp.elem === 2, 'water power soaks and knocks back a figment (and uses an elemental token)');
    sim(20);
    const m2 = F.spawnMonster('brute', m.x + 2, m.z + 1, { hp: 400 }), hpB = m.hp, hpC = m2.hp, z0 = c('zaps');
    s.camp.elem = 2; K.power('volt', true); sim(2);
    ok(c('zaps') >= 2 && m.hp < hpB && m2.hp < hpC, 'lightning chains between figments (' + (c('zaps') - z0) + ' zapped)');
    const wetHit = hpB - m.hp;
    m.wet = 0; sim(20); const hpD = m.hp; s.camp.elem = 2; K.power('volt', true); sim(2);
    ok(wetHit > (hpD - m.hp) * 1.5, 'wet figments take more from lightning (' + wetHit.toFixed(1) + ' vs ' + (hpD - m.hp).toFixed(1) + ')');
    // the newer elements (2026-12-18): ice freezes, earth shatters a frozen one, fire sets one burning, spirit spooks
    clear(); await ready();
    const e1 = F.spawnMonster('brute', pp.x + fx * 5, pp.z + fz * 5, { hp: 400 }); e1.aggro = 0; sim(30);
    s.camp.elem = 10; let hpX = e1.hp; K.power('ice', true); sim(2);
    ok(e1.frozenT > G.rt.t && !!e1.iceMesh && e1.hp < hpX, 'ice freezes a figment in a block of ice');
    const ex = e1.x, ez = e1.z; sim(30);
    ok(Math.hypot(e1.x - ex, e1.z - ez) < 0.3, 'a frozen figment doesn\'t move');
    const back = () => { if (F.monsters.indexOf(e1) >= 0) { e1.x = pp.x + fx * 5; e1.z = pp.z + fz * 5; } W.player.face = Math.atan2(-fx, -fz); };   // figments circle you now: put it in front again
    sim(40); hpX = e1.hp; K.power('earth', true); sim(2);
    ok(e1.hp < hpX && !(e1.frozenT > G.rt.t), 'earth shatters a frozen figment (' + (hpX - e1.hp).toFixed(1) + ' damage)');
    sim(60); e1.stun = 0; back(); hpX = e1.hp; K.power('fire', true); sim(2);
    ok(e1.burnT > G.rt.t && e1.hp < hpX, 'fire sets a figment burning');
    const hpBurn = e1.hp; sim(70);
    ok(e1.hp < hpBurn, 'burning keeps hurting it');
    sim(60); e1.stun = 0; back(); K.power('spirit', true); sim(2);
    ok(e1.spookT > G.rt.t, 'spirit spooks a figment');
    ok(s.camp.elem === 6, 'each element costs one token (' + s.camp.elem + ' left of 10)');
    clear();
    const fi = K.spawnFire(pp.x + fx * 3, pp.z + fz * 3, 1);
    if (fi) W.player.face = Math.atan2(pp.x - fi.x, pp.z - fi.z);   // a house 3 m ahead: spawnFire puts it somewhere else, look there
    info('the fire is ' + (fi ? Math.hypot(fi.x - pp.x, fi.z - pp.z).toFixed(1) : '?') + ' m away');
    s.camp.foam = 100; const out0 = c('fires_out');
    ok(!!fi && K.power('foam', true), 'the extinguisher sprays while held');
    sim(60); K.power('foam', false);
    ok(!K.fires.includes(fi) && c('fires_out') === out0 + 1 && s.camp.foam < 100, 'it puts the fire out (fires_out ' + c('fires_out') + ', foam ' + Math.round(s.camp.foam) + '%)');

    { // a refill beside every fire near you, also when four lie forgotten somewhere else or there is no pavement
      const T2 = K.test, L = T2.foams, x0 = pp.x, z0 = pp.z; clear(); for (const k of L.slice()) k.dead = 0.0001; sim(5); L.length = 0;
      for (let i = 0; i < 4; i++) L.push(G.spawnPickup('foam', x0 + 150 + i * 5, z0 + 150)); let near = 0, n = 0; const far = [];
      for (let i = 0; i < 40 && n < 8; i++) { const a = i * 2.4, r = 12 + i * 1.5, x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r; if (!W.clearAt(x, z, 0.6)) continue; n++; const f = K.spawnFire(x, z, 1); if (!f) continue; f.spread = 99; sim(80); const k = L.find(q => !q.dead && Math.hypot(q.x - x, q.z - z) <= 18); if (k) { near++; k.dead = 0.0001; } else far.push(Math.round(x) + ',' + Math.round(z)); clear(); for (const q of K.fires.slice()) T2.douse(q, 1e4); sim(3); while (L.length < 4) L.push(G.spawnPickup('foam', x0 + 150, z0 + 150)); }
      for (const k of L) k.dead = 0.0001; W.teleport(x0, z0); sim(5); ok(n >= 5 && near === n, 'an extinguisher turns up beside every fire (' + near + ' of ' + n + (far.length ? '; not at ' + far.join(' ') : '') + ')'); }

    // ---------- whose doing is it (D.TUNE.credit): the world's kills give nothing, yours and your fires' do
    {
      await ready(); clear(); G.chaos.reset();
      const foe = () => { const m = F.spawnMonster('slime', pp.x + 3, pp.z, { aggro: 0 }); m.hp = 0.01; return m; }, hit = m => F.hitMonster(m, { dmg: 5, type: 'fire', word: 'x' }, { x: 0, z: 1 });
      const now = () => [c('bonks'), s.xp, G.chaos.mayhem().pts].join(), a = now();
      F.byWorld(() => hit(foe())); ok(now() === a, 'a figment finished by a storm or a wild fire gives no kill, XP or mayhem (' + now() + ')');
      { const m = foe(); m.hp = 5; F.hitMonster(m, { dmg: 0.01, type: 'bonk', word: 'x' }, { x: 0, z: 1 }); F.byWorld(() => F.hitMonster(m, { dmg: 99, type: 'fire', word: 'x' }, { x: 0, z: 1 })); }
      ok(c('bonks') === +a.split(',')[0] + 1 && G.chaos.mayhem().pts > 0, 'one you hit first is yours, whatever finishes it');
      F.by({ t: G.rt.t - 60, own: true }, () => hit(foe())); ok(c('bonks') === +a.split(',')[0] + 2, 'a fire you lit pays as long as you play');
      const w = K.fires.length; F.byWorld(() => K.spawnFire(pp.x + 9, pp.z + 9, 1)); const wf = K.fires[w]; ok(!wf || F.by(wf.src, () => !F.mine()), 'a wild fire is nobody\'s');
      for (let i = 0; i < 12; i++) G.chaos.add(i % 2 ? 'smash' : 'ball'); const p0 = G.chaos.mayhem().pts; window.CFT_TEST.idle = true; G.chaos.add('smash');
      sim(60); ok(G.chaos.mayhem().pts < p0 / 2, 'hands off: no more points and the rank drains (' + p0 + ' -> ' + G.chaos.mayhem().pts + ' in a second)');
      window.CFT_TEST.idle = false; G.chaos.reset(); clear();
    }

    // ---------- fire spreads and hurts
    window.CFT_TEST.calm = false;
    const f2 = K.spawnFire(pp.x + 6, pp.z + 6, 1.4); const n0 = K.fires.length;
    sim(400);
    ok(K.fires.length > n0, 'fire spreads (' + n0 + ' -> ' + K.fires.length + ')');
    window.CFT_TEST.calm = true;
    const f3 = K.fires[0]; F.heal(9999); const hpE = F.hp(); W.teleport(f3.x, f3.z); sim(30);
    ok(F.hp() < hpE, 'standing in a fire hurts (' + Math.round(hpE) + ' -> ' + Math.round(F.hp()) + ')' + (!0 ? ' [' + [G.state(), G.rt.busy, U.isOpen(), F.dying, W.ride().mode, K.inIntro(), (document.querySelector('.cft-dlg, .cft-choose, .cft-modal') || {}).className || ''].join(' ') + ']' : ''));
    clear(); void f2; F.heal(9999);

    // ---------- lightning storm
    if (open) W.teleport(open.x + 30, open.z); sim(5);
    K.test.startStorm(8, true); window.CFT_TEST.calm = false;
    const sm0 = W.smashCount(); sim(260);
    ok(!K.storm, 'a storm comes and goes' + (!0 ? ' [' + [G.state(), G.rt.busy, U.isOpen(), F.dying, W.ride().mode, K.inIntro(), (document.querySelector('.cft-dlg, .cft-choose, .cft-modal') || {}).className || ''].join(' ') + ']' : ''));
    info('the storm smashed ' + (W.smashCount() - sm0) + ' things');
    window.CFT_TEST.calm = true; F.heal(9999);
    { // standing still in a storm hurts a little, once in 20 s, and never knocks you out (toxic round 4)
      const bite = F.bite, hits = [], T = D.TUNE.camp; F.bite = (n, k) => { s.fun.hp = 30; const a = F.hp(), r = bite(n, k); hits.push([G.rt.t, a - F.hp()]); return r; };
      const hm = G.homeSpot(); for (let i = 0; i < 40; i++) { const q = W.randomWalkSpot(hm.x, hm.z, 60, 200); if (!q) continue; W.teleport(q.x, q.z); sim(1); if (!K.test.sheltered()) break; }   // out in the open: no tree, no awning
      K.zapT = null; s.fun.hp = 30; K.test.startStorm(44, true); let low = 1e9; for (let i = 0; i < 1300; i++) { sim(1); for (const f of K.fires.slice()) if (Math.hypot(f.x - W.player.pos.x, f.z - W.player.pos.z) < 8) K.test.douse(f, 1e4); if (hits.length) low = Math.min(low, 30 - Math.max(...hits.map(h => h[1]))); }
      F.bite = bite; const gaps = hits.slice(1).map((h, i) => h[0] - hits[i][0]);
      ok(hits.length > 0 && low < 30 && low >= T.strikeKeep - 0.1 && hits.length <= 3 && gaps.every(g => g > T.strikeYou - 1.2) && hits.every(h => h[1] <= T.strikeHurt[1] + 0.1), 'a storm never knocks you out: ' + hits.length + ' strikes at you in 44 s of standing still, lowest health ' + Math.round(low) + ' (from 30)');
      F.heal(9999);
    }

    // ---------- the camera keeps you in the picture along walls (needs a real graphics card: it draws and counts pixels)
    clear(); await ready();
    if (/swiftshader|software/i.test((g => { const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })(W.renderer.getContext()))) info('camera walk skipped (software drawing)');
    else { const cw = window.__camWalk({ walls: 8, every: 8, spots: 5 }); info('camera walk ' + JSON.stringify(cw)); for (const [k, n] of [['awning', 'under shop awnings'], ['tree', 'right behind trees']]) if (cw[k]) ok(!cw[k].hidden && cw[k].seen > 0.7, 'standing ' + n + ': you see ' + Math.round(cw[k].seen * 100) + '% of yourself, hidden in ' + cw[k].hidden + ' of ' + cw[k].n + ' views'); ok(cw.walls > 2 && cw.hidden <= 0.03 && cw.inWall === 0 && cw.ms < 0.3, 'walking along ' + cw.walls + ' walls, looking every way: you are out of sight in ' + Math.round(cw.hidden * 100) + '% of the frames (62% before 2026-12-25), the camera is never in a house, ' + cw.ms + ' ms a frame'); }
    // ---------- a big figment between you and the camera, and the pieces of a house
    clear(); await ready(); for (const k of ['stoplight', 'gargoyle', 'brute']) W.needMonster(k); for (let i = 0; i < 60 && !['stoplight', 'gargoyle', 'brute'].every(k => W.monsterReady(k)); i++) await sleep(200);
    if (!/swiftshader|software/i.test((g => { const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })(W.renderer.getContext()))) {
      const hp0 = s.fun.hp, cf = window.__camFight({ secs: 8, houses: 3 }); s.fun.hp = hp0; info('camera fights ' + JSON.stringify(cf)); if (G.wreck) for (const r of G.wreck.downs.slice()) G.wreck.standUp(r, true);
      for (const k of ['stoplight', 'gargoyle', 'brute']) ok(cf[k + '-front'] && cf[k + '-front'].hidden <= 0.1 && cf[k + '-front'].seen > 0.55, 'a ' + k + ' right in front of the camera: you see ' + Math.round(cf[k + '-front'].seen * 100) + '% of yourself (6 to 10% for the tall ones before)');
      ok(cf['stoplight-front'].back > cf['gargoyle-front'].back * 1.2, 'the camera steps back for the tall one (' + cf['stoplight-front'].back + ' m, else ' + cf['gargoyle-front'].back + ')');
      for (const k of ['van', 'car']) if (cf[k]) ok(!cf[k].hidden && !cf[k].inside && cf[k].foe > 0.7, 'a parked ' + k + ' between the camera and you: you see ' + Math.round(cf[k].seen * 100) + '% of yourself and ' + Math.round(cf[k].foe * 100) + '% of what you fight, the lens never inside it (8 of 40 views before)');
      if (cf.box) ok(cf.box.hidden <= 0.12 && !cf.box.inside, 'standing in a house that goes to pieces: out of sight in ' + Math.round(cf.box.hidden * 100) + '% of the views (24% before), you see ' + Math.round(cf.box.foe * 100) + '% of what is in front of you (35% before)');
      ok(cf.house && cf.house.hidden <= 0.2, 'in the pieces of a house you are out of sight in ' + Math.round(cf.house.hidden * 100) + '% of the views');
    }
    // ---------- MEGA figments
    clear(); await ready();
    const L0 = G.level(), xp0 = s.xp;
    const mg = K.spawnMega(pp.x + 30, pp.z, null);
    const hpLow = mg.mhp;
    ok(mg.h > 12 && mg.obj.scale.x >= 9, 'a MEGA figment is bigger than a building (' + Math.round(mg.h) + ' m tall)');
    K.test.removeMega(mg);
    s.xp = G.xpAt(10); const mgHi = K.spawnMega(pp.x + 30, pp.z, null), ratio = mgHi.mhp / hpLow, want = (1 + 0.15 * 9) / (1 + 0.15 * (L0 - 1));
    ok(Math.abs(ratio - want) < 0.05, 'its health scales with your level like your damage does (x' + ratio.toFixed(2) + ', your damage x' + want.toFixed(2) + ')');
    K.test.removeMega(mgHi); s.xp = xp0;
    const mega = K.spawnMega(pp.x + 6, pp.z, null);
    mega.cd = 99;
    const w = Object.assign({}, D.SLAP, { dmg: 1 }), h0 = mega.hp;
    K.meleeHit(pp, { x: 1, z: 0 }, w, false); const bodyHit = h0 - mega.hp;
    mega.state = 'dizzy'; mega.expose = 5; sim(2);
    ok(mega.heart.visible && Math.abs(mega.hy - (W.standAt(mega.hx, mega.hz) + 1.5)) < 0.1, 'when it\'s dizzy its glowing heart pops out at arm\'s height');
    const h1 = mega.hp; K.meleeHit(pp, { x: 1, z: 0 }, w, false); const heartHit = h1 - mega.hp;
    ok(heartHit > bodyHit * 10, 'the weak spot takes far more than its body (' + heartHit.toFixed(2) + ' vs ' + bodyHit.toFixed(2) + ')');
    sim(6); ok(mega.label && mega.label.userData.plate && mega.label.visible, 'the MEGA shows its health on a plate over its head');
    // seeing it (2026-12-25): look away = its health on the HUD bar and a pointer at the edge of the screen; the camera steps back
    const bar = document.querySelector('[data-boss]'), mark = document.querySelector('[data-megamark]'), away = Math.atan2(mega.x - pp.x, mega.z - pp.z);
    mega.met = 1; mega.expose = 0; mega.state = 'walk'; W.cam.yaw = away; W.cam.lookT = performance.now(); sim(12); W.cam.yaw = away; sim(8);
    ok(!bar.hidden && mark && !mark.hidden && mark.classList.contains('off'), 'looking away from a MEGA: its health on the boss bar, a pointer at the edge of the screen');
    ok(W.bossNear && W.cam.bossK > 0.3, 'the camera steps back beside a MEGA (' + W.cam.bossK.toFixed(2) + ')');
    mega.met = 0; W.cam.lookT = 0; sim(40);
    { const o = Math.atan2(-(mega.x - pp.x), -(mega.z - pp.z)) - W.cam.yaw; ok(!mega.open || Math.abs(Math.atan2(Math.sin(o), Math.cos(o))) < 0.15, 'its entrance: the camera turns to it by itself (' + o.toFixed(2) + ' off, met ' + mega.met + ', waited ' + (mega.wait || 0).toFixed(1) + ', seen ' + (mega.seen || 0).toFixed(1) + ', on the ground ' + W.player.grounded + ', climbing ' + !!W.player.climb + ', open ' + mega.open + ', ' + Math.hypot(mega.x - pp.x, mega.z - pp.z).toFixed(1) + ' m)'); }
    mega.met = 0; W.cam.yaw = away; W.cam.lookT = 0; sim(9); W.cam.lookT = performance.now() + 1; { const y = W.cam.yaw; sim(12); ok(Math.abs(W.cam.yaw - y) < 1e-6, 'a mouse movement stops that turn'); }
    mega.met = 1;
    { // healing by yourself is slower beside it
      const gain = () => { s.fun.hp = F.maxHp() * 0.3; sim(20); return F.hp() - F.maxHp() * 0.3; };
      sim(170); const near = gain(); mega.x += 200; const far = gain(); mega.x -= 200; sim(1);
      ok(near > 0 && Math.abs(near / far - T.megaHeal) < 0.08, 'healing by yourself beside a MEGA runs at ' + (near / far).toFixed(2) + ' of the usual speed');
    }
    { // no loose building pieces at its open heart, and a punch a bit short of it lunges (2026-12-25)
      const b = W.buildingAt(pp.x, pp.z, 25), rec = b && G.wreck.start(b, { from: { x: pp.x, z: pp.z }, style: 'popcorn' }); mega.state = 'dizzy'; mega.expose = 99; sim(60); mega.expose = 99; sim(2);
      if (rec) { const c = rec.chunks.filter(q => q.state !== 'set').slice(0, 4); c.forEach((q, i) => { q.state = 'rest'; q.lie = 1; q.back = 1e9; q.m.position.set(mega.hx + i, W.groundAt(mega.hx, mega.hz) + q.hy, mega.hz); }); sim(20);
        ok(c.length && c.every(q => q.state === 'puff' && q.size === 0), 'building pieces on its open heart puff away (' + c.map(q => q.state).join(' ') + ')'); G.wreck.standUp(rec, true); }
      const x0 = mega.x, z0 = mega.z, p0 = pp.x, h = mega.hp; mega.x = pp.x + mega.r * 0.85 + T.megaPop + w.reach + 3; mega.z = pp.z; sim(1); const gap = Math.hypot(mega.hx - pp.x, mega.hz - pp.z); K.meleeHit(pp, { x: 1, z: 0 }, w, false);
      ok(mega.hp < h, 'a punch ' + (gap - w.reach).toFixed(1) + ' m short of the heart lunges and lands'); pp.x = p0; mega.x = x0; mega.z = z0; mega.expose = 0; mega.state = 'walk'; sim(2); }
    mega.state = 'dizzy'; mega.expose = 5; sim(1);
    // a stomp: on the ground = hurt, in the air = JUMPED IT
    mega.expose = 0; mega.state = 'walk'; sim(2);
    F.heal(9999); let hpS = F.hp();
    mega.state = 'stomp'; mega.at = 0.05; mega.tx = pp.x; mega.tz = pp.z; mega.rings = []; W.player.grounded = true; sim(3);
    ok(F.hp() < hpS && mega.state === 'dizzy', 'its stomp hurts when you stand in the ring, then it gets dizzy');
    mega.state = 'walk'; mega.expose = 0; F.heal(9999); hpS = F.hp();
    mega.state = 'stomp'; mega.at = 0.02; mega.tx = pp.x; mega.tz = pp.z; W.player.pos.y += 2; W.player.vy = 6; W.player.grounded = false;
    G.stepSim(1);
    ok(F.hp() >= hpS - 0.01, 'jumping over the stomp avoids it');
    sim(30);
    // more than one move (2026-12-25, "the MEGA knows one move"): a perfect block, a house and a car open it early; the dream's keep the old three
    ok(D.CAMPAIGN.MEGA.every(q => D.MOVES.mega[q.own]) && new Set(D.CAMPAIGN.MEGA.map(q => q.own)).size === D.CAMPAIGN.MEGA.length, 'every MEGA has a move of its own');
    { const mv0 = window.CFT_TEST.moves; window.CFT_TEST.moves = true; const shut = () => { mega.expose = 0; mega.state = 'walk'; mega.cd = 99; G.moves.mercy = 0; F.heal(9999); sim(3); };
      shut(); W.player.vel.x = W.player.vel.z = 0; mega.x = pp.x + 14; mega.z = pp.z; mega.state = 'stomp'; mega.at = 0.1; mega.tx = pp.x; mega.tz = pp.z; const h2 = F.hp(); W.dodge(1, 0, 1, true); sim(5);
      ok(F.hp() >= h2 - 0.01 && (mega.soft > 0 || mega.state === 'dizzy'), 'a dodge right in its stomp: no damage, and it goes soft all over');
      { shut(); const car = Object.keys(D.VEHICLES).find(k => D.VEHICLES[k].mode === 'drive'); const r0 = W.ride(); W.setRide(Object.assign({}, D.VEHICLES[car])); W.player.heading = Math.atan2(-(mega.x - pp.x), -(mega.z - pp.z)); W.player.speed = 16; const h3 = mega.hp; let k = 0; for (; k < 45 && mega.state !== 'dizzy'; k++) { W.player.speed = Math.max(W.player.speed, 14); sim(1); }
        ok(mega.state === 'dizzy' && mega.hp < h3, 'a ' + car + ' driven into it opens its heart (' + Math.round((h3 - mega.hp) / mega.mhp * 100) + '% of its health)'); W.player.speed = 0; W.setRide(r0); sim(2); }
      shut(); mega.crackIt = true; sim(1); ok(mega.state === 'dizzy' && mega.expose > 3, 'a perfect dodge opens its heart'); shut();
      mega.cd = 0; mega.left = 2; mega.bag = ['charge']; mega.last = null; mega.x = pp.x + 14; sim(1); const id1 = mega.mv && mega.mv.id, q1 = G.moves.teles.length; ok(id1 && q1 > 0, 'it starts ' + id1 + ' with ' + q1 + ' mark(s) on the ground');
      K.megaKit.dizzy(mega, 'x'); sim(1); K.spawnFire(mega.hx + 1.5, mega.hz, 1); sim(3); ok(!K.fires.some(f => Math.hypot(f.x - mega.hx, f.z - mega.hz) < 4), 'no fire burns where its open heart is'); ok(!mega.mv && !G.moves.teles.length, 'made dizzy, its move and the marks are gone'); shut(); }
    const meg0 = c('megas'); mega.state = 'dizzy'; mega.expose = 5; sim(1); mega.hp = 0.01; K.meleeHit(pp, { x: 1, z: 0 }, w, false);
    ok(c('megas') === meg0 + 1, 'beating it counts (megas ' + c('megas') + ')');
    sim(120); clear(); F.heal(9999);
    if (window.__megacost) { const r = await window.__megacost({ runs: 1, kinds: ['wobble'], bots: ['dodge'] }), q = r.res['wobble dodge']; info(r.lines[0]); ok(q.won === 1 && q.secs > 28 && q.secs < 110 && Object.keys(q.moves).length >= 4 && q.lost < 70, 'a whole fight with bare hands at level 3, dodging: ' + Math.round(q.secs) + ' s, ' + Object.keys(q.moves).length + ' different moves, ' + Math.round(q.lost) + '% of health'); await ready(); clear(); F.heal(9999); }

    // ---------- secrets in the tight gaps between buildings
    for (let i = 0; i < 40; i++) sim(10);
    let spots = K.spots.slice();
    if (!spots.length) { for (const sb of W.subsNear(pp.x, pp.z, 260)) K.analyse(sb); spots = K.spots.slice(); }
    info(spots.length + ' secret spots found in the loaded blocks');
    const okSpots = spots.filter(q => !W.heightAt(q.x, q.z) && q.gap >= T.secretGap[0] && q.gap <= T.secretGap[1] && q.enc >= 4 && q.out > 0);
    ok(spots.length > 0 && okSpots.length === spots.length, 'secrets sit in tight gaps you can walk into: open ground, ' + T.secretGap[0] + '-' + T.secretGap[1] + ' m between two buildings, walls on most sides, leading out to open ground (' + okSpots.length + '/' + spots.length + ')');
    if (spots.length) {
      const avgGap = spots.reduce((a, q) => a + q.gap, 0) / spots.length, avgEnc = spots.reduce((a, q) => a + q.enc, 0) / spots.length;
      info('average gap ' + avgGap.toFixed(1) + ' m, walls on ' + avgEnc.toFixed(1) + ' of 8 sides, ' + spots.filter(q => q.road > 8).length + ' more than 8 m from a street, walk-in ' + (spots.reduce((a, q) => a + q.out, 0) / spots.length).toFixed(1) + ' m on average');
      const q = spots.sort((a, b) => Math.hypot(a.x - pp.x, a.z - pp.z) - Math.hypot(b.x - pp.x, b.z - pp.z))[0];
      W.teleport(q.x, q.z); for (let i = 0; i < 4; i++) sim(8);
      await ready(); sim(12);
      let near = 1e9; for (const o of K.stash.values()) near = Math.min(near, Math.hypot(o.sp.x - pp.x, o.sp.z - pp.z));
      info('in the gap: ' + K.stash.size + ' stashes near, nearest ' + near.toFixed(1) + ' m; spot ' + q.x.toFixed(1) + ',' + q.z.toFixed(1) + ' you ' + pp.x.toFixed(1) + ',' + pp.z.toFixed(1) + '; walk-in ' + (q.out || 0).toFixed(1) + ' m; overlay ' + U.isOpen() + ' busy ' + G.rt.busy);
      const it = K.interaction(pp), sec0 = c('secrets');
      ok(!!it && /Peek/.test(it.t), 'standing in the gap: "' + (it ? it.t : 'nothing') + '"');
      if (it) { it.fn(); await sleep(200); await ready(); }
      ok(c('secrets') === sec0 + 1 && s.camp.secrets[q.id], 'opening it counts the secret and remembers it (never twice)');
      sim(12);
      ok(!K.interaction(pp) || !/Peek/.test(K.interaction(pp).t), 'a found secret does not come back');
    }

    // ---------- the bouncy world
    clear(); W.teleport(sp0.x, sp0.z); sim(20); await ready();
    let prop = null; for (let r = 2; r < 120 && !prop; r += 3) for (let a = 0; a < 6.28 && !prop; a += 0.3) { const e = W.propNear(pp.x + Math.cos(a) * r, pp.z + Math.sin(a) * r, 3); if (e && ['bench', 'bin', 'hydrant', 'box', 'planter', 'cones', 'gnome', 'flamingo', 'couch', 'cart', 'mushroom', 'picnic', 'cafe', 'vend', 'potty'].includes(e.k)) prop = e; }
    if (prop) {
      W.teleport(prop.x, prop.z); const g = W.groundAt(prop.x, prop.z); pp.set(prop.x, g + 1.0, prop.z); W.player.vy = -6; W.player.grounded = false;
      const b0 = c('bounces'); G.stepSim(1);
      ok(W.player.vy > 8 && c('bounces') === b0 + 1, 'falling onto a ' + prop.k + ' bounces you back up (vy ' + W.player.vy.toFixed(1) + ')');
      sim(60);
    } else info('no bench / bin / hydrant found to bounce on');
    const mo = F.spawnMonster('slime', pp.x + 3, pp.z, { hp: 50 }); mo.aggro = 0; sim(1);
    const top = mo.obj.position.y + mo.obj.userData.h * (mo.obj.userData.size || 1);
    pp.set(mo.x, top + 0.3, mo.z); W.player.vy = -5; W.player.grounded = false; const st0 = c('stomps'), mh = mo.hp; G.stepSim(1);
    ok(c('stomps') === st0 + 1 && mo.hp < mh && W.player.vy > 8, 'landing on a figment\'s head stomps it and bounces you');
    clear(); sim(30);
    // roofs: walkable from above
    let roof = null; for (let r = 4; r < 120 && !roof; r += 3) for (let a = 0; a < 6.28 && !roof; a += 0.4) { const x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r, y = W.roofAt(x, z); if (y != null) roof = { x, z, y }; }
    if (roof) {
      pp.set(roof.x, roof.y + 1.5, roof.z); W.player.vy = 0; W.player.grounded = false; sim(20);
      ok(Math.abs(pp.y - roof.y) < 0.6 && W.player.grounded, 'you can stand on a roof (feet at ' + pp.y.toFixed(1) + ', roof ' + roof.y.toFixed(1) + ')');
      // wall jump: off the roof, back against the wall, jump
      const g = W.groundAt(roof.x, roof.z);
      let wall = null; for (let d = 1; d < 40 && !wall; d += 0.5) for (const [ux, uz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = roof.x + ux * d, z = roof.z + uz * d; if (!W.heightAt(x, z) && !W.heightAt(x + ux, z + uz)) { wall = { x: x + ux * 0.6, z: z + uz * 0.6, ux, uz }; break; } }
      if (wall) {
        pp.set(wall.x, W.groundAt(wall.x, wall.z) + 1, wall.z); W.player.vy = 2; W.player.grounded = false;
        W.cam.yaw = Math.atan2(wall.ux, wall.uz);   // walk back towards the building
        W.input.f = 1; const wj0 = c('walljumps'), mt0 = c('mantles');
        let grabbed = false;
        for (let i = 0; i < 40 && c('walljumps') === wj0 && c('mantles') === mt0 && !grabbed; i++) { W.input.jump = true; if (W.player.climb) grabbed = true; if (W.player.grounded || W.player.vy < 0) { W.player.vy = 2; W.player.grounded = false; } G.stepSim(1); }
        W.input.f = 0; W.player.climb = null;
        ok(c('walljumps') > wj0 || c('mantles') > mt0 || grabbed, 'meeting a wall in the air: ' + (grabbed ? 'you grab it and climb' : c('mantles') > mt0 ? 'a mantle onto a low roof' : 'a wall jump'));
      } else info('no wall found next to the roof for the wall-jump check');
      void g;
    } else info('no building found for the roof check');
    sim(60);

    // ---------- the old world still works for older saves: no opening, everything already earned stays on
    const old = JSON.parse(JSON.stringify(s)); delete old.camp;
    const mig = window.CFTGame.migrate(old);
    ok(!mig.camp, 'an older save gets no opening (camp state is created as done when the game reads it)');
    const keep = s.camp; delete s.camp; for (const m of D.MISSIONS) delete s.m[m.id]; s.m['c1-couch'] = { s: 'done', done: 1 }; sim(20);
    ok(s.camp && s.camp.intro === 'done' && s.camp.veteran && G.allow('mega') && G.allow('outposts'), 'an older save keeps the whole crazy world it already had (veteran), even with one mission done');
    s.camp = keep; sim(5);
    W.controls.enabled = true;
  } catch (e) {
    out.push('FAIL exception: ' + (e && e.stack || e));
  }
  window.__campDone = true;
})();
