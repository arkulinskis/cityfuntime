/* cft-tower.js (2027-01-01): the Tower. Every achievement you earned is a floor you can buy; 1 million each for the first ten, 2 for the next ten, and so on
   (D.TOWER.price, .tier), each has its own painted wall, windows and things sticking out of it. It stands on four shoes, so it stands anywhere:
   over a street (the traffic goes under it) or over somebody's house. A glass lift takes you to the roof.

     G.tower = CFTTower.attach(G, api)   its row: cft-parts.js     words, looks, mission: D.TOWER (cft-tower-data.js)     test: --tower (tools/live/thetowertest.js)
     .price(n)  what the n-th floor costs     .keys()  what can be a floor: [{key, a: achievement, got, own}]     .funds()  pocket + savings + investments
     .pay(n)  takes it from the pocket, then savings, then investments (false = not enough); cft-parade.js pays with it too
     .buy(key) / .buyAll()     .placing(on)  choose the spot (E)     .put({x, z}, angle)     .view(esc), .act(v)  the phone page (cft-ui.js VIEWS.tower)
     .ride(up)  the lift     .interaction(p)  E at the lift (cft-game.js)     .top()  height of the roof, or null     .mini(keys)  a small one (the scene with Vera)
   A floor you buy waits until you are near (D.TOWER.near), then it falls from the sky: queue = st().fl.length - st().up.
   It is a real building of the map (W.addBlock, cft-world.js): you climb it, land on it, hook onto it; nothing can knock it down (it is in no sub-tile).
   In the save: save.tower = {at: {lat, lon}, a: angle, lift: how high its belly is over the ground, fl: [keys, lowest first], up: how many have landed, paid}. */
