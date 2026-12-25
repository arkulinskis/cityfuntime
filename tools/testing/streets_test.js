// Pavements, kerbs and corners (theme/assets/cft-streets.js): offline geometry checks on small made-up street maps.
// node tools/testing/streets_test.js
const path = require('path');
require(path.join(__dirname, '..', '..', 'theme', 'assets', 'cft-streets.js'));
const { plan, area } = globalThis.CFTStreets;
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
let id = 0;
const street = (p, w = 9, x = {}) => Object.assign({ id: ++id, uid: 'a', own: true, p, w, cut: true, paved: true, pw: 2 }, x);
const service = (p, w = 5) => street(p, w, { paved: false });
const path_ = (p, w = 3) => street(p, w, { cut: false, paved: false, foot: true });
const inPoly = (p, x, z) => { for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) if ((p[i] - p[j]) * (z - p[j + 1]) - (p[i + 1] - p[j + 1]) * (x - p[j]) < -1e-6) return false; return true; };
const paved = (r, x, z) => r.tops.some(t => inPoly(t.poly, x, z));
const sd = (ax, az, bx, bz, x, z) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - ax - t * dx, z - az - t * dz); };
const onEdge = (l, x, z) => Math.min(Infinity, ...l.map(k => sd(k.ax, k.az, k.bx, k.bz, x, z)));
// Every free edge of the paved area must have a kerb or a back wall, and no wall may stand away from the paving.
function sealed(name, r, box) {
  let open = 0, n = 0, at = '';
  const all = r.kerbs.concat(r.backs), H = 0.25;
  for (let x = box[0]; x < box[2]; x += H) for (let z = box[1]; z < box[3]; z += H) for (const [a, b] of [[H, 0], [0, H]]) {
    if (paved(r, x, z) === paved(r, x + a, z + b)) continue;
    n++; if (onEdge(all, x + a / 2, z + b / 2) > 0.3) { open++; at = at || ' at ' + x + ',' + z; }
  }
  ok(n > 20 && open === 0, name + ': every edge of the pavement is closed (' + n + ' looked at, ' + open + ' open' + at + ')');
  let loose = 0;
  for (const k of all) { const n0 = k.na || [-k.nx, -k.nz], mx = (k.ax + k.bx) / 2 + n0[0] * 0.3, mz = (k.az + k.bz) / 2 + n0[1] * 0.3; if (Math.hypot(k.bx - k.ax, k.bz - k.az) > 0.3 && !paved(r, mx, mz)) loose++; }
  ok(loose === 0, name + ': no kerb or wall stands on its own (' + loose + ' of ' + all.length + ')');
}
let r = plan([street([-40, 0, 40, 0])]);
ok(r.tops.length && !paved(r, 0, 0) && paved(r, 0, 5.5) && paved(r, 0, -5.5) && !paved(r, 0, 7), 'a straight street has paving on both sides');
ok(paved(r, 45.5, 0) && !paved(r, 43, 0), 'a dead end is closed by paving round its end');
sealed('dead ends', r, [-50, -12, 50, 12]);
r = plan([street([-40, 0, 40, 0]), street([0, 0.2, 0, 40])]);
ok(!paved(r, 0, 5.5) && paved(r, 0, -5.5) && paved(r, 10, 5.5) && !paved(r, 4.7, 4.7), 'T junction: open mouth, paving across the far side, rounded corners');
ok(r.fillets.length > 4, 'T junction: two rounded corners');
sealed('T junction', r, [-30, -12, 30, 30]);
r = plan([street([-40, 0, 0, 0], 14), street([0, 0, 40, 0], 14), street([-3, -40, 0, 0]), street([0, 0, 12, 40])]);
sealed('skewed crossing, streets split at the node', r, [-30, -30, 30, 30]);
r = plan([street([-40, 0, 40, 0]), service([5, 0, 5, 30])]);
ok(!paved(r, 5, 5.5) && paved(r, 9, 5.5), 'a driveway cuts the pavement');
sealed('driveway', r, [-30, -12, 30, 12]);
r = plan([street([-40, 0, 40, 0]), path_([-40, 7, 40, 7]), path_([3, -12, 3, 12])]);
ok(paved(r, 3, 5.5) && paved(r, 3, -5.5) && paved(r, 20, 8) && !paved(r, 3, 0), 'mapped footpaths do not cut the pavement; one along the street is raised with it');
ok(r.raised.size > 10, 'footpath pieces near the street are marked raised');
sealed('footpaths', r, [-30, -14, 30, 14]);
r = plan([street([-40, 0, 40, 0]), path_([-40, 8.7, 40, 8.7])]);
ok(paved(r, 0, 6.8), 'a narrow strip of yard between pavement and footpath is paved');
r = plan([street([-40, 0, 0, 0, 25, 25, 60, 10])]);
sealed('bends', r, [-30, -15, 50, 35]);
r = plan([street([-40, 0, 0, 0], 14), street([0, 0, 40, 0], 9)]);
sealed('a street that narrows', r, [-30, -14, 30, 14]);
r = plan([street([-40, 0, 0, 0]), street([0, 0, 40, 0], 9, { gap: x => x * 0.2, paved: false })]);
ok(!paved(r, 1, 0) && !r.kerbs.some(k => Math.abs(k.az) < 3 && k.ax > 0 && k.ax < 1.5), 'no kerb across the start of a bridge');
// two halves built separately (two sub-tiles) give the same paving as one
{ const mk = o => [street([-40, 0, 0, 0], 9, { uid: 'a', own: o !== 'b' }), street([0, 0, 40, 0], 9, { uid: 'b', own: o !== 'a' }), street([0, 0, 0, 40], 9, { uid: 'b', own: o !== 'a' })];
  const a = plan(mk('a')), b = plan(mk('b')), w = plan(mk()), sum = q => q.tops.reduce((n, t) => n + area(t.poly), 0);
  ok(Math.abs(sum(a) + sum(b) - sum(w)) < 0.01 && a.kerbs.length + b.kerbs.length === w.kerbs.length, 'sub-tiles fit together: same paving and kerbs as one piece'); }
