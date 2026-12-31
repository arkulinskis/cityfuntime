// The people on the street (2026-12-30), run inside the game page by tools/live/game_test.py (--folk). A robot strolls along the pavement
// for four minutes of game time: what does it hear, and does anybody (or any car, moving or parked) stand in a house?
// The clock of the page follows the game's while it walks: the director (cft-ui.js) counts real seconds.
window.__folkOut = []; window.__folkDone = false;
(async () => {
  const out = window.__folkOut, T0 = Date.now(), ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const sleep = ms => new Promise(r => setTimeout(r, ms)), G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, p = W.player.pos, pn = performance.now.bind(performance);
  window.CFT_TEST = { norender: true, noLuck: true, outposts: false, mute: false }; for (const id of ['c1-couch', 'c1-sleep', 'c4-jay', 'c5-gym']) s.m[id] = { s: 'done', done: 1 };
  s.clock = 12; s.settings.sound = true; s.settings.street = true; U.closeAll(); G.debugGod = true;
  const in3 = (o, b, sure) => { const y = o.rotation.y, ux = -Math.sin(y), uz = -Math.cos(y); for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = o.position.x + ux * b.hl * i - uz * b.hw * j, z = o.position.z + uz * b.hl * i + ux * b.hw * j; if (W.heightAt(x, z) && (!sure || sure(x, z))) return 1; } return 0; };   // sure: the real wall, not only the grid
  const kind = Object.keys(D.MONSTERS).find(k => !D.MONSTERS[k].fly && !D.MONSTERS[k].ranged && !D.MONSTERS[k].boss && !D.MONSTERS[k].night && !(D.MONSTERS[k].lvl > 1)), foeAt = (x, z) => F.spawnMonster(kind, x, z);
  const inH = (x, z) => { if (!W.heightAt(x, z)) return false; const e = { x, z }; W.collide(e, 0.02); return Math.hypot(e.x - x, e.z - z) > 0.15; };   // really inside, not only on a cell of the 1.5 m grid
  const say = W.say; let C = null; W.say = function (o, t) { const up = [...o.children], r = say.apply(this, arguments); if (C && W.life.peds.some(q => q.obj === o)) { C.tried++; if (o.children.some(q => !up.includes(q))) { C.n++; if (U.words.level()) C.fl++; C.t[t] = (C.t[t] || 0) + 1; } } return r; };
  async function stroll(secs, foe) {
    C = { lvl: 0, fl: 0, tried: 0, n: 0, t: {}, near: 0, f: 0, ped: 0, pedIn: 0, car: 0, carIn: 0, jump: 0 }; const a = W.agentOn(p.x, p.z, false); a.off = a.sg.w / 2 + 1; const b0 = pn(), was = new Map(), end = pn() + 50000; let sim = 0; performance.now = () => b0 + sim * 1000;
    try {
      while (sim < secs && pn() < end) {
        for (let k = 0; k < 6; k++) { W.agentAdvance(a, 1.8 / 30, false); const q = W.agentPoint(a); if (!W.heightAt(q.x, q.z)) { p.x = q.x; p.z = q.z; } if (U.isOpen()) U.closeAll(); G.stepSim(1); sim += 1 / 30; }
        for (const m of F.monsters.slice()) if (m !== foe && !m.guard) F.shoo(m); if (foe) { if (!F.monsters.includes(foe)) foe = foeAt(p.x + 5, p.z); foe.x = p.x + 4; foe.z = p.z + 2; foe.stun = 1; foe.mad = G.rt.t + 5; }
        C.f++; if (U.words.level()) C.lvl++; for (const q of W.life.peds) { const o = q.obj.position; if (Math.hypot(o.x - p.x, o.z - p.z) < 17) C.near++; C.ped++; const h = W.heightAt(o.x, o.z); if (h && o.y < h - 1 && inH(o.x, o.z)) C.pedIn++; const e = was.get(q); if (e && Math.hypot(o.x - e[0], o.z - e[1]) > 3.2 && !(Math.hypot(e[0] - p.x, e[1] - p.z) > 45 && Math.hypot(o.x - p.x, o.z - p.z) > 20)) C.jump++;   /* somebody far away who walks in again round the corner (recyclePed) is no jump */  was.set(q, [o.x, o.z]); }
        for (const q of W.life.cars) { C.car++; C.carIn += in3(q.obj, q.box, inH); } if (C.f % 6 === 0) await sleep(0);
      }
    } finally { performance.now = pn; } C.secs = Math.round(sim); C.kinds = Object.keys(C.t).length; const c = C; C = null; return c;
  }
  try {
    await sleep(1500); const a = await stroll(200), pm = n => n * 60 / a.secs;
    out.push('INFO calm: ' + a.secs + ' s, ' + a.n + ' lines heard of ' + a.tried + ', ' + a.kinds + ' different, ' + (a.near / a.f).toFixed(1) + ' people near; in a house: people ' + a.pedIn + '/' + a.ped + ', cars ' + a.carIn + '/' + a.car);
    ok(a.kinds >= a.secs / 13, 'a walk through town is full of voices: ' + a.kinds + ' different lines in ' + a.secs + ' s'); out.push('INFO more than once: ' + (Object.entries(a.t).filter(e => e[1] > 1).sort((x, y) => y[1] - x[1]).map(e => e[1] + 'x ' + e[0]).join(' | ') || 'nothing')); ok(a.kinds >= a.n * 0.8, 'and hardly anything twice'); ok(a.n > a.tried * 0.7, 'what they want to say is what you hear (' + a.n + ' of ' + a.tried + ')'); ok(a.near / a.f > 1.5, 'there are people near you');
    ok(a.pedIn < a.ped * 0.003, 'nobody walks through a house (' + (a.pedIn / a.ped * 100).toFixed(2) + ' % of the time)'); ok(a.carIn < a.car * 0.006, 'no car drives through one (' + (a.carIn / a.car * 100).toFixed(2) + ' %)'); ok(a.jump < 5, 'nobody jumps from corner to corner (' + a.jump + ')');
    ok(G.voices.stats.missed <= 1, 'every line has its voice (missing: ' + G.voices.stats.missed + ')');
    const f = await stroll(240, foeAt(p.x + 4, p.z)); out.push('INFO with a figment after you: ' + f.n + ' lines in ' + f.secs + ' s'); ok(f.fl >= 4, 'also in the middle of a fight somebody speaks now and then (' + f.fl + ' lines in ' + Math.round(f.lvl * 0.2) + ' s of it)');
    const seen = new Set(); let bad = 0; for (let x = -260; x <= 260; x += 2) for (let z = -260; z <= 260; z += 2) { const q = W.carAt(p.x + x, p.z + z, 0); if (q && !seen.has(q)) { seen.add(q); bad += in3({ position: { x: q.x, z: q.z }, rotation: { y: q.yaw } }, { hl: 2, hw: 0.85 }); } } ok(seen.size > 50 && !bad, 'no parked car stands in a house (' + bad + ' of ' + seen.size + ')');
    // a fan runs up to you: round the corner of a house, not through it
    let inWall = 0, runs = 0; for (let i = 0; i < 6; i++) { const q = W.life.peds.filter(e => !e.ctl && e.obj.parent && Math.hypot(e.obj.position.x - p.x, e.obj.position.z - p.z) < 60)[i]; if (!q) break; q.ctl = true; for (let k = 0; k < 90; k++) { const o = q.obj.position, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 2) break; o.x += dx / d * 0.23; o.z += dz / d * 0.23; G.stepSim(1); if (inH(o.x, o.z)) inWall++; } q.ctl = false; runs++; } ok(runs && inWall < 4, 'somebody running straight at you slides along the walls (' + inWall + ' frames inside, ' + runs + ' runs)');
  } catch (e) { ok(false, 'ERROR ' + (e.stack || e)); }
  W.say = say; G.debugGod = false; window.__folkDone = true;
})();
