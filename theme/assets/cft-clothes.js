/* cft-clothes.js (2027-01-01): the tailor. Real clothes for everybody with a name, cut to the body that wears them.
   WHAT each person wears is in cft-cast-outfits.js (one entry per D.CAST id); this file only knows how to cut, dye and sew.

     TAILOR = CFTClothes.create({ THREE, LOW, GFX, W, shared, lo })   made once by cft-figures.js
       .heal(id, scene)                     a body came in (castModel): the round symbol its shirt picture was sold with is painted out
       .wear(who, id, src, obj, u)          dress one person: dyes the clothes the body already has, adds ONE skinned mesh with the rest
       .plain = true                        nobody gets dressed (tests, before / after pictures: ?nooutfits=1)

   Two halves:
   1. Dye: the body's own shirt, trousers and shoes keep their seams and shade and get another colour and cloth in the shader
      (a small picture says which bit of the texture is which garment). No extra draw call, no extra picture per person.
   2. Sewn on: collars, jackets, aprons, skirts, bags, buttons... One geometry per person, made the first time somebody sees them and kept;
      skinned to the same bones as the body, so it walks, sits, waves and hugs along. Further off (syncModels) a lighter cut is worn.

   Measures are metres on the body at rest: feet at y = 0, it looks along -z, +x is its right hand side. a = an angle round the body
   (0 = front, a quarter turn = its right, half a turn = the back). Heights come from b: ankle knee crotch hip waist bust pit (under the
   arms) sh (shoulder) top (where the neck begins). Above pit a "height" runs over the shoulder to the neck. Along an arm or a leg
   t = 0 at the shoulder / hip, 1 at the elbow / knee, 2 at the wrist / ankle. */
(function () {
'use strict';
const TAU = Math.PI * 2, PI = Math.PI, { sin, cos, max, min, abs, hypot, round, floor, ceil, sqrt } = Math;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, ease = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const pale = c => { const k = (1 - 0.18 * ease(0.299 * c.r + 0.587 * c.g + 0.114 * c.b, 0.45, 1)) * (1 - 0.1 * ease(max(c.r, c.g, c.b), 0.7, 1)); return [c.r * k, c.g * k, c.b * k]; };   /* white cloth is never as bright as paper: the sun would make it glow */
const F = v => typeof v === 'function' ? v : () => v;

/* ---- cloth: a picture of each fabric that tiles. size = metres per tile; the function gives [shade 0-1 (0.5 = as dyed), second colour 0-1, height 0-1, rainbow 0-1] */
const h2 = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
const st = (a, b, x) => ease(x, a, b), tri = x => abs((x - floor(x)) * 2 - 1);
const FABRICS = {
  plain: [0.06, (u, v) => { const t = sin(u * TAU * 24) * sin(v * TAU * 24); return [0.5 + t * 0.03, 0, 0.5 + t * 0.2]; }],
  knit: [0.06, (u, v) => { const c = u * 8, r = v * 9, s = tri(c), y = (r + s * 0.5) % 1, l = sin(y * PI) * (0.35 + 0.65 * sin(s * PI)); return [0.36 + l * 0.2, 0, l]; }],
  cable: [0.11, (u, v) => { const c = (u * 2) % 1, w = 0.5 + 0.2 * sin(v * TAU * 2 + (c > 0.5 ? PI : 0)), d = abs(((u * 2) % 1) - w), l = d < 0.2 ? cos(d / 0.2 * PI / 2) : 0.15 + 0.12 * sin(u * TAU * 16); return [0.34 + l * 0.2, 0, l]; }],
  denim: [0.05, (u, v) => { const t = sin((u * 22 + v * 22) * TAU), n = h2(floor(u * 90), floor(v * 9)); return [0.45 + t * 0.045 + n * 0.08, 0, 0.5 + t * 0.2]; }],
  cord: [0.05, (u) => { const t = sin(u * TAU * 9); return [0.47 + t * 0.09, 0, 0.5 + t * 0.5]; }],
  tweed: [0.06, (u, v) => { const z = tri(u * 4), t = (v * 12 + z * 2) % 1, n = h2(floor(u * 64), floor(v * 64)); return [0.4 + 0.2 * n, t < 0.45 ? 0.75 : 0.05, 0.3 + 0.5 * n]; }],
  pin: [0.06, (u, v) => { const d = abs(((u * 3) % 1) - 0.5); return [0.5 + sin(v * TAU * 30) * 0.02, d < 0.035 ? 0.75 : 0, 0.5]; }],
  plaid: [0.14, (u, v) => { const k = x => (x > 0.06 && x < 0.34 ? 0.55 : 0) + (x > 0.17 && x < 0.22 ? 0.3 : 0) + (x > 0.66 && x < 0.7 ? 0.5 : 0); return [0.5 + sin((u + v) * TAU * 26) * 0.03, min(1, k(u) * 0.62 + k(v) * 0.62), 0.5 + sin((u + v) * TAU * 26) * 0.2]; }],
  check: [0.045, (u, v) => { const a = u < 0.5, b = v < 0.5; return [0.5, a && b ? 1 : a || b ? 0.5 : 0, 0.5]; }],
  hound: [0.03, (u, v) => { const x = floor(u * 8), y = floor(v * 8), a = x < 4, b = y < 4, d = (x + y) % 4 < 2; return [0.5, a && b ? 1 : !a && !b ? 0 : d ? 1 : 0, 0.5]; }],
  stripe: [0.07, (u, v) => [0.5 + sin(u * TAU * 30) * 0.02, v < 0.46 ? 1 : 0, 0.5]],
  wide: [0.2, (u, v) => [0.5 + sin(u * TAU * 60) * 0.02, v < 0.5 ? 1 : 0, 0.5]],
  upright: [0.06, (u, v) => [0.5 + sin(v * TAU * 30) * 0.02, u < 0.5 ? 1 : 0, 0.5]],
  dots: [0.06, (u, v) => { const d = min(hypot(u - 0.25, v - 0.25), hypot(u - 0.75, v - 0.75)); return [0.5, 1 - st(0.1, 0.125, d), 0.5]; }],
  flowers: [0.15, (u, v) => { let m = 0, leaf = 0, c = 0; for (const [x, y, s, t] of [[0.2, 0.25, 0.13, 0], [0.7, 0.15, 0.09, 1], [0.55, 0.6, 0.14, 2], [0.1, 0.75, 0.09, 1], [0.88, 0.85, 0.1, 0]]) for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { const dx = u - x - ox, dy = v - y - oy, d = hypot(dx, dy), a = Math.atan2(dy, dx), r = s * (0.7 + 0.3 * abs(sin(a * 2.5 + t))); if (d < r) { m = 1; c = d < s * 0.25 ? 1 : 0; } else if (abs(d - s * 1.25) < s * 0.2 && sin(a * 2 + t) > 0.75) leaf = 1; } return [c ? 0.34 : 0.5, m, 0.5, leaf && !m ? 0.36 : 0]; }],
  leather: [0.035, (u, v) => { let a = 9, b = 9; for (let i = 0; i < 40; i++) { let x = abs(u - h2(i, 1)), y = abs(v - h2(i, 2)); x = min(x, 1 - x); y = min(y, 1 - y); const d = hypot(x, y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } const e = st(0, 0.035, b - a); return [0.46 + e * 0.05, 0, 0.5 + e * 0.3]; }],
  quilt: [0.09, (u, v) => { const x = tri(u + v), y = tri(u - v), e = min(1, (1 - max(abs(x * 2 - 1), abs(y * 2 - 1))) * 2.4), d = sqrt(e); return [0.34 + d * 0.18, 0, d]; }],
  sequin: [0.05, (u, v) => { const r = v * 7, j = floor(r), x = (u * 7 + (j % 2) * 0.5) % 1 - 0.5, y = r - j, d = hypot(x, y - 0.15) / 0.78, n = h2(floor(u * 7 + (j % 2) * 0.5) % 7, j); return [0.3 + 0.45 * n + 0.12 * y, n > 0.86 ? 0.8 : 0, d < 1 ? 1 - d * 0.8 : 0]; }],
  splat: [0.5, (u, v) => { let c = 0, k = 0; for (let i = 0; i < 46; i++) { let x = u - h2(i, 3), y = v - h2(i, 4); x -= round(x); y -= round(y); const s = 0.006 + 0.03 * h2(i, 5) ** 3, a = Math.atan2(y, x), d = hypot(x, y) * (1 + 0.1 * sin(a * 3 + i) + 0.07 * sin(a * 5 + i * 2)); if (d < s || (abs(x) < s * 0.2 && y > -s * 5 * h2(i, 6) && y < 0)) { k = 1; c = 0.05 + 0.95 * h2(i, 7); } } const t = sin((u + v) * TAU * 180); return [0.47 + t * 0.03, 0, 0.4 + k * 0.5, k ? c : 0]; }],
  confetti: [0.16, (u, v) => { let c = 0; for (let i = 0; i < 26; i++) { let x = u - h2(i, 11), y = v - h2(i, 12); x -= round(x); y -= round(y); const a = h2(i, 13) * PI, p = x * cos(a) + y * sin(a), q = -x * sin(a) + y * cos(a); if (i % 3 ? abs(p) < 0.034 && abs(q) < 0.013 : hypot(p, q) < 0.02) c = 0.06 + 0.94 * h2(i, 14); } return [0.52, 0, 0.5, c]; }],
  mail: [0.1, (u, v) => { const r = (v * 4) % 1, c = (u * 4 + (floor(v * 4) % 2) * 0.5) % 1, e = r < 0.1 || c < 0.07 || r > 0.94; return [0.5, e ? 0.8 : 0, 0.5]; }],
  grid: [0.05, (u, v) => { const a = min(u, 1 - u), b = min(v, 1 - v), a4 = tri(u * 4 + 0.5), b4 = tri(v * 4 + 0.5); return [0.5, a < 0.03 || b < 0.03 ? 0.8 : a4 > 0.9 || b4 > 0.9 ? 0.3 : 0, 0.5]; }],   // squared paper
  fleece: [0.07, (u, v) => { let m = 0; for (let i = 0; i < 60; i++) { let x = u - (i * 0.754878 + h2(i, 21) * 0.06) % 1, y = v - (i * 0.56984 + h2(i, 22) * 0.06) % 1; x -= round(x); y -= round(y); m = max(m, 1 - hypot(x, y) / 0.1); } return [0.4 + m * 0.14, 0, m * 0.8]; }],
  foil: [0.3, (u, v) => { const a = sin(u * TAU * 2 + sin(v * TAU * 3) * 1.3) * 0.5 + sin(v * TAU * 5 + sin(u * TAU * 2) * 2) * 0.35 + sin((u + v) * TAU * 7) * 0.15; return [0.5 + a * 0.16, 0, 0.5 + a * 0.5, 0]; }],
};
const LAYERS = Object.keys(FABRICS), FN = 256;

/* ---- the symbol in the shirts: these bodies were sold with one and the same round mark on the chest. [cut, x, y, size of its cell in the picture, what the
   townspeople get there instead]. f / m / t = the three cuts: where the mark is, its size and which way is down. */
const MARK = { f: { at: [[0.795, 0.23, 0.088, 0.088]], down: [-0.19, 0] }, m: { at: [[0.56, 0.17, 0.068, 0.068]], down: [0, 0.145] }, t: { at: [[0.535, 0.158, 0.13, 0.05], [0.24, 0.145, 0.07, 0.03]], down: [0, 0.1] } };
const MARKED = {
  grace: ['f', 0, 0, 1], zoe: ['f', 0, 0, 1], lena: ['f', 0, 0, 1], marcus: ['m', 0, 0, 1], kenji: ['m', 0, 0, 1], diego: ['t', 0, 0, 1],
  w1: ['f', 0.5, 0.5, 0.5, 'waves'], w4: ['f', 0.5, 0.5, 0.5], w10: ['f', 0.5, 0.5, 0.5, 'sun'], w11: ['f', 0.5, 0.5, 0.5, 'flower'], w5: ['f', 0, 0, 0.5], w6: ['f', 0, 0, 0.5, 'leaf'], w12: ['f', 0, 0, 0.5, 'pocket'],
  k2: ['f', 0.5, 0.5, 0.5, 'heart'], k4: ['f', 0, 0, 0.5, 'star'], k1: ['m', 0.5, 0.5, 0.5, 'rocket'], k3: ['t', 0.5, 0.5, 0.5], m2: ['m', 0.5, 0.5, 0.5, 'bars'], m6: ['t', 0.5, 0.5, 0.5], m11: ['t', 0, 0, 0.5], m13: ['m', 0.5, 0.25, 0.25, 'pocket'], m7: ['m', 0, 0.25, 0.25, 'pocket'],
};
const MOTIF = {   /* drawn in a square of -1 to 1, y down */
  waves: c => { c.lineWidth = 0.17; for (const y of [-0.45, 0, 0.45]) { c.beginPath(); for (let x = -0.9; x <= 0.91; x += 0.1) c.lineTo(x, y + sin(x * 7) * 0.14); c.stroke(); } },
  sun: c => { c.beginPath(); c.arc(0, 0, 0.42, 0, TAU); c.fill(); c.lineWidth = 0.13; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; c.beginPath(); c.moveTo(cos(a) * 0.58, sin(a) * 0.58); c.lineTo(cos(a) * 0.9, sin(a) * 0.9); c.stroke(); } },
  flower: c => { for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.beginPath(); c.arc(cos(a) * 0.5, sin(a) * 0.5, 0.3, 0, TAU); c.fill(); } c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 0.22, 0, TAU); c.fill(); },
  leaf: c => { c.beginPath(); c.moveTo(0, 0.9); c.bezierCurveTo(-0.95, 0.2, -0.5, -0.6, 0, -0.95); c.bezierCurveTo(0.5, -0.6, 0.95, 0.2, 0, 0.9); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 0.08; c.beginPath(); c.moveTo(0, 1); c.lineTo(0, -0.6); c.stroke(); },
  heart: c => { c.beginPath(); c.moveTo(0, 0.85); c.bezierCurveTo(-1.5, -0.3, -0.6, -1.15, 0, -0.4); c.bezierCurveTo(0.6, -1.15, 1.5, -0.3, 0, 0.85); c.fill(); },
  star: c => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, r = i % 2 ? 0.42 : 0.95; c.lineTo(cos(a) * r, sin(a) * r); } c.fill(); },
  rocket: c => { c.beginPath(); c.moveTo(0, -0.95); c.bezierCurveTo(0.5, -0.5, 0.4, 0.2, 0.3, 0.5); c.lineTo(-0.3, 0.5); c.bezierCurveTo(-0.4, 0.2, -0.5, -0.5, 0, -0.95); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.34, 0.1); c.lineTo(s * 0.75, 0.65); c.lineTo(s * 0.3, 0.5); c.fill(); } c.beginPath(); c.moveTo(-0.17, 0.58); c.lineTo(0, 0.98); c.lineTo(0.17, 0.58); c.fill(); },
  bars: c => { for (const y of [-0.5, 0, 0.5]) c.fillRect(-1.5, y - 0.13, 3, 0.26); },
  pocket: c => { c.lineWidth = 0.09; c.globalAlpha *= 0.8; const x = 0.75; c.strokeRect(x - 0.55, -0.5, 1.1, 1.15); c.beginPath(); c.moveTo(x - 0.55, -0.24); c.lineTo(x + 0.55, -0.24); c.stroke(); },
};

