// The big still pictures on #landing. PART = goose | cast | kitten | lava | ufo | above-NAME (with "lat,lon")
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} });
const [what, NAME] = PART.split('-');
if (what === 'above') {   // a real place from above, late in the afternoon
  W.avatar.visible = false; LS.hour(14.4); LS.expose = 0.9; W.teleport(0, 0, 0); const g = W.groundAt(0, 0);
  const at = a => LS.eye(Math.sin(a) * 150, g + 62, Math.cos(a) * 150, 0, g + 14, 0, 50); at(0.6); for (let i = 0; i < 14; i++) { await LS.settle(900); W.pumpAt(0, 0, 400); }
  for (const [i, a] of [0.6, 2.2, 3.8, 5.4].entries()) { at(a); await LS.settle(900); LS.noBeams(); await LS.shot('above/' + NAME + i, 2200, 1375); }
  return g;
}
const wide = () => W.randomWalkSpot(0, 0, 30, 300, (x, z, sg) => sg.car && sg.w >= 10 && sg.L > 50) || W.nearestWalk(0, 0, 200);   // the events vanish in a cut-scene (W.cine): the play camera
if (what === 'kitten') {
  const q = wide(); LS.hour(10); W.teleport(q.x, q.z, q.yaw); W.cam.yaw = q.yaw; W.cam.pitch = 0.04; W.cam.dist = W.cam.cur = 6; LS.step(5); F.startEvent('wkitten'); await LS.settle(1500);
  for (let i = 0; i < 12; i++) { LS.step(9); const c = F.event.c, yw = W.cam.yaw, far = Math.hypot(c.x - p.x, c.z - p.z) || 1; if (far > 13) { p.x = c.x + (p.x - c.x) / far * 13; p.z = c.z + (p.z - c.z) / far * 13; } LS.look(c.x, c.z, 6, 0.0); W.cam.yaw += 0.22; LS.draw(); W.frame(0.001, { budget: 0, render: true }); await LS.shot('wacky/kit' + i, 1920, 1200); W.cam.yaw = yw; }
}
if (what === 'goose') {   // the top of the page: the goose on the left glares at the headline on the right; wide, and tall for phones
  LS.hour(10.5); const q = W.randomWalkSpot(0, 0, 80, 300, (x, z, sg) => sg.car && sg.w >= 10 && sg.L > 70) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); await LS.settle(2500);
  const ax = -Math.sin(q.yaw), az = -Math.cos(q.yaw), rx = -az, rz = ax, m = G.camp.spawnMega(p.x + ax * 34, p.z + az * 34, D.CAMPAIGN.MEGA.find(x => x.id === 'honk')); m.cd = 99; LS.step(8);
  const g = W.groundAt(m.x, m.z); let n = 0;
  W.pop = () => null; LS.nobody = true; const back = () => { p.x = m.x - ax * 75; p.z = m.z - az * 75; };
  for (const [d, side, h, ly, off, fov] of [[38, 0, 2.2, 8.2, -10, 60], [36, -2, 1.7, 8.4, -11, 62], [42, 1, 3.4, 8, -11, 56]]) { const x = m.x - ax * d + rx * side, z = m.z - az * d + rz * side; LS.step(2);
    const pic = (name, o, l, f, w, hh) => { back(); LS.eye(x, W.groundAt(x, z) + h, z, m.x - rx * o, g + l, m.z - rz * o, f); W.frame(1e-6, { budget: 1e9, render: false }); return LS.shot(name, w, hh); };
    await pic('goose/wide' + n, off, ly, fov, 2200, 1100); await pic('goose/tall' + n++, 0, 6.4, 66, 900, 1100); }
}
if (what === 'cast') {   // the neighbours, standing about
  W.avatar.visible = false; const q = wide(); LS.hour(8); W.teleport(q.x, q.z, q.yaw); let i = 0; const pose = { max: 'wave', zoe: 'cheer', kai: 'cheer', priya: 'phone', luna: 'wave', rosa: 'talk' };
  const ALL = ['max', 'rosa', 'priya', 'dmitri', 'luna', 'kai', 'jay', 'zoe', 'sam', 'okafor', 'benny', 'noor',   // the morning row
    'vera', 'coco', 'tiny', 'mayor', 'tomas', 'ollie', 'bouchard', 'chad', 'grandpa', 'busker', 'robin', 'kim', 'marcel', 'benedetto', 'tourist', 'thief',   // the album
    'fine', 'careful', 'evergreen', 'gwen', 'glenn', 'buddy', 'sockbaron', 'parking', 'moonman', 'decaf', 'mime', 'adjuster'];
  for (const who of ALL) { const o = (G.story && G.story.castObj(who)) || W.person(G.castLook(who)); o.position.set(p.x, p.y, p.z); o.rotation.y = 0; W.scene.add(o); for (let k = 0; k < 60 && !o.userData.model; k++) { LS.step(1); LS.draw(); await wait(60); } for (let k = 0; k < 40; k++) { W.animate(o, 0, 1 / 30, pose[who] || null); LS.step(1); }
    await LS.save(LS.cut([o], { at: o.position, yaw: 0, angle: 1.25 + (i++ % 3 - 1) * 0.3, size: 720, tall: 2.3, foot: 0.06, solid: true }), 'cast/' + who + '.png'); W.scene.remove(o); }
}
if (what === 'lava') {
  const q = wide(); LS.hour(13); W.teleport(q.x, q.z, q.yaw); W.cam.yaw = q.yaw; F.startEvent('wlava'); await LS.settle(2500); LS.step(60); LS.noBeams(); W.pop = () => null;
  for (let i = 0; i < 6; i++) { W.cam.yaw = q.yaw + [0, 0.5, -0.5, 1, -1, 3][i]; W.cam.pitch = 0.24; W.cam.dist = W.cam.cur = 5.5; if (i === 3) { W.input.jump = true; LS.step(6); W.input.jump = false; } LS.step(8); s.hp = 999; await LS.shot('wacky/lava' + i, 1920, 1200); }
}
if (what === 'ufo') {
  const q = wide(); LS.hour(20.2); W.teleport(q.x, q.z, q.yaw); F.startEvent('ufo'); await LS.settle(2000); const e = F.event;
  for (let i = 0; i < 6; i++) { const a = i * 1.05; W.teleport(e.x + Math.cos(a) * 9, e.z + Math.sin(a) * 9); LS.look(e.x, e.z, 7, -0.16); LS.step(12); LS.look(e.x, e.z, 7, -0.16); LS.step(2); await LS.shot('wacky/ufo' + i, 1920, 1200); }
}
return PART;
