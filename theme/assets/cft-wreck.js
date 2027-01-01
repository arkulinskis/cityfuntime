/* City Fun Time: destruction (2026-12-24). The user: "destruction physics... tell me how this can be done to make it fun", then
   "implement the best version you can for the build and destroy features. have fun with it". The ideas: research page "Wild
   destruction". Every building that goes down (house gun, bonks, cars, thrown chunks, stomps, MEGA figments, falling
   neighbours) comes through here; cft-house.js keeps the house gun, its crates and telekinesis.

   SIX WAYS TO GO, by the kind of building (X.styleOf, always the same for one building):
     jelly     houses: it wobbles, then splats into bouncy cubes (land on one: BOING)
     domino    towers: the whole thing tips over and lands on its neighbours, which go too; it flattens figments and MEGAs
     popcorn   shops: it rattles, then every piece pops up in the air, and pops again when it lands
     balloon   it swells up, comes loose and floats; stand on a piece and it carries you up
     stage     it was only scenery: the four walls fall flat outwards and show what was going on inside
     jack      a jack-in-the-box: the lid flies off and somebody on a spring comes out
   CRACKS: a building needs a few knocks (X.crack): glowing cracks grow, then it goes. The house gun does it in one.
   CHAIN: buildings that go within T.chainSecs of each other count together: better words, a capped reward, and a long one
   recharges the house gun faster. RESIDENTS float out under umbrellas and give it a score. Everything puts itself back after
   D.TUNE.house.rebuild seconds, a little bit wrong for a while (a party hat, googly eyes...).
   Pieces lie around as toys: run or drive into one to kick it, throw one with telekinesis, stand on one.

   Drawing: one mesh per knocked-down building, its pieces moved on the CPU (8 corners each), in three groups: the outer faces
   wear the building's own facade (MAT.walls), the roof its roof, the broken faces
   its weird inside: jelly with fruit in it, a doll's house, popcorn, a sky, plywood, a circus (DRAW).
   const X = CFTWreck.attach(G, api)   by cft-game.js before cft-house.js (G.wreck = X). api: {bump, bumpTo}
   X.knock(b, {from, why, style}) (queued) · X.crack(b, amount, at, why) · X.bonk(p, f, w) (cft-fun F.attack) · X.mega(m, x, z, r)
   (cft-camp) · X.tick(dt, paused) · X.downs · X.standUp(rec, quietly) · X.sample() · X.destroy()
   World: W.smashBuilding, W.plats (pieces you can stand on), W.onCarWall. Data: D.TUNE.wreck + D.WRECK. Counters: houses_down,
   wreck_<style>, wreckchain (best), umbrellas, chunkkicks. Tests: tools/live/wrecktest.js (game_test.py --wreck). */