(function () {
'use strict';
const TAU = Math.PI * 2, CW = 512, CH = 128, COLS = 4, ROWS = 16, PER = COLS * ROWS;

// ---------------------------------------------------------------------------------------------- painting one floor (512 x 128: 14 m x 3.4 m)
const FONT = "'cft-emoji','Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
const hex = (c, k) => { const n = parseInt(c, 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; };
const lum = c => { const n = parseInt(c, 16); return ((n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11) / 255; };
const PAT = (() => {
  const em = (g, e, x, y, s, r, a) => { g.save(); g.translate(x, y); g.rotate(r || 0); g.globalAlpha = a == null ? 1 : a; g.font = s + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 0, 0); g.restore(); };
  const many = (e, s, dx, dy, tilt, a) => (g, o) => { const l = [].concat(e); let k = 0; for (let j = 0, y = dy / 2; y < CH; y += dy, j++) for (let x = j % 2 ? dx / 2 : 0; x <= CW; x += dx) em(g, l[k++ % l.length], x, y, s * (0.85 + o.r() * 0.3), (o.r() - 0.5) * (tilt || 0), a); };
  const grid = (w, h, fn) => (g, o) => { for (let j = 0; j * h < CH; j++) for (let i = -1; i * w < CW; i++) fn(g, o, i * w + (j % 2 ? w / 2 : 0), j * h, i, j); };
  const ring = (g, x, y, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }, disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.closePath(); g.fill(); };
  const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
  const P = {
    bricks: grid(32, 16, (g, o, x, y) => { g.fillStyle = hex(o.a, (o.r() - 0.55) * 0.35); g.fillRect(x + 1, y + 1, 30, 14); }),
    tiles: grid(22, 18, (g, o, x, y) => { g.fillStyle = hex(o.b, (o.r() - 0.4) * 0.3); g.beginPath(); g.arc(x + 11, y + 4, 11, 0, Math.PI); g.fill(); }),
    scales: grid(26, 15, (g, o, x, y) => { disc(g, x + 13, y + 3, 14, hex(o.b, -0.15)); disc(g, x + 13, y + 1, 12, hex(o.a, (o.r() - 0.4) * 0.3)); }),
    dots: grid(40, 26, (g, o, x, y) => disc(g, x + 20, y + 13, 6 + o.r() * 6, o.B)),
    stripes: (g, o) => { for (let x = 0; x < CW; x += 64) { g.fillStyle = o.B; g.fillRect(x, 0, 32, CH); } },
    check: (g, o) => { for (let j = 0; j < 6; j++) for (let i = 0; i < 24; i++) if ((i + j) % 2) { g.fillStyle = o.B; g.fillRect(i * 21.34, j * 21.34, 21.4, 21.4); } },
    zig: (g, o) => { for (let j = -1; j < 6; j++) { const p = []; for (let i = 0; i <= 16; i++) p.push(i * 32, j * 26 + (i % 2 ? 22 : 0)); line(g, j % 2 ? o.B : hex(o.b, 0.35), 8, ...p); } },
    hatch: (g, o) => { for (let x = -CH; x < CW; x += 36) poly(g, o.B, x, CH, x + 18, CH, x + 18 + CH, 0, x + CH, 0); },
    waves: (g, o) => { for (let j = 0; j < 8; j++) { const p = []; for (let i = 0; i <= 64; i++) p.push(i * 8, j * 18 + Math.sin(i * 0.55 + j) * 7); line(g, j % 2 ? o.B : hex(o.b, 0.4), 6, ...p); } },
    rays: (g, o) => { for (let i = 0; i < 40; i += 2) { const a = Math.PI + i / 40 * Math.PI, b = Math.PI + (i + 1) / 40 * Math.PI; poly(g, o.B, CW / 2, CH + 20, CW / 2 + Math.cos(a) * 420, CH + 20 + Math.sin(a) * 420, CW / 2 + Math.cos(b) * 420, CH + 20 + Math.sin(b) * 420); } },
    rings: (g, o) => { for (let i = 0; i < 9; i++) for (let r = 30; r > 5; r -= 10) ring(g, i * 62 + 10, i % 2 ? 90 : 34, r, r % 20 ? o.B : hex(o.b, 0.5), 5); },
    target: (g, o) => { for (let i = 0; i < 6; i++) { const x = i * 102, y = i % 2 ? 40 : 84; for (let r = 44, k = 0; r > 4; r -= 11, k++) disc(g, x, y, r, k % 2 ? o.A : o.B); } },
    spiral: (g, o) => { for (let i = 0; i < 6; i++) { const p = [], X = i * 100 + 6, Y = i % 2 ? 40 : 82; for (let k = 0; k < 46; k++) p.push(X + Math.cos(k * 0.42) * k, Y + Math.sin(k * 0.42) * k); line(g, o.B, 7, ...p); } },
    stars: (g, o) => { for (let i = 0; i < 60; i++) disc(g, o.r() * CW, o.r() * CH, 1 + o.r() * 2, hex(o.b, 0.5)); for (let i = 0; i < 12; i++) { const X = o.r() * CW, Y = o.r() * CH, R = 6 + o.r() * 9, p = []; for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, r = k % 2 ? R * 0.45 : R; p.push(X + Math.sin(a) * r, Y - Math.cos(a) * r); } poly(g, o.B, ...p); } },
    splat: (g, o) => { const C = [o.B, hex(o.b, 0.4), '#ffe14d', '#ff5c8a', '#35e06a', '#38bdf8']; for (let i = 0; i < 24; i++) { const x = o.r() * CW, y = o.r() * CH, r = 8 + o.r() * 15, c = C[i % 6]; disc(g, x, y, r, c); for (let k = 0; k < 7; k++) { const a = o.r() * TAU, d = r * (1.1 + o.r() * 0.7); disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + o.r() * 4, c); } } },
    map: (g, o) => { g.fillStyle = hex(o.b, 0.55); for (let i = 0; i < 7; i++) g.fillRect(o.r() * CW, o.r() * CH, 40 + o.r() * 40, 24 + o.r() * 20); for (let j = 0; j < 4; j++) line(g, '#ffffff', 7, 0, 14 + j * 34, CW, 4 + j * 38); for (let i = 0; i < 9; i++) line(g, '#ffffff', 6, i * 62, 0, i * 58 + 20, CH); const p = []; for (let i = 0; i < 9; i++) p.push(i * 64, 20 + o.r() * 80); g.setLineDash([12, 9]); line(g, o.B, 5, ...p); g.setLineDash([]); for (let i = 0; i < 5; i++) em(g, '📍', 50 + i * 105, 24 + o.r() * 60, 24); },
    globe: (g, o) => { for (let i = 0; i < 5; i++) { const x = 52 + i * 104; disc(g, x, 60, 52, hex(o.a, 0.25)); for (let k = 0; k < 5; k++) disc(g, x - 30 + o.r() * 60, 30 + o.r() * 60, 8 + o.r() * 12, o.B); ring(g, x, 60, 52, '#fff', 4); } },
    skyline: (g, o) => { for (let x = 0; x < CW;) { const w = 24 + o.r() * 30, h = 40 + o.r() * 76; g.fillStyle = hex(o.a, 0.1 + o.r() * 0.28); g.fillRect(x, CH - h, w - 2, h); g.fillStyle = o.B; for (let y = CH - h + 6; y < CH; y += 10) for (let k = 4; k < w - 8; k += 9) if (o.r() > 0.4) g.fillRect(x + k, y, 4, 5); x += w; } },
    blocks: (g, o) => { const C = [o.A, o.B, hex(o.b, 0.45), hex(o.a, -0.2), '#ffffff']; for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { const x = i * 32, y = j * 32; g.fillStyle = C[o.r() * 5 | 0]; g.fillRect(x + 1, y + 1, 30, 30); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 1, y + 1, 30, 5); disc(g, x + 16, y + 17, 7, 'rgba(0,0,0,.12)'); } },
    flags: (g, o) => { const C = [o.B, '#ffc21f', '#38bdf8', '#35e06a', '#9b5cf6']; for (let j = 0; j < 4; j++) for (let i = 0; i < 17; i++) poly(g, C[(i + j) % 5], i * 32 - j * 8, j * 33 + 3, i * 32 + 24 - j * 8, j * 33 + 3, i * 32 + 12 - j * 8, j * 33 + 27); },
    rainbow: (g, o) => { ['#ff5c5c', '#ff9f43', '#ffe14d', '#4cd97b', '#4aa8ff', '#9b6bff'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); for (let x = 0; x <= CW; x += 8) g.lineTo(x, i * 22 + Math.sin(x * 0.025) * 9 - 6); for (let x = CW; x >= 0; x -= 8) g.lineTo(x, i * 22 + 28 + Math.sin(x * 0.025) * 9); g.fill(); }); },
    planks: (g, o) => { for (let j = 0; j < 6; j++) { g.fillStyle = hex(o.a, (o.r() - 0.55) * 0.3); g.fillRect(0, j * 22, CW, 20); for (let k = 0; k < 4; k++) { const y = j * 22 + 4 + k * 4; line(g, hex(o.a, -0.22), 1, o.r() * 100, y, 200 + o.r() * 300, y + 2); } const x = (j * 137) % CW; g.fillStyle = o.B; g.fillRect(x, j * 22, 3, 20); disc(g, x + 10, j * 22 + 5, 2, '#3a2a1a'); disc(g, x + 10, j * 22 + 15, 2, '#3a2a1a'); } },
    eyes: grid(58, 42, (g, o, x, y) => { const X = x + 29, Y = y + 21, k = (o.r() - 0.5) * 10; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(X, Y, 20, 13, 0, 0, TAU); g.fill(); disc(g, X + k, Y, 8.5, o.B); disc(g, X + k, Y, 4, '#111'); disc(g, X + k - 2, Y - 3, 2, '#fff'); }),
    drips: (g, o) => { for (let x = 8; x < CW; x += 24) { const h = 30 + o.r() * 84; g.fillStyle = o.B; g.fillRect(x - 8, 0, 16, h); disc(g, x, h, 8, o.B); disc(g, x - 3, h - 2, 2.5, 'rgba(255,255,255,.6)'); } g.fillStyle = o.B; g.fillRect(0, 0, CW, 20); },
    gems: grid(44, 36, (g, o, x, y) => { const c = (o.r() - 0.4) * 0.6; poly(g, hex(o.a, c), x + 22, y + 2, x + 40, y + 14, x + 22, y + 35, x + 4, y + 14); poly(g, hex(o.a, 0.5), x + 22, y + 2, x + 29, y + 14, x + 15, y + 14); poly(g, hex(o.b, 0.1), x + 15, y + 14, x + 29, y + 14, x + 22, y + 35); }),
    flames: (g, o) => { [[o.b, 120], [o.a, 88], ['fff0a0', 50]].forEach(([c, H], j) => { g.fillStyle = hex(c, 0); g.beginPath(); g.moveTo(0, CH); for (let x = 0; x <= CW; x += 32) { const h = H * (0.65 + o.r() * 0.4); g.quadraticCurveTo(x + 4, CH - h * 0.4, x + 14 + j * 2, CH - h); g.quadraticCurveTo(x + 20, CH - h * 0.45, x + 32, CH - 8); } g.lineTo(CW, CH); g.fill(); }); },
    pockets: grid(64, 50, (g, o, x, y) => { g.fillStyle = hex(o.a, -0.15); g.beginPath(); g.moveTo(x + 8, y + 8); g.lineTo(x + 56, y + 8); g.lineTo(x + 54, y + 38); g.lineTo(x + 32, y + 47); g.lineTo(x + 10, y + 38); g.fill(); g.setLineDash([5, 4]); line(g, '#ffe6b3', 2, x + 12, y + 14, x + 52, y + 14); line(g, '#ffe6b3', 2, x + 13, y + 36, x + 32, y + 43, x + 51, y + 36); g.setLineDash([]); disc(g, x + 32, y + 20, 3, '#ffd24a'); }),
    receipts: (g, o) => { for (let i = 0; i < 9; i++) { const x = i * 60 - 8, y = -8 + o.r() * 16; g.save(); g.translate(x + 25, y + 60); g.rotate((o.r() - 0.5) * 0.14); g.fillStyle = hex(o.a, -0.07 * (i % 2)); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 4; g.fillRect(-25, -66, 50, 140); g.shadowBlur = 0; g.fillStyle = o.B; for (let k = 0; k < 13; k++) { g.fillRect(-19, -56 + k * 10, 12 + o.r() * 12, 3); g.fillRect(11, -56 + k * 10, 8, 3); } g.restore(); } },
    damask: grid(52, 44, (g, o, x, y) => { const X = x + 26, Y = y + 22; for (let k = 0; k < 6; k++) { g.save(); g.translate(X, Y); g.rotate(k * TAU / 6); g.fillStyle = o.B; g.beginPath(); g.ellipse(0, -10, 4, 9, 0, 0, TAU); g.fill(); g.restore(); } disc(g, X, Y, 4, o.A); disc(g, x, y, 3, o.B); }),
    faces: grid(54, 40, (g, o, x, y) => { const X = x + 27, Y = y + 20; disc(g, X, Y, 17, [o.B, '#ffd166', '#a0e7a0', '#8ecbff'][o.r() * 4 | 0]); disc(g, X - 6, Y - 4, 2.6, '#222'); disc(g, X + 6, Y - 4, 2.6, '#222'); g.strokeStyle = '#222'; g.lineWidth = 2.4; g.beginPath(); g.arc(X, Y + 1, 8, 0.25, Math.PI - 0.25); g.stroke(); }),
    paper: (g, o) => { for (let j = 0; j < 12; j++) { const y = 8 + j * 11; let x = 4; while (x < CW) { const w = 10 + o.r() * 34; line(g, hex(o.b, 0.25), 2.4, x, y, x + w, y); x += w + 8; } } for (let i = 0; i < 5; i++) em(g, ['✒️', '📜', '🔖'][i % 3], 50 + i * 102, 30 + o.r() * 60, 26, o.r() - 0.5); },
    books: (g, o) => { const C = ['#9b2c4f', '#2b6cb0', '#2f6b3f', '#e9c46a', '#c8643c', '#5a4a8a', '#f4f1ea']; for (let j = 0; j < 3; j++) { for (let x = 0; x < CW;) { const w = 8 + o.r() * 10, h = 30 + o.r() * 8; g.fillStyle = C[o.r() * 7 | 0]; g.fillRect(x, j * 42 + 38 - h, w - 1, h); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 1, j * 42 + 38 - h + 6, w - 3, 2); x += w; } g.fillStyle = hex(o.a, -0.3); g.fillRect(0, j * 42 + 37, CW, 5); } },
    laurel: (g, o) => { for (let i = 0; i < 6; i++) for (const q of [-1, 1]) for (let k = 0; k < 8; k++) { const a = Math.PI / 2 + q * (0.3 + k * 0.33), X = 42 + i * 86 + Math.cos(a) * 34, Y = 58 + Math.sin(a) * 40; g.save(); g.translate(X, Y); g.rotate(a + q * 0.5); g.fillStyle = k % 2 ? o.B : hex(o.b, 0.25); g.beginPath(); g.ellipse(0, 0, 11, 5, 0, 0, TAU); g.fill(); g.restore(); } },
    bills: grid(74, 38, (g, o, x, y) => { g.fillStyle = hex(o.a, -0.08 + o.r() * 0.2); g.fillRect(x + 3, y + 3, 68, 32); g.strokeStyle = o.B; g.lineWidth = 2; g.strokeRect(x + 6, y + 6, 62, 26); ring(g, x + 37, y + 19, 10, o.B, 2); g.fillStyle = o.B; g.font = '900 16px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', x + 37, y + 20); }),
    gold: grid(48, 22, (g, o, x, y) => { g.fillStyle = o.B; g.fillRect(x + 1, y + 1, 46, 20); poly(g, hex(o.a, (o.r() - 0.5) * 0.3), x + 2, y + 19, x + 46, y + 19, x + 41, y + 5, x + 7, y + 5); poly(g, hex(o.a, 0.65), x + 8, y + 6, x + 40, y + 6, x + 39, y + 8, x + 9, y + 8); }),
    leaves: (g, o) => { for (let i = 0; i < 90; i++) { g.save(); g.translate(o.r() * CW, o.r() * CH); g.rotate(o.r() * TAU); g.fillStyle = hex(i % 3 ? o.a : o.b, (o.r() - 0.4) * 0.4); g.beginPath(); g.ellipse(0, 0, 17, 7, 0, 0, TAU); g.fill(); line(g, 'rgba(255,255,255,.35)', 1.5, -14, 0, 14, 0); g.restore(); } },
    clouds: (g, o) => { for (let i = 0; i < 9; i++) { const x = i * 62 + o.r() * 20, y = 20 + o.r() * 80; for (let k = 0; k < 5; k++) disc(g, x + k * 12 - 24, y - Math.sin(k / 4 * Math.PI) * 10, 12, hex(o.b, k % 2 ? 0 : 0.2)); } },
    cards: (g, o) => { for (let i = 0; i < 11; i++) { const x = i * 50 - 6; g.save(); g.translate(x + 20, 60 + (o.r() - 0.5) * 30); g.rotate((o.r() - 0.5) * 0.5); g.fillStyle = '#fff'; g.fillRect(-20, -29, 40, 58); g.fillStyle = [o.A, o.B, '#ffc21f', '#35c06a'][i % 4]; g.fillRect(-16, -25, 32, 50); g.restore(); em(g, ['⭐', '🦆', '🍕', '🚲', '🌵'][i % 5], x + 20, 58, 24); } },
    film: (g, o) => { for (const y of [0, 112]) { g.fillStyle = '#15161c'; g.fillRect(0, y, CW, 16); g.fillStyle = '#f4f1ea'; for (let x = 6; x < CW; x += 22) g.fillRect(x, y + 4, 11, 8); } for (let i = 0; i < 5; i++) { g.strokeStyle = o.B; g.lineWidth = 3; g.strokeRect(i * 102 + 4, 20, 96, 88); em(g, ['🦎', '🐌', '🦩', '🐙', '🦔'][i], i * 102 + 90, 92, 22); } },
    bubbles: (g, o) => { for (let i = 0; i < 46; i++) { const x = o.r() * CW, y = o.r() * CH, r = 6 + o.r() * 15; disc(g, x, y, r, hex(o.b, 0.35 + o.r() * 0.3)); ring(g, x, y, r, o.B, 2); disc(g, x - r * 0.35, y - r * 0.35, r * 0.2, '#fff'); } },
    arrows: grid(64, 32, (g, o, x, y, i, j) => poly(g, j % 2 ? o.B : hex(o.b, 0.4), x + 6, y + 12, x + 32, y + 12, x + 32, y + 3, x + 56, y + 17, x + 32, y + 31, x + 32, y + 22, x + 6, y + 22)),
    fringe: (g, o) => { const C = [o.A, o.B, '#38bdf8', '#35e06a', '#ff8a3d']; for (let j = 7; j >= 0; j--) for (let x = 0; x < CW; x += 10) { g.fillStyle = hex(C[j % 5][0] === '#' ? C[j % 5].slice(1) : j % 5 ? o.b : o.a, (o.r() - 0.5) * 0.25); g.fillRect(x, j * 17, 9, 25); } },
    speed: (g, o) => { for (let i = 0; i < 46; i++) { const x = o.r() * CW, y = o.r() * CH, l = 60 + o.r() * 180; poly(g, i % 4 ? o.B : '#ffe14d', x, y, x + l, y + 2, x, y + 5 + o.r() * 4); } },
    lava: (g, o) => { for (let i = 0; i < 22; i++) { let x = o.r() * CW, y = 0; const p = [x, y]; while (y < CH) { x += (o.r() - 0.5) * 50; y += 18; p.push(x, y); } line(g, o.B, 7, ...p); line(g, '#ffe08a', 2.5, ...p); } },
    tyres: (g, o) => { for (let j = 0; j < 3; j++) for (const q of [-9, 9]) { const p = []; for (let i = 0; i <= 64; i++) p.push(i * 8, 24 + j * 42 + q + Math.sin(i * 0.16 + j * 2) * 14); g.setLineDash([7, 5]); line(g, '#23252c', 9, ...p); } g.setLineDash([]); },
    bolts: (g, o) => { for (let i = 0; i < 11; i++) { const x = i * 50 + 8, y = 4 + o.r() * 24, s = 1 + o.r() * 0.5; poly(g, i % 2 ? o.B : hex(o.b, 0.5), x + 16 * s, y, x, y + 44 * s, x + 13 * s, y + 44 * s, x + 4 * s, y + 82 * s, x + 32 * s, y + 32 * s, x + 18 * s, y + 32 * s, x + 28 * s, y); } },
    holds: (g, o) => { const C = ['#ff5c8a', '#38bdf8', '#35c06a', '#ffc21f', '#9b5cf6']; for (let i = 0; i < 46; i++) { g.save(); g.translate(o.r() * CW, o.r() * CH); g.rotate(o.r() * TAU); g.fillStyle = C[i % 5]; g.beginPath(); g.ellipse(0, 0, 8 + o.r() * 8, 6 + o.r() * 4, 0, 0, TAU); g.fill(); disc(g, 0, 0, 2, 'rgba(0,0,0,.4)'); g.restore(); } },
    circuit: (g, o) => { for (let i = 0; i < 34; i++) { let x = (o.r() * 32 | 0) * 16, y = (o.r() * 8 | 0) * 16; const p = [x, y]; for (let k = 0; k < 4; k++) { if (k % 2) x += (o.r() * 7 - 3 | 0) * 16; else y += (o.r() * 5 - 2 | 0) * 16; p.push(x, y); } line(g, o.B, 2.5, ...p); disc(g, x, y, 5, o.B); disc(g, x, y, 2, o.A); } },
    cracks: (g, o) => { for (let i = 0; i < 12; i++) { let x = o.r() * CW, y = o.r() * 20; const p = [x, y]; for (let k = 0; k < 7; k++) { x += (o.r() - 0.5) * 46; y += 8 + o.r() * 16; p.push(x, y); if (o.r() > 0.6) line(g, o.B, 2, x, y, x + (o.r() - 0.5) * 50, y + 14); } line(g, o.B, 3.4, ...p); } for (let i = 0; i < 5; i++) { g.save(); g.translate(50 + i * 100, 20 + o.r() * 76); g.rotate(o.r() * 2); g.fillStyle = '#f2c9a0'; g.fillRect(-20, -7, 40, 14); g.fillStyle = '#e0a878'; g.fillRect(-7, -7, 14, 14); g.restore(); } },
    dominoes: (g, o) => { for (let i = 0; i < 10; i++) { g.save(); g.translate(14 + i * 52, 64); g.rotate(i * 0.13); g.fillStyle = o.B; g.fillRect(-17, -36, 34, 72); g.fillStyle = o.A; g.fillRect(-14, -1.5, 28, 3); for (const s of [-18, 18]) for (let k = 0, n = 1 + (o.r() * 6 | 0); k < n; k++) disc(g, [0, -8, 8, -8, 8, 0][k], s + [0, -8, 8, 8, -8, 9][k], 3, o.A); g.restore(); } },
    ruler: (g, o) => { g.fillStyle = o.B; g.font = '800 15px Fredoka, sans-serif'; g.textAlign = 'center'; for (let i = 0; i < 64; i++) { const h = i % 10 === 0 ? 40 : i % 5 === 0 ? 27 : 15; g.fillRect(i * 8, 0, 2, h); if (i % 10 === 0) g.fillText(String(i), i * 8 + 12, 52); } },
    marble: (g, o) => { for (let i = 0; i < 16; i++) { const p = []; let x = o.r() * CW, y = 0; while (y < CH) { p.push(x, y); x += 10 + o.r() * 26; y += 10; } line(g, hex(o.b, 0.5), 1 + o.r() * 3, ...p); } for (let x = 0; x < CW; x += 102.4) { g.fillStyle = o.B; g.fillRect(x - 3, 0, 6, CH); } },
  };
  const E = { hearts: [['💗', '❤️', '💕'], 24, 44, 30, 0.6], roses: ['🌹', 26, 46, 34, 0.8], eggs: ['🍳', 30, 56, 38, 1.2], bananas: ['🍌', 30, 48, 32, 2.6], lemons: ['🍋', 27, 46, 32, 2], mushrooms: ['🍄', 27, 46, 34, 0.5], paws: ['🐾', 28, 52, 34, 2], bats: ['🦇', 29, 54, 34, 0.5], flamingos: ['🦩', 31, 52, 38, 0.3], soup: ['🍲', 28, 52, 36, 0.3], hats: ['🎩', 29, 52, 36, 0.7] };
  for (const k in E) P[k] = many(...E[k]);
  P.em = em; return P;
})();
// the outline of a window of one shape, middle (0, 0), about 44 x 62
function hole(g, s, k) {
  g.beginPath();
  if (s === 'port') g.arc(0, 0, 26, 0, TAU);
  else if (s === 'egg') g.ellipse(0, 0, 22, 31, 0, 0, TAU);
  else if (s === 'arch') { g.moveTo(-21, 31); g.lineTo(-21, -9); g.arc(0, -9, 21, Math.PI, 0); g.lineTo(21, 31); g.closePath(); }
  else if (s === 'heart') { g.moveTo(0, 30); g.bezierCurveTo(-46, -2, -26, -40, 0, -16); g.bezierCurveTo(26, -40, 46, -2, 0, 30); }
  else if (s === 'star') { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 15 : 33; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.closePath(); }
  else if (s === 'dia') { g.moveTo(0, -33); g.lineTo(25, 0); g.lineTo(0, 33); g.lineTo(-25, 0); g.closePath(); }
  else if (s === 'slit') g.rect(-9, -33, 18, 66);
  else if (s === 'tall') g.rect(-15, -33, 30, 66);
  else if (s === 'tv') { const w = 30, h = 23, r = 10; g.moveTo(-w + r, -h); g.arcTo(w, -h, w, h, r); g.arcTo(w, h, -w, h, r); g.arcTo(-w, h, -w, -h, r); g.arcTo(-w, -h, w, -h, r); g.closePath(); }
  else if (s === 'odd') return hole(g, ['sq', 'port', 'dia', 'egg', 'arch'][k % 5], k);
  else g.rect(-20, -28, 40, 56);
}
const HOMES = ['🪴', '🐈', '🦆', '🛋️', '💡', '🧦', '🐠', '🎸', '🍕', '🧸', '🐕', '☕'];
// g = the wall, n = what glows at night (a quarter of the size), look = [pattern, a, b, window]
function paint(g, n, x0, y0, look, ach, seed) {
  let s = seed * 9301 + 49297; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const o = { a: look[1], b: look[2], A: '#' + look[1], B: '#' + look[2], r }, dark = lum(look[1]) > 0.5;
  g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, CW, CH); g.clip(); g.fillStyle = o.A; g.fillRect(0, 0, CW, CH); g.textAlign = 'center';
  (PAT[look[0]] || PAT.bricks)(g, o); g.globalAlpha = 1; g.setLineDash([]);
  n.save(); n.translate(x0 / 4, y0 / 4); n.scale(0.25, 0.25); n.fillStyle = '#000'; n.fillRect(0, 0, CW, CH);
  const fr = dark ? hex(o.b, -0.35) : hex(o.b, 0.55);
  for (let i = 0; i < 5; i++) {
    const X = CW * (i + 0.5) / 5, Y = 45, kind = look[3], tilt = kind === 'odd' ? (r() - 0.5) * 0.5 : 0;
    for (const [q, night] of [[g, 0], [n, 1]]) { q.save(); q.translate(X, Y); q.rotate(tilt); }
    g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.28)'; g.save(); g.translate(2, 4); hole(g, kind, i); g.stroke(); g.restore(); g.strokeStyle = fr; hole(g, kind, i); g.stroke();
    const gl = g.createLinearGradient(-20, -32, 20, 32); gl.addColorStop(0, '#dff4ff'); gl.addColorStop(0.45, '#8cc3e6'); gl.addColorStop(1, '#3d6a92'); g.fillStyle = gl; hole(g, kind, i); g.fill();
    g.save(); hole(g, kind, i); g.clip(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(-30, 8); g.lineTo(8, -40); g.lineTo(20, -40); g.lineTo(-30, 24); g.fill(); if (r() > 0.45) PAT.em(g, i === 2 ? ach.e : HOMES[r() * HOMES.length | 0], 0, kind === 'slit' ? 12 : 15, kind === 'slit' ? 16 : 25); g.restore();
    if (kind === 'cross' || kind === 'sq') { g.strokeStyle = fr; g.lineWidth = 3.5; g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 28); g.moveTo(-20, -2); g.lineTo(20, -2); g.stroke(); }
    if (r() > 0.25) { n.fillStyle = ['#ffd98a', '#ffe9b8', '#ffc46b', '#bfe6ff', '#ffb3d1'][r() * 5 | 0]; hole(n, kind, i); n.fill(); }
    g.restore(); n.restore();
  }
  // the name of the floor, all the way round
  g.fillStyle = '#1f1a3d'; g.fillRect(0, 86, CW, 42); g.fillStyle = '#ffc21f'; g.fillRect(0, 86, CW, 2.5);
  const text = ach.n.toUpperCase(); let f = 20; g.font = '800 20px Fredoka, system-ui, sans-serif'; while (f > 10 && g.measureText(text).width > CW - 90) g.font = '800 ' + --f + 'px Fredoka, system-ui, sans-serif'; const w = g.measureText(text).width / 2 + 24;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e0'; g.fillText(text, CW / 2, 101); for (const q of [-1, 1]) PAT.em(g, ach.e, CW / 2 + q * w, 100, 20);
  n.font = '800 ' + f + 'px Fredoka, system-ui, sans-serif'; n.textAlign = 'center'; n.textBaseline = 'middle'; n.fillStyle = '#6b5f45'; n.fillText(text, CW / 2, 101);
  g.restore(); n.restore();
}

