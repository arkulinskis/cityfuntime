// The evening and night pictures on #landing. PART:
//   lapse-N        one street, one camera, the light of a whole day (spot N of a few): night/lapse-N_HOUR
//   lava | ufo | kitten | goose-HOUR | above-NAME-HOUR   stills by night        picks.json says which are on the page
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
const [what, A, B] = PART.split('-'); LS.dark = true; Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} });
const still = () => W.frame(1e-6, { budget: 1e9, render: false });   // the light changes, nobody moves
if (what === 'lapse') {
  LS.hour(20.6); let n = 0, q = null;
  const shops = c => { let k = 0; for (const s of (W.shops || W.city && W.city.shops || [])) if (Math.hypot(s.x - c.x, s.z - c.z) < 60) k++; return k; };
  const all = []; for (let i = 0; i < 1200; i++) { const c = W.randomWalkSpot(0, 0, 20, 420, (x, z, sg) => sg.car && sg.w >= 8 && sg.L > 70); if (c && all.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 60)) all.push(c); }
  q = all[+A]; W.teleport(q.x, q.z, q.yaw); await LS.settle(6000); LS.clear(); LS.noBeams();
  const f = q.yaw, dx = -Math.sin(f), dz = -Math.cos(f), g = W.groundAt(q.x, q.z); p.x = q.x + dx * 5 + dz * 1.2; p.z = q.z + dz * 5 - dx * 1.2; W.player.face = q.yaw; LS.step(20); LS.eye(q.x - dx * 4, g + 2.2, q.z - dz * 4, q.x + dx * 30, g + 7.2, q.z + dz * 30, 60); LS.step(4);
  for (const h of [12.5, 17.2, 18.6, 19.4, 20.1, 21, 22.5, 5.9, 6.7]) { LS.hour(h); still(); W.frame(0.02, { budget: 1e9, render: false }); LS.noBeams(); await LS.shot('night/lapse-' + A + '_' + String(h).padStart(4, '0'), 2200, 1375); }
}
const wide = () => W.randomWalkSpot(0, 0, 30, 300, (x, z, sg) => sg.car && sg.w >= 10 && sg.L > 50) || W.nearestWalk(0, 0, 200);
if (what === 'lava') {
  const q = wide(); LS.hour(21.6); W.teleport(q.x, q.z, q.yaw); W.cam.yaw = q.yaw; F.startEvent('wlava'); await LS.settle(2500); LS.step(60); LS.noBeams(); W.pop = () => null; LS.clear();
  for (let i = 0; i < 6; i++) { W.cam.yaw = q.yaw + [0, 0.5, -0.5, 1, -1, 3][i]; W.cam.pitch = 0.2; W.cam.dist = W.cam.cur = 5.5; if (i > 2) { W.input.jump = true; LS.step(6); W.input.jump = false; } LS.step(8); s.hp = 999; LS.clear(); await LS.shot('night/lava' + i, 2200, 1375); }
}
if (what === 'ufo') {
  const q = wide(); LS.hour(21.4); W.teleport(q.x, q.z, q.yaw); F.startEvent('ufo'); await LS.settle(2000); const e = F.event;
  for (let i = 0; i < 6; i++) { const a = i * 1.05; W.teleport(e.x + Math.cos(a) * 13, e.z + Math.sin(a) * 13); LS.look(e.x, e.z, 7, -0.16); LS.step(12); LS.clear(); LS.look(e.x, e.z, 7, -0.16); LS.step(2); await LS.shot('night/ufo' + i, 1920, 1200); }
}
if (what === 'goose') {   // still there: the same bird by night, in the middle of six streets, turned to the words on the right
  LS.hour(+A); W.pop = () => null; LS.nobody = true; const used = [];
  for (let n = 0; n < 6; n++) {
    let sg = null; const q = W.randomWalkSpot(0, 0, 60, 420, (x, z, g) => { const ok = g.car && g.w >= 11 && g.L > 80 && used.every(u => Math.hypot(u.x1 - g.x1, u.z1 - g.z1) > 30); if (ok) sg = g; return ok; }); if (!q || !sg) continue; used.push(sg);
    const L = Math.hypot(sg.x2 - sg.x1, sg.z2 - sg.z1), ax = (sg.x2 - sg.x1) / L, az = (sg.z2 - sg.z1) / L, rx = -az, rz = ax, mx = (sg.x1 + sg.x2) / 2, mz = (sg.z1 + sg.z2) / 2;
    W.teleport(mx - ax * 30, mz - az * 30, Math.atan2(-ax, -az)); await LS.settle(3000); LS.clear(); LS.noBeams();
    const m = G.camp.spawnMega(mx + ax * 8, mz + az * 8, D.CAMPAIGN.MEGA.find(x => x.id === 'honk')); m.cd = 99; LS.step(6);
    for (const [k, d] of [[0, 29], [1, 32]]) { p.x = mx - ax * 90; p.z = mz - az * 90; const g = W.groundAt(m.x, m.z), x = m.x - ax * d + rx * 2.5, z = m.z - az * d + rz * 2.5;
      const turn = k ? -0.85 : -0.5, fx = -ax * Math.cos(turn) - rx * Math.sin(turn), fz = -az * Math.cos(turn) - rz * Math.sin(turn), set = () => { m.obj.rotation.y = Math.atan2(fx, fz) + Math.PI; m.obj.updateMatrixWorld(true); }; set(); LS.eye(x, W.groundAt(x, z) + 1.6, z, m.x + rx * 9, g + 11, m.z + rz * 9, 60); still(); set();
      LS.noBeams(); W.scene.traverse(o => { if (o.isSprite) o.layers.disableAll(); }); await LS.shot('night/goose' + A + '_' + n + k, 2200, 1375); }
    if (G.camp.clearMega) G.camp.clearMega(); m.obj.visible = false; m.hp = 0;
  }
}
if (what === 'above') {
  W.avatar.visible = false; LS.hour(+B); W.teleport(0, 0, 0); const g = W.groundAt(0, 0), at = a => LS.eye(Math.sin(a) * 130, g + 48, Math.cos(a) * 130, 0, g + 16, 0, 50); at(0.6); for (let i = 0; i < 14; i++) { await LS.settle(900); W.pumpAt(0, 0, 400); }
  for (const [i, a] of [0.6, 2.2, 3.8, 5.4].entries()) { at(a); await LS.settle(700); LS.noBeams(); LS.clear(); await LS.shot('night/above-' + A + i, 1600, 1100); }
}
// ---- films. fight-0 the guitar | fight-1 Main Stage: they all have to dance | fight-2 the gnome bazooka | glide | car (rings of fire)
const S = (name, from, n, each) => { let k = 0; return LS.film('film/' + name + '/' + from, n, i => each(i), 1920, 1080); }, gear = w => { s.equip.weapon = w; if (G.rpg && s.rpg) s.rpg.eq.weapon = null; };
const hidePlate = m => { if (m && m.plate) Object.defineProperty(m.plate, 'visible', { get: () => false, set() {} }); };
if (what === 'fight') {
  W.showReach = () => {}; const pop = W.pop; W.pop = (...a) => /REACH|RELOAD/.test(a[3]) || +A === 1 ? null : pop(...a); LS.hour(21.2); for (const k of ['bubble', 'say']) if (typeof W[k] === 'function') W[k] = () => null;
  // a crossing with lit shop windows and lamps near, no parked car or prop in the way
  let q = null; for (let i = 0; i < 2500 && !q; i++) { const c = W.randomWalkSpot(0, 0, 40, 380, (x, z, sg) => sg.car && sg.w >= 9 && sg.L > 50); if (!c) continue; let ok = !W.propNear(c.x, c.z, 5) && !W.nearestCar(c.x, c.z, 14) && !W.nearestCar(c.x + Math.sin(c.yaw) * -14, c.z + Math.cos(c.yaw) * -14, 10); for (let a = 0; a < 6.28 && ok; a += 0.4) for (const d of [3, 5, 7]) if (W.roofAt(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d) != null) ok = false; if (ok) q = c; }
  q = q || W.nearestWalk(0, 0, 200); const yw = q.yaw, list = ['goose', 'cone', 'tomato', 'duck', 'bin', 'hermit', 'rat', 'cart', 'duck', 'stoplight', 'cone', 'bin', 'goose', 'tomato', 'duck'];
  W.teleport(q.x, q.z, yw); for (const k of list) F.spawnMonster(k, p.x + 8, p.z + 8, { event: 1 }); await LS.settle(4500); LS.clear(); W.teleport(q.x, q.z, yw); gear(+A === 0 ? 'w_guitar' : 'w_chicken'); LS.step(20); LS.noBeams(); s.super = { own: { stage: 5 }, sel: 'stage' };
  let n = 0; const cx = p.x, cz = p.z, add = (rr, a, hp) => { const m = F.spawnMonster(list[n++ % list.length], cx + Math.cos(a) * rr, cz + Math.sin(a) * rr, { event: 300 }); if (!m) return; m.hp = m.mhp = hp || (n % 4 ? 5 : 40); m.mcd = 9; m.aggro = 99; hidePlate(m); };
  const o0 = yw + 0.5, side = o0 + Math.PI, back = i => Math.PI / 2 - side + ((i * 0.618) % 1 - 0.5) * 3.4;   // behind you, seen from the camera
  if (+A === 0) { for (let i = 0; i < 10; i++) add(2.2 + i * 0.35, back(i));
    await S('nfight', 0, 80, i => { s.hp = 999; if (i % 9 === 5) add(2.8 + (i % 3) * 0.5, back(i)); const near = F.monsters.filter(m => !(m.hp <= 0)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (near) { const d = Math.hypot(near.x - p.x, near.z - p.z); W.cam.yaw = W.player.face = Math.atan2(-(near.x - p.x), -(near.z - p.z)); if (d < 3.8 && i % 6 === 0) G.attack(); }
      p.x += (cx - p.x) * 0.06; p.z += (cz - p.z) * 0.06; const o = o0 + i * 0.011, g = W.groundAt(cx, cz); LS.eye(cx + Math.sin(o) * 4.7, g + 1, cz + Math.cos(o) * 4.7, cx, g + 1.35, cz, 56); }); }
  if (+A === 1) { for (let i = 0; i < 14; i++) add(2 + (i % 4) * 1.0, back(i) * 1, 900); LS.step(50); G.rt.busy = false; G.super.use(9); LS.step(30);
    await S('nfight', 1, 80, i => { s.hp = 999; p.x = cx; p.z = cz; const o = o0 - 0.3 + i * 0.012, g = W.groundAt(cx, cz), d = 7.4 - i * 0.012; LS.eye(cx + Math.sin(o) * d, g + 2.5, cz + Math.cos(o) * d, cx, g + 1.3, cz, 54); }); }
  if (+A === 2) { const T = G.aim, fx = -Math.sin(yw), fz = -Math.cos(yw); window.CFT_TEST.ammo = true; s.camp.ammo = 99; T.pickGun('w_gnome'); T.select('gun', true); W.player.face = W.cam.yaw = yw; W.cam.pitch = -0.03; T.setAim(true); LS.step(14);
    const line = i => { const a = ((i * 0.618) % 1 - 0.5) * 5, d = 11 + (i % 4) * 2.2, m = F.spawnMonster(list[n++ % list.length], cx + fx * d - fz * a, cz + fz * d + fx * a, { event: 300 }); if (m) { m.hp = m.mhp = 7; m.mcd = 9; m.aggro = 99; hidePlate(m); } }; for (let i = 0; i < 14; i++) line(i); LS.step(6);
    await S('nfight', 2, 80, i => { s.hp = 999; W.cam.yaw = yw + Math.sin(i / 11) * 0.1; if (i % 22 === 4) { T.test.gunCd = 0; T.main(true); T.main(false); } if (i % 8 === 7) line(i); }); return [T.slot && T.slot(), s.camp.ammo, F.monsters.length]; }
  return [F.monsters.length, n];
}
if (what === 'glide') {   // off a roof, cape open, over the lit streets
  LS.hour(20.9); const q = W.randomWalkSpot(0, 0, 20, 420, (x, z, sg) => sg.car && sg.w >= 9 && sg.L >= 90) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); await LS.settle(4500); LS.noBeams(); LS.clear();
  p.y = W.groundAt(q.x, q.z) + 26; W.player.vy = -3; W.player.grounded = false; W.input.f = 1; W.input.sprint = true; LS.holdJump = true; for (let k = 0; k < 24; k++) { if (G.wild) G.wild.stam = 100; W.cam.yaw = q.yaw; LS.step(1); } let y = p.y;
  await S('nglide', 0, 150, i => { if (G.wild) G.wild.stam = 100; y -= 0.075; p.y = Math.max(p.y, y); const yaw = q.yaw + Math.sin(i / 24) * 0.16; W.cam.yaw = yaw; const o = yaw + Math.sin(i / 60) * 0.7, dx = Math.sin(o), dz = Math.cos(o); LS.eye(p.x + dx * 4.8, p.y + 2.2, p.z + dz * 4.8, p.x - Math.sin(yaw) * 4, p.y - 0.8, p.z - Math.cos(yaw) * 4, 64); }); return p.y;
}
if (what === 'car') {
  LS.hour(21); s.owned.car = true; const St = G.stunt; let c = null;
  for (let i = 0; i < 400 && !c; i++) { const q = W.randomWalkSpot(p.x, p.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && sg.L >= 60); if (q) c = St.spawn('alley', q.x, q.z, -Math.sin(q.yaw), -Math.cos(q.yaw)); }
  const put = () => W.teleport(c.x - c.ux * 34, c.z - c.uz * 34, Math.atan2(-c.ux, -c.uz)); put(); G.setRide('car'); await LS.settle(3000); LS.clear(); LS.noBeams(); put(); LS.step(10); W.cam.pitch = 0.12; W.cam.dist = W.cam.cur = 6.5;
  await S('ncar', 0, 120, i => { W.input.f = 1; if (i > 60) W.input.sprint = true; }); return W.player.speed;
}
return PART;