window.CFTClothes = { FABRICS: LAYERS, MARKED, create(X) {
  const { THREE, LOW, GFX, W, shared, lo: LO } = X, T = { plain: /[?&]nooutfits=1/.test(location.search), made: new Map(), stats: [] };
  const OUT = () => T.list || (T.list = window.CFTCastOutfits ? window.CFTCastOutfits() : {});
  T.of = who => (who && OUT()[who]) || null;
  /* look.clothes = whose; the simple figure (low quality, or until the body is there) gets the nearest thing it can wear */
  T.style = (look, who) => { const o = T.of(who); if (!o || T.plain) return look; const c = d => Array.isArray(d) ? d[0] : d, d = o.dye || {}; look.clothes = who; if (typeof c(d.top) === 'number') look.shirt = c(d.top); if (typeof c(d.legs) === 'number') look.pants = c(d.legs); if (look.paint != null) look.paint = null; return Object.assign(look, { bag: null, hat: look.model ? look.hat : null, logo: null, scarf: null, coat: null, tie: null, apron: null, stripes: null, phones: null }, o.look); };
  const gl2 = () => !!(W.renderer && W.renderer.capabilities.isWebGL2);

  /* -------------------------------------------------------------- the symbol goes */
  T.heal = function (id, scene) {
    const q = MARKED[id]; if (!q) return false;
    let o = null; scene.traverse(s => { if (s.isSkinnedMesh && s.material.map && (q[3] < 1 || /suit/i.test(s.material.name || s.name)) && !(o && q[3] < 1)) o = s; });
    const m = o && o.material.map, im = m && m.image; if (!im || !im.width) return false;
    const [cut, x0, y0, k, motif] = q, n = im.width, cv = document.createElement('canvas'), c = cv.getContext('2d'), M = MARK[cut]; cv.width = n; cv.height = im.height; c.drawImage(im, 0, 0);
    for (const [x, y, rx, ry] of M.at) {   /* a piece of the same cloth from a bit further down, laid over it with a soft edge */
      const px = (x0 + x * k) * n, py = (y0 + y * k) * n, w = ceil(rx * k * n * 2), h = ceil(ry * k * n * 2), p = document.createElement('canvas'), d = p.getContext('2d'); p.width = w; p.height = h;
      d.drawImage(im, px - w / 2 + M.down[0] * k * n, py - h / 2 + M.down[1] * k * n, w, h, 0, 0, w, h); d.globalCompositeOperation = 'destination-in';
      const g = d.createRadialGradient(0, 0, 0.8, 0, 0, 1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.translate(w / 2, h / 2); d.scale(w / 2, h / 2); d.fillStyle = g; d.fillRect(-1, -1, 2, 2);
      c.drawImage(p, px - w / 2, py - h / 2);
    }
    if (motif && !T.plain) { const [x, y, r] = M.at[0], s = ceil(r * k * n * 1.5), p = document.createElement('canvas'), d = p.getContext('2d'); p.width = p.height = s * 2; d.translate(s, s); d.scale(s * 0.6, s * 0.6); if (cut === 'f') d.rotate(PI / 2); d.fillStyle = d.strokeStyle = '#fbf7ee'; d.globalAlpha = 0.82; MOTIF[motif](d); c.drawImage(p, (x0 + x * k) * n - s, (y0 + y * k) * n - s); }
    m.image = cv; m.needsUpdate = true; return true;
  };

  /* -------------------------------------------------------------- measuring a body, once per model */
  const SKIP = /eyebrow|eyelash|low-?poly|teeth|tongue|eye/i, WIG = /\.(bob|ponytail|short|afro|long|braid|fedora)\d/i;
  function measure(src, crowd) {
    if (src.tailor) return src.tailor;
    const M = src.tailor = { parts: new Map() }, v = new THREE.Vector3(), root = src.scene; root.updateMatrixWorld(true);
    let main = null; const meshes = []; root.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); if (!main || o.geometry.attributes.position.count > main.geometry.attributes.position.count) main = o; if (!SKIP.test(o.material.name) && !WIG.test(o.material.name)) meshes.push(o); });
    const names = main.skeleton.bones.map(b => b.name), bi = n => names.indexOf(n), B = {}; for (const b of main.skeleton.bones) B[b.name] = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
    M.main = main.name; M.names = names; M.bi = bi; M.B = B;
    M.bind = new THREE.Matrix4().multiplyMatrices(main.skeleton.bones[0].matrixWorld, main.skeleton.boneInverses[0]).invert();   /* metres -> the space the bones were bound in */
    const P = [], J = [], K = [], tris = [], side = { Left: -1, Right: 1 };
    for (const o of meshes) {
      const g = o.geometry, A = g.attributes, I = g.index, n = A.position.count, base = P.length / 3, to = o.skeleton.bones.map(b => bi(b.name)), suit = crowd || /suit|shoe/i.test(o.material.name), uv = A.uv;
      for (let i = 0; i < n; i++) { o.boneTransform(i, v.fromBufferAttribute(A.position, i)).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); for (const c of ['getX', 'getY', 'getZ', 'getW']) { J.push(to[A.skinIndex[c](i)]); K.push(A.skinWeight[c](i)); } }
      const T0 = I.count / 3, sum = (i, re) => { let s = 0; for (let c = 0; c < 4; c++) { const q = (base + i) * 4 + c; if (re[J[q]]) s += K[q]; } return s; }, set = re => names.map(x => re.test(x)), HEAD = set(/Head|Lid|Lip/), HAND = set(/Hand/), FOOT = set(/Foot/), ARMS = set(/Arm|Hand/), TRUNK = set(/Hips|Spine|Chest|UpperLeg|LowerLeg|Arm/);
      /* pieces of cloth: corners at the same place are one; what hangs together is one garment */
      const par = new Int32Array(n), find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, at = new Map();
      for (let i = 0; i < n; i++) { const k = round(P[(base + i) * 3] * 4000) * 73856093 ^ round(P[(base + i) * 3 + 1] * 4000) * 19349663 ^ round(P[(base + i) * 3 + 2] * 4000) * 83492791; const was = at.get(k); par[i] = was == null ? i : find(was); if (was == null) at.set(k, i); }
      for (let t = 0; t < T0; t++) { const a = find(I.getX(t * 3)); par[find(I.getX(t * 3 + 1))] = a; par[find(I.getX(t * 3 + 2))] = a; }
      /* the picture of the parts: 1 top, 2 legs, 3 shoes, 4 sleeves */
      let skinC = -1, hairC = -1; const cell = i => (uv.getX(i) > 0.5 ? 1 : 0) + (uv.getY(i) > 0.5 ? 2 : 0);
      if (crowd) { const h = [0, 0, 0, 0], hd = [0, 0, 0, 0], leg = [0, 0, 0, 0]; for (let i = 0; i < n; i += 2) { const c = cell(i); if (sum(i, HAND) > 0.5) h[c]++; else if (sum(i, HEAD) > 0.5) hd[c]++; else if (sum(i, TRUNK) > 0.5) leg[c]++; } skinC = h.indexOf(max(...h)); hairC = [0, 1, 2, 3].filter(c => c !== skinC && hd[c] > 40 && hd[c] > leg[c]).sort((a, b) => hd[b] - hd[a])[0]; }
      const comp = new Map(); for (let t = 0; t < T0; t++) { const i = I.getX(t * 3), r = find(i), y = P[(base + i) * 3 + 1]; let c = comp.get(r); if (!c) comp.set(r, c = { n: 0, y0: 9, y1: -9, head: 0, foot: 0, skin: 0, y: 0 }); c.n++; c.y += y; c.y0 = min(c.y0, y); c.y1 = max(c.y1, y); c.head += sum(i, HEAD) > 0.5 ? 1 : 0; c.foot += sum(i, FOOT) > 0.5 ? 1 : 0; if (crowd && (cell(i) === skinC || cell(i) === hairC)) c.skin++; }
      const hipY = B.LeftUpperLeg.y, shY = B.LeftUpperArm.y, wa = hipY + (shY - hipY) * 0.3;
      for (const c of comp.values()) { const k = c.n; c.part = !suit || c.skin > k / 2 || c.head > k / 2 ? 0 : c.foot > k / 2 || /shoe/i.test(o.material.name) ? 3 : c.y1 > shY - 0.1 && c.y0 < hipY - 0.2 && k > 900 ? 4 : c.y / k > wa || c.y1 > shY - 0.1 ? 1 : 2; c.drop = c.part === 0 && (c.head > k / 2 || (crowd && c.skin > k / 2 && c.head > 0.2 * k)); }
      /* which bit of the picture is which garment: 1 top, 2 legs, 3 shoes */
      const MN = 256, mk = new Uint8Array(MN * MN), sure = new Uint8Array(MN * MN); let any = false;
      for (let t = 0; t < T0; t++) {
        const a = I.getX(t * 3), b = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2), co = comp.get(find(a)), hair = crowd && cell(a) === hairC; if (!co.drop && !hair) tris.push(base + a, base + b, base + c);
        if (!co.part || !uv) continue; any = true;
        const ax = uv.getX(a) * MN, ay = uv.getY(a) * MN, bx = uv.getX(b) * MN, by = uv.getY(b) * MN, cx = uv.getX(c) * MN, cy = uv.getY(c) * MN, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay), Ya = P[(base + a) * 3 + 1], Yb = P[(base + b) * 3 + 1], Yc = P[(base + c) * 3 + 1];
        if (abs(D) < 1e-7) continue; const arms = (co.part === 4 || co.part === 1) && sum(a, ARMS) + sum(b, ARMS) + sum(c, ARMS) > 1.5, pad = 1.3 * max(hypot(bx - ax, by - ay), hypot(cx - ax, cy - ay), hypot(cx - bx, cy - by)) / abs(D);
        for (let y = max(0, floor(min(ay, by, cy) - 2)), y1 = min(MN - 1, ceil(max(ay, by, cy) + 1)); y <= y1; y++) for (let x = max(0, floor(min(ax, bx, cx) - 2)), x1 = min(MN - 1, ceil(max(ax, bx, cx) + 1)); x <= x1; x++) {
          const l1 = ((bx - x - 0.5) * (cy - y - 0.5) - (cx - x - 0.5) * (by - y - 0.5)) / D, l2 = ((cx - x - 0.5) * (ay - y - 0.5) - (ax - x - 0.5) * (cy - y - 0.5)) / D, l3 = 1 - l1 - l2, i = y * MN + x, inn = l1 >= 0 && l2 >= 0 && l3 >= 0;
          if (!inn && (sure[i] || l1 < -pad || l2 < -pad || l3 < -pad)) continue; mk[i] = arms ? 4 : co.part === 4 ? (l1 * Ya + l2 * Yb + l3 * Yc > wa ? 1 : 2) : co.part; if (inn) sure[i] = 1;
        }
      }
      if (any) {
        const sm = 64, cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true }), L = [0, 0, 0, 0, 0], N = [0, 0, 0, 0, 0]; cv.width = cv.height = sm; let px = null; try { cx.drawImage(o.material.map.image, 0, 0, sm, sm); px = cx.getImageData(0, 0, sm, sm).data; } catch (e) { /* a picture from elsewhere: a middling brightness */ }
        for (let y = 0; y < sm && px; y++) for (let x = 0; x < sm; x++) { const p = mk[(y * 4 + 2) * MN + x * 4 + 2], j = (y * sm + x) * 4, l = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]; if (p && l > 8) { L[p] += l; N[p]++; } }
        const tx = new THREE.DataTexture(mk, MN, MN, THREE.RedFormat); tx.needsUpdate = true;
        const mm = new THREE.Matrix4(); { const p = [0, 1, 2, 3].map(e => { const x = e === 1 ? 1 : 0, y = e === 2 ? 1 : 0, z = e === 3 ? 1 : 0; v.set(x, y, z); let b0 = 0; while (!(A.skinWeight.getX(b0) > 0.99) && b0 < n - 1) b0++; const j = A.skinIndex.getX(b0); return v.applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[j]).applyMatrix4(o.skeleton.bones[j].matrixWorld).clone(); }); mm.makeBasis(p[1].clone().sub(p[0]), p[2].clone().sub(p[0]), p[3].clone().sub(p[0])).setPosition(p[0]); }
        M.parts.set(o.name, { tx, mean: L.map((s, i) => N[i] ? s / N[i] / 255 : 0.45), mm });
      }
    }
    M.P = P; M.J = J; M.K = K;
    /* heights */
    const hip = B.LeftUpperLeg.y, sh = B.LeftUpperArm.y, s = (B.Head.y + 0.2) / 1.72, NK = B.Neck, b = M.b = { s, ankle: B.LeftFoot.y, knee: B.LeftLowerLeg.y, hip, crotch: hip - 0.075 * s, waist: hip + (sh - hip) * 0.4, pit: sh - 0.075 * s, bust: sh - 0.12 * s, sh, top: NK.y + 0.035 * s, B };
    const z0 = B.Hips.z, zn = NK.z, zc = y => mix(z0, zn, clamp((y - hip) / (NK.y - hip), 0, 1)) * (y < hip ? 1 : 1), pit = b.pit, top = b.top, EM = 1.16, O = [0, pit, zc(pit)];
    const is = re => names.map(x => re.test(x)), ARM = is(/Arm|Hand/), HEAD = is(/Head|Lid|Lip/), wt = (i, S) => { let q = 0; for (let c = 0; c < 4; c++) if (S[J[i * 4 + c]]) q += K[i * 4 + c]; return q; };
    /* the trunk (and the legs under it) seen from its middle: how far it reaches, by angle and height */
    const NA = 72, Y0 = 0.06, DY = 0.014, NY = ceil((top - Y0) / DY) + 1, R = new Float32Array(NA * NY), wrapA = a => ((a % TAU) + TAU) % TAU;
    const par3 = (x, y, z) => { if (y <= pit) { const dz = z - zc(y); return [Math.atan2(x, -dz), y, hypot(x, dz)]; } const dy = y - O[1], dz = z - O[2], rh = hypot(x, dz); return [Math.atan2(x, -dz), pit + Math.atan2(dy, rh) / EM * (top - pit), hypot(rh, dy)]; };
    const fill = (G, na, ny, x, y, r, p, q) => {   /* one triangle into a grid that goes round */
      for (const e of [1, 2]) { if (x[e] - x[0] > na / 2) x[e] -= na; else if (x[e] - x[0] < -na / 2) x[e] += na; }
      const D = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (abs(D) < 1e-6) return;
      for (let j = max(0, ceil(min(...y) - 0.05)), j1 = min(ny - 1, floor(max(...y) + 0.05)); j <= j1; j++) for (let i = ceil(min(...x) - 0.05), i1 = floor(max(...x) + 0.05); i <= i1; i++) { const a = ((x[1] - i) * (y[2] - j) - (x[2] - i) * (y[1] - j)) / D, c = ((x[2] - i) * (y[0] - j) - (x[0] - i) * (y[2] - j)) / D, e = 1 - a - c; if (a < -0.04 || c < -0.04 || e < -0.04) continue; const k = j * na + ((i % na) + na) % na; G[k] = max(G[k], a * r[0] + c * r[1] + e * r[2]); }
    };
    const patchUp = (G, na, ny) => { for (let pass = 0; pass < 60; pass++) { let left = 0; const C = G.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { if (C[j * na + i]) continue; let s2 = 0, n2 = 0; for (const [u, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = j + w; if (q < 0 || q >= ny) continue; const r = C[q * na + ((i + u) % na + na) % na]; if (r) { s2 += r; n2++; } } if (n2) G[j * na + i] = s2 / n2; else left++; } if (!left) break; } };
    const armMap = { Left: null, Right: null }, limbs = {};
    for (const S of ['Left', 'Right']) for (const [kind, a, c, d] of [['arm', 'UpperArm', 'LowerArm', 'Hand'], ['leg', 'UpperLeg', 'LowerLeg', 'Foot']]) {
      const A0 = B[S + a], B0 = B[S + c], C0 = B[S + d], u1 = B0.clone().sub(A0), u2 = C0.clone().sub(B0), L1 = u1.length(), L2 = u2.length(); u1.divideScalar(L1); u2.divideScalar(L2);
      const fr = u => { const f = new THREE.Vector3(0, 0, -1); f.addScaledVector(u, -f.dot(u)).normalize(); const s2 = new THREE.Vector3().crossVectors(u, f).normalize(); if (s2.x * side[S] < 0) s2.negate(); return [f, s2]; };
      limbs[kind + S] = { kind, S, A0, B0, C0, u1, u2, L1, L2, f1: fr(u1), f2: fr(u2), na: 24, nt: 44, T0: kind === 'leg' ? -0.1 : -0.1, G: new Float32Array(24 * 44), set: is(kind === 'arm' ? new RegExp('^' + S + '(UpperArm|LowerArm)$') : new RegExp('^' + S + '(UpperLeg|LowerLeg)$')) };
    }
    const limbPar = (l, x, y, z) => { v.set(x, y, z).sub(l.A0); const d1 = v.dot(l.u1) / l.L1; let t, f; if (d1 < 1) { t = d1; f = l.f1; v.addScaledVector(l.u1, -d1 * l.L1); } else { v.set(x, y, z).sub(l.B0); const d2 = v.dot(l.u2) / l.L2; t = 1 + max(0, d2); f = l.f2; v.addScaledVector(l.u2, -d2 * l.L2); } return [Math.atan2(v.dot(f[1]), v.dot(f[0])), t, v.length()]; };
    for (let t = 0; t < tris.length; t += 3) {
      const i = tris[t], j = tris[t + 1], k = tris[t + 2], arm = (wt(i, ARM) + wt(j, ARM) + wt(k, ARM)) / 3;
      if (arm < 0.55 && (wt(i, HEAD) + wt(j, HEAD) + wt(k, HEAD)) / 3 < 0.5) { const q = [i, j, k].map(e => par3(P[e * 3], P[e * 3 + 1], P[e * 3 + 2])); if (min(q[0][2], q[1][2], q[2][2]) > 0.02) fill(R, NA, NY, q.map(e => wrapA(e[0]) / TAU * NA), q.map(e => (e[1] - Y0) / DY), q.map(e => e[2])); }
      for (const n of arm > 0.45 ? ['armLeft', 'armRight'] : ['legLeft', 'legRight']) { const l = limbs[n]; if ((wt(i, l.set) + wt(j, l.set) + wt(k, l.set)) / 3 < 0.5) continue; const q = [i, j, k].map(e => limbPar(l, P[e * 3], P[e * 3 + 1], P[e * 3 + 2])); if (l.kind === 'leg' && max(q[0][2], q[1][2], q[2][2]) > 0.16 * s) continue; fill(l.G, l.na, l.nt, q.map(e => wrapA(e[0]) / TAU * l.na), q.map(e => (e[1] - l.T0) / 2.15 * (l.nt - 1)), q.map(e => e[2])); }
    }
    patchUp(R, NA, NY);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const m = (NA - i) % NA, q = max(R[j * NA + i], R[j * NA + m]); R[j * NA + i] = R[j * NA + m] = q; }
    { const C = R.slice(); for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { let q = C[j * NA + i] * 2; q += C[j * NA + (i + 1) % NA] + C[j * NA + (i + NA - 1) % NA] + C[min(NY - 1, j + 1) * NA + i] + C[max(0, j - 1) * NA + i]; R[j * NA + i] = max(C[j * NA + i] * 0.985, q / 6); } }
    /* how loose cloth lies on it: over the hollows, and hanging down from what sticks out */
    const H = R.slice(); for (let j = NY - 1; j >= 0; j--) for (let i = 0; i < NA; i++) { let q = R[j * NA + i]; for (let d = 1; d <= 8; d++) { const c = cos(d * TAU / NA); q = max(q, R[j * NA + (i + d) % NA] * c, R[j * NA + (i + NA - d) % NA] * c); } const y = Y0 + j * DY; if (j < NY - 1 && y < pit) q = max(q, H[(j + 1) * NA + i] - DY * (y > hip ? 0.28 : 0.12)); H[j * NA + i] = q; }
    const look = (G, a, y) => { const u = wrapA(a) / TAU * NA, h = clamp((y - Y0) / DY, 0, NY - 1.001), i = floor(u) % NA, j = floor(h), f = u - floor(u), e = h - j, i1 = (i + 1) % NA; return (G[j * NA + i] * (1 - f) + G[j * NA + i1] * f) * (1 - e) + (G[(j + 1) * NA + i] * (1 - f) + G[(j + 1) * NA + i1] * f) * e; };
    M.r = (a, y, k) => { if (typeof k === 'function') return k(a, y); const t = look(R, a, y); return k ? mix(t, look(H, a, y), k) : t; };
    M.pos = (a, y, r) => { if (y <= pit) return [sin(a) * r, y, zc(y) - cos(a) * r]; const e = (y - pit) / (top - pit) * EM, c = cos(e) * r; return [sin(a) * c, O[1] + sin(e) * r, O[2] - cos(a) * c]; };
    M.at = (a, y, off, k) => M.pos(a, y, M.r(a, y, k || 0) + (off || 0));
    for (const n in limbs) {
      const l = limbs[n], guess = t => l.kind === 'arm' ? mix(0.05, 0.033, clamp(t / 2, 0, 1)) * s : (t < 1 ? mix(0.085, 0.06, max(0, t)) : mix(0.06, 0.042, t - 1)) * s;
      for (let j = 0; j < l.nt; j++) { let any = 0; for (let i = 0; i < l.na; i++) if (l.G[j * l.na + i]) any++; if (any < l.na * 0.3) for (let i = 0; i < l.na; i++) l.G[j * l.na + i] = l.G[j * l.na + i] || guess(l.T0 + j / (l.nt - 1) * 2.15); } patchUp(l.G, l.na, l.nt);
      l.r = (a, t) => { const u = wrapA(a) / TAU * l.na, h = clamp((t - l.T0) / 2.15 * (l.nt - 1), 0, l.nt - 1.001), i = floor(u) % l.na, j = floor(h), f = u - floor(u), e = h - j, i1 = (i + 1) % l.na; return (l.G[j * l.na + i] * (1 - f) + l.G[j * l.na + i1] * f) * (1 - e) + (l.G[(j + 1) * l.na + i] * (1 - f) + l.G[(j + 1) * l.na + i1] * f) * e; };
      l.at = (a, t, r) => { const k = ease(t, 0.82, 1.18), f = l.f1[0].clone().lerp(l.f2[0], k), q = l.f1[1].clone().lerp(l.f2[1], k), c = t < 1 ? l.A0.clone().addScaledVector(l.u1, t * l.L1) : l.B0.clone().addScaledVector(l.u2, (t - 1) * l.L2); c.addScaledVector(f, cos(a) * r).addScaledVector(q, sin(a) * r); return [c.x, c.y, c.z]; };
    }
    M.limb = limbs;
    /* whose corner is near: the bones a piece of cloth follows are those of the skin under it */
    const CE = 0.045, hash = new Map(), key = (x, y, z) => (floor(x / CE) + 60) * 40000 + (floor(y / CE) + 10) * 200 + floor(z / CE) + 60, LOWA = is(/LowerArm|Hand/), no = is(/Head|Lid|Lip|LowerArm|Hand/), used = new Set(tris);
    for (const i of used) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let c = hash.get(k); if (!c) hash.set(k, c = []); if (c.length < 14) c.push(i); }
    /* arms hang right beside the trunk: a coat must not take hold of the arm next to it, nor a sleeve of the hip */
    const ARMS = { '-1': is(/^Left(Upper|Lower)Arm$|^LeftHand$/), 1: is(/^Right(Upper|Lower)Arm$|^RightHand$/) };
    M.near = (x, y, z, arm) => {
      const own = arm && ARMS[arm], t = arm ? limbPar(limbs[arm < 0 ? 'armLeft' : 'armRight'], x, y, z)[1] : 0, want = arm ? ease(t, -0.12, 0.3) : ease(y, pit - 0.05 * s, pit + 0.06 * s), skip = arm ? q => wt(q, own) < 0.1 + 0.6 * want : q => wt(q, no) > 0.4 || wt(q, ARM) > 0.12 + 0.88 * want;
      const acc = new Map(), best = []; for (let ring = 1; ring < 7 && best.length < 5; ring++) { best.length = 0; const X0 = floor(x / CE), Yc = floor(y / CE), Zc = floor(z / CE); for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) for (let k = -ring; k <= ring; k++) { const c = hash.get((X0 + i + 60) * 40000 + (Yc + j + 10) * 200 + Zc + k + 60); if (c) for (const q of c) { if (skip(q)) continue; const d = (P[q * 3] - x) ** 2 + (P[q * 3 + 1] - y) ** 2 + (P[q * 3 + 2] - z) ** 2; best.push([d, q]); } } }
      best.sort((p, q) => p[0] - q[0]); const n = min(6, best.length); if (!n) return [[bi('Chest'), 1]];
      for (let e = 0; e < n; e++) { const [d, q] = best[e], w = 1 / (d + 2e-4); for (let c = 0; c < 4; c++) { const j = J[q * 4 + c], k = K[q * 4 + c]; if (k && (arm || !no[j])) acc.set(j, (acc.get(j) || 0) + k * w); } }
      let all = 0, mine = 0; for (const [j, q] of acc) { all += q; if (arm ? own[j] : ARM[j]) mine += q; } const share = mine / (all || 1);   /* how much of it goes with the arm */
      if (arm ? share < want && share > 0 : share > want) { const up = want / share, dn = (1 - want) / max(1e-6, 1 - share); for (const [j, q] of acc) acc.set(j, q * ((arm ? own[j] : ARM[j]) ? up : dn)); }
      const l = [...acc].filter(q => q[1] > 0).sort((p, q) => q[1] - p[1]).slice(0, 4), s2 = l.reduce((p, q) => p + q[1], 0); return s2 ? l.map(q => [q[0], q[1] / s2]) : [[bi(arm ? (arm < 0 ? 'Left' : 'Right') + 'UpperArm' : 'Chest'), 1]];
    };
    M.skirtW = (x, y, z) => {   /* what hangs from the hips: the front goes with the thighs, the back half as much, past the knee with the shins */
      const d = ease(hip + 0.02 - y, 0, 0.2 * s), f = clamp(-(z - zc(hip)) / (0.11 * s), -1, 1) * 0.5 + 0.5, leg = d * mix(0.5, 0.95, f), r = ease(x, -0.1 * s, 0.1 * s), k = ease(b.knee + 0.1 * s - y, 0, 0.22 * s) * mix(0.55, 1, f);
      return [[bi('Hips'), 1 - leg], [bi('LeftUpperLeg'), leg * (1 - r) * (1 - k)], [bi('RightUpperLeg'), leg * r * (1 - k)], [bi(r > 0.5 ? 'RightLowerLeg' : 'LeftLowerLeg'), leg * k]];
    };
    return M;
  }

  /* -------------------------------------------------------------- sewing: everything below lands in one geometry */
  function tailor(M, Q) {   /* Q = how fine: 1 near, under 0.6 = the light cut for further away (small things are left out) */
    const p = [], nn = [], uv = [], c1 = [], c2 = [], fb = [], wi = [], ww = [], ix = [], b = M.b, g = { b, Q, far: Q < 0.6, s: {}, at: M.at, r: M.r, limb: (n, a, t, off) => { const l = M.limb[n]; return l.at(a, t, l.r(a, t) + (off || 0)); } }, _c = new THREE.Color(), memo = new Map();
    const rgb = h => pale(_c.set(h));
    const weigh = (o, x, y, z) => {
      if (o.bone) return [[M.bi(o.bone), 1]]; if (o.w === 'skirt') return M.skirtW(x, y, z); if (o.w && o.w[0] === 'l') { const S = x < 0 ? 'Left' : 'Right', l = M.limb['leg' + S]; return legW(S, y > l.B0.y ? (l.A0.y - y) / (l.A0.y - l.B0.y) : 1 + (l.B0.y - y) / (l.B0.y - l.C0.y)); }
      const arm = o.w === 'armLeft' ? -1 : o.w === 'armRight' ? 1 : 0, k = arm * 7 + round(x / 0.011) * 1e8 + round(y / 0.011) * 1e4 + round(z / 0.011) * 10; let l = memo.get(k); if (!l) { l = M.near(x, y, z, arm); memo.set(k, l); }
      if (arm === 0 && y < b.hip - 0.02) { const s = M.skirtW(x, y, z), f = ease(b.hip - 0.02 - y, 0, 0.08), m = new Map(); for (const [j, q] of l) m.set(j, q * (1 - f)); for (const [j, q] of s) m.set(j, (m.get(j) || 0) + q * f); return [...m].sort((e, h) => h[1] - e[1]).slice(0, 4); }
      return l;
    };
    const put = (x, y, z, nx, ny, nz, U, V, A, A2, L, G, l) => { p.push(x, y, z); nn.push(nx, ny, nz); uv.push(U, V); c1.push(...A); c2.push(...A2); fb.push(L, G); let s = 0; for (let e = 0; e < 4; e++) s += l[e] ? max(0, l[e][1]) : 0; for (let e = 0; e < 4; e++) { wi.push(l[e] ? l[e][0] : 0); ww.push(l[e] ? max(0, l[e][1]) / (s || 1) : 0); } return p.length / 3 - 1; };
    const face = (a, c, d) => {   /* the side the normals point to is the outside */
      const A = a * 3, C = c * 3, D = d * 3, ux = p[C] - p[A], uy = p[C + 1] - p[A + 1], uz = p[C + 2] - p[A + 2], vx = p[D] - p[A], vy = p[D + 1] - p[A + 1], vz = p[D + 2] - p[A + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-16) return;
      if (x * (nn[A] + nn[C] + nn[D]) + y * (nn[A + 1] + nn[C + 1] + nn[D + 1]) + z * (nn[A + 2] + nn[C + 2] + nn[D + 2]) >= 0) ix.push(a, c, d); else ix.push(a, d, c);
    };
    /* A sheet: fn(u, v) -> { p: [x, y, z], ref: where its bones are looked up, uv: [metres, metres], k: shade, c: another colour }. o: col col2 fab gl (shine 0-1, 2 = metal), loop (u goes round),
       rim (metres: the edges get a thickness), out(p) = a point inside, so the sheet knows which side is out */
    g.sheet = function (nu, nv, fn, o) {
      nu = max(1, round(nu)); nv = max(1, round(nv)); const A0 = rgb(o.col), B0 = rgb(o.col2 == null ? o.col : o.col2), L = max(0, LAYERS.indexOf(o.fab || 'plain')), S = FABRICS[LAYERS[L]][0] / (o.fine || 1), gl = o.gl || 0, N = [], id = [], n1 = nu + 1, rigid = o.fix ? weigh(o, ...o.fix) : null;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) N.push(fn(i / nu, j / nv, i, j));
      const at = (i, j) => N[clamp(j, 0, nv) * n1 + (o.loop ? (i < 0 ? i + nu : i > nu ? i - nu : i) : clamp(i, 0, nu))].p;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = N[j * n1 + i], P0 = q.p, a = at(i - 1, j), c = at(i + 1, j), d = at(i, j - 1), e = at(i, j + 1); let x = (c[1] - a[1]) * (e[2] - d[2]) - (c[2] - a[2]) * (e[1] - d[1]), y = (c[2] - a[2]) * (e[0] - d[0]) - (c[0] - a[0]) * (e[2] - d[2]), z = (c[0] - a[0]) * (e[1] - d[1]) - (c[1] - a[1]) * (e[0] - d[0]), l = hypot(x, y, z);
        if (l < 1e-12) { const m = o.mid || [0, P0[1], 0]; x = P0[0] - m[0]; y = P0[1] - m[1]; z = P0[2] - m[2]; l = hypot(x, y, z) || 1; }
        x /= l; y /= l; z /= l; const m = o.mid || (o.w === 'skirt' || !o.w || !/arm|leg/.test(o.w) ? [0, P0[1], M.B.Chest.z] : null); q.n = [x, y, z]; q.s = o.flip ? -1 : 1; q.m = m;
      }
      /* one sign for the whole sheet: most of it looks away from the middle */
      if (o.up) { let s = 0; for (const q of N) s += q.n[0] * o.up[0] + q.n[1] * o.up[1] + q.n[2] * o.up[2]; if (s < 0) for (const q of N) q.n = q.n.map(e => -e); }
      else { let s = 0; for (const q of N) { const m = q.mid || q.m; if (m) s += q.n[0] * (q.p[0] - m[0]) + q.n[1] * (q.p[1] - m[1]) + q.n[2] * (q.p[2] - m[2]); } if (s < 0) for (const q of N) q.n = q.n.map(e => -e); }
      for (const q of N) { const k = q.k == null ? 1 : clamp(q.k, 0.45, 1.25), A = q.c != null ? rgb(q.c) : A0, r = q.ref || q.p, l = rigid || q.w || weigh(o, r[0], r[1], r[2]); q.l = l; q.A = A.map(e => min(1, e * k)); q.B = B0.map(e => min(1, e * k)); q.U = q.uv ? q.uv[0] / S : 0; q.V = q.uv ? q.uv[1] / S : 0; id.push(put(...q.p, ...q.n, q.U, q.V, q.A, q.B, q.L == null ? L : q.L, gl, l)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * n1 + i], c = id[j * n1 + i + 1], d = id[(j + 1) * n1 + i + 1], e = id[(j + 1) * n1 + i]; face(a, c, d); face(a, d, e); }
      if (o.rim && !g.far) {
        const th = o.rim, edge = (list, inn) => { let pr = null; list.forEach((q, e) => { const w = inn[e], dx = q.p[0] - w.p[0], dy = q.p[1] - w.p[1], dz = q.p[2] - w.p[2], l = hypot(dx, dy, dz) || 1, n = [dx / l, dy / l, dz / l], col = q.A.map(x => x * 0.92), a = put(...q.p, ...n, q.U, q.V, col, q.B, L, gl, q.l), c = put(q.p[0] - q.n[0] * th, q.p[1] - q.n[1] * th, q.p[2] - q.n[2] * th, ...n, q.U, q.V, col.map(x => x * 0.8), q.B, L, gl, q.l); if (pr) { face(pr[0], a, c); face(pr[0], c, pr[1]); } pr = [a, c]; }); };
        const row = j => N.slice(j * n1, (j + 1) * n1), co = i => { const l = []; for (let j = 0; j <= nv; j++) l.push(N[j * n1 + i]); return l; }, on = o.edges || 'btlr';
        if (on.includes('b')) edge(row(0), row(1)); if (on.includes('t')) edge(row(nv), row(nv - 1)); if (!o.loop) { if (on.includes('l')) edge(co(0), co(1)); if (on.includes('r')) edge(co(nu), co(nu - 1)); }
      }
      return g;
    };
    const wob = (a, y, s) => sin(a * 5 + y * 23 + s) * 0.5 + sin(a * 9 - y * 31 + s * 2) * 0.3 + sin(a * 3 + y * 60 + s * 3) * 0.2;   /* the small unevenness of worn cloth */

    /* cloth round the trunk. y0 y1 (or functions of the angle), a0 a1 (or functions of v 0-1), off (or function (a, y)), k = how loosely 0-1, flare = wider at the hem,
       pleat: { n, amp, from (height where they begin) }, crease = size of the folds, rows = how many times finer up and down (padded jackets) */
    g.wrap = function (o) {
      const A0 = F(o.a0 == null ? 0 : o.a0), A1 = F(o.a1 == null ? TAU : o.a1), loop = o.a0 == null && o.a1 == null, y0 = F(o.y0), y1 = F(o.y1), off = F(o.off == null ? 0.01 : o.off), k = o.k == null ? 0.5 : o.k, cr = o.crease == null ? 0.0035 : o.crease, pl = o.pleat, H = y1(PI) - y0(PI), span = abs(A1(0) - A0(0)), sd = o.seed || 1;
      const nu = max(3, span / TAU * (pl ? max(46, pl.n * 6) : 46) * (g.far ? 0.5 : 1)), nv = max(2, abs(H) / (g.far ? 0.06 : 0.026) * (o.rows || 1)), rr = o.round ? M.r(PI / 2, b.waist, 0) : 0.155 * b.s, seam = loop ? round(TAU * rr / (FABRICS[o.fab || 'plain'][0] / (o.fine || 1))) * FABRICS[o.fab || 'plain'][0] / (o.fine || 1) / TAU : rr;
      if (o.as) g.s[o.as] = (a, y) => M.r(a, y, k) + off(a, y) + (o.flare || 0) * clamp((y1(a) - y) / (y1(a) - y0(a)), 0, 1) ** (o.fl || 1);
      return g.sheet(nu, nv, (u, v) => {
        const a = A0(v) + (A1(v) - A0(v)) * u, lo = y0(a), y = lo + (y1(a) - lo) * v, dn = 1 - v; let d = wob(a, y < b.waist ? b.waist + (y - b.waist) * 0.22 : y, sd) * cr * (y > b.pit ? 0.4 : 1); if (pl) { const t = clamp(((pl.from == null ? y1(a) : pl.from) - y) / max(0.02, (pl.from == null ? y1(a) : pl.from) - lo), 0, 1); d += (pl.box ? Math.sign(sin(a * pl.n)) * min(1, abs(sin(a * pl.n)) * 2.2) : sin(a * pl.n + (pl.ph || 0))) * pl.amp * t; }
        const f = o.flare ? o.flare * dn ** (o.fl || 1) : 0, r = M.r(a, y, k) + off(a, y) + f + d + (o.hang ? 0 : 0); return { p: M.pos(a, y, r), uv: [a * seam, y], k: 1 + d * (pl ? 11 : 11), c: o.paint && o.paint(a, y) };
      }, Object.assign({ loop, rim: 0.004 }, o));
    };
    /* cloth hanging from the waist: a skirt, the tails of a coat. top, hem (or function of a), flare (metres wider at the hem), pleat, a0 a1 = open in front */
    g.skirt = function (o) {
      const A0 = F(o.a0 == null ? 0 : o.a0), A1 = F(o.a1 == null ? TAU : o.a1), loop = o.a0 == null && o.a1 == null, hem = F(o.hem), top = o.top, off = o.off == null ? 0.012 : o.off, fl = o.flare || 0, pl = o.pleat, span = abs(A1(0) - A0(0)), nu = span / TAU * (pl ? max(54, pl.n * 6) : 54) * (g.far ? 0.5 : 1), nv = (top - hem(0)) / (g.far ? 0.07 : 0.045), S = FABRICS[o.fab || 'plain'][0] / (o.fine || 1), per = loop ? round(TAU * 0.2 / S) * S / TAU : 0.2, sd = o.seed || 2;
      if (o.as) g.s[o.as] = (a, y) => max(M.r(a, y, 1) + off, M.r(a, top, 0.6) + off + fl * clamp((top - y) / (top - hem(a)), 0, 1) ** (o.fl || 1));   /* to lay a pocket on: k: g.s.name */
      return g.sheet(nu, nv, (u, v) => {
        const a = A0(v) + (A1(v) - A0(v)) * u, h = hem(a), y = h + (top - h) * v, t = max(0, (top - y) / (top - h));   /* rounding can put the last row a hair above the top: no power of a negative number */ let d = wob(a, y * 0.5, sd) * 0.004 * t; if (pl) d += (pl.box ? Math.sign(sin(a * pl.n)) * min(1, abs(sin(a * pl.n)) * 2.2) : sin(a * pl.n + (pl.ph || 0) + sin(a * 2) * 0.6)) * pl.amp * (0.15 + 0.85 * t ** 0.8);
        const r = max(M.r(a, y, 1) + off, M.r(a, top, 0.6) + off + fl * t ** (o.fl || 1)) + (o.lift ? o.lift(a, t) : 0) + d, q = M.pos(a, y, r); return { p: q, uv: [a * per, y], k: 1 + d * (pl ? 9 : 14), c: o.paint && o.paint(a, y) };
      }, Object.assign({ loop, rim: 0.004, w: 'skirt' }, o));
    };
    /* a sleeve on both arms (side: 1 right, -1 left, none = both). t0 t1 along the arm, t0 under 0 = with the shoulder; off (or function of t 0-2), crease */
    g.sleeve = function (o) {
      for (const S of ['Left', 'Right']) {
        if (o.side && (o.side < 0) !== (S === 'Left')) continue; const l = M.limb['arm' + S], off = F(o.off == null ? 0.012 : o.off), t0 = max(0, o.t0 == null ? -1 : o.t0), t1 = o.t1, cap = o.t0 == null || o.t0 < 0, nc = cap ? (g.far ? 2 : 5) : 0, nt = max(2, (t1 - t0) * l.L1 / (g.far ? 0.07 : 0.022)), cr = o.crease == null ? 0.005 : o.crease, sd = S === 'Left' ? 1 : 4, n = nc + round(nt), per = 0.06;
        g.sheet(g.far ? 9 : 18, n, (u, v, i, j) => {
          const a = u * TAU; let t, r, P0; if (j < nc) { const e = (1 - j / nc) * 1.35, R = (l.r(a, 0.06) * 0.6 + 0.4 * l.r(PI / 2, 0.06) + off(0)); P0 = l.at(a, -sin(e) * R * 0.9 / l.L1, R * cos(e)); t = -0.1 * (1 - j / nc); r = R; }
          else { t = t0 + (t1 - t0) * (j - nc) / (n - nc); const bump = Math.exp(-(((t - 1) / 0.22) ** 2)) + 0.8 * Math.exp(-(((t - t1) / 0.25) ** 2)) + 0.25, d = (sin(t * 34 + sin(a + sd) * 1.6) * 0.6 + sin(t * 19 - a * 2 + sd) * 0.4) * cr * bump; r = l.r(a, t) * (o.even ? 0.6 : 1) + (o.even ? l.r(PI / 2, t) * 0.4 : 0) + off(t) + d; P0 = l.at(a, t, r); const q = l.at(a, t, 0); return { p: P0, mid: q, ref: l.at(a, t, max(0.01, r - off(t))), uv: [a * per, t * l.L1], k: 1 + d * 16, c: o.paint && o.paint(a, t) }; }
          return { p: P0, mid: l.at(0, 0.05, 0), uv: [a * per, t * l.L1], c: o.paint && o.paint(a, t) };
        }, Object.assign({ loop: true, rim: 0.004, edges: cap ? 't' : 'bt' }, o, { w: 'arm' + S }));
      } return g;
    };
    const legW = (S, t) => { const h = 1 - ease(t, -0.12, 0.2), k = ease(t, 0.86, 1.14), q = 1 - h; return [[M.bi('Hips'), h], [M.bi(S + 'UpperLeg'), q * (1 - k)], [M.bi(S + 'LowerLeg'), q * k]]; };
    /* a sewn-on patch that bends round an arm or a leg: n = 'legLeft'..., a = angle (0 front), t along it, w h in metres */
    g.limbPatch = (n, a, t, w, h, o) => { const l = M.limb[n], r0 = l.r(a, t) + 0.01; return g.sheet(g.far ? 3 : 7, g.far ? 3 : 6, (u, v) => { const s = u * 2 - 1, q = v * 2 - 1, e = min(1 - abs(s), 1 - abs(q)) * 2, a1 = a + s * w / 2 / r0 + q * (o.tilt || 0), t1 = t - q * h / 2 / (t < 1 ? l.L1 : l.L2); return { p: l.at(a1, t1, l.r(a1, t1) + 0.005 + 0.005 * sqrt(clamp(e * 2, 0, 1))), mid: l.at(a1, t1, 0), uv: [s * w / 2, v * h], k: g.far || e > 0.3 ? 1 : 0.8 }; }, Object.assign({ rim: 0.006, w: n }, o)); };
    g.sheetCuff = (t, w, c) => { for (const S of ['Left', 'Right']) { const l = M.limb['arm' + S]; g.sheet(g.far ? 14 : 64, 2, (u, v) => { const a = u * TAU, s = sin(a * 9); return { p: l.at(a, t + v * w * 0.5 / l.L1, l.r(a, t) + 0.018 + v * w * 0.8 + s * 0.012 * v), ref: l.at(a, t, 0.02), mid: l.at(a, t - 0.1, 0), uv: [a * 0.05, v * w], k: 0.88 + 0.12 * v + s * 0.1 * v }; }, { col: c, loop: true, rim: 0.003, edges: 't', w: 'arm' + S }); } return g; };   /* a ruffle round both wrists */
    /* a tube round a leg: t0 t1, off (or function of t) */
    g.leg = function (o) {
      for (const S of ['Left', 'Right']) {
        if (o.side && (o.side < 0) !== (S === 'Left')) continue; const l = M.limb['leg' + S], off = F(o.off == null ? 0.012 : o.off), cr = o.crease == null ? 0.006 : o.crease, n = max(2, (o.t1 - o.t0) * l.L1 / (g.far ? 0.08 : 0.028)), sd = S === 'Left' ? 2 : 5;
        g.sheet(g.far ? 10 : 20, n, (u, v) => { const a = u * TAU, t = o.t1 + (o.t0 - o.t1) * v, e = Math.exp(-(((t - 1) / 0.2) ** 2)) + Math.exp(-(((t - o.t1) / 0.2) ** 2)) * 0.9 + 0.2, d = (sin(t * 26 + sin(a + sd) * 1.8) * 0.6 + sin(t * 15 + a * 2 + sd) * 0.4) * cr * e, r = mix(l.r(a, t), l.r(PI / 2, t), o.even ? 0.6 : 0) + off(t) + d; return { p: l.at(a, t, r), mid: l.at(a, t, 0), w: legW(S, t), uv: [a * 0.08, t * l.L1], k: 1 + d * 20 }; }, Object.assign({ loop: true, rim: 0.004 }, o, { w: 'leg' + S }));
      } return g;
    };
    /* trousers over whatever is there: o.top (height), t1 (how far down), off */
    g.pants = function (o) { const f = F(o.off == null ? 0.014 : o.off); g.wrap(Object.assign({ k: 0.35 }, o, { y0: a => b.crotch - 0.015 - 0.02 * abs(sin(a)), y1: o.top || b.waist, off: o.hip || 0.012, w: 'skirt', edges: 't', t0: 0 })); return g.leg(Object.assign({}, o, { t0: -0.02, t1: o.t1 || 1.9, off: t => { const h = (o.hip || 0.012) * 0.7; return h + (f(t) - h) * ease(t, -0.02, 0.5); }, edges: 'b' })); };
    const spline = (pts, n, loop) => { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), !!loop, 'catmullrom', 0.5); return c.getPoints(n).map(q => [q.x, q.y, q.z]); };
    const way = (path, n, loop) => { const q = spline(path.map(e => [e[0], e[1], e[2] || 0]), n, loop); return q; };   /* [[a, y, more off], ...] */
    /* a strip on the body along [[a, y, off], ...]: belts, straps, lanyards, trims. w = width (or function of 0-1), th = thickness */
    g.band = function (path, w, o) {
      const off = o.off == null ? 0.014 : o.off, th = o.th == null ? 0.004 : o.th, wf = F(w); let len = 0; for (let i = 1; i < path.length; i++) len += hypot((path[i][0] - path[i - 1][0]) * 0.15, path[i][1] - path[i - 1][1]); const n = max(4, ceil(len / (g.far ? 0.06 : 0.022))), q = way(path, n, o.loop), k = o.k || 0, C = q.map(e => M.at(e[0], e[1], off + e[2], k)), D = q.map(e => M.at(e[0], e[1], off + e[2] - 0.02, k)); let run = 0;
      const R = C.map((c, i) => { const a = C[max(0, i - 1)], d = C[min(C.length - 1, i + 1)], t = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], m = [c[0] - D[i][0], c[1] - D[i][1], c[2] - D[i][2]], s = [t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]], l = hypot(...s) || 1, lm = hypot(...m) || 1; if (i) run += hypot(c[0] - C[i - 1][0], c[1] - C[i - 1][1], c[2] - C[i - 1][2]); return { c, s: s.map(e => e / l), m: m.map(e => e / lm), run }; });
      const PR = g.far ? [[-1, 0], [1, 0]] : [[-1, -1], [-0.94, 0], [0.94, 0], [1, -1]];
      return g.sheet(n, PR.length - 1, (u, v, i, j) => { const e = R[i], ww2 = wf(i / n) / 2, [s, h] = PR[j], x = e.s, m = e.m; return { p: [0, 1, 2].map(z => e.c[z] + x[z] * s * ww2 + m[z] * h * th), ref: e.c, mid: [0, 1, 2].map(z => e.c[z] - m[z] * 0.05), uv: [e.run, s * ww2], k: h ? 0.8 : 1 }; }, Object.assign({}, o, { rim: 0, loop: false }));
    };
    /* a pocket, a patch, a bib: w x h metres with its middle at (a, y); round = how round the lower corners, puff = how full, flap = its height, sway: 'skirt' when it lies on one */
    g.patch = function (a, y, w, h, o) {
      if (g.far && w * h < 0.006 && !o.keep) return g; const off = o.off == null ? 0.014 : o.off, pf = o.puff == null ? 0.006 : o.puff, rd = o.round == null ? 0.25 : o.round, k = o.k == null ? 0.4 : o.k, tilt = o.tilt || 0, rr = M.r(a, y, k) + off, n = g.far ? 3 : 7, m = g.far ? 3 : 7;
      const pt = (s, v, e) => { const X0 = s * w / 2, Y1 = (v - 0.5) * h, x = X0 * cos(tilt) - Y1 * sin(tilt), yy = X0 * sin(tilt) + Y1 * cos(tilt); return M.at(a + x / rr, y + yy, off + e + (o.out ? o.out(s, v) : 0), k); };
      g.sheet(n, m, (u, v) => { const s = u * 2 - 1, cut = rd * (1 - sqrt(max(0, 1 - s * s * s * s))), vv = o.up ? 1 - cut * 0.999 - (1 - v) * (1 - cut) : cut + v * (1 - cut), ed = min(1 - abs(s), o.up ? min(v, 1 - v) : min(1, min(v, 1 - v) * 1)) * 2, e = pf * sqrt(clamp(ed * 1.6, 0, 1)); return { p: pt(s, vv, e), uv: [s * w / 2, v * h], k: o.stitch && !g.far && (u < 0.01 || u > 0.99 || v < 0.01) ? 0.72 : 0.97 }; }, Object.assign({ rim: off > 0.02 ? 0.01 : 0.006 }, o));
      if (o.flap) g.sheet(n, 2, (u, v) => { const s = u * 2 - 1; return { p: pt(s * 1.05, 1.03 - (1 - v) * o.flap / h * (1 - 0.25 * abs(s) ** 3), pf + 0.005 + 0.003 * (1 - v)), uv: [s * w / 2, v * o.flap] }; }, Object.assign({}, o, { rim: 0.004, col: o.flapCol == null ? o.col : o.flapCol }));
      return g;
    };
    /* solids: blob = an ellipsoid (e 1) to a box with soft edges (e 0.2), turned = a lathe shape [[radius, y], ...]. at = [x, y, z], rot = [x, y, z]; they hang on the bones of the place they touch (fix) */
    const turn = (rot, at) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))).setPosition(...at), v = new THREE.Vector3(); return (x, y, z) => { v.set(x, y, z).applyMatrix4(m); return [v.x, v.y, v.z]; }; };
    g.blob = function (w, h, d, at, o) { const e = o.e == null ? 1 : o.e, f = x => Math.sign(x) * abs(x) ** e, T1 = turn(o.rot, at), big = max(w, h, d), n = g.far ? 6 : o.n || (big < 0.03 ? 8 : e < 0.6 ? 16 : 12); if (g.far && big < 0.035 && !o.keep) return g; return g.sheet(n, g.far ? 4 : max(5, n * 0.6), (u, v) => { const a = u * TAU, l = (v - 0.5) * PI, c = f(cos(l)); return { p: T1(f(sin(a)) * c * w / 2, f(sin(l)) * h / 2, -f(cos(a)) * c * d / 2), mid: at, uv: [u * big * 2, v * big] }; }, Object.assign({ fix: o.fix || at, mid: at, loop: true }, o, { rim: 0 })); };
    g.turned = function (pts, at, o) { const T1 = turn(o.rot, at), big = max(...pts.map(q => q[0])); if (g.far && big < 0.02 && !o.keep) return g; const c = pts.reduce((s, q) => s + q[1], 0) / pts.length; return g.sheet(g.far ? 7 : o.n || 16, pts.length - 1, (u, v, i, j) => { const a = u * TAU, r = pts[j][0]; return { p: T1(sin(a) * r, pts[j][1], -cos(a) * r * (o.flat || 1)), mid: T1(0, mix(pts[j][1], c, 0.5), 0), uv: [u * big * 4, pts[j][1]] }; }, Object.assign({ fix: o.fix || at, loop: true }, o, { rim: 0 })); };
    /* a cord through points in space; loop = closed. fix = all of it on one place, none = every bit on the body under it */
    g.cord = function (pts, r, o) {
      const r5 = F(r)(0.5); if (g.far && r5 < 0.005 && !o.keep) return g; const len = pts.reduce((s, q, i) => i ? s + hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1], q[2] - pts[i - 1][2]) : 0, 0), n = max(3, ceil(len / (o.step || (g.far ? 0.05 : max(0.012, r5 * 1.4))))), q = spline(pts, n, o.loop), rf = F(r), up = new THREE.Vector3(0.31, 0.9, 0.3), t = new THREE.Vector3(), s = new THREE.Vector3(), w = new THREE.Vector3(); let run = 0;
      const R = q.map((c, i) => { const a = q[o.loop ? (i - 1 + n) % n : max(0, i - 1)], d = q[o.loop ? (i + 1) % n : min(n, i + 1)]; t.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]).normalize(); s.crossVectors(t, up).normalize(); w.crossVectors(t, s); if (i) run += hypot(c[0] - q[i - 1][0], c[1] - q[i - 1][1], c[2] - q[i - 1][2]); return { c, s: s.clone(), w: w.clone(), run }; });
      return g.sheet(g.far ? 4 : o.n || (r5 > 0.012 ? 10 : 6), n, (u, v, i, j) => { const e = R[j], a = u * TAU, rr = rf(j / n); return { p: [e.c[0] + (e.s.x * cos(a) + e.w.x * sin(a)) * rr, e.c[1] + (e.s.y * cos(a) + e.w.y * sin(a)) * rr, e.c[2] + (e.s.z * cos(a) + e.w.z * sin(a)) * rr], ref: e.c, mid: e.c, uv: [u * TAU * (o.r || 0.01), e.run] }; }, Object.assign({}, o, { loop: true, rim: 0, mid: null, w: o.w }));
    };
    /* a small thing on the cloth that looks outwards (button, badge): r = radius, o.dome = height */
    g.stud = function (a, y, r, o) { if (g.far && r < 0.017 && !o.keep) return g; const off = o.off == null ? 0.016 : o.off, k = o.k == null ? 0.4 : o.k, c = M.at(a, y, off, k), i = M.at(a, y, off - 0.03, k), n = new THREE.Vector3(c[0] - i[0], c[1] - i[1], c[2] - i[2]).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)), d = o.dome || r * 0.45; return g.turned(o.pts ? o.pts.map(q => [q[0] * r, q[1] * r]) : [[r, 0], [r * 0.96, d * 0.6], [r * 0.6, d], [0, d * 1.05]], c, Object.assign({ n: r > 0.02 ? 16 : 9 }, o, { rot: [e.x, e.y, e.z] })); };
    g.buttons = function (a, y0, y1, n, r, o) { for (let i = 0; i < n; i++) g.stud(F(a)(n > 1 ? i / (n - 1) : 0), mix(y0, y1, n > 1 ? i / (n - 1) : 0), r, o); return g; };
    /* a flat shape standing on the cloth (star, heart, leaf): pts = [[x, y], ...] in units of size, star shaped round its middle; rings = more of them for a big one, so it bends with the body */
    g.plate = function (pts, a, y, size, o) { if (g.far && size < 0.025 && !o.keep) return g; const off = o.off == null ? 0.018 : o.off, k = o.k == null ? 0.4 : o.k, rr = M.r(a, y, k) + off, n = pts.length, P2 = (x, yy, e) => M.at(a + x * size / rr, y + yy * size, off + e, k), fix = M.at(a, y, off, k); const rn = g.far ? 0 : o.rings || 0, dm = o.dome == null ? 0.006 : o.dome; return g.sheet(n, 2 + rn, (u, v, i, j) => { const q = pts[i % n], t = j < 2 ? 0 : (j - 1) / (rn + 1), s = j ? 0.9 * (1 - t) : 1; return { p: P2(q[0] * s, q[1] * s, j ? mix(0.003, dm, t) : 0), uv: [q[0] * size, q[1] * size] }; }, Object.assign({ fix, loop: true }, o, { rim: 0 })); };
    /* collars: shirt (o.h stand, o.leaf how long its points, o.open angle of the gap), stand (just the band) */
    const neck = (a, dip, off) => M.at(a, b.top - dip * (0.5 + 0.5 * cos(a)) - 0.004, off, 0), NA2 = new THREE.Vector3().subVectors(M.B.Head, M.B.Neck).normalize();
    g.neck = neck; const EMAX = 1.16;
    g.collar = function (o) {
      const op = o.open == null ? 0.16 : o.open, h = (o.h == null ? 0.034 : o.h) * b.s, lf = (o.leaf == null ? 0.05 : o.leaf) * b.s, off = o.off == null ? 0.007 : o.off, dip = o.dip == null ? 0.028 : o.dip, n = g.far ? 12 : 30, flat = o.flat || 0;
      const rows = o.kind === 'stand' ? [[0, 0, 0], [0.5, 0.001, 0], [1, 0.003, 0]] : [[0, 0, 0], [0.6, 0.001, 0], [1, 0.003, 0], [1, 0.008, 0.12], [0.8, 0.012, 0.45], [0.4, 0.014, 0.75], [0, 0.014, 1]], up = (b.top - b.pit) / (EMAX * 0.17);
      return g.sheet(n, rows.length - 1, (u, v, i, j) => { const a = op + (TAU - 2 * op) * u, fr = abs(cos(a / 2)) ** (o.sharp || 6), c = neck(a, dip, off), d = neck(a, dip, off - 0.02), m = [c[0] - d[0], 0, c[2] - d[2]], lm = hypot(m[0], m[2]) || 1, [q, out, dn] = rows[j]; if (dn) { /* the leaf comes over the stand and lies down on whatever is worn under it */ const L = dn * (lf * (0.5 + 0.85 * fr) + flat), y = b.top - dip * (0.5 + 0.5 * cos(a)) - 0.004 - L * up, e = M.at(a, y, off + 0.006 + (o.over || 0.008), o.k == null ? 0.5 : o.k), H = h * (1 - dn * 0.2), t = [c[0] + m[0] / lm * (out + 0.004) + NA2.x * H, c[1] + NA2.y * H, c[2] + m[2] / lm * (out + 0.004) + NA2.z * H], k = ease(dn, 0, 0.8); return { p: [0, 1, 2].map(z => mix(t[z], e[z], k)), ref: c, uv: [a * 0.07, h - L], k: 1 }; } const L = dn * (lf * (0.62 + 0.55 * fr) + flat * 0.5), e = out * (1 + (o.wide || 0)) + dn * (flat + 0.012 * fr), H = q * h; return { p: [c[0] + m[0] / lm * e + NA2.x * H, c[1] + NA2.y * H - (dn ? L - (1 - q) * 0 : 0) * (1 - 0), c[2] + m[2] / lm * e + NA2.z * H], ref: c, uv: [a * 0.07, H - L], k: 0.88 }; }, Object.assign({ rim: 0.003 }, o));
    };
    /* the turned back front edges of a jacket: edge(y) = the angle of the edge, from y0 (the break) to the neck, w = widest */
    g.lapels = function (o) {
      for (const s of [1, -1]) { const y0 = o.y0, y1 = b.top - 0.012, off = o.off, wd = o.w || 0.06, k = o.k == null ? 0.5 : o.k;
        g.sheet(g.far ? 2 : 5, g.far ? 7 : 22, (u, v) => { const y = mix(y0, y1, v), nt = o.notch === 0 ? 0 : ease(v, 0.66, 0.69) * (1 - ease(v, 0.7, 0.76)), w = wd * (v < 0.67 ? ease(v, -0.12, 0.62) : mix(1, 0.72, ease(v, 0.67, 1))) * (1 - nt * 0.42), e = o.edge(y), rr = M.r(e, min(y, b.pit), k), a = s * (e + u * w / rr), lift = 0.004 + 0.008 * sin(u * PI * 0.6) + (o.roll || 0) * u; return { p: M.at(a, y, off + lift, k), uv: [u * w, y], k: u < 0.05 ? 0.9 : 1 }; }, Object.assign({ rim: 0.004, edges: 'lrb' }, o)); } return g;
    };
    /* neckwear */
    g.tie = function (o) { const y1 = b.top - 0.035, L = o.len || 0.34, w = o.w || 0.07, off = o.off == null ? 0.02 : o.off, k = o.k == null ? 0.5 : o.k; g.sheet(4, g.far ? 5 : 14, (u, v) => { const t = 1 - v, y = y1 - t * L, s = u * 2 - 1, pt = t > 0.9 ? (1 - t) / 0.1 : 1, hw = w / 2 * mix(0.45, 1, ease(t, 0, 0.7)) * max(0.04, pt), rr = M.r(0, min(y, b.pit), k) + off; return { p: M.at(s * hw / rr, y, off + 0.006 * (1 - s * s), k), ref: M.at(0, y, 0, 0), uv: [s * hw, y] }; }, Object.assign({ rim: 0.004 }, o)); const c = M.at(0, y1 + 0.006, off + 0.006, k); return g.blob(0.04, 0.036, 0.028, c, Object.assign({ e: 0.7 }, o)); };
    g.bow = function (at, s, o) { const c = at, z = o.back ? 1 : -1; for (const d of [-1, 1]) { g.blob(s, s * 0.72, s * 0.36, [c[0] + d * s * 0.55, c[1] + s * 0.02, c[2]], Object.assign({ e: 0.8, rot: [0, d * 0.25 * z, d * 0.22] }, o)); if (o.tails) g.cord([[c[0], c[1], c[2]], [c[0] + d * s * 0.3, c[1] - o.tails * 0.5, c[2] + z * 0.012], [c[0] + d * s * 0.5, c[1] - o.tails, c[2] + z * 0.006]], t => s * 0.11 + t * s * 0.07, Object.assign({ n: 5 }, o)); } return g.blob(s * 0.34, s * 0.42, s * 0.42, [c[0], c[1], c[2] + z * s * 0.05], Object.assign({ e: 0.8 }, o)); };
    /* a scarf: fat rolls round the neck, tails: [[angle, length], ...] */
    g.scarf = function (o) { const r = o.r || 0.032, n = 14, L = []; for (let i = 0; i < n; i++) { const a = i * TAU / n; L.push(M.at(a, b.top - 0.02 - 0.03 * cos(a) * 0.9 - (o.low || 0) * (0.5 + 0.5 * cos(a)), r * 0.72 + (i % 2) * 0.006, 0)); } g.cord(L, t => r * (1 + 0.13 * sin(t * TAU * 5)), Object.assign({ loop: true, n: 10, step: g.far ? 0.06 : 0.016 }, o)); if (o.twice) g.cord(L.map((q, i) => { const a = i * TAU / n; return [q[0] * 0.9, q[1] + r * 1.1 + 0.008 * sin(a * 2), q[2] * 0.95]; }), r * 0.85, Object.assign({ loop: true, n: 10 }, o)); for (const [a, l, w] of o.tails || []) { const y = b.top - 0.05; g.band([[a * 0.5, y, 0.02], [a, y - l * 0.3, 0.012], [a * 1.05, y - l * 0.7, 0.008], [a * 1.1, y - l, 0.008]], w || 0.085, Object.assign({}, o, { off: (o.off || 0.016), th: 0.012, k: 0.5 })); } return g; };
    /* a wavy edge that stands out from the body along [[a, y, off], ...] */
    g.frill = function (path, w, o) { const q = way(path, 60, o.loop), off = o.off == null ? 0.012 : o.off, k = o.k || 0, n = (o.waves || 8) * (g.far ? 4 : 9), am = o.amp == null ? w * 0.22 : o.amp; return g.sheet(n, 2, (u, v) => { const f = u * 60, i = min(59, floor(f)), t = f - i, a = mix(q[i][0], q[i + 1][0], t), y = mix(q[i][1], q[i + 1][1], t), e = mix(q[i][2], q[i + 1][2], t), s = sin(u * TAU * (o.waves || 8)); return { p: M.at(a, y - v * w * (o.drop == null ? 0.75 : o.drop) + s * am * v * 0.5, off + e + v * w * (o.out == null ? 0.55 : o.out) + s * am * v, k), uv: [u * (o.waves || 8) * 0.06, v * w], k: 0.86 + 0.14 * v + s * 0.1 * v }; }, Object.assign({ rim: 0.003, edges: 't' }, o)); };
    g.hood = function (o) { const n = g.far ? 10 : 22; return g.sheet(n, g.far ? 4 : 9, (u, v) => { const a = 0.5 + (TAU - 1) * u, bk = (0.5 - 0.5 * cos(a)) ** 1.5, e = v * PI * 0.95, R = (0.026 + 0.05 * bk) * b.s, c = M.at(a, b.top - 0.016 - 0.03 * cos(a) * 0.8, 0.012, 0), d = M.at(a, b.top - 0.02, -0.02, 0), m = [c[0] - d[0], c[2] - d[2]], l = hypot(...m) || 1, out = (1 - cos(e)) * R, up = sin(e) * R * 1.05 - v * v * 0.075 * bk; return { p: [c[0] + m[0] / l * out, c[1] + up, c[2] + m[1] / l * out], ref: c, uv: [a * 0.08, v * 0.15], k: 0.8 + 0.25 * sin(e) }; }, Object.assign({ rim: 0.005, edges: 'tlr' }, o)); };
    g.build = function () {
      const G = new THREE.BufferGeometry(), u8 = l => { const a = new Uint8Array(l.length); for (let i = 0; i < l.length; i++) a[i] = round(clamp(l[i], 0, 1) * 255); return a; };
      G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      G.setAttribute('color', new THREE.BufferAttribute(u8(c1), 3, true)); G.setAttribute('cloth2', new THREE.BufferAttribute(u8(c2), 3, true)); G.setAttribute('cloth', new THREE.Float32BufferAttribute(fb, 2));
      G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(wi, 4)); G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(ww, 4)); G.setIndex(ix); G.computeBoundingSphere(); return shared(G);
    };
    return g;
  }

  /* -------------------------------------------------------------- the cloth in the shader */
  let FAB = null;
  function fabrics() {
    if (FAB) return FAB;
    const d = new Uint8Array(FN * FN * 4 * LAYERS.length); let i = 0;
    for (const n of LAYERS) { const f = FABRICS[n][1]; for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) { const q = f((x + 0.5) / FN, (y + 0.5) / FN); for (let c = 0; c < 4; c++) d[i++] = round(clamp(q[c] || 0, 0, 1) * 255); } }
    const t = new THREE.DataArrayTexture(d, FN, FN, LAYERS.length); Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); return (FAB = t);
  }
  const HUE = 'vec3 cftHue(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0) * 0.82 + 0.14; }\n';
  const BUMP = `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float hx = dFdx(clothH), hy = dFdy(clothH); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection; vec3 gr = sign(dt) * (hx * r1 + hy * r2); normal = normalize(abs(dt) * normal - gr); }`;
  let sewn = null;
  function clothMat() {   /* one material for everybody's sewn clothes */
    if (sewn) return sewn;
    const m = GFX ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.name = 'cast-clothes'; if (GFX) GFX.rim(m);
    if (gl2()) {
      m.onBeforeCompile = sh => {
        sh.uniforms.cftFab = { value: fabrics() };
        sh.vertexShader = 'attribute vec3 cloth2; attribute vec2 cloth; varying vec3 vCloth2; varying vec2 vCloth; varying vec2 vClothUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvCloth2 = cloth2; vCloth = cloth; vClothUv = uv;');
        sh.fragmentShader = 'uniform mediump sampler2DArray cftFab; varying vec3 vCloth2; varying vec2 vCloth; varying vec2 vClothUv; float clothH = 0.0;\n' + HUE + sh.fragmentShader
          .replace('#include <color_fragment>', '{ vec4 fb = texture(cftFab, vec3(vClothUv, floor(vCloth.x + 0.5))); vec3 cl = mix(vColor.rgb, vCloth2, fb.g); if (fb.a > 0.03) cl = mix(cl, cftHue(fb.a), smoothstep(0.03, 0.08, fb.a)); diffuseColor.rgb *= cl * (0.5 + fb.r); clothH = fb.b * 0.0016; }')
          .replace('#include <normal_fragment_maps>', GFX ? '#include <normal_fragment_maps>\n\t' + BUMP : '#include <normal_fragment_maps>')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = mix(roughnessFactor, 0.22, min(vCloth.y, 1.0));')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = clamp(vCloth.y - 1.0, 0.0, 1.0) * 0.55;');
      };
      m.customProgramCacheKey = () => 'cft-clothes' + (GFX ? 1 : 0);
    }
    return (sewn = m);
  }
  const PART = ['', 'top', 'legs', 'shoes', 'sleeves'], dyed = new Map();
  /* the same skin, other clothes: what the body wears is dyed. dye: { top: colour | [colour, fabric, second colour, contrast] | 'off' (not there at all), legs, shoes } */
  function dyeMat(m0, key, part, dye) {
    const k = key + '|' + m0.uuid; let m = dyed.get(k); if (m) return m;
    m = m0.clone(); m.userData.cut = { value: 0 }; m.defines = Object.assign({}, m0.defines); const prev = m0.onBeforeCompile, k0 = m0.customProgramCacheKey(), A = [], B = [], C = [];
    for (let i = 0; i < 5; i++) { const d = dye[PART[i]] == null && i === 4 ? dye.top : dye[PART[i]], l = Array.isArray(d) ? d : [d], c = new THREE.Color(typeof l[0] === 'number' ? l[0] : 0), c2 = new THREE.Color(l[2] == null ? (typeof l[0] === 'number' ? l[0] : 0) : l[2]); A.push(new THREE.Vector4(c.r, c.g, c.b, d == null || !i ? 0 : d === 'off' ? -1 : 1)); B.push(new THREE.Vector4(c2.r, c2.g, c2.b, l[3] == null ? 1 : l[3])); [A, B].forEach((q, e) => { const r = q[q.length - 1], k = pale(e ? c2 : c); r.x = k[0]; r.y = k[1]; r.z = k[2]; }); const n = max(0, LAYERS.indexOf(l[1] || 'plain')); C.push(new THREE.Vector3(n, 1 / FABRICS[LAYERS[n]][0], max(0.04, part.mean[i === 4 && !part.mean[4] ? 1 : i] || 0.45))); }
    m.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, { cftFab: { value: fabrics() }, dyeMask: { value: part.tx }, dyeA: { value: A }, dyeB: { value: B }, dyeC: { value: C }, dyeM: { value: part.mm }, dyeCut: m.userData.cut });
      sh.vertexShader = 'uniform mat4 dyeM; varying vec3 vDyeP; varying vec3 vDyeN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvDyeP = (dyeM * vec4(position, 1.0)).xyz; vDyeN = normal;');
      sh.fragmentShader = 'uniform mediump sampler2DArray cftFab; uniform sampler2D dyeMask; uniform vec4 dyeA[5]; uniform vec4 dyeB[5]; uniform vec3 dyeC[5]; uniform float dyeCut; varying vec3 vDyeP; varying vec3 vDyeN;\n' + HUE + sh.fragmentShader
        .replace('#include <color_fragment>', `{ int dp = int(texture2D(dyeMask, vUv).r * 255.0 + 0.5); if (dp > 0 && dp < 5) { vec4 dA = dyeA[dp]; if (dA.a < -0.5 || (dp == 2 && vDyeP.y < dyeCut)) discard; if (dA.a > 0.5) { vec4 dB = dyeB[dp]; vec3 dC = dyeC[dp]; vec2 du = abs(vDyeN.z) > abs(vDyeN.x) * 0.9 ? vDyeP.xy : vDyeP.zy; vec4 fb = texture(cftFab, vec3(du * dC.y, dC.x));
	float ll = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) / dC.z, 0.12, 1.5); ll = mix(1.0, ll, dB.a); vec3 cl = mix(dA.rgb, dB.rgb, fb.g); if (fb.a > 0.03) cl = mix(cl, cftHue(fb.a), smoothstep(0.03, 0.08, fb.a)); diffuseColor.rgb = cl * (0.5 + fb.r) * (ll < 1.0 ? pow(ll, 0.8) : 1.0 + (ll - 1.0) * 0.35); } } }
#include <color_fragment>`);
    };
    m.customProgramCacheKey = () => k0 + '|dye'; dyed.set(k, m); return m;
  }

  /* -------------------------------------------------------------- dressing somebody */
  T.boots = (m, on) => { if (m.cutY) m.obj.traverse(q => { const c = q.isSkinnedMesh && q.material.userData.cut; if (c) c.value = on ? m.cutY : 0; }); };
  T.wear = function (who, id, src, obj, u, crowd) {
    const o = T.of(who); if (!o || T.plain) return null;
    const t0 = performance.now(), M = measure(src, crowd), t1 = performance.now(), dye = (o.dyeOn && o.dyeOn[id]) || o.dye || {}; let main = null;
    obj.traverse(q => { if (!q.isSkinnedMesh) return; if (o.hide && o.hide.test(q.material.name)) { q.visible = false; q.userData.hid = true; } if (q.name === M.main) main = q; const p = M.parts.get(q.name); if (p && gl2()) q.material = dyeMat(q.material, who, p, dye); });
    if (!main) return null;
    if (u.model.skates && u.model.skates.length) { const q = u.model.skates[0]; if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); u.model.cutY = M.b.ankle + q.position.y + q.geometry.boundingBox.max.y * q.scale.y - 0.012; T.boots(u.model, true); }   /* trouser legs end inside the boots */
    const key = who + '|' + id; let pair = T.made.get(key);
    if (!pair) {   /* the light cut now, the fine one when somebody comes near */
      const cut = Q => { const a = performance.now(), g = tailor(M, Q); try { o.make(g, M.b, id); } catch (e) { T.broken = who + ': ' + e.message; if (window.console) console.error('cast clothes', T.broken); } const G = g.build(); T.stats.push({ who, Q, ms: +(performance.now() - a).toFixed(1), tris: G.index.count / 3 }); return G; };
      let hi = null; const lo = cut(0.4); pair = [null, lo]; Object.defineProperty(pair, 0, { get: () => { if (!hi) { hi = cut(1); LO.set(hi, pair); } return hi; } }); LO.set(lo, pair); T.made.set(key, pair);
    }
    const mesh = new THREE.SkinnedMesh(pair[1], clothMat()); mesh.name = 'castclothes'; mesh.frustumCulled = false; mesh.castShadow = !LOW; mesh.receiveShadow = main.receiveShadow;
    main.parent.add(mesh); mesh.position.copy(main.position); mesh.quaternion.copy(main.quaternion); mesh.scale.copy(main.scale); mesh.bind(main.skeleton, M.bind);
    u.model.clothes = mesh; T.stats.push({ who, measure: +(t1 - t0).toFixed(1), all: +(performance.now() - t0).toFixed(1) });
    return mesh;
  };
  return T;
} };
})();
