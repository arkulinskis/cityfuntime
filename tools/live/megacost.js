// What does a MEGA fight cost? (2026-12-25, toxic round 4: "the MEGA knows one move".) Bots with bare hands at level 3 fight each
// kind without drawing anything: dodge (gets out of every shape), half (out of about every other one), mash (never dodges,
// punches all the time). All of them run to the heart when it is open and punch about four times a second.
//   run it in the game page, then await window.__megacost(o)   o: {runs, kinds, bots, lvl}   -> {lines, res}
// camptest.js uses it; by itself: game_test.py --megacost.
window.__megacost = async (o) => {
  o = o || {};
  const G = window.__cft, W = G.W, F = G.fun, M = G.moves, K = G.camp, s = G.save, D = G.D, pp = W.player.pos, inp = W.input, old = window.CFT_TEST, R = o.rnd || Math.random;
  window.CFT_TEST = Object.assign({}, old, { norender: true, calm: true, noLuck: true, outposts: false, moves: true });
  G.ui.closeAll(); G.rt.busy = false; W.controls.enabled = true; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
  const eq0 = s.rpg.eq, wep0 = s.equip.weapon, xp = s.xp, mul0 = G.hero && G.hero.dmgMul, die = F.hurt, res = {}, lines = []; if (mul0) G.hero.dmgMul = () => 1;
  const mc = new MessageChannel(), tick = () => new Promise(q => { mc.port1.onmessage = q; mc.port2.postMessage(0); });   // (a timer would stand still while play.mjs has the clock)
  let sp = o.at || null;
  for (let i = 0; i < 3000 && !sp; i++) { const q = W.randomWalkSpot(0, 0, 60, 420, (x, z, sg) => sg.car && sg.w >= 10); if (q && W.roofAt(q.x, q.z) == null && W.roofAt(q.x - Math.sin(q.yaw) * 30, q.z - Math.cos(q.yaw) * 30) == null) sp = q; }
  sp = sp || W.nearestWalk(0, 0, 200);
  const clear = () => { M.clearAll(); for (const m of F.monsters.slice()) F.removeMonster(m); for (const m of K.megas.slice()) K.test.removeMega(m); for (const f of K.fires.slice()) K.test.douse(f, 1e9); };
  const go = (x, z, run) => { W.cam.yaw = Math.atan2(-(x - pp.x), -(z - pp.z)); inp.f = 1; inp.sprint = !!run; };
  async function fight(def, bot) {
    clear(); inp.f = 0; s.rpg.eq = {}; delete s.equip.weapon; s.xp = G.xpAt(o.lvl || 3); G.rt.slowmo = G.rt.hitstop = 0; W.teleport(sp.x, sp.z, sp.yaw); W.player.dodge = null; W.player.vel.x = W.player.vel.z = W.player.vy = 0; M.mercy = 0; F.combo = 0; F.counter = 0;
    G.stepSim(3); s.fun.hp = F.maxHp();
    let dmg = 0, hits = 0, t = 0, low = 1, body = 0, down = false; const seen = new Map(), moves = {}, m = K.spawnMega(sp.x - Math.sin(sp.yaw) * 26, sp.z - Math.cos(sp.yaw) * 26, def);
    F.hurt = function (n, src) { const h0 = F.hp(); if (!W.iframe() && n * 100 / (100 + F.armor()) >= h0) { dmg += h0; hits++; down = true; return h0; } const r = die.call(F, n, src); if (h0 - F.hp() > 0) { dmg += h0 - F.hp(); hits++; } return r; };
    const will = id => { if (!seen.has(id)) seen.set(id, bot === 'dodge' || (bot === 'half' && R() < 0.5)); return seen.get(id); };
    let last = null, open = 0, shut = 0;
    for (; t < 30 * 240 && !m.dead && !down; t++) {
      inp.f = 0; inp.sprint = false; inp.jump = false;
      const name = m.mv ? m.mv.id : m.state; if (name !== last && !/walk|dizzy|dying/.test(name)) moves[name] = (moves[name] || 0) + 1; last = name;
      if (m.expose > 0) open++; else shut++;
      let busy = false; const d = Math.hypot(m.x - pp.x, m.z - pp.z), jump = () => { if (W.player.grounded) inp.jump = true; busy = true; };
      if (m.state === 'stomp' && will('stomp' + m.n) && m.at < 0.2) jump();
      for (const w of M.waves) if (will(w) && !w.hit && d - w.r > 0 && d - w.r < w.v * 0.2) jump();
      if (m.wave && will(m.wave) && d - m.wave.r > 0 && d - m.wave.r < 16 * 0.2) jump();
      if (m.state === 'throw' && m.rock && will(m.rock) && Math.hypot(pp.x - m.rock.x1, pp.z - m.rock.z1) < 6) { go(pp.x * 2 - m.rock.x1 + 0.1, pp.z * 2 - m.rock.z1, true); busy = true; }
      const v = m.mv;
      if (v && !busy && will(v)) {
        if (v.K.t === 'freeze') busy = v.phase === 'act' || v.t > v.T - 0.35;   // stand like a statue
        else if (v.K.t === 'wall') { const f = { x: -Math.sin(v.yaw), z: -Math.cos(v.yaw) }, x0 = v.x0, z0 = v.z0, a = (pp.x - x0) * f.x + (pp.z - z0) * f.z, u = (pp.x - x0) * -f.z + (pp.z - z0) * f.x; if (Math.abs(u - v.off) > 0.5 && a > (v.a || 0) - 1) { go(pp.x - f.z * (v.off - u), pp.z + f.x * (v.off - u), Math.abs(u - v.off) > 3); } busy = true; }
        else if (v.phase === 'act' || v.t > 0.35) for (const q of v.q) if (M.inside(q, pp.x, pp.z, 1)) {
          let dx = pp.x - q.x, dz = pp.z - q.z; const f = { x: -Math.sin(q.yaw), z: -Math.cos(q.yaw) };
          if (q.shape === 'lane' || q.shape === 'cone') { const u = dx * -f.z + dz * f.x, g = u < 0 ? -1 : 1; dx = -f.z * g; dz = f.x * g; } else { const l = Math.hypot(dx, dz) || 1; if (l < 0.5) { dx = 1; dz = 0; } }
          go(pp.x + dx, pp.z + dz, true); busy = true; break;
        }
      }
      for (const b of M.bombs) if (!busy && will(b) && M.inside(b.q, pp.x, pp.z, 0.8)) { go(pp.x * 2 - b.x1 + 0.1, pp.z * 2 - b.z1, true); busy = true; }
      if (!busy) {
        if (m.expose > 0) { const h = Math.hypot(m.hx - pp.x, m.hz - pp.z); if (h > 2) go(m.hx, m.hz, h > 6); else W.player.face = Math.atan2(-(m.hx - pp.x), -(m.hz - pp.z)); if (h < 4 && t % 8 === 0) { W.player.face = Math.atan2(-(m.hx - pp.x), -(m.hz - pp.z)); F.attack(); } }
        else if (bot === 'mash') { if (d > m.r + 2) go(m.x, m.z, false); if (t % 5 === 0) { F.attack(); body++; } }
        else if (d > 24) go(m.x, m.z, false); else if (d < 11) go(pp.x * 2 - m.x, pp.z * 2 - m.z, false);
      }
      G.stepSim(1); low = Math.min(low, F.hp() / F.maxHp());
      if (t % 300 === 0) await tick();
    }
    F.hurt = die; const won = m.dead && !down; inp.f = 0; inp.jump = false; inp.sprint = false;
    const out = { won, secs: t / 30, lost: dmg / F.maxHp() * 100, end: down ? 0 : F.hp() / F.maxHp() * 100, low: low * 100, hits, moves, open: open / 30, shut: shut / 30, hp: m.hp / m.mhp };
    clear(); return out;
  }
  for (const def of D.CAMPAIGN.MEGA.filter(q => !o.kinds || o.kinds.includes(q.id))) for (const bot of o.bots || ['dodge', 'half', 'mash']) {
    const L = []; for (let r = 0; r < (o.runs || 3); r++) L.push(await fight(def, bot));
    const avg = k => L.reduce((a, q) => a + q[k], 0) / L.length, mv = {}; for (const q of L) for (const k in q.moves) mv[k] = (mv[k] || 0) + q.moves[k];
    res[def.id + ' ' + bot] = { won: L.filter(q => q.won).length, runs: L.length, secs: avg('secs'), lost: avg('lost'), end: avg('end'), moves: mv, open: avg('open'), shut: avg('shut') };
    lines.push(def.n + ', ' + bot + ': won ' + L.filter(q => q.won).length + ' of ' + L.length + ', ' + avg('secs').toFixed(0) + ' s (heart open ' + avg('open').toFixed(0) + ' s), ' + avg('lost').toFixed(0) + '% of health lost in ' + avg('hits').toFixed(1) + ' hits, ' + avg('end').toFixed(0) + '% left, moves ' + Object.keys(mv).map(k => k + ' ' + mv[k]).join(', '));
  }
  F.hurt = die; clear(); s.xp = xp; s.rpg.eq = eq0; s.equip.weapon = wep0; if (mul0) G.hero.dmgMul = mul0; s.fun.hp = F.maxHp(); window.CFT_TEST = old;
  return { lines, res, at: sp };
};
