// How you fight looks (2026-12-24, cft-strike.js), run inside the game page by tools/live/game_test.py --strike: chain
// order, the buffered press, a dodge cutting the recovery, the ribbon, sparks and cracks, special openers (running, in the
// air, out of a dodge), damage unchanged, shooting and casting poses, both kinds of body. Results in window.__strikeOut.
window.__strikeOut = []; window.__strikeDone = false;
(async () => {
  const out = window.__strikeOut, ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m), info = m => out.push('INFO ' + m), sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, ST = W.strike, THREE = W.THREE, pp = W.player.pos;
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false, moves: true });
  const step = (n, dt) => { for (let i = 0; i < n; i++) { G.rt.hitstop = 0; G.stepSim(1, false, dt || 1 / 60); } };
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const name = () => (W.swingInfo() || {}).name;
  try {
    U.closeAll(); G.rt.busy = false; W.controls.enabled = true; s.m['c1-couch'] = { s: 'done', done: 1 }; s.clock = 12;
    for (const id of G.activeMissions()) G.abandon(id);
    ok(!!ST, 'the strike module is attached');
    const home = G.homeSpot(), free = (x, z) => { for (let a = 0; a < 6.28; a += 0.5) for (let d = 1; d <= 8; d += 1.5) if (!W.clearAt(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) return false; return true; };
    let sp = null; for (let i = 0; i < 900 && !sp; i++) { const q = W.randomWalkSpot(home.x, home.z, 30, 400); if (q && free(q.x, q.z)) sp = q; } sp = sp || home;
    const back = () => { clear(); W.teleport(sp.x, sp.z, 0); W.player.vel.x = W.player.vel.z = W.player.vy = 0; W.player.dodge = null; W.input.f = 0; W.input.sprint = false; ST.clear(); if (s.fun) s.fun.hp = F.maxHp(); step(70); W.player.face = 0; };
    const arm = w => { s.equip.weapon = w; if (w) s.owned[w] = 1; if (s.rpg && s.rpg.eq) s.rpg.eq.weapon = null; step(4); };
    const chain = n => { const l = [], sw = W.swing; W.swing = function () { const r = sw.apply(W, arguments); l.push(name()); return r; }; let g = 0; while (l.length < n && g++ < 400) { G.attack(); step(1); } W.swing = sw; return l; };   // mashing the button, the buffer included
    // ---------- the chains
    const want = { fists: [null, 'cross hook backfist'], light: ['w_chicken', 'slash slashback spin slam'], two: ['w_guitar', 'slash slashback spin slam'], poke: ['w_plunger', 'thrust thrustup spinthrust lunge'], whirl: ['w_tether', 'spin slashback spin slam'] };
    for (const k in want) { back(); arm(want[k][0]); const l = chain(4), t = l.join(' '); ok(t.startsWith(want[k][1]) && (k !== 'fists' || /uppercut|heelkick/.test(l[3])), k + ': four different blows, a finisher last (' + t + ')'); step(90); G.attack(); ok(name() === l[0], k + ': after a pause it starts over'); }
    for (const id in D.ITEMS) { const w = D.ITEMS[id].weapon; if (w && w.ranged && w.ranged !== 'cone' && w.mesh && !ST.gunHold(w.mesh)) ok(false, id + ' has no way to be held'); }
    // ---------- the buffered press
    back(); arm(null); G.attack(); step(3); G.attack(); step(40);
    ok(name() !== 'hook', 'a press long before the end is not kept'); back(); G.attack(); step(18); const early = G.attack(); step(14);
    ok(early === false && name() === 'hook', 'a press a moment early comes out as soon as it can (' + name() + ')');
    // ---------- openers
    back(); arm('w_pan'); W.cam.yaw = 0; W.input.f = 1; W.input.sprint = true; step(26); G.attack(); ok(name() === 'dash', 'running: a sliding cut (' + name() + ', ' + W.player.speed.toFixed(1) + ' m/s)'); W.input.f = 0; W.input.sprint = false;
    back(); W.input.jump = true; step(12); const y0 = pp.y; G.attack(); ok(name() === 'diveslam', 'in the air: a dive (' + name() + ')'); const sl = ST.slams || 0; let land = 0; while (!W.player.grounded && land < 90) { step(1); land++; } step(3);
    ok(land < 30 && (ST.slams || 0) > sl, 'it comes down fast and cracks the ground (' + land + ' frames)');
    back(); W.dodge(1, 0, 1, false); step(36); G.attack(); ok(name() === 'rise', 'out of a dodge: up from the floor (' + name() + ')');
    // ---------- a dodge cuts the recovery
    back(); G.attack(); step(16); const b0 = W.swinging(); W.dodge(1, 0, 1, false); step(1); ok(b0 && !W.swinging(), 'a dodge cuts the recovery short'); step(12); ok(ST.weight() === 0, 'and the pose lets go');
    // ---------- what you see: ribbon, contact frame, sparks, launch
    for (const [bodyName, look] of [['your own figure', Object.assign({}, s.look, { model: undefined })], ['a realistic model', Object.assign({}, s.look, { model: 'ava' })]]) {
      const old = s.look; s.look = look; if (!look.model) delete look.model; W.setLook(G.playerLook());
      if (look.model) { const isIt = c => c.userData && c.userData.modelId === look.model && W.hasModel(c); for (let i = 0; i < 150 && !W.avatar.children.some(isIt); i++) { await sleep(200); step(1); } if (!W.avatar.children.some(isIt)) { info('the model did not load'); s.look = old; continue; } }
      arm('w_guitar'); back(); arm('w_guitar'); W.player.face = 0;
      const m = F.spawnMonster('brute', pp.x, pp.z - 1.8, { hp: 9999 }); m.stun = 99; const hp0 = m.hp, w = F.weapon ? F.weapon() : D.ITEMS.w_guitar.weapon, hits = ST.hits || 0, wv = ST.waves;
      const body = W.avatar.children.find(c => c.userData && c.userData.handR && (!look.model || c.userData.modelId === look.model)), u = body.userData; let maxTrail = 0, far = 0, seen = -1, bad = 0, foot = 0;
      G.attack(); const dealt = hp0 - m.hp;
      for (let i = 0; i < 34; i++) {
        step(1); if (i === 1) ok((ST.hits || 0) === hits && dealt > 0, bodyName + ': the damage counts at once (' + dealt.toFixed(1) + '), the flash waits for contact');
        if (seen < 0 && (ST.hits || 0) > hits) seen = i;
        maxTrail = Math.max(maxTrail, ST.trailLen()); u.elbowR.updateWorldMatrix(true, true); const h = new THREE.Vector3().setFromMatrixPosition(u.handR.matrixWorld); far = Math.max(far, -(h.z - pp.z));
        for (const j of ['armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR']) if (![u[j].quaternion.x, u[j].quaternion.w].every(isFinite)) bad++;
        for (const k of ['kneeL', 'kneeR']) if (u[k].rotation.x > 0.05) bad++; for (const k of ['elbowL', 'elbowR']) if (u[k].rotation.x < -0.05) bad++;
      }
      ok(seen >= 4 && seen <= 12, bodyName + ': the blow lands ' + Math.round((seen + 1) / 60 * 1000) + ' ms after the press');
      ok(maxTrail >= 5 && ST.waves > wv, bodyName + ': the ribbon follows the weapon (' + maxTrail + ' points)');
      ok(far > 0.35, bodyName + ': the fist goes out to the target (' + far.toFixed(2) + ' m)'); ok(!bad, bodyName + ': no joint bends the wrong way');
      F.removeMonster(m); s.look = old; W.setLook(G.playerLook());
    }
    // ---------- damage is what it was: each of the four blows of a chain deals the same (combo bonus aside)
    back(); arm('w_chicken'); { const l = [], names = []; for (let i = 0; i < 4; i++) { const m = F.spawnMonster('brute', pp.x, pp.z - 1.6, { hp: 9999 }); m.stun = 99; F.combo = 0; F.counter = 0; W.player.face = 0; const h = m.hp; G.attack(); l.push(+(h - m.hp).toFixed(3)); names.push(name()); clear(); step(32); } ok(Math.max(...l) - Math.min(...l) < 0.01 && l[0] > 0, 'all four blows deal the same damage (' + l.join(', ') + '; ' + names.join(' ') + ')'); }
    back(); { const m = F.spawnMonster('slime', pp.x, pp.z - 1.4, { hp: 9999 }); m.stun = 99; W.launchFoe(m.obj, true); let top = 0; for (let i = 0; i < 40; i++) { step(1); top = Math.max(top, m.obj.userData.body.position.y); } ok(top > 0.4 && !m.obj.userData.hop, 'a finisher throws a figment up (' + top.toFixed(2) + ' m) and it lands again'); clear(); }
    // ---------- shooting and casting
    back(); { const m0 = ST.live()[1]; for (const e of ['water', 'volt', 'ice', 'fire', 'earth', 'spirit', 'web']) { W.castPose(e); if (name() !== 'c_' + e) ok(false, 'no gesture for ' + e); step(3); } ok(ST.live()[1] > m0, 'every element has its own gesture and a flash at the hands'); }
    back(); W.setWeapon('sniper'); W.aiming = true; step(20); { const b = W.avatar.children.find(c => c.userData && c.userData.handR), u = b.userData, wm = u.handR.children[0]; wm.updateWorldMatrix(true, false); const d = new THREE.Vector3(0, 0, -1).transformDirection(wm.matrixWorld); ok(d.z < -0.85, 'aiming: the barrel points where you look (' + d.z.toFixed(2) + ')'); W.shootPose('sniper', 1); step(2); ok(ST.live()[1] > 2, 'a shot flashes at the muzzle'); } W.aiming = false; W.setWeapon(null);
    // ---------- the batch does not grow, and hides itself
    for (let i = 0; i < 200; i++) ST.hit(pp.x, pp.y + 1, pp.z - 1, { fin: true, r: 0.6, dir: { x: 0, z: -1 } });
    ok(ST.live()[1] <= 110, 'two hundred hits at once stay inside the pool'); step(240); ok(ST.live()[0] + ST.live()[1] === 0 && !ST.trailMesh.visible, 'nothing is drawn when nobody fights');
    // ---------- the things in your hands are models, not boxes (2026-12-25, cft-strike.js held)
    { const bad = [], n = [];
      for (const k of ['guitar', 'baguette', 'chicken', 'pillow', 'noodle', 'straw', 'selfie', 'yoyo', 'fish', 'plunger', 'pan']) { const g = W.propMesh(k).geometry, a = g.attributes.position, t = a.count / 3; g.computeBoundingBox(); const b = g.boundingBox; n.push(t); if (t < 200 || t > 4000 || !(b.min.z < -0.15) || b.max.z > 0.4 || !isFinite(b.min.x + b.max.y) || g !== W.propMesh(k).geometry) bad.push(k + ' ' + t + ' ' + b.min.z.toFixed(2)); }
      ok(!bad.length, 'the first hand items are rounded models pointing forward from the fist (' + n.join(' ') + ' triangles) ' + bad.join(', '));
      const L = Object.assign({}, G.playerLook()); delete L.model; W.setLook(Object.assign({}, L, { shield: { kind: 'umbrella', col: 0x2b6cb0 } })); arm(null); back(); step(10);
      const u = W.avatar.children.find(c => c.userData && c.userData.handR).userData, d = u.shield.userData, shut = d.furled.visible && !d.open.visible; W.dodge(1, 0, 1, true); step(8); const open = !d.furled.visible && d.open.visible; step(50);
      ok(shut && open && d.furled.visible, 'the umbrella hangs rolled up on the arm and pops open while you dodge'); W.setLook(G.playerLook()); }
    // ---------- drawn: pixels change where the ribbon is
    window.CFT_TEST.norender = false; const gl = W.renderer.getContext(); arm('w_guitar'); back(); G.attack(); step(10); W.render(); ok(gl.getError() === 0 && ST.trailMesh.visible, 'the ribbon draws without a WebGL error'); window.CFT_TEST.norender = true;
    clear(); arm(null);
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack || e)); }
  window.CFT_TEST.moves = false; window.__strikeDone = true;
})();