(function () {
'use strict';

function attach(G, api) {
  const D = G.D, W = G.W, U = G.ui, THREE = W.THREE, F = G.fun, T = D.TUNE.wreck, TH = D.TUNE.house, TX = D.WRECK;
  const LOW = !W.renderer.shadowMap.enabled;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = () => W.player.pos;
  const now = () => G.rt.t;
  const X = {}, downs = [], queue = [], cracks = new Map(), people = [], wrongs = [], guys = [];
  let alive = true, qT = 0;
  const chain = { n: 0, t: 0 };
  const word = (t, tone, sub, big) => { if (G.hero) G.hero.word(t, tone, sub, big); };
  const sfx = k => { const s = G.chaos && G.chaos.sfx; if (s && s[k]) s[k](); };
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V3(0, 1, 0);
  const _v = new V3(), _v2 = new V3(), _q = new Q4(), _e = new THREE.Euler();
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  // ------------------------------------------------------------------ the weird insides, one per way of going (metres / 7 a tile)
  const DRAW = {
    jelly(g, R) { bg(g, '#9dffb4', '#2fc97a', '#17a56b'); for (let i = 0; i < 60; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,255,.28)' : 'rgba(10,90,60,.22)'; dot(g, R() * 512, R() * 512, 5 + R() * 26); } put(g, R, ['🍓', '🍒', '🫐', '🍊', '🦆', '🧦'], 13, 58); eyes(g, R, 5); },
    domino(g, R) {   // a doll's house: four floors of small rooms, somebody home in most of them
      const wall = ['#f6c7b0', '#bfe3d0', '#c9c4f2', '#f7e2a0', '#f2b8cf', '#b8dcf4', '#e9d3b4'], inside = ['🛋️', '🛏️', '🛁', '🪴', '🎹', '🚽', '🍳', '📺', '🦖', '🐙', '🧙', '🕺', '🐈', '👻', '🫖', '🧸'];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const x = c * 256, y = r * 256; g.fillStyle = wall[Math.floor(R() * 7)]; g.fillRect(x, y, 256, 256); g.fillStyle = 'rgba(255,255,255,.3)'; if (R() < 0.5) for (let i = 0; i < 8; i++) g.fillRect(x + i * 32, y, 13, 256); else for (let i = 0; i < 25; i++) dot(g, x + (i % 5) * 52 + 24, y + Math.floor(i / 5) * 48 + 24, 7);
        g.fillStyle = '#7a5236'; g.fillRect(x, y + 226, 256, 30); g.fillStyle = '#a5764f'; g.fillRect(x, y + 220, 256, 8); g.fillStyle = '#5d4a66'; g.fillRect(x, y, 13, 256);
        g.fillStyle = '#fff7da'; g.fillRect(x + 150, y + 40, 66, 60); g.strokeStyle = '#8a5f2c'; g.lineWidth = 7; g.strokeRect(x + 150, y + 40, 66, 60); emo(g, inside[Math.floor(R() * 16)], x + 183, y + 72, 38); emo(g, inside[Math.floor(R() * 16)], x + 88, y + 172, 104); emo(g, inside[Math.floor(R() * 16)], x + 200, y + 184, 74); }
    },
    popcorn(g, R) { bg(g, '#fff0b8', '#ffd76a', '#ffc13b'); for (let i = 0; i < 150; i++) { const x = R() * 512, y = R() * 512, r = 14 + R() * 20; for (const [dx, dy, c] of [[4, 6, '#e0a63a'], [0, 0, '#fff7dc'], [-r * 0.5, r * 0.2, '#fffdf2'], [r * 0.5, r * 0.1, '#fff3c4']]) { g.fillStyle = c; dot(g, x + dx, y + dy, r * 0.75); } } eyes(g, R, 6); },
    balloon(g, R) { bg(g, '#8fd6ff', '#c9b6ff', '#ffc4e4'); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 12; i++) { const x = R() * 512, y = R() * 512; for (let k = 0; k < 5; k++) dot(g, x + k * 17 - 34, y - Math.sin(k / 4 * 3.14) * 13, 15 + R() * 9); } put(g, R, ['🎈', '⭐', '🐑', '🪁', '🌙'], 11, 52); eyes(g, R, 3); },
    stage(g, R) { bg(g, '#e6c08a', '#dcb277', '#d3a769'); g.strokeStyle = 'rgba(120,75,30,.35)'; for (let i = 0; i < 46; i++) { g.lineWidth = 1 + R() * 2; g.beginPath(); const y = R() * 512; for (let x = -10; x < 530; x += 30) g.lineTo(x, y + Math.sin(x / 60 + i) * 5); g.stroke(); } g.fillStyle = '#a8763f'; for (const x of [0, 250]) { g.fillRect(x, 0, 26, 512); g.fillRect(0, x + 60, 512, 24); }
      g.fillStyle = '#c0392b'; g.font = '900 34px sans-serif'; g.save(); g.translate(150, 150); g.rotate(-0.2); g.fillText('SET 4B', -40, 0); g.restore(); g.save(); g.translate(390, 400); g.rotate(0.14); g.fillText('THIS WAY UP?', -120, 0); g.restore(); put(g, R, ['⭐', '👀', '🎭', '✏️'], 6, 46); },
    jack(g, R) { const c = ['#ff5cc8', '#ffe14d', '#7a4bff', '#5ce1ff']; for (let i = 0; i < 16; i++) { g.fillStyle = c[i % 4]; g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 420, i * Math.PI / 8, (i + 1) * Math.PI / 8); g.fill(); } g.fillStyle = '#fff'; dot(g, 256, 256, 62); emo(g, '🤡', 256, 262, 104); for (let i = 0; i < 40; i++) { g.fillStyle = c[Math.floor(R() * 4)]; g.save(); g.translate(R() * 512, R() * 512); g.rotate(R() * 6); g.fillRect(-9, -4, 18, 8); g.restore(); } eyes(g, R, 5); },
  };
  const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, emo = (g, e, x, y, s) => { g.font = s + 'px "cft-emoji","Segoe UI Emoji","Apple Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#222'; g.fillText(e, x, y); };
  const bg = (g, a, b, c) => { const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, a); q.addColorStop(0.35, b); q.addColorStop(0.65, c); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, 512, 512); };
  const put = (g, R, list, n, s) => { for (let i = 0; i < n; i++) { g.save(); g.translate(40 + R() * 432, 40 + R() * 432); g.rotate(R() * 6); emo(g, list[i % list.length], 0, 0, s * (0.7 + R() * 0.6)); g.restore(); } };
  const eyes = (g, R, n) => { for (let i = 0; i < n; i++) { const x = 50 + R() * 412, y = 50 + R() * 412, r = 17 + R() * 19; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = 'rgba(31,26,61,.6)'; g.stroke(); g.fillStyle = '#1f1a3d'; dot(g, x + r * 0.2, y, r * 0.38); g.fillStyle = '#fff'; dot(g, x + r * 0.33, y - r * 0.16, r * 0.12); } };
  const INSIDE = {}, MATS = {};
  for (const k in DRAW) {
    const c = document.createElement('canvas'); c.width = c.height = 512; let n = 7; const R = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; R();
    DRAW[k](c.getContext('2d'), R);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    INSIDE[k] = t; MATS[k] = [W.MAT.wallsLoose, W.seeThrough(new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.32 }), 0, 'piece'), W.MAT.plainLoose];
  }

  // ------------------------------------------------------------------ a building's own box: turned like its longest wall
  function obb(b) {
    if (b.obb) return b.obb;
    const p = b.p || b.rings[0], n = p.length / 2;
    let L = 0, ax = 1, az = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1], l = Math.hypot(dx, dz); if (l > L) { L = l; ax = dx / l; az = dz / l; } }
    let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9;
    for (let i = 0; i < n; i++) { const a = p[2 * i] * ax + p[2 * i + 1] * az, c = -p[2 * i] * az + p[2 * i + 1] * ax; a0 = Math.min(a0, a); a1 = Math.max(a1, a); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    const a = (a0 + a1) / 2, c = (c0 + c1) / 2;
    b.obb = { ax, az, cx: a * ax - c * az, cz: a * az + c * ax, w: a1 - a0, d: c1 - c0, q: new Q4().setFromAxisAngle(UP, Math.atan2(-az, ax)) };
    return b.obb;
  }
  X.obb = obb;
  const heightOf = b => Math.max(3, b.h || 6);
  const baseOf = b => (b.base != null ? b.base : W.groundAt(b.cx, b.cz));
  // what a building does when it goes: by its kind, then by its own dice (always the same one)
  X.styleOf = function (b) {
    const h = heightOf(b), r = hash(Math.round(b.cx * 7 + b.cz * 13));
    if (h >= 17) return r < 0.82 ? 'domino' : 'balloon';
    if (b.shop) return r < 0.7 ? 'popcorn' : 'jack';
    if (b.g || h < 7) return r < 0.55 ? 'jelly' : r < 0.8 ? 'balloon' : 'stage';
    return r < 0.24 ? 'jelly' : r < 0.46 ? 'stage' : r < 0.66 ? 'jack' : r < 0.82 ? 'domino' : 'balloon';
  };

  // ------------------------------------------------------------------ cutting it up
  // corners are numbered x + 2y + 4z (0 or 1 each); a face = 4 of them, counter-clockwise from outside
  const FACES = [[5, 1, 3, 7], [0, 4, 6, 2], [6, 7, 3, 2], [0, 1, 5, 4], [4, 5, 7, 6], [1, 0, 2, 3]];   // +x -x +y -y +z -z
  const livePieces = () => downs.reduce((n, r) => n + r.chunks.length, 0);
  function cells(b, style) {
    const o = obb(b), h = heightOf(b), y0 = baseOf(b), left = Math.max(6, (LOW ? T.piecesLow : T.pieces) - livePieces()), max = Math.min(LOW ? T.perLow : T.per, left);
    const at = (a, c) => [o.cx + a * o.ax - c * o.az, o.cz + a * o.az + c * o.ax];
    const out = [];
    if (style === 'stage') {   // four boards and a roof
      const th = 0.5, side = (len, off, horiz, sg) => {
        const n = Math.max(1, Math.min(4, Math.round(len / 5))), m = h > 9 ? 2 : 1;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const u = -len / 2 + (i + 0.5) * len / n, a = horiz ? u : off, c = horiz ? off : u;
          out.push({ a, c, y: (j + 0.5) * h / m, hx: horiz ? len / n / 2 : th / 2, hy: h / m / 2, hz: horiz ? th / 2 : len / n / 2, face: horiz ? (sg > 0 ? 4 : 5) : (sg > 0 ? 0 : 1), side: [horiz ? 0 : sg, horiz ? sg : 0], off: Math.abs(off) });
        }
      };
      side(o.w, o.d / 2 - th / 2, true, 1); side(o.w, -(o.d / 2 - th / 2), true, -1); side(o.d - 2 * th, o.w / 2 - th / 2, false, 1); side(o.d - 2 * th, -(o.w / 2 - th / 2), false, -1);
      const rx = Math.max(1, Math.min(3, Math.round(o.w / 7))), rz = Math.max(1, Math.min(2, Math.round(o.d / 8)));
      for (let i = 0; i < rx; i++) for (let k = 0; k < rz; k++) out.push({ a: -o.w / 2 + (i + 0.5) * o.w / rx, c: -o.d / 2 + (k + 0.5) * o.d / rz, y: h + 0.15, hx: o.w / rx / 2, hy: 0.25, hz: o.d / rz / 2, face: 2, roof: true });
      return out;
    }
    const size = style === 'domino' ? 5.6 : 3.3;
    let nx = clamp(Math.round(o.w / size), 1, 6), nz = clamp(Math.round(o.d / size), 1, 6), ny = clamp(Math.round(h / size), 2, style === 'domino' ? 9 : 5);
    if (nx * nz < 3) { if (o.w >= o.d) nx = Math.max(nx, 3); else nz = Math.max(nz, 3); }
    if (b.g) { if (nx < 2) nx = 2; if (nz < 2) nz = 2; if (nx % 2 && o.w < o.d) nx++; if (nz % 2 && o.w >= o.d) nz++; }   // a gable needs an edge along its ridge
    const least = b.g ? 2 : 1;
    while (nx * ny * nz > max && nx + ny + nz > 2 * least + 1) { const sx = o.w / nx, sy = h / ny, sz = o.d / nz; if (ny > 1 && sy <= sx && sy <= sz) ny--; else if (nx > least && (sx <= sz || nz <= least)) nx--; else if (nz > least) nz--; else if (ny > 1) ny--; else break; }
    const inP = (a, c) => { const q = at(a, c); return W.inRings(b.rings, q[0], q[1]); };
    const keep = [];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {   // cells of the box that aren't the building (an L, a U) are left out
      const a = -o.w / 2 + (i + 0.5) * o.w / nx, c = -o.d / 2 + (k + 0.5) * o.d / nz, e = o.w / nx * 0.28, f = o.d / nz * 0.28;
      keep[i * nz + k] = (inP(a, c) ? 2 : 0) + (inP(a - e, c - f) ? 1 : 0) + (inP(a + e, c - f) ? 1 : 0) + (inP(a + e, c + f) ? 1 : 0) + (inP(a - e, c + f) ? 1 : 0) >= 2;
    }
    if (!keep.some(v => v)) keep.fill(true);
    const K = (i, k) => i >= 0 && k >= 0 && i < nx && k < nz && keep[i * nz + k];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (!K(i, k)) continue;
      const cell = { a: -o.w / 2 + (i + 0.5) * o.w / nx, c: -o.d / 2 + (k + 0.5) * o.d / nz, y: (j + 0.5) * h / ny, hx: o.w / nx / 2, hy: h / ny / 2, hz: o.d / nz / 2, j,
        ext: [!K(i + 1, k), !K(i - 1, k), j === ny - 1, false, !K(i, k + 1), !K(i, k - 1)] };
      if (b.g && j === ny - 1) cell.top = [0, 1, 2, 3].map(n => { const q = at(cell.a + (n & 1 ? 1 : -1) * cell.hx * 0.98, cell.c + (n & 2 ? 1 : -1) * cell.hz * 0.98); return Math.max(0, W.roofTop(b, q[0], q[1]) - y0 - h); });
      out.push(cell);
    }
    return out;
  }
  function makeMesh(b, list, style) {
    const o = obb(b), n = list.length, FH = W.FLOOR_H, WW = W.WIN_W, fc = b.fac || { wa: [2, 7, 0], wc: 0xb0a490, rc: 0x8c8b88 };
    const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), col = new Float32Array(n * 72), uv = new Float32Array(n * 48), wa = new Float32Array(n * 72);
    const idx = [[], [], []], wc = new THREE.Color(fc.wc), rc = new THREE.Color(fc.rc), h0 = heightOf(b);
    const uK = L => Math.max(1, Math.round(L / WW)) / L / 4;   // whole windows per side, like addWalls
    list.forEach((c, ci) => {
      const L = c.local = [];   // the 8 corners round the piece's centre
      for (let k = 0; k < 8; k++) { const x = k & 1 ? 1 : -1, y = k & 2 ? 1 : -1, z = k & 4 ? 1 : -1; L.push(x * c.hx, y * c.hy + (y > 0 && c.top ? c.top[(k & 1) + (k & 4 ? 2 : 0)] : 0), z * c.hz); }
      FACES.forEach((f, fi) => {
        // two broken sides in three still wear the house's own wall: it falls apart into bits of a house, with something silly inside (2026-12-26: "green cubes with stickers")
        const wall = c.ext && style !== 'domino' && fi !== 2 && fi !== 3 && hash(ci * 6 + fi + 0.5) < T.wallShare;
        const ext = c.ext ? c.ext[fi] || wall : c.face === fi, kind = !ext ? 1 : fi === 2 ? 2 : 0, base = ci * 24 + fi * 4;
        f.forEach((k, vi) => {
          const v = base + vi, lx = L[k * 3], ly = L[k * 3 + 1], lz = L[k * 3 + 2], a = c.a + lx, cc = c.c + lz, y = c.y + ly;
          const C = kind === 2 ? rc : wc, dk = kind === 0 ? 0.72 + 0.28 * Math.min(1, y / 7) : 1;
          col[v * 3] = C.r * dk; col[v * 3 + 1] = C.g * dk; col[v * 3 + 2] = C.b * dk;
          wa[v * 3] = fc.wa[0]; wa[v * 3 + 1] = fc.wa[1]; wa[v * 3 + 2] = fc.wa[2];
          if (kind === 1) { uv[v * 2] = (fi < 2 ? cc : a) / (FH * 2); uv[v * 2 + 1] = (fi === 2 || fi === 3 ? cc : y) / (FH * 2); }
          else { uv[v * 2] = fi === 4 ? (a + o.w / 2) * uK(o.w) : fi === 5 ? (o.w / 2 - a) * uK(o.w) : fi === 0 ? (o.d / 2 - cc) * uK(o.d) : (cc + o.d / 2) * uK(o.d); uv[v * 2 + 1] = Math.min(y, h0) / FH / 4; }
        });
        idx[kind].push(base, base + 1, base + 2, base, base + 2, base + 3);
      });
    });
    const g = new THREE.BufferGeometry();
    const dyn = (name, arr, sz) => { const at = new THREE.BufferAttribute(arr, sz); g.setAttribute(name, at); return at; };
    dyn('position', pos, 3).setUsage(THREE.DynamicDrawUsage); dyn('normal', nor, 3).setUsage(THREE.DynamicDrawUsage); dyn('color', col, 3); dyn('uv', uv, 2); dyn('wa', wa, 3); dyn('cs', new Float32Array(n * 24), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(idx[0].concat(idx[1], idx[2]));
    let s = 0; idx.forEach((l, k) => { if (l.length) g.addGroup(s, l.length, k); s += l.length; });
    g.boundingSphere = new THREE.Sphere(new V3(b.cx, baseOf(b) + h0 / 2, b.cz), Math.max(o.w, o.d, h0) + 60);
    const m = new THREE.Mesh(g, MATS[style]);
    m.castShadow = m.receiveShadow = !LOW;
    return m;
  }
  // every piece's corners to where it is now: turn, squash (straight up and down in the world), move, then the building's own bend
  const _c8 = new Float32Array(24);
  function draw(rec) {
    const pos = rec.mesh.geometry.attributes.position, nor = rec.mesh.geometry.attributes.normal, PA = pos.array, NA = nor.array;
    rec.chunks.forEach((c, ci) => {
      const q = c.m.quaternion, p = c.m.position, L = c.local, k = c.size, sy = k * (1 - c.sq), sx = k * (1 + c.sq * 0.6);
      for (let i = 0; i < 8; i++) {
        _v.set(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]).applyQuaternion(q);
        _v.x = _v.x * sx + p.x; _v.y = _v.y * sy + p.y; _v.z = _v.z * sx + p.z;
        if (rec.warp) rec.warp(_v);
        _c8[i * 3] = _v.x; _c8[i * 3 + 1] = _v.y; _c8[i * 3 + 2] = _v.z;
      }
      for (let f = 0; f < 6; f++) {
        const F4 = FACES[f], a = F4[0] * 3, b = F4[1] * 3, d = F4[3] * 3, o = (ci * 24 + f * 4) * 3;
        const ux = _c8[b] - _c8[a], uy = _c8[b + 1] - _c8[a + 1], uz = _c8[b + 2] - _c8[a + 2], vx = _c8[d] - _c8[a], vy = _c8[d + 1] - _c8[a + 1], vz = _c8[d + 2] - _c8[a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
        for (let v = 0; v < 4; v++) { const s = F4[v] * 3, t = o + v * 3; PA[t] = _c8[s]; PA[t + 1] = _c8[s + 1]; PA[t + 2] = _c8[s + 2]; NA[t] = nx; NA[t + 1] = ny; NA[t + 2] = nz; }
      }
    });
    pos.needsUpdate = nor.needsUpdate = true;
  }

  // ------------------------------------------------------------------ knocking one down
  // o: {from: {x, z}, dir: {x, z} (which way a tower falls), style, why}
  function start(b, o) {
    o = o || {};
    if (!alive || !b || b.gone || safe(b)) return null;
    const style = o.style || X.styleOf(b), list = cells(b, style), h = heightOf(b), y0 = baseOf(b), ob = obb(b);
    if (!W.smashBuilding(b, true)) return null;
    healCrack(b); unwrong(b);
    const rec = { b, t: 0, style, phase: 'act', at: 0, chunks: [], warp: null, y0, h, ob, hits: 0, from: o.from || { x: b.cx, z: b.cz }, why: o.why || '', src: F.source() };
    rec.mesh = makeMesh(b, list, style); W.scene.add(rec.mesh);
    for (const c of list) {
      const x = ob.cx + c.a * ob.ax - c.c * ob.az, z = ob.cz + c.a * ob.az + c.c * ob.ax;
      const ch = { m: { position: new V3(x, y0 + c.y, z), quaternion: ob.q.clone() }, home: new V3(x, y0 + c.y, z), local: c.local, hx: c.hx, hy: c.hy, hz: c.hz, half: c.hy, r: Math.max(c.hx, c.hy, c.hz), layer: c.j || 0, side: c.side, off: c.off, roof: c.roof,
        v: new V3(), w: new V3(), state: 'hold', size: 1, sq: 0, sqv: 0, soft: style === 'jelly' ? 1 : style === 'popcorn' ? 0.6 : style === 'balloon' ? 0.5 : 0.12, back: TH.restSecs + Math.random() * Math.max(1, TH.rebuild - TH.restSecs - TH.flySecs[1] - 2), dur: rnd(TH.flySecs[0], TH.flySecs[1]), bt: 0, kick: 0, pops: 2, rec };
      rec.chunks.push(ch);
    }
    if (style === 'domino') {   // it falls away from whoever pushed it, or onto the neighbour nearest to that line
      let dx = o.dir ? o.dir.x : b.cx - rec.from.x, dz = o.dir ? o.dir.z : b.cz - rec.from.z, l = Math.hypot(dx, dz);
      if (l < 0.5) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); l = 1; }
      dx /= l; dz /= l;
      let best = null, bs = 0.35;
      for (const n of W.standingNear(b.cx, b.cz, h)) { if (n === b) continue; const ex = n.cx - b.cx, ez = n.cz - b.cz, d = Math.hypot(ex, ez) || 1, cs = (ex * dx + ez * dz) / d; if (d < h * 0.95 && cs > bs) { bs = cs; best = n; } }
      if (best && !o.dir) { dx = best.cx - b.cx; dz = best.cz - b.cz; l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
      rec.dir = { x: dx, z: dz };
      rec.pivot = { x: b.cx, z: b.cz, d: Math.abs(dx * ob.ax + dz * ob.az) * ob.w / 2 + Math.abs(-dx * ob.az + dz * ob.ax) * ob.d / 2 };
    }
    downs.push(rec);
    rec.actT = { jelly: 1.15, domino: 9, popcorn: 0.9, balloon: 1.1, stage: 0.7, jack: 1.0 }[style] || 0.8;
    draw(rec);
    if (F.mine()) { if (G.rubble) G.rubble.onWreck(b); api.bump('houses_down'); if (G.life) G.life.wrecked(); api.bump('wreck_' + style); }
    const p = P(), near = Math.hypot(b.cx - p.x, b.cz - p.z);
    W.burst(b.cx, y0 + 1, b.cz, '💨', 7, { spread: Math.max(ob.w, ob.d) * 0.6, up: 2.5, size: 1.3, life: 1.2, grav: -1 });
    if (near < 90) { W.pop(b.cx, y0 + h + 1.5, b.cz, pick(TX.START[style]), TX.COL[style], clamp(near / 22, 1, 3)); if (near < 60) sfx(style === 'jelly' || style === 'balloon' ? 'squeak' : 'thump'); }
    chainUp(b, o.why);
    if (G.build && G.build.onWreck && F.mine()) G.build.onWreck(b, near);
    if (o.why === 'you' || o.why === 'gun' || o.why === 'car' || near < 45) residents(rec);
    return rec;
  }
  // the show is over, the pieces are free
  function burst(rec) {
    const { b, style, y0, h, from } = rec;
    rec.phase = 'go'; rec.warp = null;
    const p = P(), near = Math.hypot(b.cx - p.x, b.cz - p.z);
    if (near < 120) { W.shake(near < 45 ? 0.6 * (1 - near / 45) : 0); sfx(style === 'balloon' ? 'whoosh' : style === 'popcorn' ? 'pop' : 'boom'); }
    for (const c of rec.chunks) {
      const ox = c.home.x - (style === 'jack' || style === 'jelly' ? b.cx : from.x), oz = c.home.z - (style === 'jack' || style === 'jelly' ? b.cz : from.z), ol = Math.hypot(ox, oz) || 1;
      c.w.set(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)); c.state = 'fly';
      if (style === 'jelly') { const s = rnd(4, 10); c.v.set(ox / ol * s, rnd(4, 11) + c.layer * 1.5, oz / ol * s); c.w.multiplyScalar(0.6); }
      else if (style === 'popcorn') { c.state = 'wait'; c.popAt = Math.random() * 1.5; }
      else if (style === 'balloon') { c.state = 'float'; c.alt = c.home.y + rnd(3, 6) + c.layer * 3.5 + Math.random() * 6; c.v.set(rnd(-0.8, 0.8), 0, rnd(-0.8, 0.8)); c.w.set(rnd(-0.15, 0.15), rnd(-0.4, 0.4), rnd(-0.15, 0.15)); c.ph = Math.random() * 6; }
      else if (style === 'stage') {
        if (c.roof) c.v.set(rnd(-3, 3), rnd(11, 16), rnd(-3, 3));
        else {
          const o = rec.ob, sx = c.side[0] * o.ax - c.side[1] * o.az, sz = c.side[0] * o.az + c.side[1] * o.ax;
          c.state = 'hinge'; c.ht = -Math.random() * 0.12; c.hd = { x: sx, z: sz };
          c.pv = { x: c.home.x, y: y0 + 0.1, z: c.home.z };
          const n = W.buildingAt(c.home.x + sx * (h * 0.5), c.home.z + sz * (h * 0.5), 0.1); c.hmax = n && n !== b ? 0.5 : Math.PI / 2;   // a neighbour in the way: it only leans on it
        }
      } else if (style === 'jack') { const top = c.layer === Math.max(...rec.chunks.map(k => k.layer)); const s = top ? rnd(2, 5) : rnd(5, 10); c.v.set(ox / ol * s, top ? rnd(16, 21) : rnd(3, 7), oz / ol * s); if (!top) c.w.multiplyScalar(0.5); }
      else { const s = rnd(3, 9); c.v.x += ox / ol * s; c.v.z += oz / ol * s; c.v.y += rnd(2, 8); }
    }
    W.burst(b.cx, y0 + h * 0.5, b.cz, pick(TX.PUFF[style]), 12, { spread: Math.max(rec.ob.w, rec.ob.d) * 0.6, up: 8, size: 1.1 });
    if (style === 'stage' || style === 'jack') guy(rec, style);
    if (style === 'stage' && near < Math.max(rec.ob.w, rec.ob.d) / 2 + h && near > 2) setTimeout(() => { if (alive && !F.dying) { word('LUCKY!', 'mint', 'The window went right over you'); } }, 900);
  }

  // ------------------------------------------------------------------ the acts (before it breaks)
  function act(rec, dt) {
    const s = rec.style, t = rec.at += dt, h = rec.h, y0 = rec.y0;
    if (s === 'jelly') {
      const a = Math.min(1, t * 1.6) * (t > 0.95 ? 1.5 : 1), w = t * 13, cx = rec.b.cx, cz = rec.b.cz, sq = 1 + Math.sin(t * 17) * 0.13 * a;
      rec.warp = v => { const k = clamp((v.y - y0) / h, 0, 1.4), k2 = k * k; v.x += Math.sin(w) * a * 0.17 * h * k2 + (v.x - cx) * (1 - sq) * 0.6 * k; v.z += Math.cos(w * 0.83) * a * 0.12 * h * k2 + (v.z - cz) * (1 - sq) * 0.6 * k; v.y = y0 + (v.y - y0) * sq; };
      if (t > rec.actT) burst(rec);
    } else if (s === 'balloon') {
      const k = Math.min(1, t / rec.actT), g = 1 + 0.1 * k + Math.sin(t * 14) * 0.03 * k;
      for (const c of rec.chunks) { c.size = g; c.m.position.set(rec.b.cx + (c.home.x - rec.b.cx) * g, y0 + (c.home.y - y0) * g + k * k * 1.2, rec.b.cz + (c.home.z - rec.b.cz) * g); }
      if (t > rec.actT) burst(rec);
    } else if (s === 'popcorn' || s === 'stage' || s === 'jack') {   // it rattles more and more
      const k = Math.min(1, t / rec.actT) * (s === 'stage' ? 0.07 : 0.28);
      for (const c of rec.chunks) c.m.position.set(c.home.x + rnd(-k, k), c.home.y + rnd(0, k), c.home.z + rnd(-k, k));
      if (s === 'jack') { const sq = Math.abs(Math.sin(t * 9)) * 0.1 * Math.min(1, t); rec.warp = v => { v.y = y0 + (v.y - y0) * (1 - sq); }; }
      if (t > rec.actT) burst(rec);
    } else if (s === 'domino') {   // the whole tower turns round its foot, the top a moment behind
      const fall = q => Math.min(1.62, 0.028 * (Math.exp(2.7 * Math.max(0, q)) - 1)), d = rec.dir, pv = rec.pivot, px = pv.x + d.x * pv.d, pz = pv.z + d.z * pv.d;
      _v2.set(d.z, 0, -d.x);
      let phi = fall(t);
      for (const c of rec.chunks) {
        const f = fall(t - c.layer * 0.022); _q.setFromAxisAngle(_v2, f);
        _v.set(c.home.x - px, c.home.y - y0, c.home.z - pz).applyQuaternion(_q);
        c.m.position.set(px + _v.x, y0 + _v.y, pz + _v.z); c.m.quaternion.copy(_q).multiply(rec.ob.q);
      }
      // has its edge met a roof on the way down?
      let met = null;
      for (let k = 0.5; k <= 1.001 && phi > 0.5; k += 0.25) { const r = h * k, x = px + d.x * Math.sin(phi) * r, z = pz + d.z * Math.sin(phi) * r, n = W.buildingAt(x, z, 0.1); if (n && n !== rec.b && !n.gone && y0 + Math.cos(phi) * r < baseOf(n) + heightOf(n)) { met = n; break; } }
      if (met || phi > 1.5) topple(rec, phi, px, pz);
    }
  }
  // the tower lands: everything under it takes it
  function topple(rec, phi, px, pz) {
    const { h, dir: d, y0 } = rec, wide = Math.max(4, Math.min(rec.ob.w, rec.ob.d) * 0.5 + 1), seen = new Set(), p = P();
    const sp = 9 + h * 0.25;
    for (const c of rec.chunks) { const up = clamp((c.home.y - y0) / h, 0, 1); c.v.set(d.x * Math.cos(phi) * sp * up, -Math.sin(phi) * sp * up * 0.4, d.z * Math.cos(phi) * sp * up); }
    rec.from = { x: rec.b.cx - d.x * 4, z: rec.b.cz - d.z * 4 };
    burst(rec);
    for (let s = 2; s < h; s += 4) {
      const x = px + d.x * s, z = pz + d.z * s, n = W.buildingAt(x, z, 1.5);
      W.burst(x, W.standAt(x, z) + 0.5, z, '💨', 2, { spread: 4, up: 3, size: 1.4, life: 1 });
      if (n && n !== rec.b && !seen.has(n) && seen.size < 3) { seen.add(n); X.knock(n, { from: { x: rec.b.cx, z: rec.b.cz }, dir: d, why: 'domino', delay: 0.05 + s / h * 0.4 }); }
      if (W.propNear) { const e = W.propNear(x, z, 4, { cars: true }); if (e && !e.car) W.hitProp(e, 99, d); }
    }
    const along = (x, z) => { const a = (x - px) * d.x + (z - pz) * d.z, c = Math.abs(-(x - px) * d.z + (z - pz) * d.x); return a > -1 && a < h + 2 && c < wide; };
    for (const m of F.monsters.slice()) if (!m.dead && along(m.x, m.z)) F.hitMonster(m, { dmg: T.towerDmg * D.calc.dmgMul(G.level()), type: 'stomp', knock: 8, stun: 2, word: pick(['TIMBER!', 'FLATTENED!', 'PANCAKE!']), puff: '💨' }, d);
    if (G.camp && G.camp.wreckHit) G.camp.wreckHit((x, z, r) => { const a = (x - px) * d.x + (z - pz) * d.z, c = Math.abs(-(x - px) * d.z + (z - pz) * d.x); return a > -r && a < h + r && c < wide + r; }, 'tower');
    if (along(p.x, p.z) && p.y - y0 < 6 && !F.dying && W.ride().mode === 'foot') { word(pick(['THROUGH THE WINDOW!', 'STILL STANDING!', 'IT WAS OPEN!']), 'mint'); W.player.vy = 9; W.player.grounded = false; }   // it never hurts you: you came through a window
  }

  // ------------------------------------------------------------------ the pieces
  const R1 = q => [2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.w * q.x)];   // how much of each local axis points up
  const tallOf = c => { const r = R1(c.m.quaternion); return (Math.abs(r[0]) * c.hx + Math.abs(r[1]) * c.hy + Math.abs(r[2]) * c.hz) * c.size; };
  function settle(c) {   // lie down on the nearest face
    const r = R1(c.m.quaternion), i = Math.abs(r[0]) > Math.abs(r[1]) ? (Math.abs(r[0]) > Math.abs(r[2]) ? 0 : 2) : Math.abs(r[1]) > Math.abs(r[2]) ? 1 : 2;
    _v.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(c.m.quaternion);
    _v2.set(0, _v.y < 0 ? -1 : 1, 0); _q.setFromUnitVectors(_v, _v2);
    c.q1 = _q.clone().multiply(c.m.quaternion); c.state = 'rest'; c.lie = 0; c.thrown = false; c.v.set(0, 0, 0); c.half = [c.hx, c.hy, c.hz][i] * c.size; c.still = 0;
  }
  // you on top of it?
  const onIt = (c, p) => { const q = P(), t = p.y + tallOf(c); return Math.abs(q.x - p.x) < c.r * c.size && Math.abs(q.z - p.z) < c.r * c.size && q.y > t - 0.5 && q.y < t + 1.5; };
  function tickChunk(rec, c, dt) {
    const m = c.m, p = m.position;
    if (c.kick > 0) c.kick -= dt;
    c.sqv += (-c.sq * 260 - c.sqv * 9) * dt; c.sq = clamp(c.sq + c.sqv * dt, -0.35, 0.55);
    if (c.lift) return;
    if ((c.state === 'fly' || c.state === 'float') && c.size > T.small) c.size = Math.max(T.small, c.size - dt * 0.9);   // smaller while it flies: the street stays open (toxic round 3)
    switch (c.state) {
      case 'wait':
        p.set(c.home.x + rnd(-0.2, 0.2), c.home.y, c.home.z + rnd(-0.2, 0.2));
        if ((c.popAt -= dt) <= 0) { c.state = 'fly'; c.v.set(rnd(-6, 6), rnd(13, 21), rnd(-6, 6)); c.w.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)); c.size = 1.12; if (Math.random() < 0.4) { W.burst(p.x, p.y, p.z, '🍿', 2, { spread: 1.5, up: 6, size: 0.8 }); sfx('pop'); } }
        break;
      case 'fly': {
        c.v.y -= 22 * dt; p.addScaledVector(c.v, dt);
        _e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt); _q.setFromEuler(_e); m.quaternion.multiply(_q);
        if (c.thrown && G.house) G.house.thrownHits(p, c.r, c, c.v);
        const gd = W.groundAt(p.x, p.z), hb = W.heightAt(p.x, p.z);
        if (hb && p.y < gd + hb - 0.5) {   // into a wall that still stands
          const sp = Math.hypot(c.v.x, c.v.z);
          if (sp > 8 && rec.hits < 4 && (c.thrown || rec.style === 'domino')) { rec.hits++; const n = W.buildingAt(p.x, p.z, 1); if (n) X.crack(n, c.thrown ? 1.5 : 1, { x: p.x - c.v.x * dt * 3, y: p.y, z: p.z - c.v.z * dt * 3, nx: -c.v.x / sp, nz: -c.v.z / sp }, c.thrown ? 'you' : 'chunk'); }
          p.x -= c.v.x * dt * 1.5; p.z -= c.v.z * dt * 1.5; c.v.x *= -0.45; c.v.z *= -0.45; c.thrown = false;
        }
        const g = gd + tallOf(c);
        if (p.y < g) {
          p.y = g;
          const vy = -c.v.y, el = c.soft > 0.8 ? 0.68 : c.soft > 0.5 ? 0.45 : 0.28;
          c.sqv += clamp(vy * c.soft * 0.9, 0, 9);
          if (rec.style === 'popcorn' && c.pops > 0 && Math.random() < 0.6) { c.pops--; c.v.set(rnd(-4, 4), rnd(8, 14), rnd(-4, 4)); W.burst(p.x, p.y, p.z, '🍿', 1, { spread: 1, up: 4, size: 0.8 }); }
          else if (vy > 3) { c.v.y = vy * el; c.v.x *= 0.65; c.v.z *= 0.65; c.w.multiplyScalar(0.55); if (vy > 10 && Math.random() < 0.5) W.burst(p.x, gd + 0.4, p.z, '💨', 1, { spread: c.r, up: 1.5, size: 1.1, life: 0.7 }); }
          else settle(c);
        }
        break;
      }
      case 'float': {
        const a = Math.min(1, dt * 0.7); c.ph += dt;
        p.y += (c.alt + Math.sin(c.ph * 1.1) * 0.5 - p.y) * a * 0.7; p.x += c.v.x * dt; p.z += c.v.z * dt;
        _e.set(c.w.x * dt, c.w.y * dt, c.w.z * dt); _q.setFromEuler(_e); m.quaternion.multiply(_q);
        if (rec.t >= c.back) goHome(rec, c);
        break;
      }
      case 'hinge': {   // a wall falling flat round its bottom edge
        c.ht += dt; const k = clamp(c.ht / 0.85, 0, 1), f = Math.min(c.hmax, k * k * k * 1.6);
        const lift = c.ht > 0.85 && c.hmax > 1 ? Math.max(0, Math.sin((c.ht - 0.85) * 11)) * Math.exp(-(c.ht - 0.85) * 6) * 0.22 : 0;
        _v2.set(c.hd.z, 0, -c.hd.x); _q.setFromAxisAngle(_v2, f - lift);
        _v.set(0, c.home.y - c.pv.y, 0).applyQuaternion(_q); p.set(c.pv.x + _v.x, c.pv.y + _v.y + 0.25, c.pv.z + _v.z); m.quaternion.copy(_q).multiply(rec.ob.q);
        if (!c.slam && k >= 1) { c.slam = true; W.burst(p.x, p.y + 0.3, p.z, '💨', 3, { spread: 3, up: 2, size: 1.3, life: 0.8 }); if (!rec.slam) { rec.slam = true; sfx('boom'); W.shakeAt(p.x, p.z, 0.3, 26); }
          if (c.hmax > 1) for (const f2 of F.monsters.slice()) if (!f2.dead && Math.hypot(f2.x - p.x, f2.z - p.z) < c.r + 1) F.hitMonster(f2, { dmg: T.wallDmg * D.calc.dmgMul(G.level()), type: 'stomp', knock: 3, stun: 1.5, word: 'WALLOPED!', puff: '💨' }, c.hd); }
        if (c.ht > 1.7) { c.state = 'rest'; c.q1 = m.quaternion.clone(); c.lie = 1; c.half = 0.25; c.stay = true; c.still = 0; }
        break;
      }
      case 'rest':
        if (c.lie < 1 && c.q1) { c.lie = Math.min(1, c.lie + dt * 4); m.quaternion.slerp(c.q1, Math.min(1, dt * 14)); const g = W.groundAt(p.x, p.z) + c.half; p.y += (g - p.y) * Math.min(1, dt * 14); }
        if (rec.t >= c.back) goHome(rec, c);
        else if ((c.still += dt) > T.lie && !onIt(c, p)) { c.state = 'sink'; c.deep = (tallOf(c) * 2 + 0.4); c.still = 0; }
        break;
      case 'sink':   // the street swallows it, with a wobble; it comes back up when its building does
        c.still += dt; p.y -= c.deep * dt / 1.1; c.sqv += dt * 14;
        if (c.still > 1.1) { c.state = 'puff'; c.size = 0; c.hold = 0; c.stay = false; p.y = W.groundAt(p.x, p.z); if (Math.random() < 0.4) W.burst(p.x, p.y + 0.3, p.z, '💨', 1, { spread: 0.8, up: 1.5, size: 0.7, life: 0.6 }); }
        break;
      case 'puff':   // out of the way of a MEGA's open heart (X.clearAt): gone until its time to go home
        c.size = Math.max(0, c.size - dt * 6);
        if (rec.t >= c.back && now() > c.hold) goHome(rec, c);
        break;
      case 'home': {   // floating back on an arc, slowing into place
        c.bt += dt; const k = Math.min(1, c.bt / c.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        p.lerpVectors(c.from, c.home, e); p.y += Math.sin(Math.PI * e) * 4; m.quaternion.slerpQuaternions(c.q0, rec.ob.q, e); c.size = c.s0 + (1 - c.s0) * e * e;   // small on its way, full size when it clicks in
        if (Math.random() < dt) W.burst(p.x, p.y, p.z, '✨', 1, { spread: 0.6, up: 0.6, size: 0.4, life: 0.6 });
        if (k >= 1) { c.state = 'set'; c.size = 1; p.copy(c.home); m.quaternion.copy(rec.ob.q); c.sqv += rec.fast ? 7 : 2; }
        break;
      }
      default: break;
    }
    if (c.state === 'rest' || c.state === 'float') kickCheck(c, p);
  }
  // no loose piece within R of a MEGA's open heart (2026-12-25: a fruit block as big as a van sat on it and 12 punches did nothing)
  X.clearAt = function (x, z, R) {
    let n = 0;
    for (const rec of downs) {
      if (rec.gone || rec.phase !== 'go') continue;
      for (const c of rec.chunks) {
        const p = c.m.position;
        if (c.state === 'set' || c.lift || Math.hypot(p.x - x, p.z - z) > R + c.r * 1.3 || p.y - c.r * 1.5 > W.groundAt(x, z) + R) continue;
        c.hold = now() + 1; if (c.state === 'puff') continue;
        c.state = 'puff'; c.thrown = c.stay = false; c.v.set(0, 0, 0); rec.still = false;
        if (n++ < 6) W.burst(p.x, p.y, p.z, '💨', 3, { spread: c.r, up: 2, size: 1.4, life: 0.7 });
      }
    }
    if (n) sfx('pop');
    return n;
  };
  function goHome(rec, c) { c.state = 'home'; c.s0 = c.size; c.from = c.m.position.clone(); c.q0 = c.m.quaternion.clone(); c.bt = 0; c.dur = Math.min(c.dur, Math.max(1.2, TH.rebuild - 1 - rec.t)); }
  // run or drive into a piece: off it goes (and it hits figments like a thrown one)
  function kickCheck(c, p) {
    const u = W.player, me = u.pos, car = W.ride().mode === 'drive', v = car ? Math.abs(u.speed) : Math.hypot(u.vel.x, u.vel.z);
    if (c.kick > 0 || c.stay || v < (car ? 5 : 4)) return;
    const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), t = tallOf(c);
    if (d > c.r * c.size * 0.75 + (car ? 1.6 : 0.5) || me.y > p.y + t * 0.5 || me.y + 1.6 < p.y - t) return;
    const vx = u.vel.x / (Math.hypot(u.vel.x, u.vel.z) || 1), vz = u.vel.z / (Math.hypot(u.vel.x, u.vel.z) || 1);
    if (dx * vx + dz * vz < 0) return;
    const k = car ? v * 1.15 : 7 + v * 0.7;
    c.src = F.active() ? null : { t: -1e9 };   // thrown into it, hands off: not your kick
    c.kick = 0.5; c.state = 'fly'; c.thrown = true; c.hit = null; c.v.set((vx * 0.8 + dx / (d || 1) * 0.4) * k, car ? 5 + v * 0.2 : 6.5, (vz * 0.8 + dz / (d || 1) * 0.4) * k); c.w.set(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)); c.sqv += 4 * c.soft;
    if (car) u.speed *= 0.9;
    W.pop(p.x, p.y + 1.2, p.z, pick(TX.KICK), '#ffc21f', 0.8); sfx(c.soft > 0.5 ? 'squeak' : 'thump'); api.bump('chunkkicks');
  }
  // standing on pieces (W.plats: cft-world foot physics)
  const _f = { y: 0, vx: 0, vz: 0, land: null }, lensL = [], _lq = new Q4(), _lv = new V3(); let lensN = 0;
  const plat = {
    floor(x, z, y) {
      let best = null;
      for (const rec of downs) {
        if (rec.phase !== 'go' || Math.abs(rec.b.cx - x) > 70 || Math.abs(rec.b.cz - z) > 70) continue;
        for (const c of rec.chunks) {
          if (c.state === 'set' || c.lift || c.state === 'wait' || c.state === 'hinge' || c.state === 'puff' || c.state === 'sink') continue;
          const p = c.m.position, rr = (c.stay ? c.r : c.r * 0.85) * c.size;
          if (Math.abs(p.x - x) > rr || Math.abs(p.z - z) > rr) continue;
          const top = p.y + tallOf(c) * (1 - c.sq);
          if (y < top - 0.75 || (best && top <= best.y)) continue;
          _f.y = top; _f.vx = c.state === 'float' ? c.v.x : 0; _f.vz = c.state === 'float' ? c.v.z : 0; _f.c = c; best = _f;
        }
      }
      if (best) best.land = landOn;
      return best;
    },
    // the camera (cft-world camRoom) keeps out of pieces: lens() collects those near you, inLens() asks about one point
    lens(x, y, z, r) {
      lensN = 0;
      for (const rec of downs) {
        if (rec.gone || rec.phase !== 'go' || Math.abs(rec.b.cx - x) > 70 || Math.abs(rec.b.cz - z) > 70) continue;
        for (const c of rec.chunks) { const p = c.m.position, R = r + c.r; if (c.state !== 'fly' && c.state !== 'puff' && c.r * c.size > 0.8 && Math.abs(p.x - x) < R && Math.abs(p.y - y) < R && Math.abs(p.z - z) < R) lensL[lensN++] = c; }
      }
      return lensN;
    },
    inLens(x, y, z) {
      for (let i = 0; i < lensN; i++) {
        const c = lensL[i], p = c.m.position, dx = x - p.x, dy = y - p.y, dz = z - p.z, R = c.r * 1.75 + 0.35;
        if (dx * dx + dy * dy + dz * dz > R * R) continue;
        _lq.copy(c.m.quaternion).invert(); _lv.set(dx, dy, dz).applyQuaternion(_lq);
        if (Math.abs(_lv.x) < c.hx * c.size + 0.35 && Math.abs(_lv.y) < c.hy * c.size + 0.35 && Math.abs(_lv.z) < c.hz * c.size + 0.35) return true;
      }
      return false;
    },
  };
  // ---- a piece between the lens and you fades all over; when you or the lens are among the boxes, so do all of those round you
  // (2026-12-25, toxic round 4: "I was inside a set box and saw only painted sky"). c.veil 0..1 -> the mesh's `cs` (cft-world seeThrough 'piece')
  const boxDist = (c, x, y, z) => { const p = c.m.position; _lv.set(x - p.x, y - p.y, z - p.z).applyQuaternion(_lq); const a = Math.max(0, Math.abs(_lv.x) - c.hx * c.size), b = Math.max(0, Math.abs(_lv.y) - c.hy * c.size), d = Math.max(0, Math.abs(_lv.z) - c.hz * c.size); return Math.sqrt(a * a + b * b + d * d); };
  const segDist = (c, a, b) => { let m = 1e9; _lq.copy(c.m.quaternion).invert(); for (let i = 0; i <= 8; i++) { const k = i / 8; m = Math.min(m, boxDist(c, a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k)); } return m; };
  const chest = new V3();
  function veil(dt) {
    if (!downs.length) return;
    const me = P(), eye = W.camera.position, foot = W.ride().mode === 'foot' && !W.cine; chest.set(me.x, me.y + W.charH(1), me.z);
    for (const rec of downs) {
      if (rec.gone) continue;
      const at = rec.mesh.geometry.attributes.cs, ob = rec.ob, dx = me.x - ob.cx, dz = me.z - ob.cz, near = foot && Math.hypot(dx, dz) < 45;
      let among = near && rec.phase === 'act' && Math.abs(dx * ob.ax + dz * ob.az) < ob.w / 2 + 0.5 && Math.abs(-dx * ob.az + dz * ob.ax) < ob.d / 2 + 0.5 && me.y < rec.y0 + rec.h - 0.5;
      const close = c => near && c.state !== 'set' && c.state !== 'puff' && !c.lift && Math.hypot(c.m.position.x - me.x, c.m.position.z - me.z) < 16 + c.r;
      if (near) for (const c of rec.chunks) { c.gap = close(c) ? segDist(c, eye, chest) : 1e9; if (c.gap < 0.01 && !among) { among = boxDist(c, chest.x, chest.y, chest.z) < 0.05 || boxDist(c, eye.x, eye.y, eye.z) < 0.05; } }
      let up = false;
      rec.chunks.forEach((c, i) => {
        const to = near && c.gap < (among ? 4 : 0.35) ? 1 : 0; let v = c.veil || 0; if (v === to) return;
        v += (to - v) * Math.min(1, dt * 14); if (to && c.gap < 0.01 && (_lq.copy(c.m.quaternion).invert(), boxDist(c, eye.x, eye.y, eye.z) < 0.05)) v = 1;   // the lens is in it: gone at once
        if (Math.abs(v - to) < 0.02) v = to; c.veil = v; at.array.fill(v, i * 24, i * 24 + 24); up = true;
      });
      if (up) at.needsUpdate = true;
    }
  }
  const boxed = q => downs.some(r => !r.gone && r.chunks.some(c => c.state !== 'set' && c.state !== 'puff' && !(c.veil > 0.8) && (_lq.copy(c.m.quaternion).invert(), boxDist(c, q.x, q.y, q.z) < 0.01)));
  function landOn(fall) {
    const c = _f.c; if (!c) return 0;
    c.sqv += clamp(fall * c.soft * 1.1, 0, 9);
    if (c.soft > 0.8) { sfx('squeak'); W.pop(c.m.position.x, _f.y + 0.6, c.m.position.z, 'BOING!', '#7dffb0', 0.8); return Math.max(13, Math.min(21, fall * 0.95)); }
    if (c.soft > 0.55) return fall > 5 ? Math.max(9, fall * 0.6) : 0;
    if (c.state === 'float') { c.alt = Math.max(c.alt, c.m.position.y) + 0.8; return 0; }
    return 0;
  }
  if (W.plats) W.plats.push(plat);

  // ------------------------------------------------------------------ cracks
  // dark lines that darken the wall they are in (multiplied, so always the wall's own colour, by day and by night) and, for the
  // first moment, a thin pink glow in the same lines (2026-12-25, toxic round 4). Never wider than T.crackSize, never past the wall's edge.
  const [crackTex, glowTex] = (() => {
    const arms = [], arm = (x, y, a, l, w) => { const p = [[x, y]]; arms.push([p, w]); const a0 = a; for (let i = 0; i < 6; i++) { a = a0 + rnd(-0.75, 0.75); x += Math.cos(a) * l / 6; y += Math.sin(a) * l / 6; p.push([x, y]); if (w > 3 && i && i < 4 && Math.random() < 0.45) arm(x, y, a0 + pick([-0.9, 0.9]), l * 0.4, w * 0.5); } };
    for (let i = 0; i < 6; i++) arm(128 + rnd(-5, 5), 128 + rnd(-5, 5), i * 1.047 + rnd(-0.3, 0.3), rnd(80, 124), 4.5);
    const tex = (bg, passes) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
      for (const [col, k, blur] of passes) { g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = blur; for (const [p, w] of arms) for (let i = 1; i < p.length; i++) { g.lineWidth = Math.max(1, w * k * (1 - i / 9)); g.beginPath(); g.moveTo(p[i - 1][0], p[i - 1][1]); g.lineTo(p[i][0], p[i][1]); g.stroke(); } }
      const t = new THREE.CanvasTexture(c); if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
    return [tex('#ffffff', [['rgba(110,100,95,.22)', 3, 8], ['#4b423e', 1, 0]]), tex('#000000', [['#ff5cc8', 0.7, 5]])];
  })();
  const flat = { transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
  const CRACK_M = W.seeThrough(new THREE.MeshBasicMaterial(Object.assign({ map: crackTex, blending: THREE.MultiplyBlending }, flat)));
  const GLOW_M = new THREE.MeshBasicMaterial(Object.assign({ map: glowTex, blending: THREE.AdditiveBlending }, flat)), glows = [];
  const CRACK_G = new THREE.PlaneGeometry(1, 1);
  const need = b => clamp(2.2 + heightOf(b) * Math.sqrt(obb(b).w * obb(b).d) / 130, 2.5, T.crackMax);
  const safe = b => !!(G.build && G.build.isBase && G.build.isBase(b));
  // at: {x, y, z, nx, nz} on the wall (ny = 1: on the roof). A crack more; enough of them and it goes. -> 'crack' | 'down' | null
  X.crack = function (b, amt, at, why) {
    if (!alive || !b || b.gone || queue.some(q => q.b === b)) return null;
    if (safe(b)) { if (why === 'you') W.pop(at.x, at.y + 1, at.z, 'NOT MY BASE!', '#7dffb0', 0.8); return null; }
    let k = cracks.get(b.id);
    if (!k) { k = { b, n: 0, marks: [] }; cracks.set(b.id, k); }
    k.n += amt; k.t = now();
    const stage = Math.min(3, Math.floor(k.n / need(b) * 3)), y = at.y;
    W.burst(at.x, y, at.z, '🧱', 3, { spread: 2, up: 3.5, size: 0.4 });
    if (k.n >= need(b)) {
      X.knock(b, { from: { x: at.x + (at.nx || 0) * 3, z: at.z + (at.nz || 0) * 3 }, why, delay: 0 });
      return 'down';
    }
    if (k.marks.length < 4) {
      const m = new THREE.Mesh(CRACK_G, CRACK_M), base = baseOf(b), top = base + heightOf(b), q = at.ny ? null : wallPoint(b, at.x, at.z), j = k.marks.length ? 0.8 : 0;   // the next ones land beside the first
      let max = T.crackSize[1];
      if (q) {   // all of it on this wall: not round the corner, not over the roof's edge
        max = Math.min(max, q.L - 0.2, top - base - 0.4); const s = clamp(q.s + rnd(-j, j), max / 2, q.L - max / 2), wy = clamp(y + rnd(-j, j) * 0.6, base + max / 2 + 0.1, top - max / 2 - 0.1), sg = (at.nx || 0) * q.nx + (at.nz || 0) * q.nz < 0 ? -1 : 1;
        m.position.set(q.x + q.dx * (s - q.s) + q.nx * sg * 0.08, wy, q.z + q.dz * (s - q.s) + q.nz * sg * 0.08); m.rotation.y = Math.atan2(q.nx * sg, q.nz * sg);
      } else { m.position.set(at.x, y + 0.08, at.z); m.rotation.x = -Math.PI / 2; }
      if (max > 0.5) {
        m.rotation.z = Math.random() * 6; m.scale.setScalar(0.1); m.userData.max = max; m.userData.to = Math.min(max, T.crackSize[0] + Math.min(0.5, amt * 0.3)); W.scene.add(m); k.marks.push(m);
        const g = new THREE.Mesh(CRACK_G, GLOW_M.clone()); g.position.z = 0.01; g.renderOrder = 1; m.add(g); glows.push({ g, t: 0 });
      }
    }
    for (const m of k.marks) m.userData.to = Math.min(m.userData.max, m.userData.to + T.crackGrow);
    if (why === 'you' || why === 'car') { W.pop(at.x, y + 1.3, at.z, TX.CRACK[Math.min(2, stage)], '#ff9be0', 0.9); if (!at.ny) { W.shake(0.12); if (G.sfx && G.sfx.bonk) G.sfx.bonk(); } }   // ny: you landed on its roof, that is no blow
    return 'crack';
  };
  function healCrack(b) { const k = cracks.get(b.id); if (!k) return; for (const m of k.marks) W.scene.remove(m); cracks.delete(b.id); }
  // the wall nearest to (x, z) of building b: the point on it and the way it faces
  function wallPoint(b, x, z) {
    let bd = 1e9, r = null;
    for (const p of b.rings) for (let i = 0, n = p.length / 2; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], dx = p[2 * j] - x1, dz = p[2 * j + 1] - z1, L = dx * dx + dz * dz; if (L < 0.01) continue;
      const t = clamp(((x - x1) * dx + (z - z1) * dz) / L, 0, 1), cx = x1 + dx * t, cz = z1 + dz * t, d = Math.hypot(x - cx, z - cz);
      if (d < bd) { const l = Math.sqrt(L); bd = d; r = { x: cx, z: cz, nx: -dz / l, nz: dx / l, d, L: l, s: t * l, dx: dx / l, dz: dz / l }; }
    }
    return r;
  }
  X.wallPoint = wallPoint;
  // something huge landed here (cft-wacky: the giant's jump, the kitten's pounce): the nearest n buildings within r crack
  X.quake = function (x, y, z, r, amt, n) {
    for (const b of W.standingNear(x, z, r).slice(0, n)) { const q = wallPoint(b, x, z); if (q && !safe(b)) X.crack(b, amt, { x: q.x, y, z: q.z, nx: q.nx, nz: q.nz }, 'quake'); }
  };
  // your own two hands: a bonk with nothing else in front of it (cft-fun F.attack)
  X.bonk = function (p, f, w) {
    const r = Math.min(3, (w.reach || 2)), x = p.x + f.x * r, z = p.z + f.z * r, b = W.buildingAt(x, z, 0.1) || W.buildingAt(p.x + f.x, p.z + f.z, 0.8);
    if (!b) return false;
    const q = wallPoint(b, p.x, p.z); if (!q || q.d > r + 1.2 || q.nx * f.x + q.nz * f.z > -0.2) return false;
    F.combo = 0;
    X.crack(b, T.bonk, { x: q.x, y: p.y + W.charH(1.2), z: q.z, nx: q.nx, nz: q.nz }, 'you');
    return true;
  };
  G.hook('onCarWall', (v, x, z) => {   // a car into a wall
      if (v < 9) return null;
      const b = W.buildingAt(x, z, 3.5); if (!b || (X.carT || 0) > now()) return null;
      X.carT = now() + 0.5;
      const q = wallPoint(b, x, z) || { x, z, nx: 0, nz: 0 };
      const r = X.crack(b, v * T.car, { x: q.x, y: W.groundAt(x, z) + 1.2, z: q.z, nx: q.nx, nz: q.nz }, 'car');
      if (r === 'down') W.player.speed = Math.max(W.player.speed, 8);
      return r;   // 'down' = you go through it: no crash (cft-world.js carWall)
  }, 'wreck');
  G.hook('onPropBounce', (e, n) => {   // stomping on a roof
    if (!e || e.k !== 'roof') return;
    const b = W.buildingAt(e.x, e.z, 0.1); if (b) X.crack(b, T.stomp * Math.min(2, 1 + n * 0.2), { x: e.x, y: P().y, z: e.z, ny: 1 }, 'you');
  }, 'wreck');
  // a MEGA figment walks or stomps here (cft-camp): what stands in its way goes, now and then
  X.mega = function (m, x, z, r, sure) {
    if (!sure && (m.wreckT || 0) > now()) return false;
    const b = W.standingNear(x, z, r).find(q => !safe(q)); if (!b) return false;
    m.wreckT = now() + T.megaEvery;
    F.byWorld(() => X.knock(b, { from: { x: m.x, z: m.z }, why: 'mega' }));
    return true;
  };

  // ------------------------------------------------------------------ the queue, the chain
  X.knock = function (b, o) { if (!b || b.gone || safe(b) || queue.some(q => q.b === b)) return false; if (downs.length + queue.length >= (LOW ? T.maxLow : T.max)) return false; queue.push({ b, o: o || {}, t: (o && o.delay) || 0, src: F.source() }); return true; };   // src: whose doing (cft-fun F.mine)
  function queueTick(dt) {
    qT -= dt;
    for (const q of queue) q.t -= dt;
    if (qT > 0) return;
    const i = queue.findIndex(q => q.t <= 0); if (i < 0) return;
    const q = queue.splice(i, 1)[0]; qT = T.gap; F.by(q.src, () => start(q.b, q.o));
  }
  function chainUp(b, why) {
    chain.n++; chain.t = T.chainSecs; chain.you = chain.you || why === 'you' || why === 'gun' || why === 'car' || why === 'quake';
    const p = P(); if (Math.hypot(b.cx - p.x, b.cz - p.z) > 150) return;
    if (G.chaos && chain.you) G.chaos.add('smash', 1 + Math.min(4, chain.n), F.worth('house'));   // what a MEGA knocks over isn't your mayhem
    const L = TX.CHAIN.filter(q => q[0] === chain.n)[0];
    if (L) { word(L[1], L[2], chain.n + ' buildings in a row', chain.n >= 5); if (chain.n >= 5) { sfx('boom'); U.confetti && U.confetti(); } }
  }
  function chainEnd() {
    const n = chain.n, s = G.save; chain.n = 0;
    const mine = chain.you; chain.you = false;
    if (!mine) return;
    if (n > (s.counters.wreckchain || 0)) { api.bumpTo('wreckchain', n); if (n >= 3) U.feed('🏚️', 'Best chain: ' + n + ' buildings'); }
    if (n >= 2) { const k = F.worth('chain'); G.addMoney(Math.ceil(Math.min(T.chainCash, n * n * 6) * k), 'demolition chain x' + n); G.addXp(Math.min(T.chainXp, n * n * 9) * k, 'explore'); }
    if (n >= 4 && G.house && G.house.cool) { G.house.cool(Math.min(24, n * 3)); U.feed('🏠', 'Chain x' + n + ': the house gun recharges faster'); }
    if (n) G.dirty();
  }

  // ------------------------------------------------------------------ who lived there: umbrellas and a score out of ten
  function residents(rec) {
    const n = Math.min(T.people - people.length, 1 + (rec.h > 10 ? 1 : 0) + (rec.b.shop ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), who = W.emojiSprite(pick(TX.WHO), 1.1), um = W.emojiSprite('☂️', 1.7); um.position.y = 1.15; g.add(who, um);
      const a = Math.random() * 6.283, r = Math.max(rec.ob.w, rec.ob.d) * 0.3; g.position.set(rec.b.cx + Math.cos(a) * r, rec.y0 + rec.h + 1 + i * 2, rec.b.cz + Math.sin(a) * r);
      W.scene.add(g); people.push({ g, who, um, a, rec, t: 0, vy: 9, vx: Math.cos(a) * 2.6, vz: Math.sin(a) * 2.6, down: false, n: chain.n });
    }
  }
  const dropG = o => { W.scene.remove(o); o.traverse(q => { if (q.material && q.isSprite) { if (q.material.map && !q.material.map.userData.shared) q.material.map.dispose(); q.material.dispose(); } }); };
  function peopleTick(dt) {
    for (let i = people.length - 1; i >= 0; i--) {
      const o = people[i], p = o.g.position; o.t += dt;
      if (!o.down) {
        o.vy = Math.max(-2.6, o.vy - 14 * dt); p.x += (o.vx + Math.sin(o.t * 1.7 + o.a) * 1.2) * dt; p.z += (o.vz + Math.cos(o.t * 1.4 + o.a) * 1.2) * dt; p.y += o.vy * dt; o.um.material.rotation = Math.sin(o.t * 2.2) * 0.25; o.who.material.rotation = Math.sin(o.t * 2.2 + 0.6) * 0.2;
        const g = W.standAt(p.x, p.z) + (W.heightAt(p.x, p.z) || 0) + 0.55;
        if (p.y <= g) {
          p.y = g; o.down = true; o.t = 0; o.um.visible = false; api.bump('umbrellas');
          const sc = clamp(Math.round(4 + Math.min(4, o.n) + rnd(-1.6, 2)), 1, 10), l = W.label(sc + '/10', { size: 60, height: 0.8, bg: '#ffffff', fg: sc > 7 ? '#1b8a4b' : sc < 4 ? '#c0392b' : '#1f1a3d', border: '#1f1a3d' });
          l.position.y = 1.3; o.g.add(l);
          if (Math.hypot(p.x - P().x, p.z - P().z) < 40) W.pop(p.x, p.y + 2.4, p.z, pick(sc > 7 ? TX.LOVED : sc < 4 ? TX.HATED : TX.MEH), '#ffffff', 0.75);
          if (sc === 10 && o.rec.why !== 'mega') G.addMoney(10, 'tip for a perfect demolition');
        }
      } else if (o.t > 5.5) { W.burst(p.x, p.y + 0.4, p.z, '💨', 2, { spread: 0.6, up: 1, size: 0.5, life: 0.5 }); dropG(o.g); people.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------ who was inside: the scenery's secret, the jack on his spring
  const coil = W.keepGeo((() => { const pts = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2 * 7; pts.push(new V3(Math.cos(a) * 0.9, i / 96, Math.sin(a) * 0.9)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.11, 5); })());
  const COIL_M = W.seeThrough(new THREE.MeshLambertMaterial({ color: 0xd7dbe6 }), 1.1);
  function guy(rec, style) {
    const p = P(); if (Math.hypot(rec.b.cx - p.x, rec.b.cz - p.z) > 110) return;
    const g = new THREE.Group(), head = W.emojiSprite(pick(style === 'jack' ? TX.JACK : TX.INSIDE), style === 'jack' ? 4.2 : 3.2), k = { g, head, rec, t: 0, y: 0, v: 26, jack: style === 'jack', to: style === 'jack' ? rec.h + 3 : 1.7 };
    g.position.set(rec.b.cx, rec.y0, rec.b.cz); g.add(head);
    if (k.jack) { k.coil = new THREE.Mesh(coil, COIL_M); g.add(k.coil); W.pop(rec.b.cx, rec.y0 + rec.h + 6, rec.b.cz, pick(TX.POPGOES), '#ff5cc8', 2.2); }
    else setTimeout(() => { if (alive) W.pop(rec.b.cx, rec.y0 + 4.5, rec.b.cz, pick(TX.CAUGHT), '#ffffff', 1.4); }, 900);
    W.scene.add(g); guys.push(k);
  }
  function guysTick(dt) {
    for (let i = guys.length - 1; i >= 0; i--) {
      const k = guys[i]; k.t += dt; const end = k.rec.gone || k.t > (k.jack ? 14 : 22);
      const to = end ? -5 : k.to; k.v += ((to - k.y) * (k.jack ? 38 : 60) - k.v * (k.jack ? 1.9 : 9)) * dt; k.y += k.v * dt;
      k.head.position.y = Math.max(k.y, -4) + (k.jack ? 1.6 : Math.abs(Math.sin(k.t * 6)) * 0.3); k.head.position.x = Math.sin(k.t * 5) * Math.min(1.2, Math.abs(k.v) * 0.05); k.head.material.rotation = Math.sin(k.t * 5) * 0.18;
      if (k.coil) { k.coil.scale.y = Math.max(0.05, k.y); k.coil.visible = k.y > 0.1; }
      if (end && k.y < -3) { dropG(k.g); guys.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------ back up, slightly wrong
  const WRONG = {};
  const wrongMesh = kind => {   // built once each, 1 m wide, standing on y = 0
    if (!WRONG[kind]) {
      const m = new W.Merge(), { SPHERE: S, CYL: C, CONE: N } = W.GEO;
      if (kind === 'hat') { m.add(N, 0xff5cc8, 0, 0.5, 0, 0, 0, 0, 0.8, 1, 0.8); for (let i = 0; i < 7; i++) { const a = i * 2.1, y = 0.12 + i * 0.1, r = 0.4 * (1 - y) + 0.01; m.add(S, [0xffe14d, 0x5ce1ff, 0xffffff][i % 3], Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, 0, 0.12, 0.12, 0.12); } m.add(S, 0xffe14d, 0, 1.02, 0, 0, 0, 0, 0.24, 0.24, 0.24); }
      if (kind === 'beanie') { m.add(S, 0xe8453c, 0, 0, 0, 0, 0, 0, 0.9, 0.7, 0.9); m.add(C, 0xffc21f, 0, 0.42, 0, 0, 0, 0, 0.05, 0.2, 0.05); m.box(0.9, 0.03, 0.14, 0x5ce1ff, 0, 0.52, 0); }
      if (kind === 'bow') { m.add(N, 0xff5c8a, -0.26, 0.24, 0, 0, 0, -Math.PI / 2, 0.44, 0.5, 0.24); m.add(N, 0xff5c8a, 0.26, 0.24, 0, 0, 0, Math.PI / 2, 0.44, 0.5, 0.24); m.add(S, 0xc92f62, 0, 0.24, 0, 0, 0, 0, 0.2, 0.2, 0.2); }
      if (kind === 'duck') { m.add(S, 0xffd23f, 0, 0.28, 0, 0, 0, 0, 0.8, 0.56, 0.62); m.add(S, 0xffd23f, -0.22, 0.66, 0, 0, 0, 0, 0.44, 0.42, 0.42); m.add(N, 0xff8a1a, -0.48, 0.64, 0, 0, 0, Math.PI / 2, 0.16, 0.2, 0.22); for (const z of [-0.15, 0.15]) m.add(S, 0x111111, -0.36, 0.74, z, 0, 0, 0, 0.08, 0.08, 0.06); }
      if (kind === 'eyes') { for (const x of [-0.28, 0.28]) { m.add(S, 0xffffff, x, 0, 0, 0, 0, 0, 0.5, 0.5, 0.16); m.add(S, 0x111111, x + 0.06, -0.06, 0.07, 0, 0, 0, 0.24, 0.24, 0.08); } }
      if (kind === 'tash') { for (const s of [-1, 1]) { m.add(S, 0x3a2418, s * 0.2, 0, 0, 0, 0, s * -0.35, 0.46, 0.2, 0.12); m.add(S, 0x3a2418, s * 0.44, 0.07, 0, 0, 0, s * 0.7, 0.2, 0.11, 0.09); } }
      WRONG[kind] = W.keepGeo(m.build());
    }
    const o = new THREE.Mesh(WRONG[kind], W.MAT.vc); o.castShadow = !LOW; return o;
  };
  function makeWrong(b) {
    if (wrongs.length >= 6 || heightOf(b) > 45) return;
    const kinds = pick([['hat'], ['beanie'], ['bow'], ['duck'], ['eyes', 'tash'], ['eyes', 'hat'], ['eyes']]), o = obb(b), g = new THREE.Group(), h = heightOf(b), y0 = baseOf(b), p = P();
    const wall = wallPoint(b, p.x, p.z), wide = clamp(Math.min(o.w, o.d), 3, 9);
    for (const k of kinds) {
      const m = wrongMesh(k), face = k === 'eyes' || k === 'tash';
      if (face) { if (!wall) continue; const s = Math.min(5.5, h * 0.7, wide); m.scale.setScalar(s); m.position.set(wall.x + wall.nx * 0.15, y0 + h * (k === 'eyes' ? 0.68 : 0.68) - (k === 'tash' ? s * 0.42 : 0), wall.z + wall.nz * 0.15); m.rotation.y = Math.atan2(wall.nx, wall.nz); }
      else { const s = wide * 0.62; m.scale.setScalar(s); m.position.set(b.cx, (W.roofTop(b, b.cx, b.cz) || y0 + h) - 0.1, b.cz); m.rotation.set(0, Math.random() * 6, 0.12); m.userData.spin = k === 'beanie' ? 2.5 : 0; }
      m.userData.s = m.scale.x; g.add(m);
    }
    W.scene.add(g); wrongs.push({ b, g, t: 0 });
    if (Math.hypot(b.cx - p.x, b.cz - p.z) < 60) W.pop(b.cx, y0 + h + 3, b.cz, pick(TX.WRONG), '#b79cff', 1.1);
  }
  function unwrong(b) { for (let i = wrongs.length - 1; i >= 0; i--) if (!b || wrongs[i].b === b) { W.scene.remove(wrongs[i].g); wrongs.splice(i, 1); } }
  function wrongTick(dt) {
    for (let i = wrongs.length - 1; i >= 0; i--) {
      const w = wrongs[i]; w.t += dt; const k = Math.min(1, w.t * 2.5) * clamp((T.wrongSecs - w.t) * 2, 0, 1), b = 1 + Math.sin(Math.min(w.t, 1.4) * 14) * 0.18 * Math.max(0, 1.4 - w.t);
      for (const m of w.g.children) { m.scale.setScalar(Math.max(0.001, m.userData.s * k * b)); if (m.userData.spin) m.rotation.y += dt * m.userData.spin; }
      if (w.t > T.wrongSecs) { W.scene.remove(w.g); wrongs.splice(i, 1); }
    }
  }

  // his boss is beaten: the pieces hurry home and snap into place like rubber (cft-rest.js)
  X.hurry = function (rec) { if (rec.fast || rec.phase === 'act') return false; rec.fast = rec.t; for (const c of rec.chunks) if (c.state !== 'set' && !c.lift) { if (c.state !== 'home') goHome(rec, c); c.bt = 0; c.from = c.m.position.clone(); c.q0 = c.m.quaternion.clone(); c.s0 = c.size; c.dur = rnd(0.45, 0.85); } return true; };
  X.standUp = function (rec, quietly) {
    const i = downs.indexOf(rec); if (i >= 0) downs.splice(i, 1);
    rec.gone = true; W.scene.remove(rec.mesh); rec.mesh.geometry.dispose();
    if (G.house && G.house.letGo) G.house.letGo(rec);
    W.smashBuilding(rec.b, false);
    if (quietly) return;
    const b = rec.b, p = P(), ob = obb(b);
    // you were standing where it comes back: up onto the roof, not into the wall
    if (W.ride().mode === 'foot' && W.buildingAt(p.x, p.z, 0.01) === b && p.y < rec.y0 + rec.h) { p.y = W.roofTop(b, p.x, p.z) + 0.3; W.player.vy = 7; W.player.grounded = false; word('GOING UP!', 'mint'); }
    W.burst(b.cx, rec.y0 + rec.h * 0.6, b.cz, '✨', 10, { spread: Math.max(4, ob.w * 0.5), up: 3, size: 0.6 });
    if (Math.random() < T.wrongChance) makeWrong(b);
    else if (Math.hypot(b.cx - p.x, b.cz - p.z) < 60) W.pop(b.cx, rec.y0 + rec.h + 1.5, b.cz, pick(['BACK TO NORMAL!', 'REBUILT!', 'AS IF NOTHING HAPPENED']), '#b79cff', 1);
  };

  X.tick = function (dt, paused) {
    if (!alive) return;
    for (const k of ['jelly', 'balloon']) { INSIDE[k].offset.x += dt * 0.012; INSIDE[k].offset.y += dt * 0.02; }   // they never quite sit still
    if (paused) return;
    queueTick(dt);
    if (chain.n && (chain.t -= dt) <= 0 && !queue.length && !downs.some(r => r.phase === 'act')) chainEnd();
    const p = P();
    for (let i = downs.length - 1; i >= 0; i--) {
      const rec = downs[i]; rec.t += dt;
      if (rec.phase === 'act') F.by(rec.src, () => act(rec, dt)); else for (const c of rec.chunks) F.by(c.thrown ? c.src || null : rec.src, () => tickChunk(rec, c, dt));   // a piece you kicked or threw is yours
      if (rec.t >= TH.rebuild || (rec.fast && rec.t > rec.fast + 1.7) || (rec.t >= TH.rebuild - 1 && rec.chunks.every(c => c.state === 'set'))) { X.standUp(rec); continue; }
      const busy = rec.phase === 'act' || rec.chunks.some(c => c.lift || c.state === 'fly' || c.state === 'float' || c.state === 'home' || c.state === 'sink' || (c.state === 'puff' && c.size > 0) || c.state === 'wait' || c.state === 'hinge' || c.lie < 1 || Math.abs(c.sq) > 0.01);
      if (busy || !rec.still) draw(rec);   // everything lies still: nothing to move
      rec.still = !busy;
      if (rec.mesh.castShadow !== undefined && !LOW) rec.mesh.castShadow = Math.hypot(rec.b.cx - p.x, rec.b.cz - p.z) < 90;
    }
    for (let i = glows.length - 1; i >= 0; i--) { const o = glows[i]; o.t += dt; const a = 1 - o.t / T.crackGlow; if (a > 0) o.g.material.opacity = 0.8 * a; else { if (o.g.parent) o.g.parent.remove(o.g); o.g.material.dispose(); glows.splice(i, 1); } }
    veil(dt);
    for (const [id, k] of cracks) {
      for (const m of k.marks) m.scale.setScalar(m.scale.x + (m.userData.to - m.scale.x) * Math.min(1, dt * 12));
      if (now() - k.t > T.heal) { healCrack(k.b); cracks.delete(id); }
    }
    peopleTick(dt); guysTick(dt); wrongTick(dt);
  };
  // one of everything for the shader warm-up
  X.sample = function () {
    const g = new THREE.Group(), geo = new THREE.BoxGeometry(1, 1, 1), n = geo.attributes.position.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.6), 3)); geo.setAttribute('wa', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.groups.forEach((q, i) => { q.materialIndex = i % 3; });
    const m = new THREE.Mesh(geo, MATS.jelly); m.castShadow = !LOW; g.add(m);
    const c = new THREE.Mesh(CRACK_G, CRACK_M); c.position.x = 1.5; g.add(c, new THREE.Mesh(CRACK_G, GLOW_M)); const s = new THREE.Mesh(coil, COIL_M); s.position.x = -2; g.add(s); const h = wrongMesh('hat'); h.position.x = 3; g.add(h);
    return g;
  };
  // waking up from the dream: every building stands again as it was, no pieces, cracks, hats or people left, no chain paid
  X.reset = function () {
    queue.length = 0; chain.n = 0; chain.you = false;
    for (const r of downs.slice()) X.standUp(r, true);
    for (const k of [...cracks.values()]) healCrack(k.b);
    for (const o of people) dropG(o.g); for (const k of guys) dropG(k.g); unwrong(null);
    people.length = guys.length = 0;
  };
  X.downs = downs; X.chain = chain; X.start = start; X.INSIDE = INSIDE;
  X.test = { cracks, queue, people, wrongs, guys, need, makeWrong, plat, boxed };
  X.destroy = function () {
    alive = false; X.reset();   // a new game or leaving: every building stands again
    if (W.plats) { const i = W.plats.indexOf(plat); if (i >= 0) W.plats.splice(i, 1); }
    W.onCarWall = null; W.onPropBounce = null;
  };
  return X;
}

window.CFTWreck = { attach };
})();
