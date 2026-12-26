// The fight round (2026-12-24), run inside the game page by tools/live/game_test.py (--moves, and in the full run): the
// dodge (side jump, low roll, nothing touches you), every attack pattern (draws its shape, lands on you when you stand
// still, misses when you step out, jump or roll), turns between attackers, poise, the middle-mouse wheel, both hands while
// focusing, half XP, and mission givers you can walk to. Results in window.__movesOut, done flag window.__movesDone.
window.__movesOut = []; window.__movesDone = false;
(async () => {
  const out = window.__movesOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, A = G.aim, M = G.moves, L = D.MOVES.list;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, moves: true });
  delete window.CFT_TEST.campaign;
  const pp = W.player.pos, c = k => s.counters[k] || 0;
  const clear = () => { M.clearAll(); for (const m of F.monsters.slice()) F.removeMonster(m); };
  const mouse = (type, button) => (type === 'mouseup' ? window : U.canvas).dispatchEvent(new MouseEvent(type, { button, bubbles: true, cancelable: true }));
  const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  try {
    U.closeAll(); G.rt.busy = false; W.controls.enabled = true;
    ok(!!M && M.types.length >= 14, 'the attack module is attached, ' + (M ? M.types.length : 0) + ' types of attack');
    for (const id of G.activeMissions()) G.abandon(id);
    s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
    const home = G.homeSpot();
    // an open bit of street, so nothing charges into a wall
    const free = (x, z, r) => { for (let a = 0; a < 6.28; a += 0.4) for (let d = 1; d <= r; d += 1.5) if (!W.clearAt(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) return false; return true; };
    let sp = null; for (let i = 0; i < 1500 && !sp; i++) { const q = W.randomWalkSpot(home.x, home.z, 30, 400); if (q && free(q.x, q.z, i < 900 ? 11 : 6)) sp = q; }
    ok(!!sp, 'an open spot to fight on'); if (!sp) sp = home;
    const back = () => { W.teleport(sp.x, sp.z, 0); W.player.vel.x = W.player.vel.z = W.player.vy = 0; W.player.dodge = null; W.player.dodgeCd = 0; W.input.jump = false; if (s.fun) s.fun.hp = F.maxHp(); s.rpg.x = s.rpg.x; sim(4); };
    back();

    // ---------- the data
    const kinds = Object.keys(D.MONSTERS).concat(['spitter', 'tomato', 'gull', 'wifi']);
    const thin = kinds.filter(k => !(D.MOVES.kinds[k] || []).length || (k !== 'gull' && D.MOVES.kinds[k].length < 2));
    ok(!thin.length, 'every figment has several attacks' + (thin.length ? ': not ' + thin.join(', ') : ''));
    const bad = Object.entries(D.MOVES.kinds).flatMap(([k, l]) => l.filter(id => !L[id] || !M.types.includes(L[id].t)).map(id => k + '/' + id));
    ok(!bad.length, 'every attack exists' + (bad.length ? ': not ' + bad.join(', ') : ''));

    // ---------- the dodge
    const dodge = (side, low) => { back(); const x = pp.x, z = pp.z; W.cam.yaw = 0; const sj = c('sidejumps'), lr = c('lowrolls'); W.input.r = side > 0 ? 1 : 0; W.input.l = side < 0 ? 1 : 0; W.input.sprint = low; W.input.jump = true; sim(1); const g = W.dodging(), roll = g && g.roll; let top = 0; const hp = F.hp(); const hurt = F.hurt(20); const hp1 = F.hp(); for (let i = 0; i < 24; i++) { sim(1); top = Math.max(top, pp.y - W.standAt(pp.x, pp.z)); } W.input.r = W.input.l = 0; W.input.sprint = false; sim(4); return { g: !!g, roll, dx: pp.x - x, dz: pp.z - z, top, safe: hp1 === hp && !hurt, sj: c('sidejumps') - sj, lr: c('lowrolls') - lr }; };
    const a = dodge(1, false), b = dodge(-1, true);
    ok(a.g && !a.roll && a.dx > 3 && a.top > 0.6 && a.sj === 1, 'D + Space: a side jump to the right (' + a.dx.toFixed(1) + ' m, ' + a.top.toFixed(1) + ' m up)');
    ok(b.g && b.roll && b.dx < -3 && b.top < 0.4 && b.lr === 1, 'Shift + A + Space: a low roll to the left (' + b.dx.toFixed(1) + ' m, ' + b.top.toFixed(1) + ' m up)');
    ok(a.safe && b.safe, 'nothing hurts you in the middle of a dodge');

    // ---------- every attack: stand still = it reaches you; get out of the way = it doesn't
    const kindOf = id => Object.keys(D.MOVES.kinds).find(k => D.MOVES.kinds[k].includes(id) && (D.MONSTERS[k] || (D.CHAOS.SHOOTERS || []).some(q => q.id === k)));
    const hurt0 = F.hurt;
    const hidden = new Set(), still = [], unseen = [], unsafe = [], stuck = [], noKind = [];
    for (const id of Object.keys(L)) {
      const K = L[id], kind = kindOf(id) || 'slime'; if (!kindOf(id)) noKind.push(id);
      for (const run of ['still', 'away']) {
        clear(); back(); M.mercy = 0;
        const d = Math.min(K.d[1], Math.max(K.d[0], K.t === 'cone' || K.t === 'sweep' || K.t === 'rays' || K.t === 'spin' ? K.d[1] * 0.45 : 5)), m = F.spawnMonster(kind, sp.x, sp.z - d, { hp: 9999 });
        if (!m) { still.push(id + ' (no spawn)'); continue; }
        m.aggro = 999; m.mcd = 99; m.x = sp.x; m.z = sp.z - Math.max(d, 1.4); m.obj.position.set(m.x, m.obj.position.y, m.z); sim(1); m.stun = 0; m.wind = 0; m.recover = 0;
        const hp0 = F.hp(); let saw = 0, t = 0, low = hp0, why = '';
        F.hurt = (n, src) => { const r = hurt0(n, src); if (r) why += Math.round(r) + ' from ' + (src && src.kind || src || '?') + ' at ' + t + ', ' + Math.hypot(pp.x - m.x, pp.z - m.z).toFixed(1) + ' m; '; return r; };
        M.force(m, id);
        for (; t < 330; t++) {
          // the figment's plain close hit isn't what we test
          if (!m.mv) { m.mcd = 99; m.recover = 9; }
          if (M.teles.some(q => !q.mesh.visible || q.mesh.parent !== W.scene)) hidden.add(id);
          if (K.t === 'freeze') { if (run === 'still') pp.x += (t % 20 < 10 ? 1 : -1) * 0.2; }   // the other way round: fidget and you pay, a statue is safe
          else if (K.t === 'wall' && run === 'away') { const v = m.mv; if (v && v.wall) { const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); pp.x = v.x0 + fx * 6 - fz * v.off; pp.z = v.z0 + fz * 6 + fx * v.off; } }   // through the hole
          else if (run === 'still') { if (K.t !== 'leap' || t < 20) { pp.x = sp.x; pp.z = sp.z; } }
          else { // walk well clear of every shape, as a player would
            if (K.hang) { pp.x += D.WALK.walk / 30; if (M.waves.length) pp.y = W.standAt(pp.x, pp.z) + 1.3; sim(1); saw = 1; low = Math.min(low, F.hp()); if (!m.mv && !M.waves.length && t > 5) break; continue; }   // it hangs over you: keep running, jump its wave
            const q = M.teles.find(q => M.inside(q, pp.x, pp.z, 1.2));
            if (M.waves.length || K.t === 'stamp') { pp.x = sp.x + 30; pp.z = sp.z + 30; }
            else if (q || K.t === 'spin') { const an = Math.atan2(pp.z - m.z, pp.x - m.x) + 1.57; pp.x += Math.cos(an) * 12; pp.z += Math.sin(an) * 12; }   // aside, not down the lane
          }
          sim(1); saw = Math.max(saw, M.teles.length); low = Math.min(low, F.hp());
          if (!m.mv && !M.bombs.length && !M.waves.length && t > 5) break;
        }
        if (t >= 330) stuck.push(id);
        if (run === 'still') { if (!saw) unseen.push(id); if (low >= hp0 - 0.01) still.push(id); } else if (low < hp0 - 0.01) unsafe.push(id + ' (' + why + ')');
      }
      await sleep(0);
    }
    F.hurt = hurt0;
    ok(!noKind.length, 'every attack belongs to a figment' + (noKind.length ? ': not ' + noKind.join(', ') : ''));
    ok(!unseen.length, 'all ' + Object.keys(L).length + ' attacks draw their shape on the ground first' + (unseen.length ? ': not ' + unseen.join(', ') : ''));
    ok(!hidden.size, 'and the shapes are really drawn' + (hidden.size ? ': not ' + [...hidden].join(', ') : ''));
    ok(!still.length, 'standing still, every attack hits you' + (still.length ? ': not ' + still.join(', ') : ''));
    ok(!unsafe.length, 'out of the shape, none of them do' + (unsafe.length ? ': except ' + unsafe.join(', ') : ''));
    ok(!stuck.length, 'every attack ends' + (stuck.length ? ': not ' + stuck.join(', ') : ''));

    // ---------- the colours: jump the blue, roll under the violet; a miss counts
    clear(); back(); { const m = F.spawnMonster('brute', sp.x, sp.z - 3, { hp: 9999 }); m.mcd = 99; m.recover = 9; const t0 = c('teledodges'), hp = F.hp();
      M.mercy = 0; W.player.pos.y += 1.2; const r1 = M.test.land(m, true, { hue: 'jump', mul: 1 }); back(); W.dodge(1, 0, 1, true); W.player.dodge.t = 0.42; const r2 = M.test.land(m, true, { hue: 'roll', mul: 1 });
      ok(r1 === 'dodge' && r2 === 'dodge' && F.hp() === hp && c('teledodges') >= t0 + 1, 'a jump clears a blue wave, a roll goes under a violet swing'); }
    { back(); M.mercy = 0; const m = F.monsters[0], hp = F.hp(), r = M.test.land(m, true, { hue: 'hit', mul: 1 }); ok((r === 'hit') && F.hp() < hp, 'and a red one hurts if you are in it (' + r + ')'); }

    // ---------- turns: a crowd attacks a few at a time
    clear(); back(); for (let i = 0; i < 7; i++) { const m = F.spawnMonster(['slime', 'sock', 'rat', 'raccoon'][i % 4], sp.x + Math.cos(i * 0.9) * 6, sp.z + Math.sin(i * 0.9) * 6, { hp: 9999 }); m.aggro = 999; m.mcd = 0; }
    { let most = 0, seen = new Set(); for (let i = 0; i < 500; i++) { sim(1); s.fun.hp = F.maxHp(); most = Math.max(most, F.monsters.filter(m => m.mv || m.wind > 0).length); for (const m of F.monsters) if (m.mv) seen.add(m.mv.id); }
      ok(most >= 1 && most <= D.MOVES.tokens[0] + 1, 'seven figments: at most ' + most + ' attack at once'); ok(seen.size >= 4, 'and they mix it up: ' + [...seen].join(', ')); }

    // ---------- they keep apart: seven on top of each other fan out, and only a few come right up to you
    clear(); back(); for (let i = 0; i < 7; i++) { const m = F.spawnMonster(['pothole', 'jelly', 'meter', 'slime', 'sock', 'cone', 'rat'][i], sp.x + 5 + i * 0.1, sp.z + 4, { hp: 9999 }); m.aggro = 999; m.mcd = 99; }
    { let near = 0, over = 0, n = 0; for (let i = 0; i < 360; i++) { pp.x = sp.x; pp.z = sp.z; sim(1); s.fun.hp = F.maxHp(); if (i < 150) continue; n++; near = Math.max(near, F.monsters.filter(m => Math.hypot(m.x - pp.x, m.z - pp.z) < m.r + 2.2).length); for (const a of F.monsters) for (const b of F.monsters) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) < (a.r + b.r) * 0.8) over++; }
      ok(over / n < 0.6, 'seven figments don\'t stand inside each other (' + (over / n).toFixed(2) + ' overlaps a frame)'); ok(near <= D.MOVES.close[0] + 2, 'at most ' + near + ' of them come right up to you'); }

    // ---------- poise
    clear(); back(); { const f = { x: 0, z: -1 }, m = F.spawnMonster('brute', sp.x, sp.z - 4, { hp: 9999 }), r = F.spawnMonster('rat', sp.x + 4, sp.z - 2, { hp: 9999 }); sim(1); M.force(m, 'fistlane'); M.force(r, 'pounce'); F.hitMonster(m, { dmg: 1, knock: 3, word: 'BONK' }, f); F.hitMonster(r, { dmg: 1, knock: 3, word: 'BONK' }, f); sim(1);
      ok(!!m.mv && !r.mv, 'a bonk stops a small figment\'s attack, a big one carries on'); }
    clear();

    // ---------- a fight needs you (2026-12-25): champions finish their wind-up, flinch once, and come to your doorstep once bonked
    back(); { const f = { x: 0, z: -1 }, hit = (m, o) => F.hitMonster(m, Object.assign({ dmg: 0.01, knock: 3, word: 'BONK' }, o), f), wind = m => { m.stun = m.recover = m.wind = 0; m.mv = null; F.windUp(m); sim(1); };
      const ch = F.spawnMonster('rat', sp.x + 1, sp.z - 2, { hp: 9999, champ: true }), or = F.spawnMonster('rat', sp.x - 1, sp.z - 2, { hp: 9999 }); for (const m of [ch, or]) { m.mcd = 99; wind(m); hit(m); } sim(1);
      ok(ch.wind > 0 && !(or.wind > 0), 'a light bonk stops an ordinary wind-up, not a champion\'s');
      wind(ch); hit(ch, { type: 'volt', stun: 1.6 }); sim(1); const a = ch.wind > 0; wind(ch); hit(ch, { word: 'COUNTER!', stun: 1 }); sim(1); ok(!a && !(ch.wind > 0), 'lightning and a counter still do');
      ch.wind = 0; ch.stun = 0; ch.gritT = 0; hit(ch); const s1 = ch.stun; ch.stun = 0; hit(ch); ok(s1 > 0 && ch.stun === 0 && ch.gritT > G.rt.t, 'and between attacks it flinches once, not at every bonk'); }
    clear(); { const h = G.homeSpot(); W.teleport(h.x, h.z, 0); sim(4); let q = null; for (let i = 0; i < 300 && !q; i++) { const c0 = W.randomWalkSpot(h.x, h.z, 2, 9); if (c0) q = c0; } if (q) W.teleport(q.x, q.z, 0); sim(4);
      const near = m => { let t = 0; for (; t < 240; t++) { sim(1); s.fun.hp = F.maxHp(); if (m.mv || m.wind > 0) break; } return t; };
      const m = F.spawnMonster('rat', pp.x + 2, pp.z + 1, { hp: 9999 }); m.mcd = 0; const calm = near(m); F.hitMonster(m, { dmg: 0.01, knock: 1, word: 'BONK' }, { x: 1, z: 0 }); m.stun = 0; const mad = near(m);
      const T0 = D.TUNE.monsters.besideSecs * 30 - 2;   // (two frames of rounding)
      ok(calm >= T0 && calm < 240 && mad < T0, 'at home nothing starts on you until you stay right beside it (' + (calm / 30).toFixed(1) + ' s), and what you bonk fights back (after ' + (mad / 30).toFixed(1) + ' s)'); }
    clear(); back();
    if (window.__fightcost) { const r = await window.__fightcost({ runs: 12, at: sp, packs: [['champs', 3, true, 'mash', 60], ['champs', 3, true, 'smart', 25], ['ordinary', 1, false, 'mash', 40]] }); r.lines.forEach(info);
      ok(r.res['champs mash'].lost > 18 && r.res['champs mash'].lost < 70, 'mashing through a champion pack costs a good part of your health (' + r.res['champs mash'].lost.toFixed(0) + '%)');
      ok(r.res['champs smart'].lost < 12, 'dodging well costs almost none (' + r.res['champs smart'].lost.toFixed(0) + '%)'); ok(r.res['ordinary mash'].lost < 30, 'an ordinary pack stays easy (' + r.res['ordinary mash'].lost.toFixed(0) + '%)'); }
    clear();

    // ---------- the wheel and both hands
    back(); s.owned.w_straw = true; s.owned.w_balloon = true; s.camp.ammo = 50; s.camp.elem = 9; A.test.st(); A.pickGun('w_straw', true); A.select('ice');
    const el = document.querySelector('.cft-wheel');
    mouse('mousedown', 1); ok(A.wheeling() && !el.hidden && el.querySelectorAll('.cft-wh-arrow').length === 2, 'holding the middle button opens the wheel with two arrows');
    const items = A.wheelTest.items();
    ok(items.filter(i => i.side === 'L').length >= 8 && items.filter(i => i.side === 'R' && i.kind === 'gun').length >= 2 && items.every(i => i.side === (i.x < 0 ? 'L' : 'R')), 'elements and tools on the left (' + items.filter(i => i.side === 'L').length + '), weapons on the right (' + items.filter(i => i.side === 'R').length + ')');
    const near = items.every(i => items.every(j => i === j || Math.hypot(i.x - j.x, i.y - j.y) > 40)); ok(near, 'nothing on the wheel overlaps');
    const yaw = W.cam.yaw, bal = items.find(i => i.id === 'w_balloon'), wp = c('wheelpicks'); W.lookHook(bal.x, bal.y); ok(W.cam.yaw === yaw && A.wheelTest.on() === bal, 'dragging moves the wheel, not the camera');
    mouse('mouseup', 1); ok(!A.wheeling() && el.hidden && A.gun() === 'w_balloon' && A.off() === 'ice' && c('wheelpicks') === wp + 1, 'letting go takes the weapon and leaves the element alone');
    key('keydown', 'KeyR'); const web = A.wheelTest.items().find(i => i.id === 'web'); W.lookHook(web.x, web.y); key('keyup', 'KeyR'); ok(A.off() === 'web' && A.gun() === 'w_balloon', 'R does the same: the web on the left, the balloons stay');
    mouse('mousedown', 1); mouse('mouseup', 1); ok(A.off() === 'web', 'letting go in the middle changes nothing');
    A.select('ice'); sim(20); mouse('mousedown', 2); sim(3); const am = s.camp.ammo, es = s.camp.elem, sh = c('shots');
    window.CFT_TEST.ammo = true; mouse('mousedown', 0); sim(2); mouse('mouseup', 0); mouse('mousedown', 1); sim(2); mouse('mouseup', 1);
    ok(A.on() && c('shots') > sh && s.camp.elem === es - 1 && !A.wheeling(), 'focusing: left fires the shooter (' + (c('shots') - sh) + '), middle uses the element (' + es + ' -> ' + s.camp.elem + '), no wheel'); void am;
    mouse('mouseup', 2); ok(!A.on(), 'and letting go of the right button ends it');

    // ---------- XP, givers
    ok(Math.abs(G.xpMul() / (G.xpMul() / D.TUNE.player.xpGain) - 0.5) < 1e-9, 'XP comes in at half speed'); info('xpMul ' + G.xpMul().toFixed(3));
    sim(120);
    const blocked = []; const h0 = G.homeSpot(); if (!W.clearAt(h0.x, h0.z, 0.3)) blocked.push('home');
    for (const id of G.openMissions()) { const m = G.getM(id), q = G.spotOf(m.giver, m.at); if (!q) continue; const p = G.xz(q); if (W.buildingsNear(p.x, p.z, 1).length && !W.clearAt(p.x, p.z, 0.2)) blocked.push(id); }
    for (const [k, act] of G.rt.actors) if (!W.clearAt(act.obj.position.x, act.obj.position.z, 0.15)) blocked.push('actor ' + k);
    ok(!blocked.length, 'every mission person stands where you can reach them' + (blocked.length ? ': not ' + blocked.join(', ') : ''));
    { const bs = W.buildingsNear(h0.x, h0.z, 200).filter(q => q.area > 80), q = bs.map(q => { let x = 0, z = 0, n = q.p.length / 2; for (let i = 0; i < n; i++) { x += q.p[2 * i] / n; z += q.p[2 * i + 1] / n; } return { x, z }; }).find(q => !W.clearAt(q.x, q.z, 0.4));
      if (q) { const t = G.freeSpot(Object.assign({}, G.ll ? G.ll(q.x, q.z) : W.ll(q.x, q.z))), r = G.xz(t); ok(W.clearAt(r.x, r.z, 0.3), 'a target inside a building moves out to the street'); } else info('no building to test freeSpot with'); }
    // ---------- 2026-12-25: what points at a person points at where they stand; Home is the door; the first coins are a trail
    W.teleport(h0.x, h0.z); sim(100);
    { const off = [...G.rt.actors.values()].filter(q => { const s0 = G.rt.spots.get(q.key); return s0 && Math.hypot(s0.x - q.x, s0.z - q.z) > 0.01; });
      ok(G.rt.actors.size > 0 && !off.length, 'the arrow, ring and maps point at the person, not at a planned spot (' + G.rt.actors.size + ' people' + (off.length ? ', wrong: ' + off.map(q => q.key).join(', ') : '') + ')'); }
    { const st = G.xz(G.spotOf('max', 'home')), q = W.standSpot(st.x, st.z, 1), dr = G.homeDoor(), d = Math.min(Math.hypot(q.x - dr.x, q.z - dr.z), Math.hypot(q.x - dr.wx, q.z - dr.wz));
      ok(q.onStreet && !W.onStreet(q.x, q.z) && W.clearAt(q.x, q.z, 0.5) && d < 13, 'Max stands on the pavement by your door (' + d.toFixed(1) + ' m)');
      const tr = G.coinTrail(q, 5), gaps = tr.map((c, i) => { const a = i ? tr[i - 1] : q; return Math.hypot(c.x - a.x, c.z - a.z); });
      const seen = tr.every((c, i) => { const a = i ? tr[i - 1] : q; for (let k = 1; k < 20; k++) if (!W.clearAt(a.x + (c.x - a.x) * k / 20, a.z + (c.z - a.z) * k / 20, 0.2)) return false; return true; });
      ok(tr.length === 5 && gaps[0] <= 15 && gaps.every(g => g < 20) && seen, 'the first coins start close and each is in sight of the one before (' + gaps.map(g => g.toFixed(0)).join(', ') + ' m)'); }
    { const p0 = { x: pp.x, z: pp.z }; let road = 0, n = 0; for (let x = -9; x <= 9; x += 1.5) for (let z = -9; z <= 9; z += 1.5) { pp.x = h0.x + x; pp.z = h0.z + z; if (!W.onStreet(pp.x, pp.z)) continue; n++; if (/Home/.test((G.peek() || {}).t || '')) road++; }
      pp.x = p0.x; pp.z = p0.z; const dr = G.homeDoor(); ok(n > 10 && (!road || W.onStreet(dr.x, dr.z)), 'E never opens Home from the road (' + road + ' of ' + n + ' spots)'); }
    { const st = G.xz(G.spotOf('max', 'home')), q = W.standSpot(st.x, st.z, 1), tr = G.coinTrail(q, 5), bad = tr.filter(c => !W.clearAt(c.x, c.z, 2));
      ok(tr.length && bad.length < 2, 'the first coins keep away from the walls (' + tr.filter(c => W.clearAt(c.x, c.z, 3)).length + ' of ' + tr.length + ' have 3 m, ' + bad.length + ' under 2 m)'); }
    { const p0 = { x: pp.x, z: pp.z }; let n = 0, road = 0, shop = null;   // shops answer at their front, never from the road in front of it
      for (const pl of G.allPlaces()) { const f = G.frontOf(pl); if (!f.wall || W.onStreet(f.x, f.z) || !D.KINDS[pl.kind].sells.length) continue; pp.x = f.x; pp.z = f.z; W.player.face = Math.atan2(f.wall.nx, f.wall.nz); const it = G.peek(); if (!shop && it && it.t.includes(pl.name)) shop = f;
        for (let d = 2; d < 14; d += 1) { pp.x = f.x + f.wall.nx * d; pp.z = f.z + f.wall.nz * d; if (!W.onStreet(pp.x, pp.z)) continue; n++; if ((G.peek() || { t: '' }).t.includes(pl.name)) road++; } }
      ok(shop && n > 5 && !road, 'shops open at their front, never from the road (' + road + ' of ' + n + ' spots)');
      if (shop) { // mashing E through a talk never opens the shop behind it
        W.teleport(shop.x, shop.z); W.player.face = Math.atan2(shop.wall.nx, shop.wall.nz); let hits = 0; const real = G.interact; G.interact = () => { hits++; };
        const press = async (down, up) => { const o = { code: 'KeyE', key: 'e', bubbles: true, cancelable: true }; document.body.dispatchEvent(new KeyboardEvent('keydown', o)); await sleep(down); document.body.dispatchEvent(new KeyboardEvent('keyup', o)); await sleep(up); };
        U.closeAll(); U.dialog({ name: 'Max', lines: ['One.', 'Two.'] }); await sleep(60); for (let i = 0; i < 16; i++) await press(50, 90); const mashed = hits; await sleep(D.TUNE.start.keyGuard * 1000 + 150); await press(50, 50); G.interact = real;
        ok(!U.isOpen() && !mashed && hits === 1, 'mashing E through a talk opens nothing behind it (' + mashed + '), a calm press after it works (' + (hits - mashed) + ')'); }
      W.teleport(p0.x, p0.z); }
    clear();
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.CFT_TEST.moves = false;
  window.__movesDone = true;
})();
