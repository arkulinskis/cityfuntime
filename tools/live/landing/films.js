// The short clips on #landing (PART = fight | glide | car), 30 pictures a second; landing_pack.py turns them into mp4.
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} });
const S = (name, n, each) => LS.film('film/' + name, n, each, 1920, 1080), gear = w => { s.equip.weapon = w; if (G.rpg && s.rpg) s.rpg.eq.weapon = null; };
if (PART === 'fight') {   // a crowd of them on a wide street; the camera swings slowly round the fight
  W.showReach = () => {}; const pop = W.pop; W.pop = (...a) => /REACH|RELOAD/.test(a[3]) ? null : pop(...a);
  LS.hour(12); let q = null; const sun = W.skySun(), lit = (x, z) => { const g = W.groundAt(x, z); for (let t = 2; t < 70; t += 2) { const r = W.roofAt(x + sun.x * t, z + sun.z * t); if (r != null && r > g + sun.y * t) return false; } return true; };
  // no parked car near (one close to the camera goes see-through), and in the sun
  for (let i = 0; i < 1500 && !q; i++) { const c = W.randomWalkSpot(0, 0, 40, 380, (x, z, sg) => sg.car && sg.w >= 9 && sg.L > 50); if (!c) continue; const r = (() => { for (let a = 0; a < 6.28; a += 0.4) for (const d of [3, 5, 7]) if (W.roofAt(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d) != null) return false; return !W.propNear(c.x, c.z, 6) && !W.nearestCar(c.x, c.z, 13) && lit(c.x, c.z) && lit(c.x + 3, c.z) && lit(c.x - 3, c.z) && lit(c.x, c.z + 3); })(); if (r) q = c; }
  q = q || W.nearestWalk(0, 0, 200); const yw = q.yaw;
  const list = ['goose', 'cone', 'tomato', 'duck', 'bin', 'hermit', 'rat', 'cart', 'duck', 'pothole', 'cone', 'stoplight', 'bin', 'goose', 'tomato', 'duck']; W.teleport(q.x, q.z, yw); for (const k of list) F.spawnMonster(k, p.x + 8, p.z + 8, { event: 1 }); await LS.settle(4000); LS.clear(); W.teleport(q.x, q.z, yw); gear('w_guitar'); LS.step(20); LS.noBeams(); const found = !!q.sg || q.x;
  let n = 0; const cx = p.x, cz = p.z, add = (r, a) => { const m = F.spawnMonster(list[n++ % list.length], cx + Math.cos(a) * r, cz + Math.sin(a) * r, { event: 300 }); if (!m) return; m.hp = m.mhp = n % 4 ? 5 : 50; m.mcd = 9; m.aggro = 99; if (m.plate) Object.defineProperty(m.plate, 'visible', { get: () => false, set() {} }); };
  const back = i => -(yw + 0.5) + Math.PI / 2 + Math.PI + ((i * 0.618) % 1 - 0.5) * 4.2;   // never between the camera and you
  for (let i = 0; i < 9; i++) add(2.2 + i * 0.3, back(i));
  await S('fight', 165, i => { s.hp = 999; if (i % 10 === 5) add(2.7 + (i % 3) * 0.5, back(i));
    const near = F.monsters.filter(m => !(m.hp <= 0)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (near) { const d = Math.hypot(near.x - p.x, near.z - p.z), a = Math.atan2(-(near.x - p.x), -(near.z - p.z)); W.cam.yaw = W.player.face = a; if (d < 3.6 && i % 6 === 0) G.attack(); }
    p.x += (cx - p.x) * 0.06; p.z += (cz - p.z) * 0.06; if (i === 84) gear('w_chicken');
    const o = yw + 0.5 + i * 0.008, g = W.groundAt(cx, cz); LS.eye(cx + Math.sin(o) * 6.4, g + 1.9, cz + Math.cos(o) * 6.4, cx, g + 1.15, cz, 50); });
  return [F.monsters.length, n];
}
if (PART === 'glide') {   // off a roof's height, cape open, down a long street in the evening light
  LS.hour(11.5); const q = W.randomWalkSpot(0, 0, 20, 420, (x, z, sg) => sg.car && sg.w >= 9 && sg.L >= 90) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); await LS.settle(3000); LS.noBeams();
  const g0 = W.groundAt(q.x, q.z); p.y = g0 + 15; W.player.vy = -3; W.player.grounded = false; W.input.f = 1; W.input.sprint = true; LS.holdJump = true; for (let k = 0; k < 24; k++) { if (G.wild) G.wild.stam = 100; W.cam.yaw = q.yaw; LS.step(1); } let yaw = q.yaw;
  await S('glide', 150, i => { if (G.wild) G.wild.stam = 100; const g = W.groundAt(p.x, p.z); if (p.y < g + 5) p.y = g + 5; yaw = q.yaw + Math.sin(i / 24) * 0.16; W.cam.yaw = yaw; const o = yaw + Math.sin(i / 60) * 0.7, dx = Math.sin(o), dz = Math.cos(o); LS.eye(p.x + dx * 4.6, p.y + 1.9, p.z + dz * 4.6, p.x - Math.sin(yaw) * 3, p.y - 0.1, p.z - Math.cos(yaw) * 3, 62); });
  return [g0, p.y];
}
if (PART === 'car') {
  LS.hour(12); s.owned.car = true; const St = G.stunt; let c = null;
  for (let i = 0; i < 400 && !c; i++) { const q = W.randomWalkSpot(p.x, p.z, 10, 420, (x, z, sg) => sg.car && sg.w >= 7 && sg.L >= 60); if (q) c = St.spawn('alley', q.x, q.z, -Math.sin(q.yaw), -Math.cos(q.yaw)); }
  W.teleport(c.x - c.ux * 30, c.z - c.uz * 30, Math.atan2(-c.ux, -c.uz)); G.setRide('car'); await LS.settle(2500); LS.noBeams(); W.teleport(c.x - c.ux * 30, c.z - c.uz * 30, Math.atan2(-c.ux, -c.uz)); LS.step(10); W.cam.pitch = 0.16; W.cam.dist = W.cam.cur = 7;
  await S('car', 130, i => { W.input.f = 1; if (i > 70 && i < 110) W.input.sprint = true; });
  return W.player.speed;
}
