// The wedding clip and the odd-can pictures on #landing. PART = wedding-0 (the walk, the kiss) | wedding-1 (the bouquet, the dance) | power-strong | power-crew | power-stage ...  WINDOW=2560,1687
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
const [what, NAME] = PART.split('-');
if (what === 'wedding') {   // the big scene c8-wedding, on the crew's own clock (LS.own): the kiss, the bouquet and the dance under the lights
  G.ui.closeAll(); Object.assign(window.CFT_TEST, { noWhimsy: true, cine: true, cineHold: true, norender: true }); s.settings.voice = false; s.pref = 'gf'; s.partner = 'sam'; s.clock = 13;
  const a = W.findArea(['park', 'grass'], 3000); if (a) W.teleport(a.x, a.z, 0); await LS.settle(3000); LS.noBeams();
  const m = D.MISSIONS.find(q => q.id === 'c8-wedding'); LS.own(); let end = 0;
  const go = async (n, ms) => { for (let i = 0; i < n; i++) { LS.frame(ms || 33.34); await wait(2); } };
  G.cine.play({ who: m.giver, raw: m.outro, ctx: { place: '' }, vplace: '', kind: 'outro', m }).then(() => { end = 1; });
  for (let i = 0; i < 400 && !(G.show.now && G.show.now.beat) && !end; i++) { await go(1); await wait(40); }
  if (!G.show.now) return 'NO SHOW ' + G.show.why;
  const S = G.show.now, click = () => document.querySelector('[data-cine-root]').click(); let k = +NAME * 1000; const log = [];
  // [the beat (S.at), seconds into it, frames to film]
  for (const [at, from, n] of [[[2, 3.4, 60], [9, 1.2, 60]], [[10, 0.9, 54], [12, 0.5, 96]]][+NAME]) {
    for (let i = 0; i < 60 && S.at < at; i++) { click(); await go(2); await wait(40); }
    while (S.bt < from) await go(1);
    log.push([S.at, S.bt]);
    for (let i = 0; i < n; i++) { await go(1); await LS.save(LS.grab(1600, 900), 'film/wedding/' + String(k++).padStart(4, '0') + '.jpg', 0.96); }
  }
  return JSON.stringify(log);
}
if (what === 'power') {   // an odd can, wide open, in a street full of trouble
  Object.defineProperty(W, 'capeWorn', { get: () => true, set() {} }); W.pop = () => null;
  LS.hour(11.5); const q = W.randomWalkSpot(0, 0, 40, 380, (x, z, sg) => sg.car && sg.w >= 9 && sg.L > 60) || W.nearestWalk(0, 0, 200); W.teleport(q.x, q.z, q.yaw); await LS.settle(3500); LS.noBeams();
  const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw); s.super = { own: { [NAME]: 5 }, sel: NAME }; s.equip.weapon = 'w_chicken';
  const kinds = ['duck', 'cone', 'tomato', 'bin', 'rat', 'goose', 'cart', 'duck']; for (let i = 0; i < 8; i++) { const a = i * 0.85, r = 4 + (i % 3); const m = F.spawnMonster(kinds[i], p.x + fx * 3 + Math.cos(a) * r, p.z + fz * 3 + Math.sin(a) * r, { event: 300 }); if (m) { m.hp = m.mhp = 900; m.mcd = 9; if (m.plate) Object.defineProperty(m.plate, 'visible', { get: () => false, set() {} }); } }
  LS.step(60); G.rt.busy = false; const ok = G.super.use(6);
  for (let i = 0; i < 8; i++) { s.hp = 999; LS.step(i ? 26 : 50); if (NAME !== 'stage' && i % 2) { G.attack(); LS.step(9); } const o = q.yaw + 2.5 + i * 0.16, g = W.groundAt(p.x, p.z), d = NAME === 'strong' ? 11 : 9; LS.eye(p.x + Math.sin(o) * d, g + 1.5, p.z + Math.cos(o) * d, p.x, g + (NAME === 'strong' ? 2.4 : 1.4), p.z, 50); LS.step(1); await LS.shot('power/' + NAME + i, 1920, 1200); }
  return [ok, G.super.on && G.super.on.d.id];
}
return 'no such part';
