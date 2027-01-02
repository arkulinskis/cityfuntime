// The Tower and the parades for the guide and the website. PART = tower | parade-ID (duck, belle, ...)   WINDOW=1920,1200
document.head.insertAdjacentHTML('beforeend', '<style>.cft-game > div { visibility: hidden !important }</style>');
const [what, NAME] = PART.split('-'); W.pop = () => null; s.xp = G.xpAt(60);
const q = W.randomWalkSpot(0, 0, 40, 420, (x, z, sg) => sg.car && sg.w >= 9 && sg.L > 70) || W.nearestWalk(0, 0, 200); LS.hour(10.5); W.teleport(q.x, q.z, q.yaw); await LS.settle(4000);
if (what === 'tower') {
  const T = G.tower; for (const k of Object.keys(T.BY)) s.rpg.ach[T.BY[k].id] = 1; s.money = 3e8; LS.nobody = true; T.placing(); LS.step(3); const g = T.test.ghost.userData.q; T.put(g, g.a); T.test.finish();
  const fav = ['sl25', 'm100', 'f1', 'q85', 'gnomes', 'ufo', 'w100k', 'tints10', 'roofs3', 'fire30', 'l100', 'eyes5', 'reflect', 'st400', 'e10']; for (const k of fav) { const f = T.keys().find(x => x.key === k || x.key.endsWith(':' + k)); if (f) T.buy(f.key, true); } T.test.finish(); LS.step(30);
  const t = T.site(), wx = (x, z) => t.x + x * Math.cos(t.a) + z * Math.sin(t.a), wz = (x, z) => t.z - x * Math.sin(t.a) + z * Math.cos(t.a);
  const pic = async (n, x, y, z, lx, ly, lz, f) => { LS.eye(wx(x, z), t.y + y, wz(x, z), wx(lx, lz), t.y + ly, wz(lx, lz), f); W.frame(1e-6, { budget: 1e9, render: false }); LS.step(2); await wait(400); await LS.shot('money/' + n, 1600, 1000); };
  await pic('tower-day', 34, 20, -52, 0, 29, 0, 62); await pic('tower-close', 6, 20, -26, 0, 19, 0, 52); await pic('tower-roof', 16, T.top() - t.y + 8, -19, 0, T.top() - t.y + 1, 0, 60);
  T.buyAll(); T.test.finish(); LS.step(30); await pic('tower-all', 120, 60, -230, 0, 190, 0, 78);
  LS.dark = true; LS.hour(21.3); LS.step(30); await pic('tower-night', 7, 60, -30, 0, 62, 0, 55); return s.tower.up;
}
if (what === 'parade') {
  (s.payback = s.payback || {})[NAME] = 'done'; s.partner = 'sam'; s.money = 3e8; s.m['c7-parade'] = { s: 'done', done: 1 }; const ok = G.parade.hire(NAME); if (!ok) return 'no'; for (let i = 0; i < 400 && !(G.parade.now && G.parade.now.L.length); i++) { LS.step(4); if (i % 8 === 0) { LS.draw(); await wait(40); } }
  const R = G.parade; let k = 0; for (let i = 0; i < 1500 && R.now && k < 4; i++) { LS.step(3); if (i % 20 === 0) { LS.draw(); await wait(20); } const n = R.now, f = n && n.L.find(x => x.float); if (!f || !f.o.visible || n.s - f.at < 26 + k * 7) continue; const o = f.o, a = o.rotation.y, side = k % 2 ? 1 : -1;
    const fx = Math.sin(a), fz = Math.cos(a), sgn = 1; for (const d of [1, -1]) { const ex = o.position.x + fx * 15 * d + fz * 7 * side, ez = o.position.z + fz * 15 * d - fx * 7 * side; LS.eye(ex, W.groundAt(ex, ez) + 2.3, ez, o.position.x + fx * 3 * d, o.position.y + 3.1, o.position.z + fz * 3 * d, 58); LS.draw(); await wait(250); LS.step(1); await LS.shot('money/parade-' + NAME + k + (d > 0 ? 'a' : 'b'), 1600, 1000); } k++; }
  return k;
}
return 'no such part';
