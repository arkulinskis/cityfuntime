// Destruction (2026-12-24, cft-wreck.js), run inside the game page by tools/live/game_test.py --wreck: all six ways a building
// goes, cracks from bonks, a car and a stomp, a tower taking its neighbour along, the chain, umbrellas, kicking a piece, a
// piece that bounces you, a MEGA walking through a house, coming back slightly wrong. window.__wreckOut / __wreckDone.
window.__wreckOut = []; window.__wreckDone = false;
(async () => {
  const out = window.__wreckOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, X = G.wreck, T = D.TUNE.wreck, TH = D.TUNE.house;
  const sim = n => G.stepSim(n), pp = W.player.pos, cnt = k => s.counters[k] || 0;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  const ready = async () => { U.closeAll(); for (let i = 0; i < 40; i++) { await sleep(60); const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg'); if (c) { c.querySelector('[data-k]').click(); continue; } if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; } if (!document.querySelector('.cft-ov')) break; } G.rt.busy = false; W.controls.enabled = true; };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const reset = () => { X.test.queue.length = 0; for (const r of X.downs.slice()) X.standUp(r, true); };
  const inside = b => { for (let x = b.x0 + 0.5; x < b.x1; x += 1) for (let z = b.z0 + 0.5; z < b.z1; z += 1) if (W.buildingAt(x, z) === b) return { x, z }; return null; };
  const high = b => { let best = inside(b); for (let x = b.x0 + 0.5; x < b.x1; x += 1) for (let z = b.z0 + 0.5; z < b.z1; z += 1) if (W.buildingAt(x, z) === b && W.heightAt(x, z) > W.heightAt(best.x, best.z)) best = { x, z }; return best; };
  const good = r => r.chunks.every(c => { const p = c.m.position; return isFinite(p.x + p.y + p.z) && p.y > W.groundAt(p.x, p.z) - 3 && Math.hypot(p.x - r.b.cx, p.z - r.b.cz) < 90; });
  try {
    const TH2 = G.D.TUNE.wreck; ok(!!X && !!G.house, 'the destruction module is attached (G.wreck)'); await ready(); clear(); s.clock = 12;
    const all = W.standingNear(pp.x, pp.z, 220).filter(b => b.m <= 0.5 && inside(b)); info(all.length + ' buildings around');
    for (const st of Object.keys(D.WRECK.START)) {
      const b = all.find(q => !q.gone && (st === 'domino' ? q.h > 13 : q.h > 4.5 && q.h < 14)) || all.find(q => !q.gone); if (!b) { info('no building for ' + st); continue; }
      const pt = high(b), h0 = W.heightAt(pt.x, pt.z), r = X.start(b, { style: st, from: { x: b.cx + 5, z: b.cz }, why: 'you' });
      ok(r && b.gone && r.mesh.geometry.groups.length >= 2 && r.mesh.material[0] === W.MAT.wallsLoose, st + ': ' + (r ? r.chunks.length : 0) + ' pieces wearing the building\'s own walls');
      if (!r) continue;
      sim(30 * 6); ok(r.phase === 'go' && good(r), st + ': it broke and every piece is somewhere sensible');
      r.t = TH.rebuild - 14; sim(30 * 14 + 10); ok(!b.gone && !X.downs.includes(r) && h0 > 0 && W.heightAt(pt.x, pt.z) > 0, st + ': the building is back (' + h0.toFixed(1) + ' m)');
      reset();
    }
    // the street clears up: the pieces are small and sink away, then come back up with their house (toxic round 3)
    { const b = all.find(q => !q.gone && q.h > 4.5 && q.h < 12), r = X.start(b, { style: 'jack', why: 'you' }); W.teleport(b.cx + 45, b.cz); sim(30 * 6); const big = Math.max(...r.chunks.filter(c => c.state === 'rest').map(c => c.r * c.size)), lay = r.chunks.filter(c => c.state === 'rest').length; for (const c of r.chunks) c.back = 40; sim(30 * 9);
      const left = r.chunks.filter(c => c.state === 'rest' || c.state === 'fly').length; ok(big < 2.2 && lay > 0 && left === 0, 'pieces are at most ' + (big * 2).toFixed(1) + ' m on their longest side and the street is clear after 15 s (' + lay + ' lay there, ' + left + ' left)'); r.t = TH.rebuild - 14; sim(30 * 14 + 10); ok(!b.gone, 'the house still puts itself back'); reset(); }
    // a tower lands on its neighbour
    { const t = all.filter(q => q.h > 9).map(q => [q, W.standingNear(q.cx, q.cz, q.h * 0.8).find(n => n !== q && Math.hypot(n.cx - q.cx, n.cz - q.cz) < q.h * 0.9)]).find(q => q[1]);
      if (t) { X.chain.n = 0; const d = Math.hypot(t[1].cx - t[0].cx, t[1].cz - t[0].cz); X.start(t[0], { style: 'domino', dir: { x: (t[1].cx - t[0].cx) / d, z: (t[1].cz - t[0].cz) / d }, why: 'you' }); sim(30 * 4); ok(X.chain.n >= 2 || cnt('wreckchain') >= 2, 'a falling tower takes a neighbour with it (chain ' + Math.max(X.chain.n, cnt('wreckchain')) + ')'); sim(30 * 9); ok(cnt('wreckchain') >= 2, 'the chain is remembered (best ' + cnt('wreckchain') + ')'); reset(); } else info('no tower with a neighbour here'); }
    // bonking a wall
    { let b = null, w = null; for (const q of all) { if (q.gone || q.h > 10) continue; const n = W.nearestWalk(q.cx, q.cz, 30); if (!n) continue; w = X.wallPoint(q, n.x, n.z); const x = w.x + w.nx * 1.1, z = w.z + w.nz * 1.1; if (W.heightAt(x, z) || W.propNear(x, z, 3, { cars: true }) || W.buildingAt(x - w.nx * 1.5, z - w.nz * 1.5, 0.01) !== q) continue; b = q; W.teleport(x, z); break; }
      if (b) { W.player.face = Math.atan2(w.nx, w.nz); const f = { x: -w.nx, z: -w.nz }, wp = { reach: 2, dmg: 1 }; ok(X.bonk(pp, f, wp) && X.test.cracks.has(b.id) && !b.gone, 'a bonk cracks the wall, no more');
        { const mk = X.test.cracks.get(b.id).marks, m = mk[0], glow = m && m.children[0]; ok(!!glow, 'it glows for a moment'); sim(15); X.bonk(pp, f, wp); sim(20); const top = b.h + (b.base != null ? b.base : W.groundAt(b.cx, b.cz)), big = Math.max(...mk.map(q => q.scale.x)), over = Math.max(...mk.map(q => q.position.y + q.scale.y / 2 - top));
          ok(big <= TH2.crackSize[1] + 0.01 && over <= 0 && !m.children.length, 'cracks stay small (' + big.toFixed(1) + ' m), on their own wall, and stop glowing'); }
        let n = 1; while (!b.gone && n < 40) { X.bonk(pp, f, wp); sim(6); n++; } ok(b.gone && n >= 4 && n < 20, 'keep at it and the house goes (' + n + ' bonks)'); ok(X.test.people.length > 0, 'somebody floats out under an umbrella'); sim(30 * 9); ok(cnt('umbrellas') > 0, 'and scores it'); reset(); } else info('no free wall to bonk'); }
    // a car, a stomp, a MEGA
    { const b = all.find(q => !q.gone && q.h < 10), w = X.wallPoint(b, b.cx + 50, b.cz); let n = 0; while (!b.gone && n < 12) { X.carT = 0; W.onCarWall(24, w.x, w.z); sim(8); n++; } ok(b.gone && n > 1, 'ramming it with a car at speed: down after ' + n); reset();
      const r = inside(b); pp.x = r.x; pp.z = r.z; pp.y = W.roofTop(b, r.x, r.z); let k = 0; while (!b.gone && k < 16) { W.onPropBounce({ k: 'roof', x: r.x, z: r.z }, k + 1); sim(6); pp.x = r.x; pp.z = r.z; k++; } ok(b.gone && k > 1, 'stomping on its roof: down after ' + k); reset();
      ok(X.mega({ x: b.cx + 9, z: b.cz }, b.cx, b.cz, 3) && (sim(8), b.gone), 'a MEGA walks straight through a house'); reset(); }
    // pieces are toys
    { const b = all.find(q => !q.gone && q.h < 10), n = W.nearestWalk(b.cx, b.cz, 60), r = X.start(b, { style: 'jelly' }); sim(30 * 6);
      const c = r.chunks.find(q => q.state === 'rest'); ok(!!c, 'the pieces come to rest');
      if (c) { const p = c.m.position; c.still = -9;   /* it doesn't sink during this */ c.m.position.x = n.x; c.m.position.z = n.z; W.teleport(n.x, n.z); pp.y = p.y + 6; W.player.vy = -4; W.player.grounded = false; let up = 0; for (let i = 0; i < 60; i++) { sim(1); up = Math.max(up, W.player.vy); } ok(up > 9, 'a jelly piece bounces you (' + up.toFixed(1) + ' m/s up)');
        const k0 = cnt('chunkkicks'); c.state = 'rest'; c.kick = 0; W.teleport(p.x - c.r * 0.6, p.z); W.player.vel.set(7, 0, 0); X.tick(1 / 30); ok(cnt('chunkkicks') === k0 + 1 && c.state === 'fly', 'running into a piece kicks it'); }
      reset(); }
    { const b = all.find(q => !q.gone); X.test.makeWrong(b); ok(X.test.wrongs.length === 1, 'a building can come back slightly wrong'); sim(30); T.wrongSecs = 1; sim(30); ok(!X.test.wrongs.length, 'and gets over it'); }
    ok(!X.downs.length && !W.smashedCount(), 'nothing left lying about');
  } catch (e) { ok(false, 'EXCEPTION ' + (e && e.stack || e)); }
  window.__wreckDone = true;
})();