// the way along the streets (net, wayLine): a grid of long straight streets that cross without a shared point, one bridge
{ const { net, wayLine } = globalThis.CFTStreets, all = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
  const n = net(), rd = (p, t = 'residential', w = 9, x = {}) => Object.assign({ p, t, w }, x), g = [];
  for (let i = 0; i <= 6; i++) g.push(rd([i * 100, 0, i * 100, 600]), rd([0, i * 100, 600, i * 100]));
  g.push(rd([650, 0, 650, 600], 'primary', 14), rd([50, 300, 50, 500], 'service', 5), rd([600, 250, 700, 250], 'residential', 9, { br: 1, be: [600, 250, 700, 250] }), rd([700, 250, 900, 250]));
  all(n.add(g));
  let r = all(n.find({ x: 20, z: 5 }, { x: 420, z: 295 }, {}));
  ok(r && Math.abs(r.len - 680) < 25, 'a way over the grid is as long as its streets (' + (r && Math.round(r.len)) + ' m, 494 m through the air)');
  ok(r && r.pts.every((p, i) => !i || Math.min(Math.abs(p.x - r.pts[i - 1].x), Math.abs(p.z - r.pts[i - 1].z)) < 0.1), 'it never leaves the streets');
  const kerb = wayLine(r.pts, { from: { x: 20, z: 5 }, foot: true }), road = wayLine(r.pts, { from: { x: 20, z: 5 } });
  ok(road.length <= 6 && kerb.length <= 7, 'only the corners are left (' + road.length + ', on foot ' + kerb.length + ')');
  ok(kerb.slice(1, -1).every(p => { const e = v => Math.abs(v - Math.round(v / 100) * 100); return Math.abs(e(p.x) - 5.7) < 0.3 && Math.abs(e(p.z) - 5.7) < 0.3; }), 'on foot it turns on the pavement corners');
  r = all(n.find({ x: 850, z: 250 }, { x: 650, z: 100 }, { car: true }));
  ok(!r || r.len > 260, 'a bridge does not join the street under it (' + (r && Math.round(r.len)) + ' m)');
  ok(all(n.find({ x: 0, z: 0 }, { x: 2000, z: 2000 }, {})) === null, 'no street there: no way');
  // houses fill every block: you only see along a street
  const see = (x, z, a, b) => { const L = Math.hypot(a - x, b - z); for (let i = 1; i < L; i += 2) { const u = x + (a - x) * i / L, v = z + (b - z) * i / L, e = q => Math.abs(q - Math.round(q / 100) * 100); if (e(u) > 9 && e(v) > 9 && u < 600) return false; } return true; };
  let k = 1; const rnd = () => (k = k * 16807 % 2147483647) / 2147483647; let bad = 0, few = 0;
  for (let i = 0; i < 30; i++) { const x = 100 + 100 * (i % 4), z = 130 + 7 * i, c = n.course(x, z, { n: 5, min: 50, max: 110, see, ok: () => true, rnd }); if (c.length < 5) few++; c.forEach((q, j) => { const f = j ? c[j - 1] : { x, z }; if (!see(f.x, f.z, q.x, q.z)) bad++; }); }
  ok(!bad && !few, 'race checkpoints: each seen from the one before, all five there (30 races, ' + bad + ' hidden, ' + few + ' short)'); }
console.log(fails ? 'STREETS TEST FAILED (' + fails + ')' : 'STREETS TEST PASSED');
process.exit(fails ? 1 : 0);
