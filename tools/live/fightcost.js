// What does a fight cost? (2026-12-25, toxic round 1: "mash one button, take zero damage".) Three bots fight the same packs
// without drawing anything: mash (only bonks, never moves), calm (the same, slowly), idle (stands there), smart (dodges what is about to land, bonks
// in between). Prints the health lost in % of the full bar, the seconds the pack lasted and how long until the first hit.
//   run it in the game page, then await window.__fightcost(o)   o: {runs, kinds, packs}   -> {lines, res}
// movestest.js uses it for its "a fight needs you" checks; by itself: game_test.py --fightcost.
window.__fightcost = async (o) => {
  o = o || {};
  const G = window.__cft, W = G.W, F = G.fun, M = G.moves, s = G.save, D = G.D, pp = W.player.pos, old = window.CFT_TEST;
  window.CFT_TEST = Object.assign({}, old, { norender: true, calm: true, noLuck: true, outposts: false, moves: true });
  G.ui.closeAll(); G.rt.busy = false; W.controls.enabled = true;
  s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
  // every fight starts the same: bare hands, no loot (it is put on by itself), no main character mode
  const eq0 = s.rpg.eq, wep0 = s.equip.weapon, mul0 = G.hero && G.hero.dmgMul; if (mul0) G.hero.dmgMul = () => 1;
  const xp = s.xp, home = G.homeSpot(), hurt = F.hurt, res = {}, lines = [];
  const free = (x, z, r) => { for (let a = 0; a < 6.28; a += 0.4) for (let d = 1; d <= r; d += 1.5) if (!W.clearAt(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) return false; return true; };
  let sp = o.at || null; for (let i = 0; i < 2500 && !sp; i++) { const q = W.randomWalkSpot(home.x, home.z, 30, 400); if (q && free(q.x, q.z, i < 1500 ? 11 : 6)) sp = q; }
  sp = sp || home;
  const clear = () => { M.clearAll(); for (const m of F.monsters.slice()) F.removeMonster(m); };
  const threat = () => {   // about to land on me: a full shape under my feet, a wave, a charge or a close strike
    for (const q of M.teles) if (q.k > 0.86 && M.inside(q, pp.x, pp.z, 0.4)) return true;
    for (const w of M.waves) if (Math.abs(Math.hypot(pp.x - w.x, pp.z - w.z) - w.r - 1.2) < 0.9) return true;
    return F.monsters.some(m => { const d = Math.hypot(m.x - pp.x, m.z - pp.z); return (m.wind > 0 && m.wind < 0.16 && d < m.r + 2.6) || (m.mv && m.mv.phase === 'act' && d < m.r + 2.4); });
  };
  const BOTS = {
    mash: t => { if (t % 6 === 0) F.attack(); },
    calm: t => { if (t % 20 === 0) F.attack(); },   // a tired player: a punch every 0.67 s
    idle: () => {},
    smart: t => { if (threat()) { if (!W.dodging() && !(W.player.dodgeCd > 0)) W.dodge(Math.cos(W.cam.yaw), -Math.sin(W.cam.yaw), t % 2 ? 1 : -1, false); } else if (t % 6 === 0) F.attack(); },
  };
  const PACKS = o.packs || [['champs, level 3', 3, true, 'mash', 60], ['champs, level 3', 3, true, 'smart', 60], ['champs, level 3', 3, true, 'idle', 30], ['ordinary, level 1', 1, false, 'mash', 40], ['ordinary, level 1', 1, false, 'smart', 40], ['ordinary, level 1', 1, false, 'idle', 30]];
  const kinds = o.kinds || ['rat', 'cone', 'bin', 'slime', 'raccoon', 'sock'], runs = o.runs || 12;
  for (const [name, lvl, champ, bot, secs] of PACKS) {
    let lost = 0, hits = 0, first = 0, firstN = 0, time = 0, most = 0, left = 0; const each = [];
    for (let r = 0; r < runs; r++) {
      clear(); s.rpg.eq = {}; delete s.equip.weapon; G.rt.slowmo = 0; G.rt.hitstop = 0; s.xp = G.xpAt(lvl); W.teleport(sp.x, sp.z, 0); W.player.dodge = null; W.player.dodgeCd = 0; W.player.vel.x = W.player.vel.z = W.player.vy = 0; M.mercy = 0; F.combo = 0; F.counter = 0;
      G.stepSim(3); s.fun.hp = F.maxHp();
      let dmg = 0, t = 0, f0 = -1; const kind = kinds[r % kinds.length];
      F.hurt = (n, src) => { if (W.iframe()) return 0; const q = Math.max(1, n * 100 / (100 + F.armor())); dmg += q; hits++; if (f0 < 0) f0 = t; void src; return q; };
      for (let i = 0; i < 3; i++) F.spawnMonster(kind, sp.x + (i - 1) * 2.2, sp.z - 7, { champ, lvl });
      const n0 = F.monsters.length;
      for (; t < secs * 30 && F.monsters.some(m => !m.dead); t++) { BOTS[bot](t); G.stepSim(1); most = Math.max(most, F.monsters.filter(m => m.mv || m.wind > 0).length); }
      if (o.log) lines.push('   ' + kind + ' x' + n0 + ': ' + Math.round(dmg / F.maxHp() * 100) + '% in ' + (t / 30).toFixed(1) + ' s');
      lost += dmg / F.maxHp() * 100; each.push(Math.round(dmg / F.maxHp() * 100)); time += t / 30; left += F.monsters.length; if (f0 >= 0) { first += f0 / 30; firstN++; }
      await new Promise(q => setTimeout(q, 0));
    }
    F.hurt = hurt;
    const q = res[name + ' ' + bot] = { lost: lost / runs, hits: hits / runs, secs: time / runs, first: firstN ? first / firstN : -1, most, left: left / runs };
    lines.push(name + ', ' + bot + ': ' + q.lost.toFixed(0) + '% of health (' + each.sort((a, b) => a - b).join(' ') + '), ' + q.hits.toFixed(1) + ' hits, ' + q.secs.toFixed(0) + ' s, first hit after ' + q.first.toFixed(1) + ' s, ' + q.left.toFixed(1) + ' left, at most ' + most + ' attacking');
  }
  clear(); s.xp = xp; s.rpg.eq = eq0; s.equip.weapon = wep0; if (mul0) G.hero.dmgMul = mul0; s.fun.hp = F.maxHp(); window.CFT_TEST = old;
  return { lines, res, at: sp };
};