window.CFTTower = { paint, attach(G, api) {
  const W = G.W, U = G.ui, D = G.D, T = D.TOWER, L = T.T, THREE = window.THREE, LOW = !W.renderer.shadowMap.enabled, { P, pick, rnd, clamp, dist, onFoot, busy, synth } = CFTParts.tools(G), S = {}, { sin, cos, max, min, abs, hypot } = Math;
  const st = () => { const s = G.save.tower || (G.save.tower = {}); if (!s.fl) s.fl = []; if (s.up == null) s.up = s.fl.length; return s; };
  const R = T.W / 2, H = T.H, say = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k]);

  // ------------------------------------------------------------------ what is for sale, and money
  const seen = {}; for (const a of D.RPG.ACH) seen[a.id] = (seen[a.id] || 0) + 1;
  const keyOf = a => (seen[a.id] > 1 ? a.cat + ':' + a.id : a.id), BY = {}; for (const a of D.RPG.ACH) BY[keyOf(a)] = a;
  const lookOf = k => { const a = BY[k]; return (T.LOOK[k] || T.LOOK[a.cat + ':' + a.id] || T.LOOK[a.id] || T.CAT[a.cat] || T.CAT.Chaos).split(' '); };
  S.BY = BY; S.price = n => T.price * Math.ceil(n / T.tier);
  S.keys = () => { const s = st(), got = (G.save.rpg && G.save.rpg.ach) || {}; return Object.keys(BY).map(key => ({ key, a: BY[key], got: !!got[BY[key].id], own: s.fl.includes(key) })); };
  S.sale = () => S.keys().filter(q => q.got && !q.own);
  S.funds = () => Math.floor(G.save.money) + Math.floor(G.save.savings || 0) + Math.floor(G.save.invest || 0);
  S.pay = function (n) {
    const s = G.save; if (S.funds() < n) return false;
    for (const k of ['money', 'savings', 'invest']) { const v = min(n, Math.floor(s[k] || 0)); s[k] = (s[k] || 0) - v; n -= v; }
    U.hud.bump('money'); if (G.sfx.cash) G.sfx.cash(); G.dirty(true); return true;
  };
  S.stands = () => !!st().at;
  S.open = () => S.stands() || (G.save.m['c7-tower'] || {}).s === 'done';

  // ------------------------------------------------------------------ the walls: painted on sheets of 64 floors
  const sheets = [], keep = [];
  function sheet(i) {
    if (sheets[i]) return sheets[i];
    const k = LOW ? 0.5 : 1, mk = f => { const c = document.createElement('canvas'); c.width = COLS * CW * f; c.height = ROWS * CH * f; const t = new THREE.CanvasTexture(c); t.anisotropy = LOW ? 1 : 8; return [c.getContext('2d'), t]; };
    const [g, map] = mk(k), [n, glow] = mk(k / 4); g.scale(k, k); n.scale(k, k);
    const o = { map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0, color: 0xd2d2d2, fog: false }, mat = LOW ? new THREE.MeshLambertMaterial(o) : new THREE.MeshStandardMaterial(Object.assign(o, { roughness: 0.62, envMapIntensity: 0.6 }));
    keep.push(map, glow, mat); return (sheets[i] = { g, n, map, glow, mat });
  }
  const done = {};
  function cell(key, i) {   // floor i has its place on the sheets; painted once
    const sh = sheet(i / PER | 0), c = i % PER, x = c % COLS, y = c / COLS | 0;
    if (done[i] !== key) { done[i] = key; paint(sh.g, sh.n, x * CW, y * CH, lookOf(key), BY[key], i + 1); sh.map.needsUpdate = sh.glow.needsUpdate = true; }
    const e = 1.2; return { sh, u0: (x * CW + e) / (COLS * CW), u1: (x * CW + CW - e) / (COLS * CW), v1: 1 - (y * CH + e) / (ROWS * CH), v0: 1 - (y * CH + CH - e) / (ROWS * CH) };
  }
  function walls(list) {   // [[key, i, y]] -> one mesh per sheet
    const by = new Map(), out = [];
    for (const [key, i, y] of list) { const c = cell(key, i); if (!by.has(c.sh)) by.set(c.sh, { p: [], n: [], u: [] }); const b = by.get(c.sh);
      for (let k = 0; k < 4; k++) { const cs = cos(k * TAU / 4), sn = sin(k * TAU / 4), q = [[R, 0, c.u0, c.v0], [-R, 0, c.u1, c.v0], [-R, 1, c.u1, c.v1], [R, 1, c.u0, c.v1]]; for (const j of [0, 1, 2, 0, 2, 3]) { const [x, h, u, v] = q[j], z = -R; b.p.push(x * cs + z * sn, y + h * H, -x * sn + z * cs); b.n.push(-sn, 0, -cs); b.u.push(u, v); } } }
    for (const [sh, b] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, sh.mat); m.castShadow = m.receiveShadow = !LOW; out.push(m); }
    return out;
  }

  // ------------------------------------------------------------------ what sticks out: all of it in one mesh per eight floors, what glows in a second one
  const GEO = W.GEO, CYL = GEO.CYL, CONE = GEO.CONE, SPH = GEO.SPHERE, RAIN = [0xff5c8a, 0xffc21f, 0x35c06a, 0x38bdf8, 0x9b5cf6, 0xff8a3d];
  const four = fn => { for (let k = 0; k < 4; k++) { const a = k * TAU / 4, cs = cos(a), sn = sin(a); fn((x, z) => [x * cs + z * sn, -x * sn + z * cs], a); } };
  const box = (m, at, a, w, h, d, c, x, y, z, rx, rz) => { const [X, Z] = at(x, z); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, 0, rz || 0)))); m.add(BOX, c, X, y, Z, e.x, e.y, e.z, w, h, d); };
  const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), HALF = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1).toNonIndexed(), TUBE = new THREE.TorusGeometry(0.5, 0.09, 8, 16).toNonIndexed(); keep.push(BOX, HALF, TUBE);
  const EXTRA = {
    awning(m, g, y, A, B) { four((at, a) => { for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) box(m, at, a, 0.46, 0.06, 1.0, k % 2 ? 0xfff6e0 : B, -5.6 + i * 2.8 - 0.69 + k * 0.46, y + 2.98, -R - 0.42, -0.42); }); },
    teeth(m, g, y, A, B) { four((at, a) => { for (let i = 0; i < 12; i++) { const [x, z] = at(-6.4 + i * 1.165, -R - 0.3); m.add(CONE, i % 4 === 1 ? 0xffc21f : 0xfffaf0, x, y + 2.95, z, Math.PI, a, 0, 0.62, 0.55 + (i % 3) * 0.22, 0.4); } }); },
    drips() {},
    lights(m, g, y) { four((at, a) => { for (let i = 0; i < 11; i++) { const [x, z] = at(-6.5 + i * 1.3, -R - 0.34); m.add(CYL, 0x3a3550, x, y + 3.16, z, 0, 0, 0, 0.1, 0.16, 0.1); g.add(SPH, RAIN[i % 6], x, y + 3.0 - sin(i / 10 * Math.PI * 2.5) ** 2 * 0.08, z, 0, 0, 0, 0.26, 0.3, 0.26); } }); },
    hedge(m, g, y, A, B) { four((at, a) => { for (let i = 0; i < 15; i++) { const [x, z] = at(-6.5 + i * 0.93, -R - 0.34), s = 0.85 + (i * 7 % 5) * 0.1; m.add(SPH, [0x3f8a3a, 0x57a545, 0x2f6f33][i % 3], x, y + 0.24, z, i, i * 2, 0, s, s * 0.75, 0.75); if (i % 3 === 0) m.add(SPH, RAIN[i / 3 % 6], x, y + 0.52, z - 0.0, 0, 0, 0, 0.2, 0.2, 0.2); } }); },
    fins(m, g, y, A, B) { four((at, a) => { for (let i = 0; i < 6; i++) { const X = -7 + i * 2.8; box(m, at, a, 0.18, H - 0.3, 0.62, B, max(-6.9, min(6.9, X)), y + H / 2, -R - 0.28); box(m, at, a, 0.3, 0.22, 0.8, 0xffc21f, max(-6.9, min(6.9, X)), y + H - 0.28, -R - 0.34); } }); },
    pipes(m, g, y, A, B) { four((at, a) => { for (const [X, c] of [[-4.2, B], [1.4, 0xffc21f]]) { let [x, z] = at(X, -R - 0.24); m.add(CYL, c, x, y + H / 2, z, 0, 0, 0, 0.3, H, 0.3); for (const h of [0.6, 2.7]) m.add(CYL, 0xd7dbe2, x, y + h, z, 0, 0, 0, 0.44, 0.16, 0.44); [x, z] = at(X, -R - 0.34); m.add(TUBE, 0xe8453c, x, y + 1.65, z - 0, 0, a, 0, 0.7, 0.7, 0.9); } }); },
    bunting(m, g, y) { four((at, a) => { for (let i = 0; i < 14; i++) { const X = -6.6 + i * 1.015, sag = sin((i % 7) / 6 * Math.PI) * 0.26, [x, z] = at(X, -R - 0.4); m.add(CONE, RAIN[i % 6], x, y + 2.92 - sag, z, Math.PI, a, 0, 0.72, 0.62, 0.08); box(m, at, a, 1.03, 0.035, 0.035, 0xfff6e0, X, y + 3.24 - sag, -R - 0.4); } }); },
  };
  // a street thing, made to fit on a corner balcony
  const decor = {}, fit = k => {
    if (decor[k]) return decor[k]; const g = W.decorMesh(k), l = []; g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); if (b.isEmpty()) return null;
    const s = min(2.5 / (b.max.y - b.min.y), 2.3 / max(b.max.x - b.min.x, b.max.z - b.min.z), 1.5), c = b.getCenter(new THREE.Vector3()); g.traverse(o => { if (o.isMesh && o.geometry.attributes.position) l.push(o); });
    return (decor[k] = { l, s, x: c.x, y: b.min.y, z: c.z });
  };
  function put(m, glow, k, x, y, z, ry, k2) {
    const f = fit(k); if (!f) return; const s = f.s * (k2 || 1), cs = cos(ry), sn = sin(ry), col = new THREE.Color();
    for (const o of f.l) { const A = o.geometry.attributes, to = o.material === W.MAT.glow ? glow : m, ix = o.geometry.index, n = ix ? ix.count : A.position.count; col.copy(o.material.color || col.set(0xffffff));
      for (let q = 0; q < n; q++) { const i = ix ? ix.getX(q) : q, px = (A.position.getX(i) - f.x) * s, py = (A.position.getY(i) - f.y) * s, pz = (A.position.getZ(i) - f.z) * s, nx = A.normal ? A.normal.getX(i) : 0, ny = A.normal ? A.normal.getY(i) : 1, nz = A.normal ? A.normal.getZ(i) : 0;
        to.p.push(x + px * cs + pz * sn, y + py, z - px * sn + pz * cs); to.n.push(nx * cs + nz * sn, ny, -nx * sn + nz * cs); to.c.push((A.color ? A.color.getX(i) : 1) * col.r, (A.color ? A.color.getY(i) : 1) * col.g, (A.color ? A.color.getZ(i) : 1) * col.b); to.mk.push(A.mk ? A.mk.getX(i) : 0); } }
  }
  function trims(m, g, key, i, y) {
    const look = lookOf(key), A = parseInt(look[1], 16), B = parseInt(look[2], 16), c = look[5];
    m.box(T.W + 0.9, 0.26, T.W + 0.9, B, 0, y + 0.02, 0); m.box(T.W + 0.5, 0.12, T.W + 0.5, 0xfff6e0, 0, y + 0.2, 0);
    for (const q of [-1, 1]) for (const r of [-1, 1]) m.add(CYL, A, q * (R - 0.02), y + H / 2, r * (R - 0.02), 0, 0, 0, 0.6, H - 0.2, 0.6);
    four((at, a) => { for (let w = 0; w < 5; w++) { const X = -5.6 + w * 2.8; if (!(a === 0 && w === 2)) box(m, at, a, 1.5, 0.1, 0.34, B, X, y + 1.3, -R - 0.14); } });   // sills (none behind the lift)
    if (EXTRA[look[4]]) EXTRA[look[4]](m, g, y, A, B);
    if (c && c !== '-') for (const [q, r, a] of i % 2 ? [[-1, -1, 0.785], [1, 1, 3.927]] : [[1, -1, -0.785], [-1, 1, 2.356]]) {   // two round balconies, on other corners each floor
      const x = q * (R + 0.75), z = r * (R + 0.75); m.add(HALF, B, x, y + 0.02, z, 0, 0, 0, 3.2, 0.3, 3.2); m.add(HALF, 0xfff6e0, x, y + 0.2, z, 0, 0, 0, 3.0, 0.08, 3.0);
      m.add(CONE, A, x - q * 0.35, y - 0.55, z - r * 0.35, Math.PI, 0, 0, 2.2, 0.95, 2.2); for (let k = 0; k < 9; k++) { const t = Math.atan2(r, q) - 1.6 + k * 0.4; m.add(CYL, 0xffffff, x + cos(t) * 1.45, y + 0.55, z + sin(t) * 1.45, 0, 0, 0, 0.07, 0.7, 0.07); if (k) m.add(CYL, 0xffc21f, x + cos(t - 0.2) * 1.43, y + 0.9, z + sin(t - 0.2) * 1.43, Math.PI / 2, 0, t - 0.2, 0.08, 0.62, 0.08); }
      put(m, g, c, x, y + 0.24, z, a);
    }
  }
  function chunk(list) {   // [[key, i, y]] -> a group
    const o = new THREE.Group(), m = new W.Merge(), g = new W.Merge(); for (const w of walls(list)) o.add(w); for (const q of list) trims(m, g, ...q);
    const a = m.mesh(); a.receiveShadow = !LOW; o.add(a); if (g.p.length) o.add(new THREE.Mesh(g.build(), W.MAT.glow)); o.traverse(q => { if (q.isMesh) q.userData.mine = 1; }); return o;
  }
  const free = o => { if (!o) return; if (o.parent) o.parent.remove(o); o.traverse(q => { if (q.userData.mine && q.geometry) q.geometry.dispose(); }); };
  // a small one for the scene with Vera: floors without the shoes, middle of the foot at 0
  S.mini = (keys, from) => keys.map((k, i) => { const g = new THREE.Group(), c = chunk([[k, 4 * PER - 1 - (from || 0) - i, 0]]); g.add(c); g.userData.free = () => free(c); return g; });

  // ------------------------------------------------------------------ the standing tower
  let building = false, root = null, crown = null, pod = null, block = null, chunks = [], site = null, drop = null, trip = null, ghost = null, spotT = 0, lookT = 0, duck = null, ring = null, belt = null, sky = 0, hop = 0, bandT = null;
  const belly = () => T.legs, count = () => st().up, roofY = n => belly() + (n == null ? count() : n) * H + 0.5;   // over the foot of the tower
  const wx = (x, z) => site.x + x * cos(site.a) + z * sin(site.a), wz = (x, z) => site.z - x * sin(site.a) + z * cos(site.a);
  S.site = () => site; S.top = () => (site && count() ? site.y + roofY() : null);
  const solid = (x, z) => { const r = W.roofAt(x, z), g = W.standAt(x, z); return r == null ? g : max(r, g); };
  function footing(x, z, a) {   // the highest thing under it: the belly stays clear of it
    let y = -1e9; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const u = i * 2.6, v = j * 2.6; y = max(y, solid(x + u * cos(a) + v * sin(a), z - u * sin(a) + v * cos(a))); } return y;
  }
  const SHOE = [[0xe8453c, 0xffffff], [0x2b9fd9, 0xffe14d], [0x35c06a, 0xffffff], [0x9b5cf6, 0xffc21f]];
  function legs() {   // four striped legs, each in a shoe as big as a car, from the belly down to whatever is under them
    const m = new W.Merge(), e = R - 1.3;
    [[1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([q, r], i) => {
      const x = q * e, z = r * e, lo = solid(wx(x, z), wz(x, z)) - site.y, h = belly() - lo, [A, B] = SHOE[i], n = max(4, Math.round(h / 0.9));
      for (let k = 0; k < n; k++) m.add(CYL, k % 2 ? 0xfff6e0 : A, x, lo + 0.9 + (h - 0.9) * (k + 0.5) / n, z, 0, 0, 0, 1.15, (h - 0.9) / n + 0.01, 1.15);
      m.add(TUBE, A, x, lo + 1.25, z, Math.PI / 2, 0, 0, 1.5, 1.5, 2.2); m.add(HALF, A, x, belly() - 0.2, z, 0, 0, 0, 1.9, 0.5, 1.9);
      m.add(HALF, 0xffffff, x, lo + 0.14, z + 0.35, 0, 0, 0, 1.75, 0.28, 1.75); m.box(1.75, 0.28, 1.5, 0xffffff, x, lo + 0.14, z - 0.4); m.add(HALF, 0xffffff, x, lo + 0.14, z - 1.15, 0, 0, 0, 1.9, 0.28, 1.9);   // sole
      m.add(SPH, A, x, lo + 0.55, z + 0.3, 0, 0, 0, 1.6, 1.3, 1.6); m.add(SPH, A, x, lo + 0.45, z - 0.55, 0, 0, 0, 1.55, 1.0, 1.7); m.add(SPH, B, x, lo + 0.38, z - 1.3, 0, 0, 0, 1.6, 0.85, 1.35);   // heel, middle, toecap
      for (let k = 0; k < 3; k++) m.box(0.9, 0.07, 0.1, 0xffffff, x, lo + 1.02 - k * 0.12, z - 0.35 - k * 0.3, 0.35); for (const s of [-1, 1]) { m.add(TUBE, 0xffffff, x + s * 0.24, lo + 1.12, z - 0.28, 0.5, s * 0.5, 0, 0.42, 0.3, 0.5); m.add(HALF, B, x + s * 0.78, lo + 0.5, z - 0.1, 0, 0, Math.PI / 2, 0.5, 0.06, 0.5); }
      site.legs.push({ x: wx(x, z), z: wz(x, z), lo: site.y + lo, hi: site.y + belly() });
    });
    m.box(T.W + 0.7, 0.4, T.W + 0.7, 0x3a3550, 0, belly() - 0.12, 0); const g = new W.Merge(); for (let i = 0; i < 9; i++) g.add(HALF, 0xffe9b0, (i % 3 - 1) * 4.2, belly() - 0.36, ((i / 3 | 0) - 1) * 4.2, 0, 0, 0, 1.1, 0.1, 1.1);
    const o = new THREE.Group(), a = m.mesh(), b = new THREE.Mesh(g.build(), W.MAT.glow); a.userData.mine = b.userData.mine = 1; o.add(a, b); return o;
  }
  const CUP = [[0, 0], [1.5, 0], [1.5, 0.35], [1.15, 0.6], [0.5, 0.9], [0.34, 1.5], [0.42, 1.9], [0.9, 2.15], [1.5, 2.7], [1.85, 3.5], [1.95, 4.4], [1.8, 4.42], [1.7, 3.6], [1.2, 2.7], [0, 2.4]];
  function sign() {   // the band round the crown: your name and how many floors
    if (!bandT) { const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const t = new THREE.CanvasTexture(c); t.anisotropy = 4; keep.push(t); bandT = { c, t, m: new THREE.MeshBasicMaterial({ map: t }) }; keep.push(bandT.m); }
    const g = bandT.c.getContext('2d'), n = count(), who = (G.save.name || '').trim(), text = (who ? who + (/s$/i.test(who) ? '\'' : '\'s') + ' Tower' : 'The Tower') + '  ·  ' + n + (n === 1 ? ' floor' : ' floors'); g.fillStyle = '#1f1a3d'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#ffc21f'; g.fillRect(0, 0, 1024, 7); g.fillRect(0, 89, 1024, 7);
    let f = 58; do g.font = '800 ' + f-- + 'px Fredoka, system-ui, sans-serif'; while (f > 20 && g.measureText(text).width > 800); g.fillStyle = '#fff6e0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 50); PAT.em(g, '🏆', 56, 48, 50); PAT.em(g, '🏆', 968, 48, 50); bandT.t.needsUpdate = true;
  }
  function makeCrown() {
    const o = new THREE.Group(), m = new W.Merge(), g = new W.Merge(), big = count() >= 100, k = big ? 1.9 : 1, cup = new THREE.LatheGeometry(CUP.map(p => new THREE.Vector2(p[0], p[1])), 28).toNonIndexed(), gold = 0xf2b632;
    m.box(T.W + 1.2, 0.5, T.W + 1.2, 0x57a545, 0, 0.25, 0); m.box(T.W + 1.5, 0.2, T.W + 1.5, 0xfff6e0, 0, 0.1, 0); m.add(HALF, 0xe9dcc0, 0, 0.5, 0, 0, 0, 0, 7.4, 0.06, 7.4); m.box(3, 0.06, 5, 0xe9dcc0, 0, 0.5, -4.8);
    for (let q = 0; q < 40; q++) { const a = q * 2.4, r = 4.3 + (q * 7 % 10) * 0.3, x = cos(a) * r, z = sin(a) * r; if (abs(x) < 6.4 && abs(z) < 6.4 && !(abs(x) < 1.7 && z < 0)) { m.add(SPH, RAIN[q % 6], x, 0.66, z, 0, 0, 0, 0.16, 0.14, 0.16); m.add(CYL, 0x2f6f33, x, 0.56, z, 0, 0, 0, 0.04, 0.2, 0.04); } }
    four((at, a) => { for (let i = 0; i < 8; i++) { const X = -6.9 + i * 1.97; if (a === 0 && abs(X) < 1.6) continue; const [x, z] = at(X, -R - 0.3); m.add(CYL, 0xffffff, x, 0.95, z, 0, 0, 0, 0.12, 0.95, 0.12); g.add(SPH, RAIN[i % 6], x, 1.5, z, 0, 0, 0, 0.3, 0.3, 0.3); if (i < 7 && !(a === 0 && abs(X + 0.98) < 1.9)) box(m, at, a, 1.97, 0.08, 0.08, 0xffc21f, X + 0.98, 1.2, -R - 0.3); } });
    m.add(HALF, 0x3a3550, 0, 0.75, 0, 0, 0, 0, 4.2 * k, 0.5, 4.2 * k); cup.computeVertexNormals(); m.add(cup, gold, 0, 1, 0, 0, 0, 0, k, k, k); for (const q of [-1, 1]) m.add(TUBE, gold, q * 2.05 * k, 1 + 3.5 * k, 0, 0, 0, 0, 1.9 * k, 2 * k, 2.4 * k); cup.dispose();
    put(m, g, 'couch', -4.9, 0.5, 4.6, 2.5, 1); put(m, g, 'sunflower', 5.2, 0.5, 5.1, 0, 1); put(m, g, 'flamingo', 5.3, 0.5, -1.5, 1.2, 1); put(m, g, 'gnome', -5.4, 0.5, -1.2, -1, 0.7);
    const a = m.mesh(), b = new THREE.Mesh(g.build(), W.MAT.glow); a.receiveShadow = !LOW; a.userData.mine = b.userData.mine = 1; o.add(a, b);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, r = (i % 2 ? 0.55 : 1.25) * k; star[i ? 'lineTo' : 'moveTo'](sin(t) * r, cos(t) * r); } const sg = new THREE.ExtrudeGeometry(star, { depth: 0.3 * k, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 2 }), sm = new THREE.Mesh(sg, starMat); sm.position.y = 1 + 5.6 * k; sm.userData.mine = 1; o.add(sm); o.userData.star = sm;
    four((at, r) => { const [x, z] = at(0, -R - 0.77), p = new THREE.Mesh(BAND, bandT.m); p.position.set(x, -0.02, z); p.rotation.y = r + Math.PI; o.add(p); }); return o;
  }
  const BAND = new THREE.PlaneGeometry(13.6, 1.28), starMat = new THREE.MeshStandardMaterial({ color: 0xffc21f, emissive: 0xffa000, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.4 }); keep.push(BAND, starMat);
  // the lift: a glass egg cup on a rail up the front; its stop on the street is the nearest open place
  const GLASS = new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }); keep.push(GLASS);
  function makePod() {
    const o = new THREE.Group(), m = new W.Merge(), g = new W.Merge(); m.add(HALF, 0xffc21f, 0, 0.06, 0, 0, 0, 0, 2.5, 0.22, 2.5); m.add(HALF, 0xe8453c, 0, 0.19, 0, 0, 0, 0, 2.2, 0.06, 2.2); m.add(CONE, 0xe0a010, 0, -0.4, 0, Math.PI, 0, 0, 1.9, 0.8, 1.9); m.add(TUBE, 0xffc21f, 0, 1.15, 0, Math.PI / 2, 0, 0, 2.5, 2.5, 0.8); m.add(TUBE, 0xffc21f, 0, 2.6, 0, Math.PI / 2, 0, 0, 2.5, 2.5, 1.2);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; m.add(CYL, 0xffc21f, cos(a) * 1.22, 1.35, sin(a) * 1.22, 0, 0, 0, 0.08, 2.5, 0.08); g.add(SPH, RAIN[i], cos(a) * 1.22, 2.78, sin(a) * 1.22, 0, 0, 0, 0.22, 0.22, 0.22); } m.add(CONE, 0xe8453c, 0, 3.2, 0, 0, 0, 0, 2.7, 1.0, 2.7); m.add(SPH, 0xffc21f, 0, 3.75, 0, 0, 0, 0, 0.35, 0.35, 0.35);
    const a = m.mesh(), b = new THREE.Mesh(g.build(), W.MAT.glow), c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.5, 20, 1, true), GLASS); c.position.y = 1.35; for (const q of [a, b, c]) { q.userData.mine = 1; o.add(q); } return o;
  }
  function stopAt() {   // where you get in
    const fx = wx(0, -R - 1.9), fz = wz(0, -R - 1.9), ok = (x, z) => W.roofAt(x, z) == null && W.clearAt(x, z, 1.2); if (ok(fx, fz)) return { x: fx, z: fz, y: W.standAt(fx, fz), straight: true };
    for (let d = 2; d < 60; d += 2) for (let i = 0; i < 16; i++) { const t = -site.a - Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39, x = fx + cos(t) * d, z = fz + sin(t) * d; if (ok(x, z)) return { x, z, y: W.standAt(x, z) }; }
    return { x: fx, z: fz, y: W.standAt(fx, fz) };
  }
  const path = () => { const s = site.stop, q = { x: wx(0, -R - 1.9), z: wz(0, -R - 1.9) }, hi = site.y + roofY() + 0.02, lo = s.straight ? s.y : min(site.y + belly(), hi); return [{ x: s.x, y: s.y, z: s.z }, { x: q.x, y: max(lo, s.y), z: q.z }, { x: q.x, y: hi, z: q.z }]; };
  const along = k => { const p = path(), l = [0, 1].map(i => hypot(p[i + 1].x - p[i].x, p[i + 1].y - p[i].y, p[i + 1].z - p[i].z)), all = l[0] + l[1]; let d = k * all, i = 0; if (d > l[0]) { d -= l[0]; i = 1; } const f = l[i] ? min(1, d / l[i]) : 1, a = p[i], b = p[i + 1]; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, all }; };
  const podAt = k => { const q = along(k); pod.position.set(q.x, q.y, q.z); return q; };
  let rail = null;
  function makeRail() { free(rail); const m = new W.Merge(), hi = roofY() - 0.4, lo = site.stop.straight ? site.stop.y - site.y : belly() - 0.5; for (const q of [-0.5, 0.5]) m.box(0.16, hi - lo, 0.16, 0xffc21f, q, (hi + lo) / 2, -R - 0.62); for (let y = lo + 0.5; y < hi; y += 1.7) m.box(1.1, 0.1, 0.1, 0xfff6e0, 0, y, -R - 0.62); if (hi - lo > 0.5) { rail = m.mesh(); rail.userData.mine = 1; root.add(rail); } }

  function solidify() { const h = roofY(), cs = (x, z) => [wx(x, z), wz(x, z)], e = R + 0.15; if (block) W.dropBlock(block); block = count() ? W.addBlock({ id: 'tower', p: [].concat(cs(-e, -e), cs(-e, e), cs(e, e), cs(e, -e)), m: belly(), h, base: site.y }) : null; }
  function restack(slow) {   // slow: a tall one that was there already comes back eight floors a frame (loading a game)   // the landed floors, eight to a mesh: only the last mesh is built again
    const s = st(), n = s.up; let keepN = 0; while (chunks[keepN] && chunks[keepN].to <= n && chunks[keepN].sig === s.fl.slice(chunks[keepN].from, chunks[keepN].to).join() && (chunks[keepN].to - chunks[keepN].from === 8 || chunks[keepN].to === n)) keepN++;
    while (chunks.length > keepN) free(chunks.pop().o);
    for (let i = keepN * 8; i < n; i += 8) { if (slow && i > keepN * 8) break; const to = min(n, i + 8), l = []; for (let k = i; k < to; k++) l.push([s.fl[k], k, belly() + k * H]); const o = chunk(l); root.add(o); chunks.push({ from: i, to, o, sig: s.fl.slice(i, to).join() }); }
    building = (chunks.length ? chunks[chunks.length - 1].to : 0) < n; if (building && chunks.length > 1) return;
    sign(); free(crown); crown = makeCrown(); crown.position.y = roofY() - 0.5; root.add(crown); solidify(); makeRail(); marks();
  }
  function marks() {
    const n = count(); free(belt); belt = null; if (duck) { root.remove(duck); duck = null; } if (ring) { root.remove(ring); ring = null; }
    if (n >= 10) { const N = min(900, n * 9), m = new THREE.InstancedMesh(BULB, BULBM, N), M = new THREE.Matrix4(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const f = i / N, t = f * n / 5 * 4, k = t | 0, x = (t - k - 0.5) * (T.W + 0.9), a = k % 4 * TAU / 4, z = -R - 0.5; M.makeTranslation(x * cos(a) + z * sin(a), belly() + f * n * H + 0.2, -x * sin(a) + z * cos(a)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(RAIN[i % 6])); } m.frustumCulled = false; belt = m; belt.userData.n = N; root.add(m); }
    if (n >= 25) { duck = W.decorMesh('floatduck'); duck.scale.setScalar(4.5); root.add(duck); }
    if (n >= 75) { ring = new THREE.Group(); for (let i = 0; i < 12; i++) { const q = W.decorMesh('crystal'); q.scale.setScalar(1.1); q.position.set(cos(i / 12 * TAU) * 13, 0, sin(i / 12 * TAU) * 13); ring.add(q); } root.add(ring); }
  }
  const BULB = new THREE.IcosahedronGeometry(0.24, 1), BULBM = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); keep.push(BULB, BULBM);
  function clear() { if (block) W.dropBlock(block); block = null; for (const c of chunks) free(c.o); chunks = []; free(crown); free(rail); free(pod); if (root) { root.traverse(q => { if (q.userData.mine && q.geometry) q.geometry.dispose(); }); W.scene.remove(root); } if (belt) belt = null; crown = rail = pod = root = duck = ring = null; site = null; }
  function raise() {   // put up what the save says
    const s = st(); if (!s.at) return; const q = G.xz(s.at); clear();
    site = { x: q.x, z: q.z, a: s.a || 0, legs: [], gy: W.standAt(q.x, q.z) }; site.y = (W.subsNear(q.x, q.z, 20).length ? site.gy : s.gy != null ? s.gy : site.gy) + (s.lift || 0);
    root = new THREE.Group(); root.position.set(site.x, site.y, site.z); root.rotation.y = site.a; W.scene.add(root); site.stop = stopAt(); site.near = W.subsNear(q.x, q.z, 20).length; root.add(legs()); pod = makePod(); W.scene.add(pod); restack(true); podAt(0);
  }
  W.plats.push({   // the four legs are in your way, the rest of it is a building
    floor: () => null, top: () => null,
    push(pos, r, footY) { if (!site || dist(site) > 60) return false; let hit = false; for (const l of site.legs) { const dx = pos.x - l.x, dz = pos.z - l.z, d = hypot(dx, dz), q = 0.75 + (r || 0.3); if (d < q && (footY == null || (footY > l.lo - 2 && footY < l.hi))) { pos.x = l.x + dx / (d || 1) * q; pos.z = l.z + dz / (d || 1) * q; hit = true; } } return hit; }, me: 'tower',
  });

  // ------------------------------------------------------------------ choosing the spot
  S.placing = function (v) {
    if (v === false) { if (ghost) { W.scene.remove(ghost); ghost = null; } return false; }
    if (ghost) return true; ghost = new THREE.Group(); const mt = new THREE.MeshBasicMaterial({ color: 0x4fc3ff, transparent: true, opacity: 0.32, depthWrite: false }), n = max(1, count() || 1), b = new THREE.Mesh(BOX, mt); b.scale.set(T.W, n * H, T.W); b.position.y = T.legs + n * H / 2; ghost.add(b);
    for (const q of [-1, 1]) for (const r of [-1, 1]) { const l = new THREE.Mesh(CYL, mt); l.scale.set(1.4, T.legs, 1.4); l.position.set(q * (R - 1.3), T.legs / 2, r * (R - 1.3)); ghost.add(l); } const ln = new THREE.LineSegments(new THREE.EdgesGeometry(BOX), new THREE.LineBasicMaterial({ color: 0xffffff })); ln.scale.copy(b.scale); ln.position.copy(b.position); ghost.add(ln); const c = new THREE.Mesh(CONE, mt); c.rotation.x = -Math.PI / 2; c.scale.set(3, 2.4, 0.2); c.position.set(0, 0.3, -R - 1.6); ghost.add(c);
    W.scene.add(ghost); aimGhost(true); U.toast(L.place); return true;
  };
  function aimGhost(now) {
    const p = P(), f = W.cam.yaw, d = 21, x = p.x - sin(f) * d, z = p.z - cos(f) * d; if ((spotT -= 1) > 0 && !now) return; spotT = 3;
    const ag = W.agentOn(x, z, true); let a = f + Math.PI; if (ag) { const q = W.agentPoint(ag), s = Math.atan2(-q.ux, -q.uz); a = s + Math.round((a - s) / (TAU / 4)) * TAU / 4; }   // straight along the street, its door towards you
    ghost.userData.q = { x, z, a, y: footing(x, z, a) }; ghost.position.set(x, ghost.userData.q.y, z); ghost.rotation.y = a;
  }
  S.put = function (q, a) {
    const s = st(), first = !s.at, free1 = S.sale()[0]; if (first && !free1) { U.toast(L.none); return false; }
    if (first && !S.pay(S.price(1))) { U.toast('💸 ' + say(L.poor, { c: G.fmt$(S.price(1)), h: G.fmt$(S.funds()) })); G.sfx.fail(); return false; }
    S.placing(false); const ll = G.ll(q.x, q.z), gy = W.standAt(q.x, q.z); s.at = { lat: ll.lat, lon: ll.lon }; s.a = +(a || 0).toFixed(4); s.gy = +gy.toFixed(2); s.lift = +max(0, footing(q.x, q.z, s.a) - gy).toFixed(2);
    if (first) { s.paid = S.price(1); s.fl.push(free1.key); (G.save.apps = G.save.apps || {}).tower = 1; api.bumpTo('floors', s.fl.length); } else U.toast('👟 ' + L.walk); raise(); G.dirty(true); return true;
  };

  // ------------------------------------------------------------------ buying, and the floor that falls out of the sky
  S.buy = function (key, quiet) {
    const s = st(), q = S.keys().find(k => k.key === key); if (!s.at || !q || !q.got || q.own) return false; const c = S.price(s.fl.length + 1);
    if (!S.pay(c)) { if (!quiet) { U.toast('💸 ' + say(L.poor, { c: G.fmt$(c), h: G.fmt$(S.funds()) })); G.sfx.fail(); } return false; }
    s.fl.push(key); s.paid = (s.paid || 0) + c; api.bumpTo('floors', s.fl.length); G.dirty(true); if (!quiet && dist(site || G.xz(s.at)) > T.near) U.toast('🏗️ ' + BY[key].n + ': paid. ' + L.far); return true;
  };
  S.can = () => { let n = 0, sum = 0; const s = st(), have = S.funds(), l = S.sale().length; while (n < l && sum + S.price(s.fl.length + n + 1) <= have) { n++; sum += S.price(s.fl.length + n); } return { n, sum }; };
  S.buyAll = function () { const l = S.sale(); let n = 0; for (const q of l) { if (!S.buy(q.key, true)) break; n++; } if (n && dist(site || G.xz(st().at)) > T.near) U.toast('🏗️ ' + n + ' floors: paid. ' + L.far); return n; };
  S.queue = () => st().fl.length - st().up;
  function startDrop() {
    const s = st(), i = s.up, key = s.fl[i], left = S.queue(), fast = left > 3, o = chunk([[key, i, 0]]), y1 = belly() + i * H; root.add(o); if (!i) crown.visible = false;
    drop = { o, i, key, y1, t: 0, T: i === 0 ? 1.9 : fast ? 0.42 : 1.25, after: fast ? 0.12 : i === 0 ? 2.6 : 1.5, h: fast ? 26 : 46, left };
    if (!fast || !S.cineOn) film(y1); synth().chirp(900, 240, drop.T, 'sine', 0.05);
  }
  function film(y) {   // the camera steps back to see it land (Space or a click: not now)
    if (S.cineOn || (G.rt.busy && !S.cineOn) || W.cine) return; let best = null;
    for (let k = 0; k < 10 && !best; k++) { const a = -site.a - Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.6 + 0.45, d = 30, x = site.x + cos(a) * d, z = site.z + sin(a) * d, Y = max(site.y + y + 7, W.standAt(x, z) + 3), t = { x: site.x, y: site.y + y + 2, z: site.z }, l = hypot(x - t.x, Y - t.y, z - t.z), h = W.rayCast(x, Y, z, (t.x - x) / l, (t.y - Y) / l, (t.z - z) / l, l - 13, 0.3); if (!h || h.d > l - 14) best = { x, y: Y, z }; if (k === 9 && !best) best = { x, y: Y + 30, z }; }
    G.rt.busy = true; S.cineOn = { best, y, from: W.camera.position.clone(), t: 0 }; U.cineMode(true); filmTick(0);
  }
  function filmTick(dt) {
    const c = S.cineOn; if (!c) return; c.t += dt; const ty = drop ? drop.y1 : belly() + count() * H; c.y += (ty - c.y) * min(1, dt * 4); const V = (x, y, z) => new THREE.Vector3(x, y, z), fall = drop && drop.t < drop.T ? drop.o.position.y - drop.y1 : 0;
    W.cine = S.shot = { pos: V(c.best.x + sin(c.t * 0.25) * 2, c.best.y + c.y - (c.y0 == null ? (c.y0 = c.y) : c.y0), c.best.z + cos(c.t * 0.25) * 2), look: V(site.x, site.y + c.y + 1.5 + min(9, fall * 0.35), site.z), fov: 52, face: W.player.face, still: true };
  }
  function filmEnd() { if (!S.cineOn) return; S.cineOn = null; if (W.cine === S.shot) W.cine = null; G.rt.busy = false; U.cineMode(false); }
  S.skip = () => { if (S.cineOn) filmEnd(); };
  function land() {
    const s = st(), d = drop, a = BY[d.key]; free(d.o); s.up = d.i + 1; drop = null; hop = 1; crown.visible = true; restack(); G.dirty(true);
    const x = site.x, y = site.y + d.y1, z = site.z; W.burst(x, y + 1, z, a.e, 16, { spread: 15, up: 7, size: 1.2 }); for (const q of [-1, 1]) for (const r of [-1, 1]) W.burst(wx(q * 7.5, r * 7.5), y + 0.3, wz(q * 7.5, r * 7.5), '💨', 3, { spread: 4, up: 2, size: 1.4 });
    W.pop(x, y + H + 3.5, z, pick(L.drop), '#ffc21f', 3.4); synth().noise(0.4, 0.2, 130, 0.7); synth().chirp(150, 48, 0.35, 'sine', 0.16); W.shakeAt(x, z, 0.5, 90);
    const m = T.marks.find(q => q[0] === s.up); d.left > 3 && !m ? 0 : U.banner(a.e + ' ' + a.n, 'Floor ' + s.up + (m ? ' · ' + m[1] + ' ' + m[2] : ''), 'gold'); if (m) for (let i = 0; i < 6; i++) W.burst(wx(rnd(-9, 9), rnd(-9, 9)), y + rnd(2, 12), wz(rnd(-9, 9), rnd(-9, 9)), pick(['🎆', '🎉', '✨', '🎇']), 8, { spread: 9, up: 8, size: 1.3 });
    G.addXp(400 + s.up * 40); G.addHappy(3); if (G.chaos) G.chaos.aura(20 + s.up, true); d.hold = d.after; S.pause = d.after;
  }

  // ------------------------------------------------------------------ the lift
  const atStop = p => site && count() && hypot(p.x - site.stop.x, p.z - site.stop.z) < 2.8 && abs(p.y - site.stop.y) < 3, onRoof = p => site && count() && abs(p.y - S.top()) < 1.6 && hypot(p.x - site.x, p.z - site.z) < R * 1.45;
  const atDoor = p => onRoof(p) && hypot(p.x - wx(0, -R + 1), p.z - wz(0, -R + 1)) < 3.4;
  S.onRoof = () => !!onRoof(P());
  S.ride = function (up) { if (trip || drop || !site || !count()) return false; const all = along(0).all; trip = { up, t: -0.5, T: clamp(all / (7 + count() * 0.22), 2.2, 13), fl: -1 }; W.player.vel.set(0, 0, 0); synth().chirp(660, 990, 0.18, 'sine', 0.06); podAt(up ? 0 : 1); return true; };
  S.riding = () => !!trip;
  function tripTick(dt) {
    const o = trip, p = P(); o.t += dt; const e = clamp(o.t / o.T, 0, 1), k = e * e * (3 - 2 * e), q = podAt(o.up ? k : 1 - k); p.set(q.x, q.y + 0.22, q.z); W.player.vel.set(0, 0, 0); W.player.vy = 0; W.player.grounded = true; if (W.player.fallY != null) W.player.fallY = p.y;
    const f = clamp(Math.floor((q.y - site.y - belly()) / H), -1, count() - 1); if (f !== o.fl && f >= 0) { o.fl = f; if (count() < 16 || f % 4 === 0) { synth().chirp(520 + f * 7, 560 + f * 7, 0.05, 'sine', 0.03); } o.name = f; U.tickLift && U.tickLift(f); chip(BY[st().fl[f]], f + 1); }
    if (o.t >= o.T + 0.25) { chip(null); const t = o.up ? { x: wx(0, -R + 3), z: wz(0, -R + 3), y: S.top() + 0.05 } : null; if (t) { p.set(t.x, t.y, t.z); podAt(max(0, 1 - 9 / along(0).all)); } trip = null; synth().chirp(990, 1320, 0.25, 'sine', 0.06); if (o.up) { api.bump('lifts'); S.rode = true; W.player.face = W.player.heading = site.a; } }
  }
  const chipEl = document.createElement('div'); chipEl.className = 'cft-lift'; chipEl.hidden = true; chipEl.setAttribute('aria-live', 'off'); U.canvas.parentElement.appendChild(chipEl);
  function chip(a, n) { chipEl.hidden = !a; if (a) chipEl.innerHTML = '<small>Floor ' + n + '</small><b>' + a.e + ' ' + a.n + '</b>'; }
  S.interaction = function (p) {
    if (trip) return { t: '🛗 …', only: true, fn() {} };
    if (ghost) return { t: L.ring, only: true, fn: () => { const q = ghost.userData.q; S.put(q, q.a); } };
    if (!site || !count() || drop || !onFoot()) return null;
    if (atStop(p)) return { t: L.call + ' (' + count() + (count() === 1 ? ' floor)' : ' floors)'), fn: () => S.ride(true) }; if (atDoor(p)) return { t: L.down, fn: () => S.ride(false) }; return null;
  };

  // ------------------------------------------------------------------ every frame
  S.tick = function (dt, still) {
    const s = G.save.tower; if (ghost) { if (!still) { if (onFoot()) aimGhost(); else S.placing(false); } } if (!s || !s.at) return;
    if (!site) raise(); if (!site) return;
    if ((lookT -= dt) < 0) { lookT = 2; const n = W.subsNear(site.x, site.z, 20).length, d = dist(site); if (!trip && !drop && d < 420 && (n !== site.near || abs(W.standAt(site.x, site.z) - site.gy) > 0.06)) raise(); root.visible = d < 1500; pod.visible = d < 260; }
    const t = G.rt.t, night = W.night || 0; for (const q of sheets) if (q) q.mat.emissiveIntensity = night * 0.62; starMat.emissiveIntensity = 0.35 + night * 0.9;
    if (building) restack(true); if (!root.visible) return; if (crown) crown.userData.star.rotation.y = t * 0.9;
    if (hop > 0) { hop = max(0, hop - dt * 1.2); root.scale.y = 1 - sin(hop * 20) * hop * 0.035 * min(1, 12 / max(1, count())); } else root.scale.y = 1;
    if (duck) { duck.position.set(cos(t * 0.16) * 24, roofY() + 3 + sin(t * 0.7) * 1.2, sin(t * 0.16) * 24); duck.rotation.y = -t * 0.16 + Math.PI; } if (ring) { ring.rotation.y = t * 0.2; ring.position.y = roofY() + 1 + sin(t * 0.5); } if (belt) { const f = Math.floor(t * 5) % 3; if (f !== belt.userData.f) { belt.userData.f = f; BULBM.color.setScalar(night > 0.3 ? 1 : 0.8); } }
    if (trip) tripTick(still ? 0 : dt); if (S.pause > 0) S.pause -= dt;
    if (drop) { drop.t += dt; const e = min(1, drop.t / drop.T), y = drop.y1 + drop.h * (1 - e * e); drop.o.position.y = y; drop.o.rotation.y = (1 - e) * 1.1; drop.o.scale.y = 1 + (e < 1 ? e * 0.12 : 0); if (crown && drop.i) crown.position.y = roofY() - 0.5 + sin(min(1, e * 1.0) * Math.PI / 2) * (e > 0.55 ? 6.5 : e * 11.8); if (crown && drop.i && e > 0.9) crown.position.y = roofY() + 8; if (e >= 1) land(); }
    else if (S.queue() > 0 && !(S.pause > 0) && !trip && dist(site) < T.near && (S.cineOn || !(still || busy()))) startDrop();
    else if (S.cineOn && !(S.pause > 0)) filmEnd();
    if (S.cineOn) filmTick(dt);
    if (count() >= 50 && night > 0.6 && !still && dist(site) < 260 && (sky -= dt) < 0) { sky = rnd(0.7, 2.2); const a = rnd(0, TAU), y = S.top() + rnd(10, 26); W.burst(site.x + cos(a) * 12, y, site.z + sin(a) * 12, pick(['🎆', '🎇', '✨', '💥']), 9, { spread: 13, up: 9, size: 1.8 }); }
  };
  S.markers = list => { if (site && count()) list.push({ x: site.x, z: site.z, color: '#ffc21f', r: 6, emoji: '🏢', ring: '#1f1a3d', edge: false }); };

  // ------------------------------------------------------------------ the phone page
  let all = false;
  S.view = function (esc) {
    const s = st(), F = G.fmt$, n = s.fl.length, tot = Object.keys(BY).length, sale = S.sale(), c = S.price(n + 1), have = S.funds(), can = S.can(), b = (v, t, k) => '<button type="button" class="cft-btn sm ' + (k || '') + '" data-act="tower" data-v="' + v + '">' + t + '</button>';
    if (!S.open() && !s.at) { const q = G.save.m['c7-tower']; return '<div class="cft-empty">📐<p>' + (q && q.s === 'active' ? 'Vera is looking at the sky with a measuring tape. First choose a place.' : 'One day an architect will want to talk to you about all your achievements.') + '</p>' + (q && G.curStep('c7-tower') && G.curStep('c7-tower').act === 'towersite' ? b('place', '🏗️ Choose the place') : '') + '</div>'; }
    let h = '<div class="cft-pcard cft-tw-top"><b>🏢 ' + n + ' of ' + tot + ' floors</b><span>' + (n ? Math.round(n * H + T.legs) + ' m high · ' + F(s.paid || 0) + ' so far' : 'No floors yet') + '</span><div class="cft-bar"><i style="width:' + n / tot * 100 + '%"></i></div><span>You have ' + F(have) + ' (pocket and bank)</span></div>';
    h += '<div class="cft-row">' + b('go', '📍 Take me there') + b('place', '👟 Walk it somewhere else') + '</div>'; if (!s.at) return h + b('place', '🏗️ Choose the place');
    const mk = T.marks.find(q => q[0] > n); if (mk) h += '<p class="muted small">At ' + mk[0] + ' floors: ' + mk[1] + ' ' + mk[2] + '.</p>'; if (S.queue() > 0) h += '<p class="muted small">🏗️ ' + S.queue() + (S.queue() === 1 ? ' floor is' : ' floors are') + ' in the air. Stand near the Tower to watch.</p>';
    h += '<h4>For sale · the next floor costs ' + F(c) + '</h4>'; if (!sale.length) h += '<p class="muted small">' + L.none + '</p>';
    if (can.n > 1) h += '<div class="cft-row">' + b('all', '🏗️ All ' + can.n + ' I can pay for: ' + F(can.sum), 'go') + '</div>';
    const row = (q, right) => { const l = lookOf(q.key); return '<div class="cft-tw-row"><i style="background:#' + l[1] + ';border-color:#' + l[2] + '">' + q.a.e + '</i><div><b>' + esc(q.a.n) + '</b><small>' + esc(q.a.d) + '</small></div>' + right + '</div>'; };
    h += sale.slice(0, all ? 999 : 12).map(q => row(q, b('buy:' + q.key, F(c), c <= have ? 'go' : 'no'))).join(''); if (!all && sale.length > 12) h += '<div class="cft-row">' + b('more', 'Show all ' + sale.length) + '</div>';
    if (n) h += '<h4>Your Tower, from the top</h4>' + s.fl.map((k, i) => BY[k] && row({ key: k, a: BY[k] }, '<em>' + (i + 1) + '</em>')).reverse().join('');
    const rest = S.keys().filter(q => !q.got && !q.own); if (rest.length) h += '<h4>Earn these first (' + rest.length + ')</h4><div class="cft-tw-lock">' + rest.map(q => '<span title="' + esc(q.a.n + ': ' + q.a.d) + '">' + q.a.e + '</span>').join('') + '</div>';
    return h;
  };
  S.act = function (v) {   // true = close the phone
    if (v === 'place') { const m = G.curStep('c7-tower'); if (!S.open() && !(m && m.act === 'towersite')) return false; if (!onFoot()) { U.toast('🏗️ On your own two feet, please'); return false; } S.placing(); return true; }
    if (v === 'go') { const s = st(); if (!s.at) return false; G.save.track = null; G.marks().nav = null; G.rt.pinGoal = { lat: s.at.lat, lon: s.at.lon, name: 'Your Tower' }; return true; }
    if (v === 'all') return S.buyAll() > 0 && dist(site) < T.near; if (v === 'more') { all = true; return false; }
    if (v.startsWith('buy:')) return S.buy(v.slice(4)) && dist(site) < T.near; return false;
  };

  // ------------------------------------------------------------------ the two steps of Vera's mission
  if (G.story && G.story.ACTS) {
    G.story.ACTS.towersite = { begin(id, step, ms) { ms.k = 0; ms.p = 0; (G.save.apps = G.save.apps || {}).tower = 1; }, left: () => '', end() { S.placing(false); }, goal: () => (site ? { x: site.x, z: site.z, label: 'your Tower', e: '🏢' } : null),
      step(id, step, ms, dt) { if (S.stands()) return count() > 0 && !drop && !S.cineOn; if (!ghost && !busy() && onFoot() && (ms.w = (ms.w || 0) + dt) > 1.2) { ms.w = -25; S.placing(); } return false; } };
    G.story.ACTS.towerride = { begin(id, step, ms) { ms.k = 0; S.rode = false; }, left: () => '', goal: () => (site ? { x: site.stop.x, z: site.stop.z, label: 'the lift', e: '🛗' } : null), step: () => S.rode || (S.onRoof() && !trip) };
  }
  const key = e => { if (e.code === 'Escape' && ghost) { S.placing(false); e.stopPropagation(); } else if (S.cineOn && S.cineOn.t > 0.6 && (e.code === 'Space' || e.code === 'Escape')) { S.skip(); e.preventDefault(); e.stopPropagation(); } }; window.addEventListener('keydown', key, true);
  S.test = { get drop() { return drop; }, get block() { return block; }, get ghost() { return ghost; }, raise, lookOf, PAT, finish() { while (S.queue() > 0) { const s = st(); s.up++; } if (drop) { free(drop.o); drop = null; } filmEnd(); restack(); } };
  S.destroy = function () { window.removeEventListener('keydown', key, true); chipEl.remove(); S.placing(false); filmEnd(); clear(); const i = W.plats.findIndex(q => q.me === 'tower'); if (i >= 0) W.plats.splice(i, 1); for (const q of keep) q.dispose(); };
  return S;
} };
})();
