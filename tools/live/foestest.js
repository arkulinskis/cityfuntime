// The figment ladder (cft-foes.js), run inside the game page by tools/live/game_test.py (--foes, and in the full run): three
// kinds at level 1, all at 200, introductions, the local crew, colours and sizes, the phone page. Results in window.__foesOut.
window.__foesOut = []; window.__foesDone = false;
(async () => {
  const out = window.__foesOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, V = G.foes, M = G.moves, X = D.FOES, p = W.player.pos;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const banners = [], ub = U.banner; U.banner = (a, b, c) => { banners.push(a + ' | ' + b); };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const level = L => { s.xp = G.xpAt(L); };
  const wipe = () => { for (const k of Object.keys(s.counters)) if (k.startsWith('bonk_')) delete s.counters[k]; s.fun.met = {}; s.fun.tints = {}; };
  const know = l => { for (const k of l) { s.counters['bonk_' + k] = 50; s.fun.met[k] = 1; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pool = night => Object.keys(D.MONSTERS).filter(k => F.canSpawn(k, night));
  const xp0 = s.xp;
  try {
    U.closeAll(); G.rt.busy = false; s.settings.sound = false; s.m['c1-couch'] = { s: 'done', done: 1 }; clear(); wipe();
    const kinds = V.order();
    ok(kinds.length >= 25 && X.ladder.length === kinds.length && kinds.every(k => X.ladder.some(a => a[0] === k)), 'every ordinary figment is on the ladder (' + kinds.length + ')');
    level(1);
    ok(pool(true).sort().join() === 'cone,rat,slime', 'level 1: ' + pool(true).join(', '));
    const to200 = kinds.filter(k => D.MONSTERS[k].lvl <= 200);
    const at = [1, 10, 50, 100, 200].map(L => kinds.filter(k => D.MONSTERS[k].lvl <= L).length);
    ok(at[0] === 3 && at[4] === 25 && kinds.filter(k => D.MONSTERS[k].lvl <= 199).length === 24, 'kinds at level 1 / 10 / 50 / 100 / 200: ' + at.join(' / '));
    const steps = [...new Set(X.ladder.map(a => a[1]).concat(X.tints.map(t => t.lvl), X.bulks.map(b => b.lvl)))].filter(l => l <= 200).sort((a, b) => a - b);
    let gap = 0; for (let i = 1; i < steps.length; i++) gap = Math.max(gap, steps[i] - steps[i - 1]);
    ok(gap <= 20, 'something new at least every ' + gap + ' levels: ' + steps.join(' '));
    // the models are fetched when they are due
    level(200); V.tick(10);
    for (let i = 0; i < 120 && !to200.every(k => W.monsterReady(k)); i++) await sleep(250);
    ok(to200.every(k => W.monsterReady(k)), 'all models arrive once they are due');
    // introductions
    level(3); G.rt.t += 1000;
    ok(!F.canSpawn('bin', false) && F.canSpawn('bin', false, true), 'a stranger stays out of the ordinary mix');
    let plan = V.plan(pool(false), false, p.x, p.z, true);
    ok(plan.intro && plan.kind === 'bin' && plan.n === 1 && !plan.o.tint && !plan.o.bulk, 'level 3: the trash goblin comes alone and plain');
    let m = F.spawnMonster('bin', p.x + 6, p.z); V.introduce(m);
    ok(/New in town/.test(banners.join()) && /Weak to/.test(banners.join()), 'announced: ' + banners.slice(-1)[0]);
    ok(!V.plan(pool(false), false, p.x, p.z, true).intro, 'one introduction at a time');
    const x1 = s.xp; F.hitMonster(m, { dmg: 1e6, word: 'T' });
    ok(V.met('bin') && s.xp > x1 && /Figured out/.test(banners.join()), 'beaten once: known, +' + Math.round(s.xp - x1) + ' XP'); level(3);
    ok(F.canSpawn('bin', false), 'and it joins the mix');
    level(6); G.rt.t += 1000;
    ok(!V.plan(pool(false), false, p.x, p.z, true).intro && V.plan(pool(true), true, p.x, p.z, true).kind === 'sock', 'a night figment introduces itself at night only');
    level(9); s.fun.met.sock = 1;
    ok(!V.plan(pool(false), false, p.x, p.z, false).intro && V.plan(pool(false), false, p.x, p.z, true).kind === 'spitter', 'no shooter before the campaign lets shooters out');
    // the crew
    level(200); know(to200);
    const P0 = pool(true), c1 = V.crew(P0, 100, 100), c2 = V.crew(P0, 110, 120), day = s.day; let differ = 0, all = new Set();
    for (let i = 0; i < 30; i++) { const c = V.crew(P0, i * 700, 0); c.forEach(k => all.add(k)); if (c.join() !== c1.join()) differ++; }
    s.day = day + 1; const c3 = V.crew(P0, 100, 100); s.day = day;
    ok(c1.length === 4 && c1.join() === c2.join() && differ > 20 && c3.join() !== c1.join(), 'a neighbourhood has its own four (' + c1.join(', ') + '), others elsewhere and tomorrow');
    ok(all.size >= 20, 'thirty neighbourhoods show ' + all.size + ' of 25 kinds');
    // colours and sizes
    wipe(); level(200);
    ok(Array.from({ length: 200 }, () => V.roll('slime')).every(r => !r.tint && !r.bulk), 'a kind you barely know comes plain');
    know(['slime']); level(1);
    ok(Array.from({ length: 200 }, () => V.roll('slime')).every(r => !r.tint && (!r.bulk || r.bulk === 'pocket')), 'level 1: no colours, only the pocket size');
    level(200); const got = {}; for (let i = 0; i < 4000; i++) { const r = V.roll('slime'); got[r.tint || '-'] = (got[r.tint || '-'] || 0) + 1; got['#' + (r.bulk || '-')] = (got['#' + (r.bulk || '-')] || 0) + 1; }
    ok(X.tints.every(t => got[t.id]) && X.bulks.every(b => got['#' + b.id]), 'level 200: every colour and size turns up');
    clear(); level(20);
    const base = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20 });
    let good = true, why = '';
    for (const t of X.tints) { const q = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, tint: t.id }); let own = false; q.obj.traverse(o => { if (o.isMesh && o.material && /\|foe$/.test(o.material.customProgramCacheKey())) own = true; });
      const bad = !own || Math.abs(q.mhp / base.mhp - (t.hp || 1)) > 0.01 || Math.abs(q.atk / base.atk - (t.atk || 1)) > 0.01 || !q.def.n.startsWith(t.n); if (bad) { good = false; why += t.id + ' '; } }
    ok(good, 'ten colours: own look, name, health and hit ' + why);
    const hot = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, tint: 'spicy' });
    ok(F.weakMul(hot, 'water') > F.weakMul(base, 'water') * 1.3 && F.weakMul(hot, 'fire') < 0.6, 'spicy is weak to water, laughs at fire');
    const big = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, bulk: 'giant' }), tiny = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, bulk: 'pocket' });
    ok(big.r > base.r * 1.7 && tiny.r < base.r * 0.7 && big.xpv > base.xpv * 2 && tiny.xpv < base.xpv, 'sizes: bigger body, more health, more XP');
    ok(Object.values(D.MONSTERS.rat.weak).every(v => v === base.def.weak && 0 || typeof v === 'number') && base.def.speed === D.MONSTERS.rat.speed, 'the originals are untouched');
    F.hitMonster(hot, { dmg: 0.001, word: 'T' }); let flash = 0; hot.obj.traverse(o => { if (o.isMesh && o.material && o.material.userData.flashCopy) flash++; });
    ok(flash > 0, 'a coloured one still flashes white when hit');
    // bosses, MEGAs and rares only use kinds you know
    level(1); wipe();
    ok(V.guardians().every(k => D.MONSTERS[k].lvl <= 1) && V.guardians().length > 0 && V.megas().every(m => (D.MONSTERS[m.kind].lvl || 1) <= 1), 'level 1 guardians: ' + V.guardians().join(', ') + '; MEGAs: ' + V.megas().map(m => m.kind).join(', '));
    level(200); ok(V.guardians().length === 7 && V.megas().length === D.CAMPAIGN.MEGA.length, 'level 200: the seven real guardians and every MEGA');
    // an old save: bonked before, still too low for it
    wipe(); level(5); s.counters.bonk_brute = 4; ok(!F.canSpawn('brute', true), 'an older save: a brute you once bonked waits for its level again'); wipe();
    ok(/new figment/.test(G.rpg.levelText(3)) && /Spicy/.test(G.rpg.levelText(2)), 'the level-up message says who moved in: ' + G.rpg.levelText(3));
    // ---------- the late ones, levels 310 to 400 (cft-foes-late.js, 2026-12-31): one every ten levels, each introduces itself, and a fight can be won
    { const late = D.LATE_FOES, bad = [], T = D.MOVES, cities = Object.keys(D.CITY_MONSTERS);
      ok(late.length === 10 && late.every((k, i) => D.MONSTERS[k].lvl === 310 + i * 10 && kinds.includes(k)), 'ten late figments, one every ten levels: ' + late.map(k => D.MONSTERS[k].lvl + ' ' + k).join(', '));
      for (const k of late) { const d = D.MONSTERS[k], mv = T.kinds[k] || [];
        if (mv.length < 4 || new Set(mv.map(id => (T.list[id] || {}).t)).size < 3 || mv.some(id => !T.list[id] || !M.types.includes(T.list[id].t))) bad.push(k + ' attacks');
        if (!D.DMG_TYPES.every(t => d.weak[t[0]] > 0) || !/^Weak to/.test(V.weakText(d))) bad.push(k + ' weakness');
        if (!(D.KIND_LINES[k] || []).length || !(D.KIND_CRY[k] || []).length || !(D.MONSTER_LOCAL[k] || []).length || !cities.every(c => D.CITY_MONSTERS[c][k])) bad.push(k + ' words'); }
      ok(!bad.length, 'each has four attacks of three types, a weakness, a voice, lines and a name in every city' + (bad.length ? ': not ' + bad.join(', ') : ''));
      const xp = late.map(k => D.MONSTERS[k].xp), hp = late.map(k => D.MONSTERS[k].hp); ok(xp.every((v, i) => !i || v > xp[i - 1]) && hp[9] > hp[0] && xp[0] > D.MONSTERS.plow.xp, 'each is worth more than the one before (' + xp.join(' ') + ' XP)');
      clear(); wipe(); level(309); know(kinds.filter(k => !late.includes(k))); ok(late.every(k => !F.canSpawn(k, true)), 'level 309: none of them yet');
      const no = [], shy = [], lost = [];
      for (const k of late) { const L = D.MONSTERS[k].lvl; level(L); G.rt.t += 1000; V.intro = null; V.lastIntro = -999; V.tick(10); for (let i = 0; i < 80 && !W.monsterReady(k); i++) await sleep(250);
        if (!W.monModels[k]) lost.push(k);
        const pl = V.plan(pool(true), true, p.x, p.z, true); if (!(pl && pl.intro && pl.kind === k && pl.n === 1)) shy.push(k + ' (' + (pl && pl.kind) + ')');
        if (!/new figment/.test(G.rpg.levelText(L))) shy.push(k + ' level text');
        const q = F.spawnMonster(k, p.x + 8, p.z); V.introduce(q); const x0 = s.xp; F.hitMonster(q, { dmg: 1e9, word: 'T' }); if (!V.met(k) || !(s.xp > x0) || !F.canSpawn(k, true, true)) no.push(k); clear(); }
      ok(!lost.length, 'their models arrive' + (lost.length ? ': not ' + lost.join(', ') : '')); ok(!shy.length, 'each introduces itself at its level' + (shy.length ? ': not ' + shy.join(', ') : '')); ok(!no.length, 'and once beaten it is known and joins the mix' + (no.length ? ': not ' + no.join(', ') : ''));
      // a fight, in numbers: how much of you a plain hit takes, armour counted
      const rows = []; let fair = true; for (const k of late) { level(D.MONSTERS[k].lvl); const q = F.spawnMonster(k, p.x + 8, p.z), share = D.calc.armorCut(q.atk, F.armor()) / F.maxHp(); rows.push(k + ' ' + Math.round(share * 100) + '%'); if (!(share > 0.05 && share < 0.45)) fair = false; clear(); }
      ok(fair, 'a hit takes a good bite, never half of you: ' + rows.join(', ')); }
    // the real spawner
    clear(); wipe(); level(1); window.CFT_TEST.calm = false; s.clock = 23; G.rt.t += 1000; const seen = {}, al = G.allow; G.allow = () => true;
    const home = G.homeSpot(), q = W.randomWalkSpot(home.x, home.z, 150, 400); if (q) W.teleport(q.x, q.z, 0);
    for (let i = 0; i < 1500; i++) { U.closeAll(); G.rt.busy = false; s.clock = 23; G.fun.heal(1e9); s.xp = G.xpAt(1); G.stepSim(1); for (const a of F.monsters) if (!a.guard && !a.event && !a.def.boss) seen[a.kind] = 1; if (i % 100 === 99) clear(); }
    ok(Object.keys(seen).length > 0 && Object.keys(seen).every(k => ['slime', 'rat', 'cone'].includes(k)), 'a level 1 night in the street: ' + Object.keys(seen).join(', '));
    G.allow = al; window.CFT_TEST.calm = true; clear();
    level(20); U.phone('foes'); const h = document.querySelector('[data-pbody]').textContent;
    ok(/figments bonked/.test(h) && /level 21/.test(h) && !/undefined|NaN/.test(h), 'the phone page: next one at level 21'); U.closeAll();
  } catch (e) { ok(false, 'crashed: ' + (e && e.stack || e)); }
  s.xp = xp0; clear(); U.banner = ub; window.__foesDone = true;
})();
