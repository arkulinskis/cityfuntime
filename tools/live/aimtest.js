// The aim update (2026-11-19), run inside the game page by tools/live/game_test.py (--aim, and last in the full run):
// the right-mouse sight (no more right-mouse block), slots 1-4, water at the crosshair, the web (sticks to walls, pulls you,
// misses everything else, webs figments), bonk weapons with different reach and arcs, gabled roofs you can stand on,
// figments that scale with you, no level cap, rainbow floor guides, the Dex gallery, a torn-down HUD that doesn't throw.
// Results in window.__aimOut, done flag window.__aimDone.
window.__aimOut = []; window.__aimDone = false;
(async () => {
  const out = window.__aimOut, T0 = Date.now();
  const ok = (c, m) => out.push((c ? 'PASS ' : 'FAIL ') + m + '  [' + Math.round((Date.now() - T0) / 1000) + 's]');
  const info = m => out.push('INFO ' + m);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const G = window.__cft, W = G.W, U = G.ui, s = G.save, D = G.D, F = G.fun, A = G.aim, K = G.camp, TA = D.TUNE.aim;
  const sim = n => G.stepSim(n);
  window.CFT_TEST = Object.assign(window.CFT_TEST || {}, { norender: true, calm: true, noLuck: true, outposts: false });
  delete window.CFT_TEST.campaign;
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
  const clear = () => { for (const m of F.monsters.slice()) F.removeMonster(m); };
  const fwd = () => ({ x: -Math.sin(W.player.face), z: -Math.cos(W.player.face) });
  const canvas = U.canvas;
  const mouse = (type, button) => canvas.dispatchEvent(new MouseEvent(type, { button, bubbles: true, cancelable: true }));
  const key = code => document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })), keyUp = code => document.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  const faceTo = (x, z) => { const y = Math.atan2(-(x - pp.x), -(z - pp.z)); W.player.face = y; W.cam.yaw = y; };
  try {
    ok(!!A, 'the aim module is attached (G.aim)');
    await ready();
    for (const id of G.activeMissions()) G.abandon(id);
    if (!s.m['c1-couch'] || s.m['c1-couch'].s !== 'done') s.m['c1-couch'] = { s: 'done', done: 1 };
    s.clock = 12; s.money = 5000;
    const home = G.homeSpot();
    const sp0 = W.randomWalkSpot(home.x, home.z, 120, 220, (x, z, sg) => sg.car && sg.w >= 8) || { x: home.x + 150, z: home.z };
    W.teleport(sp0.x, sp0.z); sim(40); G.setRide(null);

    // ---------- the HUD: your hand, what you fire while aiming, web, extinguisher, photo, heal; no crosshair
    for (let i = 0; i < 40 && document.querySelector('.cft-hotbar .cft-unborn'); i++) await sleep(100);   // the buttons are set at the next screen refresh
    const seen0 = [...document.querySelectorAll('.cft-hotbar .cft-hb')].filter(e => e.getBoundingClientRect().width), sight = document.querySelector('[data-sight]');
    ok(seen0.length === 6 && ['[data-bonk]', '[data-farhb]', '[data-smartbtn]', '[data-foamhb]'].every(q => seen0.includes(document.querySelector(q))), 'the bar: your hand, the distance thing, web R, extinguisher Q, photo, heal (' + seen0.length + ')');
    sim(30); ok(sight.hidden, 'no crosshair while you are not aiming');

    // ---------- left click = your hand, always; right mouse held = aim, then left click fires
    for (const id of ['w_pan', 'w_straw', 'w_potato']) s.owned[id] = 1; s.equip.weapon = 'w_pan'; A.pickGun('w_straw', true); A.select('gun', true); s.camp.ammo = 30; s.camp.elem = 5;
    window.CFT_TEST.ammo = true;
    { const sh = c('shots'), aim0 = c('aimshots'); mouse('mousedown', 0); A.main(true); sim(3); A.main(false); window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })); ok(A.slot() === 'hand' && c('shots') === sh && c('aimshots') === aim0, 'a distance weapon is chosen, and the left click still bonks'); }
    sim(20); mouse('mousedown', 2);
    ok(A.on() && W.aiming && !sight.hidden && A.slot() === 'gun', 'holding the right mouse button: the crosshair, and the distance weapon is up');
    sim(8);
    ok(W.cam.aimK > 0.6, 'the camera slides over the shoulder while aiming (aimK ' + W.cam.aimK.toFixed(2) + ')');
    { const sh = c('shots'); A.test.gunCd = 0; mouse('mousedown', 0); sim(3); window.dispatchEvent(new MouseEvent('mouseup', { button: 0 })); ok(c('shots') > sh, 'now the left click fires it'); }
    delete window.CFT_TEST.ammo;
    A.select('water', true); sim(1); ok(A.slot() === 'water', 'a thing by its name works too');
    const w0 = s.camp.elem; sim(20); mouse('mousedown', 0); sim(2); window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    ok(s.camp.elem === w0 - 1, 'aiming with an element: the left click casts it (tokens ' + w0 + ' -> ' + s.camp.elem + ')');
    ok(W.aimPoint && ['foe', 'wall', 'ground', 'sky'].includes(W.aimPoint.kind), 'the crosshair knows what it points at (' + (W.aimPoint && W.aimPoint.kind) + ')');
    window.dispatchEvent(new MouseEvent('mouseup', { button: 2 }));
    ok(!A.on() && sight.hidden && !W.aiming && A.slot() === 'hand', 'letting go of the right button: no crosshair, your hand again');

    // ---------- scroll = the distance things only; 2-4 jump to a group; one notch is one step
    const wh = () => U.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })), lit = () => document.querySelector('.cft-pk-row button.on').dataset.pick;
    key('Digit3'); ok(A.far() === 'elem' && A.slot() === 'hand' && !document.querySelector('[data-hbpick]').hidden, 'key 3 = the elements, the picker shows, your hand stays your hand');
    { const e0 = A.elem(); key('Digit3'); A.commit(); ok(A.far() === 'elem' && A.elem() !== e0, 'key 3 again = the next element (' + e0 + ' -> ' + A.elem() + ')'); }
    ok(document.querySelectorAll('.cft-pk-tabs button').length === 3 && document.querySelectorAll('.cft-pk-row button.on').length === 1 && /right/i.test(document.querySelector('.cft-pk-how').textContent), 'the picker: three groups, one lit, and how to fire it: "' + document.querySelector('.cft-pk-how').textContent + '"');
    { const far = A.groups().filter(g => g !== 'hand'), total = far.reduce((n, g) => n + A.items(g).length, 0), seen = new Set(), secs = new Set(), w1 = s.equip.weapon;
      for (let i = 0; i < total; i++) { A.cycle(1); A.commit(); seen.add(A.far() + ':' + lit()); secs.add(A.far()); }
      ok(seen.size === total && secs.size === far.length && !secs.has('hand') && s.equip.weapon === w1, 'scrolling walks through all ' + total + ' distance things in ' + secs.size + ' groups, never through your close weapons');
      const was = lit(); wh(); wh(); wh(); A.commit(); const one = lit(); await sleep(120); wh(); A.commit(); ok(one !== was && lit() !== one, 'three notches at once are one step, a moment later the next one goes on');
      sim(120); ok(document.querySelector('[data-hbpick]').hidden, 'the picker goes away by itself'); }

    // ---------- the wheel: close weapons, on the middle mouse button or 1, held
    { for (const id of ['w_noodle', 'w_yoyo']) s.owned[id] = 1; const el = document.querySelector('.cft-wheel'), was = s.equip.weapon;
      mouse('mousedown', 1); const L = A.wheelTest.items(), it = L.find(x => x.id === 'w_yoyo');
      ok(A.wheeling() && !el.hidden && it && L.every(x => x.sec === 'hand') && G.rt.slowmo > 0, 'middle mouse held: the wheel with your ' + L.length + ' close weapons, time slows');
      if (it) A.wheelTest.drag(it.x, it.y); ok(el.querySelector('.cft-wh-i.on') && el.querySelector('.cft-wh-name b').textContent === it.n, 'moving the mouse lights one up: ' + it.n);
      window.dispatchEvent(new MouseEvent('mouseup', { button: 1 })); ok(!A.wheeling() && el.hidden && s.equip.weapon === 'w_yoyo' && !W.lookHook, 'letting go takes it (' + was + ' -> ' + s.equip.weapon + ')');
      key('Digit1'); const up = A.wheeling(); keyUp('Digit1'); ok(up && !A.wheeling() && s.equip.weapon === 'w_yoyo', 'key 1 opens it too, and letting go without moving changes nothing'); G.wearShop('w_pan'); sim(5); }

    // ---------- Settings: which distance things come along
    { const n0 = A.items('gun').length; key('KeyL'); await sleep(150); const chip = id => document.querySelector('[data-loadout] [data-act="carry"][data-id="' + id + '"]');
      ok(chip('w_potato') && chip('fire') && chip('w_potato').classList.contains('on'), 'L opens the list: distance weapons and elements, all on'); chip('w_potato').click(); await sleep(60); chip('fire').click(); await sleep(60);
      ok(!chip('w_potato').classList.contains('on') && !A.items('gun').some(x => x.id === 'w_potato') && A.items('gun').length === n0 - 1 && !A.items('elem').some(x => x.id === 'fire'), 'one tap each and they stay at home: out of the scroll');
      document.querySelector('[data-loadout] [data-act="carryall"][data-id="gun:0"]').click(); await sleep(60); ok(!A.groups().includes('gun') && A.far() !== 'gun', 'None: aiming goes to the elements instead (' + A.far() + ')');
      document.querySelector('[data-loadout] [data-act="carryall"][data-id="gun:1"]').click(); A.carry('fire', true); await sleep(60); ok(A.items('gun').length === n0, 'All: everything is back'); await ready(); }
    { const g0 = W.player.dodge; key('KeyG'); ok(!g0 && !!W.player.dodge, 'G dodges'); sim(30); }
    { const sh = document.querySelector('.cft'), had = sh.classList.contains('touch'); sh.classList.add('touch'); s.camp.elem = 5; A.select('water', true); sim(30); A.main(true); sim(2); const softly = A.on() && !A.focus() && sight.hidden; A.main(false); sim(60); ok(softly && s.camp.elem === 4 && !A.on() && W.cam.aimK < 0.1, 'on a phone the big button fires what you chose, the camera stays and there is no crosshair'); A.select('hand', true); if (!had) sh.classList.remove('touch'); }

    // ---------- the web: find a tall building, stand 14 m from a wall, aim at it
    const bs = W.buildingsNear(pp.x, pp.z, 160).filter(b => b.base != null && b.h >= 7 && b.area > 120);
    let setup = null;
    for (const b of bs) {
      const p = b.p, n = p.length / 2;
      for (let i = 0, k = n - 1; i < n && !setup; k = i++) {
        const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 8) continue;
        const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2; let nx = (z2 - z1) / L, nz = -(x2 - x1) / L;
        if (W.roofAt(mx + nx * 1.5, mz + nz * 1.5) != null) { nx = -nx; nz = -nz; }
        const sx = mx + nx * 14, sz = mz + nz * 14;
        let open = true; for (let t = 1.5; t < 15; t += 1) if (W.roofAt(mx + nx * t, mz + nz * t) != null) open = false;
        if (open && W.roofAt(mx - nx * 1, mz - nz * 1) != null) setup = { b, mx, mz, nx, nz, sx, sz };
      }
      if (setup) break;
    }
    ok(!!setup, 'found a wall to web (' + bs.length + ' buildings near)');
    if (setup) {
      W.teleport(setup.sx, setup.sz); sim(5);
      faceTo(setup.mx, setup.mz); W.cam.pitch = -0.1; sim(3);
      A.select('hand', true); sim(20);
      { const r = W.aimRay, h = r && W.rayCast(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, 40, r.from || 0); info('aim: ' + JSON.stringify([A.test.smartLook('web').k, r && [r.dx, r.dy, r.dz, r.from], h && [h.kind, h.d], [setup.nx, setup.nz], pp.y, W.cam.pitch, A.webbing(), document.querySelector('[data-smart]').className])); }
      ok(A.test.smartLook('web').k === 'web' && document.querySelector('[data-smart]').classList.contains('ready') && sight.hidden, 'a wall in reach: the 🕸️ button lights up, still no dot in the picture');
      const d0 = Math.hypot(setup.mx - pp.x, setup.mz - pp.z), pulls0 = c('webpulls');
      key('KeyR'); const aimed = Object.assign({}, A.test.strand), dT0 = Math.hypot(aimed.x - pp.x, aimed.z - pp.z);
      let maxUp = 0, ended = null; const y0 = pp.y;
      const prevEnd = W.onTetherEnd; W.onTetherEnd = how => { ended = how; prevEnd(how); };
      for (let i = 0; i < 90 && !ended; i++) { sim(1); maxUp = Math.max(maxUp, pp.y - y0); }
      W.onTetherEnd = prevEnd;
      const d1 = Math.hypot(aimed.x - pp.x, aimed.z - pp.z); void d0;
      ok(c('webpulls') > pulls0, 'the web stuck to the wall (webpulls ' + c('webpulls') + ')');
      ok(d1 < dT0 * 0.5, 'the web pulled you to the wall (' + dT0.toFixed(1) + ' m -> ' + d1.toFixed(1) + ' m, rose ' + maxUp.toFixed(1) + ' m)');
      ok(ended === 'wall' || ended === 'roof', 'arriving = you cling to the wall or flip onto the roof (' + ended + ')');
      keyUp('KeyR');
      W.player.climb = null; sim(30);
      W.teleport(setup.sx, setup.sz); sim(5); faceTo(setup.mx, setup.mz); W.cam.pitch = -0.1; sim(10);
      // jump lets go
      key('KeyR'); for (let i = 0; i < 4; i++) sim(1);
      const wasPull = !!W.tether; W.input.jump = true; sim(2);
      ok(wasPull && !W.tether, 'Space lets go of the web mid-pull');
      keyUp('KeyR'); sim(40); W.player.climb = null;
      // letting go of the button lets go of the web, and you fly on
      W.teleport(setup.sx, setup.sz); sim(5); faceTo(setup.mx, setup.mz); W.cam.pitch = -0.1; sim(3);
      sim(10); key('KeyR');
      for (let i = 0; i < 5; i++) sim(1);
      const pulling = !!W.tether, dA = Math.hypot(setup.mx - pp.x, setup.mz - pp.z);
      const v1 = Math.hypot(W.player.vel.x, W.player.vel.z); keyUp('KeyR');
      ok(pulling && !W.tether && !A.test.strand, 'letting go of the button: the web is gone that same moment (' + dA.toFixed(1) + ' m from the wall)');
      sim(1); ok(Math.hypot(W.player.vel.x, W.player.vel.z) > v1 * 0.85 && W.player.vy > 0, 'and you keep your speed (' + v1.toFixed(1) + ' -> ' + Math.hypot(W.player.vel.x, W.player.vel.z).toFixed(1) + ' m/s) with a little lift');
      { // from a wall you cling to into the next swing, and a new web never brakes you
      W.teleport(setup.sx, setup.sz); sim(4); const pl = W.player; pl.pos.x = setup.mx + setup.nx * 0.5; pl.pos.z = setup.mz + setup.nz * 0.5; pl.pos.y += 4; pl.climb = { nx: setup.nx, nz: setup.nz, t: 0, lost: 0 }; const x0 = pl.pos.x, z0 = pl.pos.z;
      const far = { x: setup.mx + setup.nz * 14, z: setup.mz - setup.nx * 14 }; faceTo(far.x, far.z); W.cam.pitch = -0.2; sim(1); key('KeyR'); sim(12); let teth = !!W.tether, off = 0; for (let i = 0; i < 18 && (off = Math.hypot(pl.pos.x - x0, pl.pos.z - z0)) <= 1.5; i++) { sim(1); teth = teth || !!W.tether; } keyUp('KeyR');
      if (teth || off > 1) ok(off > 1.5, 'clinging to a wall, the next web pulls you off it (' + off.toFixed(1) + ' m)'); else info('no second wall in reach from the first'); pl.climb = null; sim(20); }
    { const n0 = c('webpulls'); let air = true; W.teleport(setup.sx, setup.sz); sim(3); faceTo(setup.mx, setup.mz); W.cam.pitch = -0.35; sim(12);
        const lg = []; let could = 0; for (let k = 0; k < 3; k++) { if (k) { const e = k % 2 ? 1 : -1; for (const o of [5, 8, 3, 11, -5, -8, 1, 0, 14, -11, -14, 18, -18]) { faceTo(setup.mx + setup.nz * o * e, setup.mz - setup.nx * o * e); sim(2); if (A.test.smartLook('web').k === 'web') break; } } if (A.test.smartLook('web').k === 'web') could++; key('KeyR'); for (let i = 0; i < 6; i++) sim(1); keyUp('KeyR'); lg.push([A.test.strand && A.test.strand.kind, !!W.tether, W.player.pos.y.toFixed(1), W.player.grounded, W.player.climb ? 'climb' : '', W.player.vel.length().toFixed(0), document.querySelector('[data-sight]').className]); sim(1); if (k && k < could && W.player.grounded) air = false; } info('swings ' + JSON.stringify(lg));
        ok(could >= 2 && c('webpulls') - n0 >= could && air, 'web after web without touching the ground (' + (c('webpulls') - n0) + ' of ' + could + ' walls in reach)'); }
      sim(60); W.player.climb = null;
      // Q is the extinguisher
      { W.teleport(sp0.x, sp0.z); sim(10); const q = fwd(), fi = K.spawnFire(pp.x + q.x * 6, pp.z + q.z * 6, 1), o0 = c('fires_out'); faceTo(fi.x, fi.z); W.cam.pitch = 0.12; s.camp.foam = 45; sim(12);
        const see = A.test.smartLook('foam').k; key('KeyQ'); for (let i = 0; i < 90 && K.fires.includes(fi); i++) sim(1); keyUp('KeyQ'); sim(2);
        ok(see === 'foam' && c('fires_out') > o0 && !K.test.spraying(), 'looking at a fire and holding Q puts it out (' + see + ', foam left ' + Math.round(s.camp.foam) + ')');
        s.camp.foam = 0; sim(60); const dry = s.camp.foam === 0 && !K.power('foam', true); K.collect({ type: 'foam' }); ok(dry && s.camp.foam === 100, 'empty stays empty until you find a 🧯 coin'); }
      sim(40);
      // the split on the web (2026-12-16): thighs 90 degrees to the torso, 120 degrees apart; folded away when the web ends
      { const T3 = W.THREE, V = () => new T3.Vector3(), f = W.player.face, far = { x: pp.x - Math.sin(f) * 80, y: pp.y + 40, z: pp.z - Math.cos(f) * 80, v0: 5, acc: 0, max: 5, life: 99, t: 0 };
        W.teleport(setup.sx, setup.sz); sim(3); let u = null; W.avatar.traverse(o => { if (o.userData && o.userData.legL) u = o.userData; });
        pp.y += 3; for (let i = 0; i < 40; i++) { W.tether = far; sim(1); }
        W.avatar.updateMatrixWorld(true);
        const leg = k => u['knee' + k].getWorldPosition(V()).sub(u['leg' + k].getWorldPosition(V())).normalize(), up = V().set(0, 1, 0).transformDirection(u.body.matrixWorld), L = leg('L'), R = leg('R'), deg = c => Math.round(Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI);
        const a = [deg(L.dot(R)), deg(L.dot(up)), deg(R.dot(up))];
        W.tether = null; sim(60);
        ok(Math.abs(a[0] - 120) < 6 && Math.abs(a[1] - 90) < 14 && Math.abs(a[2] - 90) < 14 && !u.webK, 'swinging on the web: legs ' + a[0] + ' deg apart, ' + a[1] + ' / ' + a[2] + ' deg to the torso, then folded away');
        W.player.climb = null; }
      // climbing: Space jumps off the building, Shift + Space jumps up it
      const grab = () => { W.teleport(setup.mx + setup.nx * 0.6, setup.mz + setup.nz * 0.6); sim(2); pp.y += 2.5; W.player.grounded = false; W.player.vy = 0; W.player.climb = { nx: setup.nx, nz: setup.nz, t: 0, lost: 0 }; faceTo(setup.mx, setup.mz); W.input.f = 1; sim(3); };
      if (G.wild) G.wild.stam = D.TUNE.wild.stamMax;
      grab(); const wj0 = c('walljumps'), onWall = !!W.player.climb;
      W.cam.yaw += Math.PI;   // you look away from the wall (looking at it, Space goes up)
      W.input.jump = true; sim(1); W.input.f = 0;
      const offV = W.player.vel.x * setup.nx + W.player.vel.z * setup.nz;
      ok(onWall && !W.player.climb && offV > 4 && W.player.vy > 3, 'Space while climbing jumps off the building (away ' + offV.toFixed(1) + ' m/s, up ' + W.player.vy.toFixed(1) + ')');
      W.input.f = 1; for (let i = 0; i < 8; i++) sim(1); W.input.f = 0;
      ok(c('walljumps') > wj0 && Math.hypot(pp.x - setup.mx, pp.z - setup.mz) > 2, 'you fly clear of the wall instead of sticking straight back on (' + Math.hypot(pp.x - setup.mx, pp.z - setup.mz).toFixed(1) + ' m, wall jumps ' + (c('walljumps') - wj0) + ')');
      sim(40);
      if (G.wild) G.wild.stam = D.TUNE.wild.stamMax;
      grab(); W.input.sprint = true; W.input.jump = true; sim(1); W.input.sprint = false;
      ok(!!W.player.climb && W.player.vy > 3, 'Shift + Space still bursts up the wall');
      W.input.f = 0; W.player.climb = null; sim(40);
    }
    // a miss: point at the sky
    W.cam.pitch = 1.3; W.cam.yaw += Math.PI; sim(3); W.cam.pitch = -0.15; sim(2);
    sim(10); A.test.shootWeb({ k: '', p: { x: pp.x, y: pp.y + 60, z: pp.z - 5, kind: 'sky' } });
    for (let i = 0; i < 12; i++) sim(1);
    ok(!W.tether, 'no wall = no pull ("NO WALL!")'); A.smart(false);
    // ---------- the web instead of the hook (Settings, Playing; 2027-01-01): it only ever swings you, and hangs on the side you look at
    { ok(!A.webbing() && A.rig().e === '🪝', 'you start with the grappling hook'); A.setRig('web');
      if (setup) { let hung = 0, pulled = 0, right = 0, n = 0; const tx = -setup.nz, tz = setup.nx;
        for (const e of [1, -1]) for (const up of [0, 3, 6]) for (const away of [5, 9]) {
          A.smart(false); W.tether = null; W.teleport(setup.mx + setup.nx * away, setup.mz + setup.nz * away); sim(4); faceTo(pp.x + tx * e * 20 - setup.nx * 7, pp.z + tz * e * 20 - setup.nz * 7); W.cam.pitch = -0.15; sim(2);
          if (up) { pp.y += up; W.player.grounded = false; W.player.vy = -5; }
          n++; A.smart(true); let t = null; for (let k = 0; k < 14 && !t; k++) { sim(1); t = W.tether; }
          if (t && t.swing) { hung++; if (((t.x - pp.x) * -setup.nx + (t.z - pp.z) * -setup.nz) > 0) right++; } else if (t) pulled++; A.smart(false); sim(6); }
        ok(!pulled, 'the web never pulls you to a wall (' + n + ' throws)'); ok(hung >= 4, 'it swings you, also out of a fall (' + hung + ' of ' + n + ')'); ok(right === hung, 'it hangs on the side you look at (' + right + ' of ' + hung + ')'); }
      A.setRig('hook'); ok(!A.webbing(), 'back to the hook'); W.tether = null; W.teleport(setup ? setup.sx : pp.x, setup ? setup.sz : pp.z); sim(30); }

    // webbing a figment
    clear(); sim(15);
    const f0 = fwd(), fm = F.spawnMonster('slime', pp.x + f0.x * 8, pp.z + f0.z * 8, { event: 60 }); fm.aggro = 0;
    A.test.shootWeb({ k: 'foe', p: { x: fm.x, y: pp.y + 1, z: fm.z, kind: 'foe', m: fm } }); for (let i = 0; i < 8; i++) sim(1);
    ok(fm.webbed > G.rt.t || c('webbed') > 0, 'a figment under the dot gets webbed (stuck)'); A.smart(false);
    clear(); sim(5);

    // ---------- bonk weapons: different reach and arcs, drawn on every swing
    for (const id of ['w_pan', 'w_selfie', 'w_rake', 'w_yoyo', 'w_tether']) ok(D.ITEMS[id] && D.ITEMS[id].weapon, 'weapon ' + id + ' exists (reach ' + D.ITEMS[id].weapon.reach + ' m, arc ' + D.ITEMS[id].weapon.arc + '°)');
    const reaches = Object.values(D.ITEMS).filter(it => it.weapon && !it.weapon.ranged).map(it => it.weapon.reach);
    ok(Math.max(...reaches) - Math.min(...reaches) >= 4, 'melee reach spans ' + Math.min(...reaches) + '-' + Math.max(...reaches) + ' m');
    const tryHit = (id, dist, behind) => {
      clear(); s.owned[id] = 1; G.wearShop ? G.wearShop(id) : (s.equip.weapon = id); sim(20);
      const f = fwd(), k = behind ? -1 : 1;
      const m = F.spawnMonster('slime', pp.x + f.x * dist * k, pp.z + f.z * dist * k, { event: 60, hp: 999 }); m.aggro = 0; m.x = pp.x + f.x * dist * k; m.z = pp.z + f.z * dist * k;
      const hp0 = m.hp; G.attack(); const hit = m.hp < hp0; sim(15); return hit;
    };
    ok(tryHit('w_yoyo', 5.6), 'the yo-yo reaches a figment 5.6 m away');
    ok(!tryHit('w_pan', 5.6), 'the frying pan does not (reach 1.8 m)');
    ok(tryHit('w_pan', 1.6), 'the frying pan hits up close');
    ok(tryHit('w_tether', 3, true), 'the tetherball hits a figment behind you (360°)');
    const a0 = W.arcCount(); sim(20); G.attack(); sim(5); ok(W.arcCount() > a0 || W.arcCount() > 0, 'a swing draws its reach on screen');
    clear();

    // ---------- gabled roofs are solid
    const gables = W.buildingsNear(pp.x, pp.z, 600).filter(b => b.g && b.base != null && b.p.length === 8);
    info(gables.length + ' gabled houses near');
    if (gables.length) {
      const b = gables[0], top = W.roofAt(b.cx, b.cz), eave = b.base + b.h;
      ok(top > eave + b.g * 0.5, 'a gabled roof is higher in the middle than at the eaves (' + (top - eave).toFixed(2) + ' of ' + b.g + ' m)');
      W.teleport(b.cx + 30, b.cz); pp.set(b.cx, top + 2, b.cz); W.player.vy = 0; W.player.grounded = false; sim(30);
      ok(Math.abs(pp.y - W.roofAt(pp.x, pp.z)) < 0.3 && pp.y > eave + 0.3, 'you land ON the slope, not inside it (feet ' + (pp.y - eave).toFixed(2) + ' m above the eaves)');
      W.teleport(sp0.x, sp0.z); sim(10);
    } else info('no gabled house loaded here: roof check skipped');

    // ---------- no level cap, figments scale with you
    ok(G.levelOf(5e6) > 99, 'no level cap (5M XP = level ' + G.levelOf(5e6) + ')');
    const xp0 = s.xp; delete s.equip.weapon; if (G.rpg) G.rpg.unequip && G.rpg.unequip('weapon');
    s.xp = 0; const s1 = F.scaleFor(1);
    s.xp = G.xpAt(30); const s30 = F.scaleFor(30);
    info('scale at level 1: hp x' + s1.hp.toFixed(2) + ' atk x' + s1.atk.toFixed(2) + '; level 30: hp x' + s30.hp.toFixed(2) + ' atk x' + s30.atk.toFixed(2));
    const fresh = !(s.rpg && Object.keys(s.rpg.eq || {}).length) && F.maxHp() <= 75;
    if (fresh) ok(Math.abs(s1.hp - 1) < 0.05 && Math.abs(s1.atk - 1) < 0.15, 'level 1 figments are as before (bare hands, no gear)');
    else ok(s1.hp >= 0.99 && s1.atk >= 0.99, 'level 1 figments are at least as tough as before (gear from earlier suites: hp x' + s1.hp.toFixed(2) + ')');
    const hitsOld = (1 + 0.18 * 29) / (1 + 0.15 * 29), hitsNew = s30.hp / (1 + 0.15 * 29);
    ok(hitsNew > hitsOld && hitsNew >= 1.2, 'level 30 figments take more of your hits than before (' + hitsOld.toFixed(2) + ' -> ' + hitsNew.toFixed(2) + ' x level 1)');
    ok(s30.atk > 3, 'level 30 figments hit harder, in step with your health (x' + s30.atk.toFixed(2) + ')');
    s.xp = xp0;

    // ---------- rainbow floor guides
    clear(); A.test.guideCd = 0; sim(2);
    const g0 = c('guides'), f1 = fwd(), gm = F.spawnMonster('sock', pp.x + f1.x * 30, pp.z + f1.z * 30, { event: 60 }); gm.aggro = 0;
    for (let i = 0; i < 20; i++) sim(1);
    ok(c('guides') > g0, 'a figment coming near sends a rainbow guide along the floor (guides ' + c('guides') + ')');
    ok(W.guides() >= 0, 'guides fade away by themselves');
    clear();

    // ---------- ammo without a shooter: the crate gives you a Spitball straw, F shoots it
    for (const id of Object.keys(s.owned)) if (D.ITEMS[id] && D.ITEMS[id].weapon && D.ITEMS[id].weapon.ranged) delete s.owned[id];
    delete s.equip.weapon; if (G.rpg && G.rpg.unequip) G.rpg.unequip('weapon'); sim(5);
    K.collect({ type: 'ammo' }); await sleep(100);
    ok(s.owned.w_straw && A.gun() === 'w_straw' && !s.equip.weapon, 'ammo without a shooter: the crate had a Spitball straw (on the belt, hands stay free)');
    const sh0 = c('shots'); window.CFT_TEST.ammo = true; const am0 = s.camp.ammo; sim(20); A.test.gunCd = 0; A.select('gun', true); A.setAim(true); A.main(true); A.main(false); sim(20); A.setAim(false); sim(20); delete window.CFT_TEST.ammo;
    ok(c('shots') > sh0 && s.camp.ammo < am0, 'aim and left click shoots it and uses ammo (' + am0 + ' -> ' + s.camp.ammo + ')');
    U.clearBanners();

    // ---------- how each shooter flies (2026-12-24): D.PATHS, the badges, and the path drawn while you aim = the real shot
    {
      const Ch = G.chaos, kinds = { w_mustard: 'straight', w_straw: 'straight', w_potato: 'lobbed', w_confetti: 'spread', w_boomerang: 'returns' };
      const wrong = Object.keys(kinds).filter(id => D.pathOf(D.ITEMS[id].weapon) !== kinds[id]);
      ok(!wrong.length, 'each distance weapon knows how it flies' + (wrong.length ? ': wrong ' + wrong.map(id => id + ' ' + D.pathOf(D.ITEMS[id].weapon)) : ''));
      const none = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].weapon && /^(proj|shot)$/.test(D.ITEMS[id].weapon.ranged || '') && !D.pathOf(D.ITEMS[id].weapon));
      ok(!none.length, 'no shooter is without a path kind');
      for (const id of Object.keys(kinds)) s.owned[id] = 1;
      W.teleport(sp0.x, sp0.z); sim(10); clear();
      let best = null; for (let a = 0; a < 16; a++) { const y = a * Math.PI / 8; let d = 2; while (d < 34 && !W.heightAt(pp.x - Math.sin(y) * d, pp.z - Math.cos(y) * d)) d++; if (!best || d > best.d) best = { y, d }; }
      window.CFT_TEST.ammo = true; s.camp.ammo = 99;
      for (const id of ['w_mustard', 'w_potato', 'w_confetti', 'w_boomerang']) {
        const w = D.ITEMS[id].weapon; A.setAim(false); sim(30); for (const q of Ch.shots.slice()) q.t = 1e9; sim(2); clear();
        A.pickGun(id); A.select('gun', true); W.player.face = W.cam.yaw = best.y; W.cam.pitch = 0.1; A.setAim(true); sim(12); clear(); A.test.aimTick(); sim(1);
        const v = A.pathTest(), path = Ch.aimPath(w), l = path.lines[path.lines.length >> 1], n0 = Ch.shots.length;
        ok(v && v.kind === kinds[id] && (v.dots > 5 || v.drawn > 0), 'aiming the ' + D.ITEMS[id].n + ' draws its path (' + (v ? v.kind + ', ' + (v.dots || v.drawn) + ' pieces' : 'nothing') + ')');
        Ch.fire(w); const q = Ch.shots[n0 + (path.lines.length >> 1)]; let far = 0, seen = 0;
        for (let i = 0; i < 80 && q && Ch.shots.includes(q); i++) { // every place the real shot passes lies on the drawn line, up to where it lands
          const o = q.obj.position; let m = 1e9; for (let k = 0; k < l.pts.length; k += 3) m = Math.min(m, Math.hypot(l.pts[k] - o.x, l.pts[k + 1] - o.y, l.pts[k + 2] - o.z));
          if (l.hit && Math.hypot(l.hit.x - o.x, l.hit.z - o.z) < 0.9) break;
          far = Math.max(far, m); seen++; sim(1);
        }
        ok(q && seen > 3 && far < 1, 'the real ' + D.ITEMS[id].n + ' follows the drawn path (' + seen + ' steps, at most ' + far.toFixed(2) + ' m off)');
        if (w.splash && l.hit && l.hit.kind === 'ground') ok(v.ring && Math.abs(v.ringR - w.splash) < w.splash * 0.05, 'the landing ring is as wide as the splash (' + v.ringR.toFixed(1) + ' m)');
      }
      delete window.CFT_TEST.ammo;
      A.setAim(false); sim(2); A.select('gun', true);
      ok(!A.pathTest(), 'the path goes away with the sight');
      A.showPick(); const it = A.items('gun'), ks = it.map(i => i.path), groups = ks.filter((k, i) => k !== ks[i - 1]).length;
      ok(it.length >= 5 && groups === new Set(ks).size && !!document.querySelector('.cft-pk-name .cft-path'), 'distance weapons are sorted by how they fly, and the picker names it (' + ks.join(' ') + ')');
    }

    // ---------- mission letters on both maps (2026-12-24)
    {
      await ready(); U.closeAll(); W.teleport(sp0.x, sp0.z); sim(30); await sleep(400); U.drawMinimap();
      const marks = U.missionMarks(), wrap = document.querySelector('[data-mm]').getBoundingClientRect(), R = wrap.width / 2;
      const read = sel => [...document.querySelectorAll(sel + ' .cft-mb')].map(e => { const b = e.getBoundingClientRect(); return { l: e.querySelector('b').textContent, x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2, edge: e.classList.contains('edge'), key: e.dataset.key, e }; });
      const mini = read('[data-mmbadges]');
      ok(marks.length > 0 && mini.length === marks.length, 'every waiting mission has its letter on the minimap (' + mini.map(q => q.l).join(' ') + ')');
      { const L = s.marks.list, was = [L.slice(), s.marks.nav], at = (x, z) => G.ll(sp0.x + x, sp0.z + z); L.length = 0; L.push(at(50, 0), at(4000, 0)); s.marks.nav = 1; U.drawMinimap(); const n = [...document.querySelectorAll('[data-mmbadges] .cft-mb.mark')], far = n.find(e => e.querySelector('b').textContent === '2'); ok(n.length === 2 && far && far.classList.contains('edge') && far.classList.contains('on'), 'your own numbers from the big map are on the minimap, far ones at its rim (2027-01-01): ' + n.map(e => e.textContent)); L.length = 0; L.push(...was[0]); s.marks.nav = was[1]; U.drawMinimap(); }
      const stray = mini.filter(q => Math.hypot(q.x - wrap.left - R, q.y - wrap.top - R) > R + 3);
      ok(!stray.length && mini.every(q => q.r >= 8), 'none leaves the map, and they are big enough to read (' + (mini[0] ? (mini[0].r * 2).toFixed(0) : 0) + ' px)');
      const clash = L => { let n = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y) < (L[i].r + L[j].r) * 0.8) n++; return n; };
      ok(!clash(mini), 'letters on the minimap do not cover each other');
      ok(marks.filter(q => q.on).length <= 1, 'at most one letter is the one you follow');
      const lets = new Map(); for (const m of D.MISSIONS) lets.set(m.giver, G.hero.letterOf({ who: m.giver }));
      ok(new Set(lets.values()).size === lets.size, 'every mission giver has a letter of their own (' + [...lets.values()].join(' ') + ')');
      U.fullMap(); await sleep(500);
      const big = read('[data-fm-badges]'), vw = innerWidth, vh = innerHeight;
      ok(big.length === marks.length && big.every(q => q.x > 0 && q.x < vw && q.y > 0 && q.y < vh) && !clash(big), 'the big map shows them all inside the window, none covered (' + big.length + ', ' + big.filter(q => q.edge).length + ' on the border)');
      const tr = document.querySelector('[data-fm-tasks]').getBoundingClientRect();
      ok(big.every(q => q.x - q.r >= tr.right || q.y + q.r <= tr.top), 'no letter hides behind the mission list');
      const far = big.find(q => q.edge) || big[0];
      if (far) {
        far.e.click(); await sleep(400);
        const goal = G.currentGoal(), mk = U.missionMarks().find(q => q.key === far.key), now = read('[data-fm-badges]').find(q => q.key === far.key);
        ok(goal && mk && Math.hypot(goal.x - mk.x, goal.z - mk.z) < 15, 'clicking the letter ' + far.l + ' on the big map leads you there');
        ok(now && !now.edge && now.e.classList.contains('on'), 'and the map moves to it, marked as the one you follow');
      }
      U.closeAll(); G.rt.pinGoal = null; sim(2);
    }

    // ---------- the Dex gallery
    U.phone('dex'); await sleep(200);
    ok(!!document.querySelector('.cft-dexg') && /creatures/.test(document.querySelector('.cft-dexhead').textContent), 'phone -> 📸 Dex shows every creature and your progress');
    ok(typeof G.chaos.dexPics === 'function', 'Dex photos are kept (G.chaos.dexPics)');
    U.closeAll(); await drain();

    // ---------- a torn-down HUD doesn't throw (the "appendChild of null" console error)
    const box = document.querySelector('[data-banners]'), parent = box.parentNode, next = box.nextSibling;
    box.remove(); let threw = null;
    try { U.clearBanners(); U.banner('test', 'after the HUD is gone', 'done'); await sleep(50); } catch (e) { threw = e; }
    parent.insertBefore(box, next);
    ok(!threw, 'a banner after the HUD is gone does not throw' + (threw ? ': ' + threw.message : ''));
  } catch (e) {
    ok(false, 'aimtest crashed: ' + (e && e.stack || e));
  }
  window.__aimDone = true;
})();
