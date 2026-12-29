// Bridges and tunnels without the game (cft-levels.js): node tools/testing/levels_test.js
const V = require('../../theme/assets/cft-levels.js');
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const make = (g, known) => { const caps = new Map(), G = 5; return V.create({ GS: G, known: known || (() => true), ground: (x, z) => { const c = caps.get(Math.round(x / G) + '/' + Math.round(z / G)); const h = g(x, z); return c != null && c < h ? c : h; }, cap: (i, j, y) => { const k = i + '/' + j; if (g(i * G, j * G) <= y + 0.01 || caps.get(k) <= y + 0.01) return false; caps.set(k, y); return true; } }); };
const road = (p, o) => Object.assign({ p, w: 10, t: 'primary', drive: true }, o), box = [-1000, -1000, 1000, 1000];
{ // a flat overpass, in three pieces, over a street and a railway
  const L = make(() => 0), br = [road([-150, 0, -40, 0], { br: 1 }), road([-40, 0, 60, 0], { br: 1 }), road([60, 0, 150, 0], { br: 1 })];
  L.add([road([-300, 0, -150, 0]), ...br, road([150, 0, 300, 0]), road([0, -200, 0, 200]), road([50, -200, 50, 200], { t: 'rail', w: 4 })], box); L.solve();
  ok(L.y(br[1], 0, 0) >= V.CLEAR - 0.01, 'a bridge on flat land clears the street below (' + L.y(br[1], 0, 0).toFixed(2) + ' m)');
  ok(Math.abs(L.y(br[0], -150, 0)) < 0.01 && Math.abs(L.y(br[2], 150, 0)) < 0.01, 'and comes down to the street at both ends');
  let jump = 0, y0 = null; for (let x = -150; x <= 150; x += 1) { const r = br.find(b => x >= b.p[0] && x <= b.p[2]), y = L.y(r, x, 0); if (y0 != null) jump = Math.max(jump, Math.abs(y - y0)); y0 = y; }
  ok(jump <= 0.18, 'no step anywhere along it (' + jump.toFixed(3) + ' m a metre)');
  const f = L.floor(0, 0, 0.6, 0), t = L.floor(0, 0, 5, 0);
  ok(!f && t && t.y > 4, 'under it you stand on the ground, on it on the deck'); ok(L.ceil(0, 0, 0, 0) < 4.2, 'and it has an underside');
  const p = { x: -20, z: 4.9 }; ok(L.push(p, 0.4, L.y(br[1], -20, 0)) && p.z < 4.7, 'the parapet keeps you on it'); const q = { x: -20, z: 4.9 }; ok(!L.push(q, 0.4, 0), 'and does nothing to somebody below');
}
{ // stacked: layer 2 over layer 1 over the ground
  const L = make(() => 0), a = road([-200, 0, 200, 0], { br: 1, ly: 1 }), b = road([0, -200, 0, 200], { br: 1, ly: 2 });
  L.add([a, b, road([-200, -90, -200, 0]), road([200, 0, 300, 0]), road([0, 200, 0, 300]), road([0, -300, 0, -200]), road([-60, -80, 80, 60])], box); L.solve();
  ok(L.y(b, 0, 0) - L.y(a, 0, 0) >= V.CLEAR - 0.02, 'layer 2 clears layer 1 (' + L.y(a, 0, 0).toFixed(1) + ' / ' + L.y(b, 0, 0).toFixed(1) + ')');
  const f = L.floor(0, 0, L.y(a, 0, 0) + 0.6, 0); ok(f && f.r === a, 'between two decks you stand on the lower one');
}
{ // cut at a tile edge, the other half arrives later
  const L = make(() => 0), a = road([-150, 0, 27, 0], { br: 1 }), b = road([-27, 0, 150, 0], { br: 1 });
  L.add([road([-200, 0, -150, 0]), a, road([-60, -90, -60, 90])], [-1000, -1000, 0, 1000]); L.solve(); ok(a.open, 'a half bridge knows it goes on');
  L.add([road([150, 0, 200, 0]), b], [0, -1000, 1000, 1000]); L.solve(); ok(Math.abs(L.y(a, 0, 0) - L.y(b, 0, 0)) < 0.05 && !a.open, 'the two halves meet at the map edge (' + L.y(a, 0, 0).toFixed(2) + ' / ' + L.y(b, 0, 0).toFixed(2) + ')');
}
{ // the elevation data's mound under a bridge
  const L = make((x, z) => Math.max(0, 5 - Math.abs(z) / 3) * (Math.abs(x) < 12 ? 1 : 0) + (Math.abs(x) >= 12 ? 5 : 0));
  const br = road([-30, 0, 30, 0], { br: 1 }); L.add([br, road([0, -100, 0, 100]), road([-90, 0, -30, 0]), road([30, 0, 90, 0])], box); L.solve();
  ok(L.burned > 0 && L.y(br, 0, 0) >= 4.6, 'a mound on the road under a bridge is taken away (' + L.burned + ' grid points)');
}
{ // an underpass through an embankment: the ground is 6 m up over |x| < 15
  const g = x => Math.max(0, Math.min(6, (22 - Math.abs(x)))), L = make(g), t = road([-18, 0, 18, 0], { tu: 1, ly: -1 });
  L.add([road([-90, 0, -18, 0]), t, road([18, 0, 90, 0])], box); L.solve();
  ok(!t.flat && Math.abs(L.y(t, 0, 0)) < 0.6, 'an underpass runs level through the bank (' + L.y(t, 0, 0).toFixed(2) + ')'); ok(t.parts.some(q => q.roof) && t.parts.every(q => q.a.y < 1), 'with a roof in the middle');
  const u = L.floor(0, 0, 0.6, g(0)), v = L.floor(0, 0, 6.6, g(0)); ok(u && u.r === t && !v, 'below you are in it, above on the bank');
  const p = { x: 0, z: 5.2 }; ok(L.push(p, 0.4, 0) && p.z < 4.7, 'its walls hold');
}
{ // a long tunnel on flat land digs itself in; a short one stays a street
  const L = make(() => 0), t = road([-100, 0, 100, 0], { tu: 1 }), s = road([-15, 300, 15, 300], { tu: 1 });
  L.add([road([-200, 0, -100, 0]), t, road([100, 0, 200, 0]), road([-200, 300, -15, 300]), s, road([15, 300, 200, 300])], box); L.solve();
  ok(L.y(t, 0, 0) <= -V.COVER + 0.05 && t.parts[0].roof === 0 && L.holes(-200, -50, 200, 50).length > 4, 'a long tunnel dives, with an open ramp at each end'); ok(s.flat, 'a 30 m one on flat land is drawn on the ground');
}
console.log(bad ? 'LEVELS FAILED' : 'LEVELS PASSED'); process.exit(bad ? 1 : 0);
