// The figment ladder (cft-foes.js), run inside the game page by tools/live/game_test.py (--foes, and in the full run): three
// kinds at level 1, 25 at 200, one more every ten levels after that, introductions, the local crew, colours and sizes, the phone page. Results in window.__foesOut.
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
    const N = kinds.length, top = Math.max(...X.ladder.map(a => a[1]));
    ok(N >= 35 && X.ladder.length === N && new Set(X.ladder.map(a => a[0])).size === N && kinds.every(k => X.ladder.some(a => a[0] === k)), 'every ordinary figment is on the ladder (' + kinds.length + ')');
    level(1);
    ok(pool(true).sort().join() === 'cone,rat,slime', 'level 1: ' + pool(true).join(', '));
    const to200 = kinds.filter(k => D.MONSTERS[k].lvl <= 200);
    const at = [1, 10, 50, 100, 200].map(L => kinds.filter(k => D.MONSTERS[k].lvl <= L).length);
    ok(at[0] === 3 && at[4] === 25 && [210, 220, 230, 240, 250, 260, 270, 280, 290, 300].every((L, i) => kinds.filter(k => D.MONSTERS[k].lvl <= L).length === 26 + i) && kinds.filter(k => D.MONSTERS[k].lvl <= 199).length === 24, 'kinds at level 1 / 10 / 50 / 100 / 200: ' + at.join(' / ') + ', all ' + N + ' at ' + top);
    const steps = [...new Set(X.ladder.map(a => a[1]).concat(X.tints.map(t => t.lvl), X.bulks.map(b => b.lvl)))].filter(l => l <= 400).sort((a, b) => a - b);
    let gap = 0; for (let i = 1; i < steps.length; i++) gap = Math.max(gap, steps[i] - steps[i - 1]);
    ok(gap <= 20, 'up to 400 something new at least every ' + gap + ' levels: ' + steps.join(' '));
    const late = steps.filter(l => l > 200 && l <= 400); let g2 = 0; for (let i = 1; i < late.length; i++) g2 = Math.max(g2, late[i] - late[i - 1]);
    ok(late[0] <= 215 && g2 <= 10, 'after 200 at least every ' + g2 + ' levels up to 400: ' + late.join(' '));
    const late3 = kinds.filter(k => D.MONSTERS[k].lvl > 200), lacks = late3.filter(k => { const d = D.MONSTERS[k]; return !(D.KIND_LINES[k] && D.KIND_LINES[k].length >= 4 && D.MOVES.kinds[k] && D.MOVES.kinds[k].length >= 3 && (d.model || (D.FOE_MODELS || {})[k]) && d.xp > 0 && Object.values(d.weak).some(v => v >= 1.5) && Object.values(d.weak).some(v => v < 1)); });
    ok(!lacks.length, 'each late one has a model, words, three attacks, a weakness and a resistance ' + lacks.join(' '));
    // the models are fetched when they are due
    level(top); V.tick(10);
    for (let i = 0; i < 120 && !kinds.every(k => W.monsterReady(k)); i++) await sleep(250);
    ok(kinds.every(k => W.monsterReady(k)), 'all models arrive once they are due');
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
    level(top); know(kinds);
    const P0 = pool(true), c1 = V.crew(P0, 100, 100), c2 = V.crew(P0, 110, 120), day = s.day; let differ = 0, all = new Set();
    for (let i = 0; i < 30; i++) { const c = V.crew(P0, i * 700, 0); c.forEach(k => all.add(k)); if (c.join() !== c1.join()) differ++; }
    s.day = day + 1; const c3 = V.crew(P0, 100, 100); s.day = day;
    ok(c1.length === 4 && c1.join() === c2.join() && differ > 20 && c3.join() !== c1.join(), 'a neighbourhood has its own four (' + c1.join(', ') + '), others elsewhere and tomorrow');
    ok(all.size >= Math.min(20, N * 0.6), 'thirty neighbourhoods show ' + all.size + ' of ' + N + ' kinds');
    { const old = pool(true).filter(k => D.MONSTERS[k].lvl <= 200); let nu = 0, n = 0; level(300); for (let i = 0; i < 200; i++) for (const k of V.crew(pool(true), i * 700, 0)) { n++; if (D.MONSTERS[k].lvl > 200) nu++; }
      ok(old.length === 25 && nu / n > 0.25 && nu / n < 0.75, 'level 300: ' + Math.round(nu / n * 100) + '% of the neighbourhood crews are kinds from after level 200'); }
    // colours and sizes
    wipe(); level(200);
    ok(Array.from({ length: 200 }, () => V.roll('slime')).every(r => !r.tint && !r.bulk), 'a kind you barely know comes plain');
    know(['slime']); level(1);
    ok(Array.from({ length: 200 }, () => V.roll('slime')).every(r => !r.tint && (!r.bulk || r.bulk === 'pocket')), 'level 1: no colours, only the pocket size');
    level(200); const got = {}; for (let i = 0; i < 4000; i++) { const r = V.roll('slime'); got[r.tint || '-'] = (got[r.tint || '-'] || 0) + 1; got['#' + (r.bulk || '-')] = (got['#' + (r.bulk || '-')] || 0) + 1; }
    ok(X.tints.every(t => !!got[t.id] === t.lvl <= 200) && X.bulks.every(b => !!got['#' + b.id] === b.lvl <= 200), 'level 200: every colour and size up to there turns up, none of the later ones');
    const end = Math.max(top, X.twoTone.lvl, ...X.tints.map(t => t.lvl)); level(end); const gt = {}, two = new Set(); let nTwo = 0, nT = 0;
    for (let i = 0; i < 6000; i++) { const r = V.roll('slime'); gt[r.tint || '-'] = 1; gt['#' + (r.bulk || '-')] = 1; if (r.tint) nT++; if (r.tint2) { nTwo++; two.add(r.tint + '+' + r.tint2); if (r.tint2 === r.tint) two.add('SAME'); } }
    ok(X.tints.every(t => gt[t.id]) && X.bulks.every(b => gt['#' + b.id]), 'level ' + end + ': all ' + X.tints.length + ' colours and ' + X.bulks.length + ' sizes turn up');
    ok(nTwo > nT * X.twoTone.share * 0.8 && two.size <= X.tints.length && !two.has('SAME'), 'and ' + Math.round(nTwo / nT * 100) + '% of the coloured ones wear two (' + two.size + ' pairs today)');
    clear(); level(20);
    const base = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20 });
    let good = true, why = '';
    for (const t of X.tints) { const q = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, tint: t.id }); let own = false; q.obj.traverse(o => { if (o.isMesh && o.material && /\|foe$/.test(o.material.customProgramCacheKey())) own = true; });
      const bad = !own || Math.abs(q.mhp / base.mhp - (t.hp || 1)) > 0.01 || Math.abs(q.atk / base.atk - (t.atk || 1)) > 0.01 || !q.def.n.startsWith(t.n); if (bad) { good = false; why += t.id + ' '; } }
    ok(good, X.tints.length + ' colours: own look, name, health and hit ' + why);
    const hot = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, tint: 'spicy' });
    ok(F.weakMul(hot, 'water') > F.weakMul(base, 'water') * 1.3 && F.weakMul(hot, 'fire') < 0.6, 'spicy is weak to water, laughs at fire');
    const big = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, bulk: 'giant' }), tiny = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, bulk: 'pocket' });
    ok(big.r > base.r * 1.7 && tiny.r < base.r * 0.7 && big.xpv > base.xpv * 2 && tiny.xpv < base.xpv, 'sizes: bigger body, more health, more XP');
    const duo = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, tint: 'spicy', tint2: 'toxic' });
    ok(Math.abs(duo.atk / base.atk - V.TINT.spicy.atk * V.TINT.toxic.atk) < 0.01 && /^Spicy Toxic/.test(duo.def.n) && F.weakMul(duo, 'earth') > 1.3 && V.color(duo) !== V.color(hot), 'two colours: both traits, both names (' + duo.def.n + ')');
    clear(); const nest = F.spawnMonster('rat', p.x + 6, p.z, { lvl: 20, bulk: 'nesting', tint: 'spicy' }); F.hitMonster(nest, { dmg: 1e6, word: 'T' });
    const kids = F.monsters.filter(q => q !== nest && !q.dead); ok(kids.length === 2 && kids.every(q => q.kind === 'rat' && q.bulk === 'pocket' && q.tint === 'spicy'), 'a Nesting one: ' + kids.length + ' small ones climb out');
    for (const q of kids) F.hitMonster(q, { dmg: 1e6, word: 'T' }); ok(!F.monsters.some(q => !q.dead), 'and nothing climbs out of those');
    ok(Object.values(D.MONSTERS.rat.weak).every(v => v === base.def.weak && 0 || typeof v === 'number') && base.def.speed === D.MONSTERS.rat.speed, 'the originals are untouched');
    F.hitMonster(hot, { dmg: 0.001, word: 'T' }); let flash = 0; hot.obj.traverse(o => { if (o.isMesh && o.material && o.material.userData.flashCopy) flash++; });
    ok(flash > 0, 'a coloured one still flashes white when hit');
    // bosses, MEGAs and rares only use kinds you know
    level(1); wipe();
    ok(V.guardians().every(k => D.MONSTERS[k].lvl <= 1) && V.guardians().length > 0 && V.megas().every(m => (D.MONSTERS[m.kind].lvl || 1) <= 1), 'level 1 guardians: ' + V.guardians().join(', ') + '; MEGAs: ' + V.megas().map(m => m.kind).join(', '));
    level(200); ok(V.guardians().length === 7 && V.megas().length === 8, 'level 200: the seven real guardians and eight MEGAs');
    level(top); ok(V.guardians().length >= 11 && V.guardians().every(k => D.MONSTERS[k]) && V.megas().length === D.CAMPAIGN.MEGA.length && D.CAMPAIGN.MEGA.length >= 10, 'level ' + top + ': ' + V.guardians().length + ' guardians, ' + V.megas().length + ' MEGAs');
    ok(V.next() === null && V.view().next == null && V.view().all === N && V.view().kinds.length === N, 'nothing is left to come: the phone says so'); level(top - 1); ok(V.view().next === top, 'one level earlier it still announces level ' + V.view().next);
    ok(D.RPG.ACH.find(a => a.id === 'foesall').c === N && D.RPG.ACH.find(a => a.id === 'tintsall').c === X.tints.length, 'the achievements ask for ' + N + ' kinds and ' + X.tints.length + ' colours');
    // their own way of moving: a straight walk covers the ground, a weaver leaves the line, the sign stands still while you look
    { const go = (k, look) => { clear(); level(300); const m = F.spawnMonster(k, p.x, p.z - 12, { lvl: 300 }); let off = 0, sp = 0; W.player.face = look ? 0 : Math.PI; const x0 = m.x, z0 = m.z; for (let i = 0; i < 60; i++) { const d = Math.hypot(m.x - p.x, m.z - p.z); G.rt.t += 1 / 30; sp += V.stride(m, d, 1 / 30, m.def.speed, (e, tx, tz, s, dt) => { const q = Math.hypot(tx - e.x, tz - e.z) || 1; e.x += (tx - e.x) / q * s * dt; e.z += (tz - e.z) / q * s * dt; }); off = Math.max(off, Math.abs((m.x - x0) * (p.z - z0) - (m.z - z0) * (p.x - x0)) / Math.hypot(p.x - x0, p.z - z0)); } return { off, near: Math.hypot(p.x - x0, p.z - z0) - Math.hypot(p.x - m.x, p.z - m.z), sp: sp / 60, m }; };
      const r = {}; for (const k of kinds.filter(q => D.MONSTERS[q].gait)) { r[k] = go(k, false); for (let i = 0; i < 3; i++) { G.rt.t += 0.37; const q = go(k, false); if (q.off > r[k].off) r[k].off = q.off; } }   /* how far it swings depends on where in the swing it starts: the widest of four */
      const slow = Object.keys(r).filter(k => !(r[k].near > 2) || !(r[k].sp < D.WALK.run)); ok(!slow.length && Object.keys(r).length >= 10, Object.keys(r).length + ' kinds with their own walk all get to you ' + slow.join(' '));
      ok(r.scoot.off > 0.5 && r.blower.off > 1.5 && r.boom.off < 0.3, 'the scooter weaves (' + r.scoot.off.toFixed(1) + ' m), the banshee curves (' + r.blower.off.toFixed(1) + ' m), the samurai comes straight');
      const seen = go('adboard', true), not = go('adboard', false); ok(seen.sp < not.sp * 0.4, 'Adzilla: ' + seen.sp.toFixed(1) + ' m/s while you look, ' + not.sp.toFixed(1) + ' when you do not'); clear(); }
    // balance: hits to win and to lose, with gear of your own level (rare quality), against the same figment
    { const R = G.rpg, was = JSON.stringify(s.rpg), rows = {}, kits = L => { for (const sl of ['head', 'body', 'feet', 'hand']) { const g = R.add(R.makeGear(3, L, sl, { focus: 'fit' }), 'test'); R.equip(g.id); } const w = R.add(R.makeGear(3, L, 'weapon', { base: 'w_pan' }), 'test'); R.equip(w.id); };
      for (const L of [20, 60, 100, 200, 220, 300, 400]) {
        level(L); kits(L); R.mark(); clear();
        const d0 = R.weapon().dmg, m = F.spawnMonster('plow', p.x + 6, p.z, { lvl: L }), slime = F.spawnMonster('slime', p.x + 6, p.z, { lvl: L }), last = kinds.filter(k => D.MONSTERS[k].lvl <= L).pop(), z = F.spawnMonster(last, p.x + 6, p.z, { lvl: L });
        const hit = d0 * D.calc.dmgMul(L) * (1 + R.bonus('dmg')), lose = q => F.maxHp() / (q.atk * 100 / (100 + F.armor())), kills = (G.xpAt(L + 1) - G.xpAt(L)) / (z.xpv * D.TUNE.player.xpGain);
        G.camp.spawnMega(p.x + 40, p.z, D.CAMPAIGN.MEGA[0]); const mg = G.camp.megas[0], heart = mg.mhp / (hit * D.TUNE.camp.megaWeak), bite = mg.atk * 100 / (100 + F.armor()) / F.maxHp(); G.camp.megaKit.remove(mg);
        rows[L] = { heart, bite, win: m.mhp / hit, lose: lose(m) };
        out.push('INFO level ' + L + ': weapon ' + d0.toFixed(1) + ', armour ' + F.armor() + ', health ' + F.maxHp() + ' | plow ' + (m.mhp / hit).toFixed(1) + ' plain hits (' + (m.mhp / hit / D.TUNE.combat.open).toFixed(1) + ' when open), it needs ' + lose(m).toFixed(1) + ' | slime ' + (slime.mhp / hit).toFixed(1) + ' / ' + lose(slime).toFixed(1) + ' | ' + last + ' ' + (z.mhp / hit).toFixed(1) + ' / ' + lose(z).toFixed(1) + ' | ' + kills.toFixed(1) + ' of the newest for a level | MEGA ' + heart.toFixed(1) + ' hits on the heart, its hit is ' + Math.round(bite * 1000) / 10 + '% of you (before the move\'s own share)');
      }
      for (const L of [220, 300, 400]) ok(rows[L].win > rows[200].win && rows[L].win < rows[20].win && rows[L].lose < rows[200].lose && rows[L].lose > rows[20].lose && rows[L].heart > (L < 240 ? 1 : 3) && rows[L].heart < 15, 'level ' + L + ': harder than at 200, easier than at 20 (MEGA ' + rows[L].heart.toFixed(1) + ' heart hits; x' + (rows[L].win / rows[200].win).toFixed(2) + ' hits to win, x' + (rows[L].lose / rows[200].lose).toFixed(2) + ' to lose)');
      s.rpg = JSON.parse(was); clear(); }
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
