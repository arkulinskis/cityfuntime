// The house gun and telekinesis (2026-12-18), run inside the game page by tools/live/game_test.py --house: a kaiju's crate
// gives the gun (and telekinesis) in the tools section, a round knocks a building down into chunks (no height, no web),
// the 30 s recharge, more power = more buildings, telekinesis lifts a figment and throws it into another, and the
// buildings put themselves back (rebuild time shortened for the test). Results in window.__houseOut, done flag __houseDone.
window.__houseOut = []; window.__houseDone = false;
(async () => {
  const out = window.__houseOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, A = G.aim, H = G.house, T = D.TUNE.house;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  async function drain() {
    for (let i = 0; i < 60; i++) {
      await sleep(70);
      const c = document.querySelector('.cft-choose'), d = document.querySelector('.cft-dlg');
      if (c) { c.querySelector('[data-k]').click(); continue; }
      if (d) { const o = d.querySelector('[data-k]:not(.lock)'); if (o) o.click(); else d.click(); continue; }
      if (!document.querySelector('.cft-ov')) { await sleep(120); if (!document.querySelector('.cft-ov')) return; }
    }
  }
  const pp = W.player.pos;
  const ready = async () => { U.closeAll(); await drain(); G.rt.busy = false; W.controls.enabled = true; };
  const look = (x, z) => { const a = Math.atan2(-(x - pp.x), -(z - pp.z)); W.player.face = W.player.heading = a; W.cam.yaw = a; W.cam.pitch = -0.05; };
  // a point inside b's footprint (its centre, else a grid search)
  const inside = b => { if (W.buildingAt(b.cx, b.cz) === b) return { x: b.cx, z: b.cz }; for (let x = b.x0 + 0.5; x < b.x1; x += 1) for (let z = b.z0 + 0.5; z < b.z1; z += 1) if (W.buildingAt(x, z) === b) return { x, z }; return null; };
  try {
    ok(!!H && !!A, 'the house module is attached (G.house)');
    await ready();
    for (const m of F.monsters.slice()) F.removeMonster(m);
    H.test.st().kaiju = 0; sim(2);
    ok(!A.tools().includes('house') && !A.tools().includes('tk'), 'no house gun or telekinesis before a kaiju');

    // ---------- a kaiju's crate
    H.onKaiju({}, pp.x + 3, pp.z); sim(1);
    ok(H.test.crates.length === 1, 'a beaten kaiju drops a 🏠 crate');
    const cr = H.test.crates[0]; W.teleport(cr.x, cr.z); sim(4); await ready();
    ok(H.test.st().kaiju === 1 && A.tools().includes('house') && A.tools().includes('tk') && A.far() === 'tool' && s.aim.tool === 'house', 'walking into it: the house gun (chosen) and telekinesis in the tools section');

    // ---------- knock a building down
    T.rebuild = 8; T.restSecs = 1; T.flySecs = [1, 2];
    let target = null;
    for (const b of W.standingNear(pp.x, pp.z, 120)) { if ((b.h || 0) < 4) continue; const q = W.nearestWalk(b.cx, b.cz, 40); if (!q || !inside(b)) continue; W.teleport(q.x, q.z); sim(3); look(b.cx, b.cz); sim(2); const t = H.test.targetBuilding(); if (t && t.b === b) { target = b; break; } }
    ok(!!target, 'facing a building, the gun picks it');
    if (target) {
      const ins = inside(target), h0 = W.heightAt(ins.x, ins.z);
      const n0 = s.counters.houses_down || 0;
      ok(H.test.fireHouse(), 'left click fires a round');
      sim(15); await sleep(400); sim(2);
      ok(target.gone && H.test.downs.length === 1, 'the round knocks the building down (power 1: one building)');
      const rec = H.test.downs[0];
      ok(rec && rec.chunks.length >= 1 && Array.isArray(rec.mesh.material) && rec.mesh.material[1].map, rec ? rec.chunks.length + ' big chunks, their broken sides weird-textured' : 'no chunks');
      ok(h0 > 0 && W.heightAt(ins.x, ins.z) === 0 && W.buildingAt(ins.x, ins.z) !== target, 'while it is down there is no building there (height ' + h0.toFixed(1) + ' -> ' + W.heightAt(ins.x, ins.z) + ')');
      const r = W.rayCast(ins.x, (target.base || 0) + 1.5, ins.z - 0.01, 0, 0, 1, 0.02, 0);
      ok(!r || r.kind !== 'wall', 'the web finds no wall there');
      ok((s.counters.houses_down || 0) === n0 + 1, 'counted (houses_down)');
      ok(H.test.cd > 25 && !H.test.fireHouse(), 'then it recharges for 30 s (' + H.test.cd.toFixed(0) + ' s left)');

      // ---------- power 3: three buildings a round
      H.test.st().kaiju = 3; H.test.cd = 0;
      let t2 = null;
      for (const b of W.standingNear(pp.x, pp.z, 150)) { if (b === target || (b.h || 0) < 4) continue; const q = W.nearestWalk(b.cx, b.cz, 40); if (!q) continue; W.teleport(q.x, q.z); sim(3); look(b.cx, b.cz); sim(2); const t = H.test.targetBuilding(); if (t && !t.b.gone) { t2 = t.b; break; } }
      if (t2) { H.test.fireHouse(); sim(15); await sleep(800); sim(2); const down = H.test.downs.reduce((a, d) => a + (d.b.gone ? 1 : 0), 0); ok(down >= 3, 'with 3 kaijus beaten a round knocks down 3 buildings (' + down + ' down now)'); }
      else info('no second building in reach for the power check');

      // ---------- every building puts itself back
      sim(T.rebuild * 30 + 60);
      ok(!H.test.downs.length && !target.gone && W.heightAt(ins.x, ins.z) > 0, 'after the rebuild time every building is back (height ' + W.heightAt(ins.x, ins.z).toFixed(1) + ')');
      ok(W.smashedCount() === 0, 'none left knocked down');
      // ---------- telekinesis: lift a figment, throw it into another
      A.select('tk');
      ok(A.far() === 'tool' && s.aim.tool === 'tk', 'telekinesis is one of the powers (key 4 again)');
      for (const m of F.monsters.slice()) F.removeMonster(m);
      const fx = -Math.sin(W.player.face), fz = -Math.cos(W.player.face);
      const m1 = F.spawnMonster('slime', pp.x + fx * 5, pp.z + fz * 5, { hp: 400 }), m2 = F.spawnMonster('brute', pp.x + fx * 12, pp.z + fz * 12, { hp: 400 });
      m1.aggro = m2.aggro = 0; sim(1); look(m1.x, m1.z); sim(2);
      info('before the grab: has ' + H.has() + ', ride ' + W.ride().mode + ', aiming ' + W.aiming + ', busy ' + G.rt.busy + ', state ' + G.state() + ', open ' + U.isOpen() + ', d ' + Math.hypot(m1.x - pp.x, m1.z - pp.z).toFixed(1) + ', dy ' + (m1.obj.position.y - pp.y).toFixed(1) + ', dead ' + m1.dead + ', tools ' + A.tools().join('/'));
      const t0 = U.toast; U.toast = m => { info('toast: ' + m); return t0.call(U, m); };
      ok(H.test.tkGrab() && H.test.held && H.test.held.m === m1, 'holding left click lifts the figment under the crosshair');
      U.toast = t0;
      sim(15);
      ok(m1.obj.position.y > W.standAt(m1.x, m1.z) + 1, 'it floats in front of you (' + (m1.obj.position.y - W.standAt(m1.x, m1.z)).toFixed(1) + ' m up)');
      look(m2.x, m2.z); sim(1);
      const hp2 = m2.hp, hp1 = m1.hp; H.test.tkThrow(); sim(45);
      ok(m2.hp < hp2, 'letting go throws it: it hits the figment it flies into (' + (hp2 - m2.hp).toFixed(1) + ')');
      ok(m1.hp < hp1, '...and the thrown one takes a bump when it lands');

    }
  } catch (e) {
    ok(false, 'EXCEPTION ' + (e && e.stack || e));
  }
  window.__houseDone = true;
})();
