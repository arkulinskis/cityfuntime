/* City Fun Time: crazy hair (2026-12-16; done over 2026-12-24, the user: "right now it looks like sticks coming out of the
   head... it needs to look more realistic, but still funny and silly").
   A hairdo is a full mass, built the way film groomers do it:
     1. a sculpted under-volume (cap, shell, tube): opaque, so there is never a gap to the skull;
     2. layers of flat, curved ribbon locks that follow it, wide and overlapping, with a painted strand texture whose tips
        are cut out by an alpha test (never blended, so no sorting and normal shadows);
     3. light: the normals lean out from the volume (soft shading), roots and the inside are darker, and cft-world's hairify
        adds the two highlights along the strands that make it read as hair.
   The surface is as real as it gets; the silliness is all in the silhouette (and in what lives in it).

   const H = CFTHair.create(THREE)
     H.STYLES            names, index = style (saved looks store the index: only ever add at the end)
     H.PLAIN             the ordinary hairdos, for the player only: style = STYLES.length + index (pick: look.me without look.wild)
     H.CROWN, RX, RZ     the skull it is built round: origin = mid-skull (eye level), crown at y = CROWN, faces -z
     H.geo(style, root, tip, {mode, cover, lo}) -> BufferGeometry, cached: never dispose it. mode = MODES (how the dye sits),
                         cover = grows out from under a hat, lo = the light version for people further away.
                         position, normal, color, uv (the atlas), mk (7 = hair), ht (strand direction), hw (x how much it
                         swings with the whole hairdo, y how loose the tip is, z the lock's own beat, w what it is: 1 combed hair, 0.5 frizz (no
                         highlights along it), 0 not hair).
                         All colours of one style share every attribute but the colour.
     H.texture(low)      the strand atlas (one canvas texture for everyone): R brightness, G cut-out, B shifts the highlight
     H.pick(look, own)   -> {style, root, tip, mode, cover} or null (bald by choice: look.wild === -1). look.wild = a style
                         index, look.dye = a tip colour (-1 = no dye), look.dyeM = a mode ("Your look"); without them the
                         look's own seed decides, so a person keeps it. Anyone in a hat gets a style that leaves the top free.
   No scene access here; cft-world puts the meshes on heads (wearHair), makes the material (hairify) and moves them. */
(function () {
'use strict';
const CROWN = 0.105, RX = 0.083, RZ = 0.102, PI = Math.PI;   // the skull: half width, height over the middle, half depth
const STYLES = ['Giant afro', 'Sky-high mohawk', 'Final-boss spikes', 'Soft-serve swirl', 'Antenna braids', 'Troll doll', 'Pineapple dreads', 'Corkscrew perm', 'Wind tunnel', 'Mad professor', 'Pompom buns', 'Peacock crown',
  'Tidal wave', 'Beehive with a tenant', 'Cat on the head', 'Mullet cape', 'Perfect bowl', 'Question-mark braid'];
// the ordinary hairdos (2026-12-25, toxic round 2: "I picked Short and got spikes"): what YOU get for each Style on the start
// screen. They sit after the wild ones in MAKE, so passers-by (seed % STYLES.length) never get one. Same order as W.HAIR_STYLES.
const PLAIN = ['Short', 'Long', 'Bun', 'Ponytail', 'Curly', 'Spiky', 'Bob', 'Thin on top', 'Side part'];
const SKIN = 0x2000000;   // a "colour" for a hairdo's bald patch: the skin of whoever wears it
const HATTED = [9, 6];   // the styles that leave the top of the head free
const MODES = ['Balayage', 'Streaks', 'Dip-dye', 'All of it', 'Rainbow', 'Sun-kissed'];
// passers-by: colours a real salon sells. Loud ones: the player's swatches, and about one passer-by in seven.
const SOFT = [0xb8693a, 0xd9a85c, 0xc77f86, 0x4f8d8c, 0x7c5588, 0x55739f, 0x96384a, 0xcfc4b4, 0x8fae8b, 0xc65a3c];
// real hair, black to white. A colour far from all of them (the player's purple) stays what it is.
const NATURAL = [0x16110f, 0x241812, 0x34221a, 0x4a3022, 0x634029, 0x7d5233, 0x7a3a1e, 0xa9522a, 0x9a6f42, 0xb98d55, 0xd2ab6c, 0xe6cd98, 0x6f6a66, 0x9c9894, 0xd2cdc6];
const rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255];
const natural = h => { let best = h, d = 46; const a = rgb(h); for (const n of NATURAL) { const b = rgb(n), q = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (q < d) { d = q; best = n; } } return best; };
const DYES = [0xff3d8b, 0x22d3c5, 0x8b5cff, 0xff8a1f, 0x4ade4a, 0x3b9dff, 0xffd21f, 0xff4b3e, 0xf7f3ff];
// the atlas: 8 columns; v runs from the root (0) to the tip (1)
// the dye nearest in hue to a shirt, or null for a grey, white or black one (a fixed list, so that people still share their hair)
const hue = c => { const [r, g, b] = rgb(c), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return d < 60 ? null : ((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6; };
const goesWith = c => { const h = hue(c); if (h == null) return null; let best = null, d = 1; for (const q of DYES) { const k = hue(q); if (k == null) continue; const e = Math.abs(k - h), f = Math.min(e, 1 - e); if (f < d) { d = f; best = q; } } return best; };
const COLS = 8, C_WISP = 3, C_FULL = 4, C_WAVE = 5, C_CURL = 6, C_SOLID = 7;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const curve = (keys, x) => { let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < x) i++; const a = keys[i], b = keys[i + 1]; return lerp(a[1], b[1], smooth(a[0], b[0], x)); };
// how far down from the crown hair grows, by |angle| from the back of the head: nape, behind the ear, over it, temple, forehead
const LOW_EDGE = [[0, 2.02], [0.8, 1.98], [1.2, 1.72], [1.45, 1.44], [1.75, 1.44], [2.1, 1.42], [2.55, 1.1], [PI, 1.02]];
const hairline = az => curve(LOW_EDGE, Math.abs(Math.atan2(Math.sin(az), Math.cos(az))));

function paintAtlas(W) {   // W = the width of a column in pixels (128 or 256); the finer, the thinner the strands
  const S = 1024, k0 = W / 128, cv = document.createElement('canvas'); cv.width = W * COLS; cv.height = S;
  const g = cv.getContext('2d'), R = rnd(77);
  g.fillStyle = 'rgb(110,0,128)'; g.fillRect(0, 0, cv.width, S); g.lineCap = 'round'; g.lineJoin = 'round';
  const col = (b, s) => 'rgb(' + (clamp(b, 0, 255) | 0) + ',255,' + (clamp(s, 0, 255) | 0) + ')';
  const clip = (c, y0, y1, f) => { g.save(); g.beginPath(); g.rect(c * W + 2, y0, W - 4, y1 - y0); g.clip(); g.translate(c * W, 0); f(); g.restore(); };
  // one strand: x(t) and a width that thins to the tip, drawn in a few pieces
  const strand = (x, len, w, b, s) => {
    const n = 16; g.strokeStyle = col(b, s);
    for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n; g.lineWidth = Math.max(0.7, w * (1 - 0.72 * a * a)); g.beginPath(); g.moveTo(x(a * len), a * len * S); g.lineTo(x(c * len), c * len * S); g.stroke(); }
  };
  // 0-2 (locks) and 5 (a wavy one): solid most of the way, then parting into clumps that end at their own lengths
  for (const [c, clumps, fray, wave] of [[0, 4, 0.2, 0], [1, 6, 0.32, 0], [2, 3, 0.14, 0], [C_WAVE, 4, 0.26, 7]]) clip(c, 0, S, () => {
    const cl = []; for (let i = 0; i < clumps; i++) cl.push({ x: (i + 0.5 + (R() - 0.5) * 0.4) / clumps, len: 1 - fray * R() * (i % 2 ? 1 : 0.55), b: (R() - 0.5) * 34, s: 128 + (R() - 0.5) * 90 });
    const N = 260 + 190 * k0, back = 150;
    for (let i = 0; i < N; i++) {
      const under = i < back, x0 = 0.5 + (R() - 0.5) * 0.9, m = cl.reduce((a, q) => Math.abs(q.x - x0) + 0.12 * R() < Math.abs(a.x - x0) ? q : a, cl[0]);
      const tight = 0.12 + 0.3 * R(), pow = 1.7 + R(), ph = R() * 0.6, len = Math.min(0.995, m.len * (0.86 + 0.14 * Math.sqrt(R())));
      const x = t => { const q = Math.pow(t / m.len, pow) * 0.92, e = lerp(x0, m.x + (x0 - m.x) * tight, clamp(q, 0, 1)); return W * (0.05 + 0.9 * e) + k0 * (wave ? Math.sin(t * 34 + ph + m.x * 3) * wave * Math.min(1, t * 5) : Math.sin(t * 5 + m.x * 9) * 2.2); };
      const fold = 20 * Math.cos((x0 - m.x) * clumps * 3.1);   // a clump is rounder than flat: lighter along its middle
      strand(x, len, under ? 5.5 * k0 : 1.1 + 0.7 * k0 * R(), (under ? 74 : 92 + 80 * Math.pow(R(), 0.9)) + m.b + fold, m.s + (R() - 0.5) * 80);
    }
  });
  // 3: a few loose hairs (the hairline, flyaways)
  clip(C_WISP, 0, S, () => { for (let i = 0; i < 26 + 10 * k0; i++) { const a = R(), b = clamp(a + (R() - 0.5) * 0.6, 0, 1), p = R() * 6; strand(t => W * (0.08 + 0.84 * lerp(a, b, t * t)) + Math.sin(t * 7 + p) * 6 * k0, 0.5 + 0.49 * R(), (1.3 + 0.9 * R()) * k0, 100 + 80 * R(), 128 + (R() - 0.5) * 90); } });
  // 4: strands all over (under-volumes, tubes); tiles from end to end
  clip(C_FULL, 0, S, () => { g.fillStyle = col(78, 128); g.fillRect(0, 0, W, S); const N = 240 + 260 * k0; for (let i = 0; i < N; i++) { const x0 = R() * W, p = R() * 6.28, a = (1 + 3 * R()) * k0, b = i < N * 0.4 ? 52 + 50 * R() : 84 + 92 * Math.pow(R(), 1.1), s = 128 + (R() - 0.5) * 100; g.strokeStyle = col(b, s); g.lineWidth = 0.9 + 1.1 * k0 * R(); g.beginPath(); for (let y = 0; y <= 32; y++) { const xx = x0 + Math.sin(y / 32 * 2 * PI + p) * a; y ? g.lineTo(xx, y * 32) : g.moveTo(xx, 0); } g.stroke(); } });
  // 6: tight curls: the upper half all over (tiles), below it four tufts with ragged edges
  const coil = (x, y, r, b, w) => { g.strokeStyle = col(b, 128); g.lineWidth = w; g.beginPath(); const a0 = R() * 6.28, d = R() < 0.5 ? 1 : -1; for (let k = 0; k <= 14; k++) { const t = k / 14, a = a0 + d * t * 8.5, q = r * (1 - 0.62 * t), X = (x + Math.cos(a) * q) * k0, Y = y + Math.sin(a) * q; k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); };
  clip(C_CURL, 0, S / 2, () => { g.fillStyle = col(56, 128); g.fillRect(0, 0, W, S / 2); for (let i = 0; i < 700; i++) { const x = R() * 128, y = R() * S / 2, r = 4 + 6 * R(), b = 66 + 110 * (i / 700) * (0.5 + 0.5 * R()), w = 1.2 + 0.9 * R(); for (const dy of [0, S / 2, -S / 2]) if (y + dy > -14 && y + dy < S / 2 + 14) coil(x, y + dy, r, b, w); } });
  for (let q = 0; q < 4; q++) clip(C_CURL, S / 2 + q * 128, S / 2 + (q + 1) * 128, () => { const y0 = S / 2 + q * 128; for (let i = 0; i < 120; i++) { const t = Math.pow(R(), 0.8), half = 55 * Math.sqrt(clamp(1.02 - t * t, 0, 1)) * (0.75 + 0.25 * Math.min(1, t * 4)); coil(64 + (R() * 2 - 1) * half, y0 + 128 * (0.05 + 0.8 * t), 4 + 6 * R(), 84 + 96 * R() * (0.5 + 0.5 * t), 1.4 + 0.9 * R()); } });
  // 7: plain, for everything that is not hair (beads, birds, cherries)
  g.fillStyle = 'rgb(128,255,128)'; g.fillRect(C_SOLID * W, 0, W, S);
  return cv;
}

function create(THREE) {
  const cache = new Map(), bases = new Map(), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  let tex = null;
  // a point on the skull: az = round the head (0 = the back, PI = the face), el = angle down from the crown, k = how far out
  const skull = (az, el, k) => V(Math.sin(el) * Math.sin(az) * RX * (k || 1), Math.cos(el) * CROWN * (k || 1), Math.sin(el) * Math.cos(az) * RZ * (k || 1) + 0.004);
  // a lock's path: from p along dir for len, pulled by `droop` (down), swaying by `bend` (a vector)
  function path(p, dir, len, droop, bend, n) {
    const out = [], d = dir.clone().normalize(); n = n || 5;
    for (let i = 0; i <= n; i++) { const t = i / n, q = p.clone().addScaledVector(d, len * t); q.y -= droop * len * t * t; if (bend) q.addScaledVector(bend, len * t * t); out.push(q); }
    return out;
  }
  const spline = (pts, n) => new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n);

  // Collects shells, tubes and ribbons into one indexed geometry. R = the style's own random numbers, o = {lo, cover}
  function Maker(R, o) {
    const P = [], N = [], T = [], UV = [], K = [], SH = [], ID = [], HX = [], HW = [], I = [], lo = !!o.lo;
    let skip = 0;
    const m = {
      lo, cover: !!o.cover, R, sway: 1, faceY: 0.034, C: V(0, 0.02, 0.012),   // C = the middle of the volume: normals lean away from it
      // how much of the hairdo's swing a point takes: none on the skull, more the further out
      B(p) {
        const hd = Math.hypot(p.x / RX, p.y / CROWN, (p.z - 0.004) / RZ), out = clamp((hd - 1.08) * 0.62, 0, 1), hang = p.y < -0.02 && hd > 1.02 ? clamp((-0.02 - p.y) * 3.4, 0, 1) : 0;
        return Math.max(Math.pow(out, 1.4), hang * hang * 0.9 + hang * 0.1) * m.sway;
      },
      vert(p, n, t, u, v, k, sh, id, loose, hex, b, gl) {
        // the face stays clear: nothing hangs over the eyes
        if (p.z < -0.055 && Math.abs(p.x) < 0.074 && p.y < m.faceY && p.y > -0.13 && hex == null) p.y = m.faceY + (m.faceY - p.y) * 0.04;
        P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(t.x, t.y, t.z); UV.push(u, v); K.push(k); SH.push(sh); ID.push(id); HX.push(hex == null ? -1 : hex);
        HW.push(b == null ? m.B(p) : b, loose, (id * 7.31 % 1) * 6.283, hex != null ? 0 : gl == null ? 1 : gl);
        return P.length / 3 - 1;
      },
      // a flat lock along pts. o: w half width, col atlas column (0-2 by chance), v0 v1 part of it, k0 k1 dye from root to tip,
      // sh shade, cup how much it wraps, roll tilt, c the centre its outside faces away from, nn = its outside per point,
      // prof(t) its width along the way, vol 0..1 how much the light follows the volume, loose, root = dark root (default 0.5)
      ribbon(pts, q) {
        if (lo && !q.keep) { skip++; if (skip % 5 > 1) return; }   // the light version: two locks in five, wider
        if (lo && pts.length > 5) { const a = pts, nn = q.nn, j = i => Math.round(i * (a.length - 1) / 4); pts = [0, 1, 2, 3, 4].map(i => a[j(i)]); if (nn) q = Object.assign({}, q, { nn: [0, 1, 2, 3, 4].map(i => nn[j(i)]) }); }
        const n = pts.length, A = lo || q.flat ? 1 : 2, id = q.id != null ? q.id : R(), c = q.c || m.C, col = q.col != null ? q.col : Math.min(2, R() * 3 | 0), flip = R() < 0.5;
        const v0 = q.v0 || 0, v1 = q.v1 == null ? 0.995 : q.v1, k0 = q.k0 || 0, k1 = q.k1 == null ? 1 : q.k1, w = q.w * (lo && !q.keep ? 1.7 : 1), cup = q.cup == null ? 0.35 : q.cup, vol = q.vol == null ? 0.45 : q.vol, loose = q.loose == null ? 0.3 : q.loose, sh = q.sh || 1, base = P.length / 3, dark = q.root == null ? 0.5 : q.root;
        const t = V(), nn = V(), side = V(), out = V(), p = V(), nv = V();
        for (let j = 0; j < n; j++) {
          t.copy(pts[Math.min(n - 1, j + 1)]).sub(pts[Math.max(0, j - 1)]).normalize();
          out.copy(q.nn ? q.nn[j] : pts[j]); if (!q.nn) out.sub(c); out.normalize();
          nn.copy(out).addScaledVector(t, -out.dot(t)); if (nn.lengthSq() < 1e-4) nn.set(t.z, 0.2, -t.x); nn.normalize();
          side.crossVectors(t, nn);
          if (q.roll) { const cs = Math.cos(q.roll), sn = Math.sin(q.roll), nx = nn.clone(); nn.multiplyScalar(cs).addScaledVector(side, sn); side.multiplyScalar(cs).addScaledVector(nx, -sn); }
          const k = j / (n - 1), ww = w * (q.prof ? q.prof(k) : k < 0.25 ? 0.62 + 1.52 * k : 1 - 0.28 * (k - 0.25));
          for (let i = 0; i <= A; i++) {
            const s = i / A * 2 - 1, u = (s * (flip ? -0.5 : 0.5) + 0.5) * 0.94 + 0.03;
            p.copy(pts[j]).addScaledVector(side, s * ww).addScaledVector(nn, -cup * ww * s * s);
            nv.copy(nn).addScaledVector(side, s * 0.5).normalize().lerp(q.lit || out, vol).normalize();
            m.vert(p, nv, t, (col + u) / COLS, lerp(v0, v1, k), lerp(k0, k1, k), sh * (1 - dark * (1 - smooth(0, 0.32, k))), id, loose * k * k, null, q.b, col === C_CURL ? 0.5 : 1);
          }
        }
        for (let j = 0; j + 1 < n; j++) for (let i = 0; i < A; i++) { const a = base + j * (A + 1) + i, b = a + A + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
      },
      // a closed or open skin: f(u, v) -> point, u round, v from root to tip (strands run along v; along: 'u' = round).
      // o: nu, nv, c centre, k(u, v) dye, sh(u, v), rep = texture repeats, hex = a plain colour, col, loose
      shell(f, q) {
        const nu = Math.max(4, Math.round(q.nu * (lo ? 0.55 : 1) / 2) * 2), nv = Math.max(2, Math.round(q.nv * (lo ? 0.55 : 1))), base = P.length / 3, pts = [], c = q.c || m.C, id = q.id != null ? q.id : 0.5;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i / nu, j / nv));
        const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + (q.open ? clamp(i, 0, nu) : (i + nu) % nu)], du = V(), dv = V(), n = V(), out = V();
        const col = q.hex != null ? C_SOLID : q.col != null ? q.col : C_FULL, rep = q.rep || 0.5; let turned = 0;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const p = pts[j * (nu + 1) + i]; dv.subVectors(at(i, j + 1), at(i, j - 1)); du.subVectors(at(i + 1, j), at(i - 1, j)); n.crossVectors(dv, du); out.copy(p).sub(c);
          if (n.lengthSq() < 1e-12) n.copy(out); n.normalize(); if (n.dot(out) * (q.flipN ? -1 : 1) < 0) { n.negate(); turned++; } else turned--;
          if (q.hex == null) n.lerp(out.normalize(), q.vol == null ? 0.25 : q.vol).normalize();
          const alt = q.along === 'u', a = alt ? j % 2 : i % 2, b = alt ? i / nu * rep : j / nv * rep;
          (alt ? du : dv).normalize();
          m.vert(p.clone(), n, alt ? du : dv, (col + 0.03 + 0.94 * a) / COLS, col === C_CURL ? (b % 1 === 0 && b > 0 ? 0.498 : b % 1 * 0.498) : b, q.k ? q.k(i / nu, j / nv) : 0, q.sh ? q.sh(i / nu, j / nv) : 1, Math.abs(id + (q.vary && !lo ? (i * 0.618 % 1 - 0.5) * q.vary : 0)), q.loose || 0, q.hex, q.b, col === C_CURL ? 0.5 : 1);
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; if (turned > 0) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); }   // front faces look outward
      },
      // a round piece along pts, r(t) thick (sides around), strands along it; flat = its thickness across its outside
      tube(pts, r, sides, q) {
        q = q || {}; const n = pts.length, fr = [], c = q.c || m.C; let side = null; const t = V();
        for (let j = 0; j < n; j++) {
          t.copy(pts[Math.min(n - 1, j + 1)]).sub(pts[Math.max(0, j - 1)]).normalize();
          let up; if (q.flat) { up = pts[j].clone().sub(c); up.addScaledVector(t, -up.dot(t)).normalize(); side = t.clone().cross(up); }
          else { if (!side) side = t.clone().cross(Math.abs(t.y) < 0.9 ? UP : V(1, 0, 0)).normalize(); else side = side.clone().addScaledVector(t, -side.dot(t)).normalize(); up = t.clone().cross(side); }
          fr.push([side, up]);
        }
        const nv = Math.max(2, Math.round((n - 1) * (lo ? q.lod || 0.5 : 1))), ns = lo ? Math.max(4, sides - 2) : sides, base = P.length / 3, id = q.id != null ? q.id : R(), hex = q.hex, nn = V(), p = V(), col = hex != null ? C_SOLID : q.col != null ? q.col : C_FULL;
        let L = 0; const T0 = V(), out = V();
        for (let j = 0; j <= nv; j++) {
          const kk = j / nv, i0 = kk * (n - 1), a = Math.min(n - 2, Math.floor(i0)), f = i0 - a, ce = pts[a].clone().lerp(pts[a + 1], f), rr = r(kk); T0.copy(pts[a + 1]).sub(pts[a]).normalize(); L = i0 / (n - 1) * (q.rep || 1);
          for (let i = 0; i <= ns; i++) {
            const an = i / ns * 2 * PI + (q.spin || 0) * kk, cs = Math.cos(an), sn = Math.sin(an), S = fr[a][0], U = fr[a][1];
            nn.set(S.x * cs + U.x * sn, S.y * cs + U.y * sn, S.z * cs + U.z * sn); const ff = q.flat || 1;
            p.copy(ce).addScaledVector(S, cs * rr).addScaledVector(U, sn * rr * ff);
            if (hex == null) nn.lerp(out.copy(p).sub(c).normalize(), q.vol == null ? 0.25 : q.vol).normalize();
            m.vert(p, nn, T0, (col + 0.03 + 0.94 * (i % 2)) / COLS, L, lerp(q.k0 || 0, q.k1 == null ? 1 : q.k1, kk), (q.sh || 1) * (1 - (q.root == null ? 0.35 : q.root) * (1 - smooth(0, 0.2, kk))) * (hex == null ? 0.86 + 0.14 * sn : 1), id, (q.loose == null ? 0.2 : q.loose) * kk * kk, hex, q.b);
          }
        }
        for (let j = 0; j < nv; j++) for (let i = 0; i < ns; i++) { const a = base + j * (ns + 1) + i, b = a + ns + 1; if (q.flat) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); }
      },
      // a plain-coloured egg shape; b = how it swings (one value, so an eye stays on its face)
      ball(c, rx, ry, rz, hex, b, nu, nv) { m.shell((u, v) => { const th = v * PI, a = u * 2 * PI; return V(c.x + Math.sin(th) * Math.sin(a) * rx, c.y + Math.cos(th) * ry, c.z + Math.sin(th) * Math.cos(a) * rz); }, { nu: nu || 8, nv: nv || 6, c, hex, b: b == null ? m.B(c) : b }); },
      bar(a, b, r, hex, w) { m.tube([a, b], () => r, 4, { hex, b: w == null ? m.B(a) : w, root: 0 }); },
      // the hair on the skull itself: thickness k(az, el/low), from the crown down to the hairline (its edge tucks in)
      cap(q) {
        q = q || {}; const th = q.th || (() => 1.09);
        m.shell((u, v) => { const az = u * 2 * PI, low = hairline(az) * (q.low || 1), e = Math.min(1, v * 1.06), el = low * e, edge = smooth(0.8, 1, v); return skull(az, Math.max(0.02, el), lerp(m.cover && el < 1.25 ? 0.97 : th(az, e), 1.0, edge)); },
          { nu: 26, nv: 9, c: V(0, 0, 0.004), rep: 0.5, vol: 0.4, vary: 0.8, k: q.k || (() => 0), sh: (u, v) => (q.sh || 0.74) * (1 - 0.2 * smooth(0.85, 1, v)) });
      },
      // thin loose hairs along the hairline, so it never ends in a hard edge: back = combed back (else they follow the fall)
      edge(q) {
        if (lo) return; q = q || {};
        for (let i = 0; i < 18; i++) { const az = PI + (i - 8.5) / 8.5 * 2.0, low = hairline(az), p = []; for (let j = 0; j <= 3; j++) p.push(skull(az + (q.turn || 0) * j * 0.1, low * (1.05 - j * 0.1 * (q.len || 1)), 1.03 + j * 0.03)); m.ribbon(p, { w: 0.02, col: C_WISP, k1: 0.1, sh: 0.8, root: 0, loose: 0, cup: 0.15, flat: true }); }
      },
      // a bushel of short tufts standing on a surface: at(i) -> {p, d (outward)}
      fuzz(n, at, q) {
        for (let i = 0; i < n; i++) {
          const { p, d } = at(i), L = q.len * (0.75 + 0.5 * R()), a = R() * 6.28, side = d.clone().cross(Math.abs(d.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), tan = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(d.clone().cross(side), Math.sin(a));
          const lie = i % 2 === 0, dir = tan.clone().multiplyScalar(lie ? 1 : 0.35).addScaledVector(d, lie ? 0.32 : 1), s = q.w * (0.85 + 0.4 * R()), row = (i >> 1) % 4, c = q.col != null ? q.col : C_CURL, face = lie ? d : d.clone().cross(tan).addScaledVector(d, 0.3);
          const o2 = Object.assign({ w: s, col: c, v0: c === C_CURL ? 0.5 + row * 0.125 : q.v0 || 0, v1: c === C_CURL ? 0.622 + row * 0.125 : 1, prof: () => 1, cup: 0, vol: 0.92, nn: [face, face, face], lit: d, k0: q.k == null ? 0.5 : q.k, k1: q.k == null ? 0.5 : q.k, root: lie ? 0.12 : 0.3, loose: 0.12, flat: true, sh: 0.88 + 0.26 * R() }, q.o || {});
          m.ribbon(path(p.clone().addScaledVector(d, lie ? 0 : -L * 0.35).addScaledVector(tan, lie ? -L * 0.5 : 0), dir, L, 0, lie ? d.clone().multiplyScalar(-0.3) : null, 2), o2);
        }
      },
      // a braid along pts: three strands that really cross, r thick
      braid(pts, r, turns, q) {
        const n = Math.min(64, Math.round(turns * 7)), c = spline(pts, n), fr = []; let s = null;
        for (let j = 0; j <= n; j++) { const t = c[Math.min(n, j + 1)].clone().sub(c[Math.max(0, j - 1)]).normalize(), z = (q.face || V(0, 0, 1)).clone(); z.addScaledVector(t, -z.dot(t)).normalize(); s = t.clone().cross(z); fr.push([s, z]); }
        const thin = q.thin || (t => 1 - 0.45 * t);
        for (let k = 0; k < 3; k++) m.tube(c.map((p, j) => { const t = j / n, a = t * turns * 2 * PI + k * 2 * PI / 3, w = r * thin(t); return p.clone().addScaledVector(fr[j][0], Math.sin(a) * w * 0.95).addScaledVector(fr[j][1], Math.sin(2 * a) * w * 0.5); }), t => r * 0.72 * thin(t), 6, { k0: q.k0 || 0, k1: q.k1 == null ? 1 : q.k1, rep: 2, id: q.id != null ? q.id + k * 0.13 : undefined, root: 0.2, lod: 0.6, c: q.c, vol: 0.1, loose: q.loose });
      },
      scrunchie(c, dir, r, hex, b) { const d = dir.clone().normalize(), s = d.clone().cross(Math.abs(d.y) < 0.9 ? UP : V(1, 0, 0)).normalize(), u = d.clone().cross(s), p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 2 * PI, q = r * (1 + 0.1 * (i % 2)); p.push(c.clone().addScaledVector(s, Math.cos(a) * q).addScaledVector(u, Math.sin(a) * q)); } m.tube(p, () => r * 0.42, 6, { hex, b: b == null ? m.B(c) : b, root: 0, lod: 0.7, c }); },
      tris: () => I.length / 3,
      build() {
        const F = (a, n) => new THREE.Float32BufferAttribute(a, n);
        return { pos: F(P, 3), nor: F(N, 3), ht: F(T, 3), uv: F(UV, 2), hw: F(HW, 4), mk: F(HX.map(h => h < 0 ? 7 : 9), 1), index: new THREE.Uint16BufferAttribute(I, 1), K, SH, ID, HX, P };   // mk 7 = hair, 9 = plastic (cft-gfx pbr)
      },
    };
    return m;
  }

  // a volume standing on the hairline: f(az, v) -> point for v 0..1 from the hairline up
  const between = (a, b, n, k, lift) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); const d = Math.hypot(q.x / RX, q.y / CROWN, (q.z - 0.004) / RZ) || 1, w = Math.max(1, (k + (lift || 0) * Math.sin(t * PI)) / d); q.x *= w; q.y *= w; q.z = (q.z - 0.004) * w + 0.004; out.push(q); } return out; };   // over the skull from a to b, never through it
  // a fringe: short locks from the front of the crown over the forehead, swept to one side by `sweep`
  function bangs(m, n, q) {
    const R = m.R;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * 2 - 1, az = PI + x * (q.wide || 0.95) + (R() - 0.5) * 0.12, a = skull(az, 0.45 + 0.1 * R(), 1.1), b = skull(az, 0.92, 1.24 + 0.05 * R()), e = skull(az + (q.sweep || 0) * 0.4, 1.12, 1.27 + 0.05 * R()); e.y = Math.max(m.faceY + 0.004 + 0.012 * R(), e.y - (q.drop || 0));
      m.ribbon(spline([a, b, e], 5), { w: q.w || 0.02, k1: q.k == null ? 0.7 : q.k, loose: 0.12, root: 0.35, sh: 0.92 + 0.16 * R(), keep: i % 2 === 0 });
    }
  }
  // the ordinary hairdos' parts: short locks lying on the skull, combed away from one point (the whorl)
  function crop(m, n, q) {
    const R = m.R;
    for (let i = 0; i < n; i++) {
      const az = q.az ? (R() - 0.5) * 2 * q.az : i * 2.39996, low = hairline(az), e = low * (m.cover ? 0.74 + 0.1 * R() : 0.12 + 0.62 * Math.sqrt((i + 0.5) / n)), p = [];
      for (let j = 0; j <= 4; j++) p.push(skull(az, Math.min(low * 0.99, e + q.L * j / 4), q.k + 0.012 * Math.sin(j / 4 * PI)));
      m.ribbon(p, { w: 0.019, k1: 0.3, root: 0.2, loose: 0, sh: 0.92 + 0.2 * R(), keep: i % 2 === 0 });
    }
  }
  // combed back tight to one point C
  function back(m, C) {
    m.cap({ th: () => 1.08 }); m.edge({ len: 0.6 });
    if (m.cover) { crop(m, 40, { k: 1.09, L: 0.4 }); return; }
    for (let l = 0; l < 2; l++) for (let i = 0; i < 26; i++) { const az = (i + l * 0.5) / 26 * 2 * PI, s = skull(az, hairline(az) * (l ? 0.66 : 0.96), 1.05), e = C.clone().lerp(V(0, 0, 0.004), 0.12); if (s.distanceTo(e) < 0.03) continue; m.ribbon(between(s, e, 7, 1.1 + 0.02 * l, 0.015), { w: 0.02, k1: 0.15, loose: 0, root: 0.12, sh: 0.9 + 0.2 * m.R(), keep: i % 2 === 0 }); }
  }
  // hair that falls straight from the crown to y = bottom, open over the face from `open` radians on (measured from the back)
  function fall(m, bottom, open, n, flip) {
    const R = m.R, low = az => bottom - 0.012 * Math.cos(az * 2);
    // v 0..1: over the head to its widest line, then down
    const at = (az, v, o) => { const a = Math.atan2(Math.sin(az), Math.cos(az)); if (v < 0.4) { const p = skull(a, 1.45 * v / 0.4, m.cover && v < 0.3 ? 0.97 : 1.15 + (o || 0)); return p; } const t = (v - 0.4) / 0.6, w = 1.15 + (o || 0) + 0.1 * Math.sin(t * PI * 0.8), p = skull(a, 1.45, w); p.y = lerp(p.y, low(a), t); p.z += 0.02 * t * Math.max(0, Math.cos(a)) - (flip || 0) * t * t; if (flip) { p.x *= 1 - 0.1 * t * t; } return p; };
    m.shell((u, v) => at((u - 0.5) * 2 * open, 0.02 + v * 0.96), { nu: 24, nv: 12, open: true, c: V(0, 0, 0), rep: 1.4, vol: 0.35, vary: 0.8, k: (u, v) => v * 0.6, sh: (u, v) => 0.9 - 0.08 * v });
    m.shell((u, v) => at((u - 0.5) * 2 * open, 0.42 + v * 0.54, -0.09), { nu: 14, nv: 5, open: true, flipN: true, c: V(0, -0.05, 0), rep: 1, vol: 0, sh: () => 0.4 });   // the inside, dark
    for (let i = 0; i < n; i++) { const az = ((i + 0.5) / n - 0.5) * 2 * open, v0 = m.cover ? 0.34 : 0.03 + 0.16 * (i % 3), p = []; for (let j = 0; j <= 8; j++) { const v = lerp(v0, 0.97 + 0.03 * R() * (j === 8), j / 8); p.push(at(az + 0.03 * Math.sin(v * 7 + i), v, 0.02 + 0.012 * (i % 2))); } m.ribbon(p, { w: 0.021, c: V(0, p[5].y, 0), k0: v0, k1: 0.75, root: 0.08, loose: 0.25, vol: 0.5, sh: 0.9 + 0.2 * R(), keep: i % 3 === 0 }); }
  }
  const MAKE = [
    (m, R) => { // giant afro: one big cloud of tight curls, a little lumpy, with a comb lost in it
      const C = V(0, 0.078, 0.03), rad = (az, th) => 1 + 0.035 * Math.sin(az * 5 + th * 3) * Math.sin(th * 4) + 0.03 * Math.sin(az * 3 + 2) * Math.sin(th * 3 + 1);
      const lim = az => curve([[0, 2.3], [1.3, 2.1], [2.1, 1.85], [PI, 1.62]], Math.abs(Math.atan2(Math.sin(az), Math.cos(az))));
      const S = (az, th) => { const r = rad(az, th); return V(C.x + Math.sin(th) * Math.sin(az) * 0.182 * r, C.y + Math.cos(th) * 0.172 * r, C.z + Math.sin(th) * Math.cos(az) * 0.17 * r); };
      m.C = C;
      m.shell((u, v) => { const az = u * 2 * PI; if (v <= 0.86) return S(az, Math.max(0.02, v / 0.86 * lim(az))); return S(az, lim(az)).lerp(skull(az, hairline(az), 0.98), (v - 0.86) / 0.14); }, { nu: 26, nv: 14, c: C, col: C_CURL, rep: 4, vol: 0.5, vary: 0.9, k: () => 0.78, sh: (u, v) => 0.95 - 0.45 * smooth(0.8, 1, v) });
      const n = 420;
      m.fuzz(n, i => { const y = 1 - (i + 0.5) / n * 1.62, a = i * 2.39996, th = Math.min(Math.acos(clamp(y, -1, 1)), lim(a)); const p = S(a, th); return { p, d: p.clone().sub(C).normalize() }; }, { len: 0.05, w: 0.026, k: 0.8 });
      const h = V(0.115, 0.215, -0.01), d = V(0.62, 0.75, -0.05).normalize(), s = V(-0.3, 0.2, 1).normalize();   // the comb: a handle and its top edge, the teeth are in there somewhere
      for (let i = -2; i <= 2; i++) m.bar(h.clone().addScaledVector(s, i * 0.011).addScaledVector(d, -0.05), h.clone().addScaledVector(s, i * 0.011).addScaledVector(d, 0.025), 0.0026, 0xff5c8a, 0.5);
      m.tube([-0.029, -0.012, 0.012, 0.029].map(x => h.clone().addScaledVector(s, x).addScaledVector(d, 0.03 + (Math.abs(x) < 0.02 ? 0.008 : 0))), () => 0.008, 5, { hex: 0xff5c8a, b: 0.5, root: 0 });
    },
    (m, R) => { // sky-high mohawk: shaved sides, a tall brush from the forehead to the nape, tips leaning back
      m.cap({ th: () => 1.025, sh: 0.55 }); m.edge({ len: 0.4 });
      const at = s => { const a = -1.05 + s * 2.95, az = a < 0 ? PI : 0, p = skull(az, Math.abs(a), 1.0), d = V(0, Math.cos(a * 0.62) + 0.12, Math.sin(a * 0.72) * 1.05).normalize(); return { p, d, h: 0.1 + 0.2 * Math.pow(Math.sin(PI * Math.pow(clamp(s, 0, 1) * 0.94 + 0.03, 0.85)), 0.8) }; };
      for (const sx of [-1, 1]) for (let l = 0; l < 2; l++) for (let i = 0; i < 15; i++) { const s = (i + 0.5 * l + 0.4 * R()) / 15.5, q = at(s), az = Math.atan2(sx, -Math.cos(PI * s) * 1.7), lo = skull(az, Math.min(hairline(az) * (l ? 0.62 : 0.9), 1.6), 1.03), top = q.p.clone().addScaledVector(q.d, q.h * (0.16 + 0.16 * R())); top.x = sx * 0.024; m.ribbon(between(lo, top, 6, 1.045 + 0.012 * l, 0.006), { w: 0.018, k0: 0, k1: 0.22, root: 0.25, loose: 0, sh: 0.86 + 0.2 * R(), keep: i % 3 === 0 }); }
      const pt = (s, v, x, L) => { const q = at(s); return V(x, q.p.y + q.d.y * q.h * v * L, q.p.z + q.d.z * q.h * v * L + 0.05 * v * v * L); };
      for (const sx of [-1, 1]) {
        m.shell((u, v) => pt(u, v * 0.8, sx * 0.034 * Math.pow(1 - v, 0.6), 1), { nu: 16, nv: 5, open: true, c: V(-sx * 0.5, 0.15, 0.03), rep: 0.8, vol: 0.2, vary: 0.8, k: (u, v) => v * 0.75, sh: (u, v) => 0.55 + 0.4 * v });
        for (let l = 0; l < 3; l++) for (let i = 0; i < 17; i++) {
          const s = (i + 0.5 * (l % 2) + 0.4 * (R() - 0.5)) / 16.5, L = (1.14 - 0.13 * l) * (0.9 + 0.24 * R()), x0 = sx * (0.03 + 0.007 * l), fl = sx * (0.012 + 0.034 * R()), p = [];
          for (let j = 0; j <= 6; j++) { const v = j / 6; p.push(pt(s + 0.02 * v * (R() - 0.5), v, x0 * (1 - 0.7 * v) + fl * v * v, L)); }
          m.ribbon(p, { w: 0.026, c: V(-sx * 0.35, 0.12, 0.03), cup: 0.2, loose: 0.35, k0: 0, k1: 1, root: 0.55, sh: 0.9 + 0.2 * R() });
        }
      }
    },
    (m, R) => { // final-boss spikes: big swept clumps of hair, the kind that needs a power level
      m.cap({ th: () => 1.14 }); m.edge();
      const clump = (pts, w, k1, flat) => {   // one great lock: a soft core, then ribbons over it whose ends split past its point
        const n = pts.length - 1, id = R(), r = t => w * Math.pow(1 - t, 0.6) * (0.72 + 0.4 * Math.sin(Math.min(1, t * 2.6) * PI * 0.5)) + 0.001;
        m.tube(pts, t => r(t) * (t > 0.9 ? 0.4 : 0.9), 6, { flat: flat || 0.42, id, k1, root: 0.55, rep: 1, vol: 0.3, lod: 0.6, sh: 0.8 });
        for (let j = 0; j < 5; j++) {
          const x = (j % 5 - 2) / 2, p = [], ext = 1.04 + 0.1 * R();
          for (let i = 0; i <= 6; i++) { const t = i / 6, a = Math.min(n - 1, Math.floor(t * n)), f = t * n - a, q = pts[a].clone().lerp(pts[a + 1], f), tn = pts[a + 1].clone().sub(pts[a]).normalize(), out = q.clone().sub(m.C); out.addScaledVector(tn, -out.dot(tn)).normalize(); const s = tn.clone().cross(out); q.addScaledVector(s, x * r(t) * 0.8).addScaledVector(out, (0.44 - 0.2 * Math.abs(x)) * r(t) + 0.003 + 0.002 * (j % 2)); if (i === 6) q.addScaledVector(tn, (ext - 1) * 0.3); p.push(q); }
          m.ribbon(p, { w: w * 0.5, id: (id + (j % 3) * 0.031) % 1, col: j % 2, prof: t => 1 - 0.68 * t, cup: 0.45, loose: 0.3, k1, root: 0.5, sh: 0.92 + 0.22 * R() });
        }
      };
      for (const [az, el, len, w, up] of [[0.3, 0.1, 0.2, 0.062, 0.9], [2.35, 0.55, 0.19, 0.056, 0.9], [-2.2, 0.6, 0.17, 0.055, 0.7], [1.25, 0.62, 0.2, 0.06, 0.62], [-1.2, 0.66, 0.2, 0.058, 0.55], [0.35, 0.72, 0.21, 0.062, 0.45], [-0.45, 0.78, 0.19, 0.056, 0.4],
        [1.75, 1.08, 0.15, 0.045, 0.3], [-1.75, 1.1, 0.15, 0.045, 0.26], [0.95, 1.2, 0.18, 0.052, 0.16], [-0.95, 1.22, 0.17, 0.052, 0.14], [0.05, 1.25, 0.18, 0.054, 0.1], [0.55, 1.68, 0.12, 0.042, -0.1], [-0.5, 1.7, 0.12, 0.042, -0.12]]) {
        const p = skull(az, el, 0.95), sw = 0.5 + 0.4 * R(); clump(path(p, V(p.x * 8.5 + 0.12, up + 0.08, p.z * 6.5 + 0.1), len * (0.92 + 0.2 * R()), -0.5 * sw, V(0.1, 0, 0.35 * sw), 7), w, 0.95);
      }
      for (const [x, d, w] of [[-0.72, -0.2, 0.026], [-0.2, 0.32, 0.034], [0.34, 0.3, 0.028], [0.72, 0.26, 0.024]]) { const az = PI + x, a = skull(az, 0.5, 1.08), c = skull(az, 0.84, 1.36), e = skull(az + d, 1.15, 1.42); e.y = Math.max(0.042, e.y); clump(spline([a, c, e], 6), w, 0.9, 0.4); }
    },
    (m, R) => { // soft-serve swirl: a fat rope of hair wound up to a point. With a cherry.
      m.cap({ th: () => 1.12 }); m.edge();
      const TURN = 5.1, ax = t => 0.004 + 0.045 * t * t, rr = t => (0.041 * Math.pow(1 - t, 0.6) + 0.004) * (0.3 + 0.7 * smooth(0, 0.07, t)), F = t => {   // t 0..1 along the rope
        const a = t * 2 * PI * TURN + 2.6, on = 1 - smooth(0.06, 0.42, t), r = lerp(0, 1.02, Math.pow(1 - t, 0.72)), h = skull(a, hairline(a) * 0.8, 1).y + 0.004, y = lerp(0.052 + 0.3 * Math.pow(t, 1.12), h + 0.27 * t, on), s = lerp(1, Math.sin(Math.min(1.5, hairline(a) * 0.8)), on);
        return V(Math.sin(a) * RX * 1.06 * r * s, y, Math.cos(a) * RZ * 1.04 * r * s + ax(t));
      }, pts = [];
      for (let i = 0; i <= 96; i++) pts.push(F(i / 96));
      m.shell((u, v) => { const a = u * 2 * PI, r = 0.07 * (1 - v); return V(Math.sin(a) * r, 0.05 + 0.26 * v, Math.cos(a) * r + 0.02); }, { nu: 8, nv: 3, sh: () => 0.45 });
      m.tube(pts, rr, 9, { k0: 0.2, k1: 1, rep: 9, vol: 0.12, root: 0.1, lod: 0.5, id: 0.5, c: V(0, 0.1, 0.016), sh: 0.9 });
      for (let i = 0; i < 58; i++) {   // locks lying in the coil, their ends coming loose
        const t0 = Math.pow(i / 58, 1.15) * 0.86, dt = 0.055 + 0.05 * R(), off = -0.9 + 1.9 * R(), p = [], nn = [];
        for (let j = 0; j <= 6; j++) { const t = Math.min(0.995, t0 + dt * j / 6 * (1 + t0)), c = F(t), mid = V(0, c.y, ax(t)), o = c.clone().sub(mid); o.y = 0; o.normalize(); const d = o.multiplyScalar(Math.cos(off)).add(V(0, Math.sin(off), 0)); nn.push(d); p.push(c.addScaledVector(d, rr(t) + 0.0015 + (j === 6 ? 0.004 : 0))); }
        m.ribbon(p, { w: 0.019 * (1 - 0.6 * t0), nn, vol: 0, cup: 0.35, k0: 0.2 + 0.8 * t0, k1: Math.min(1, t0 + 0.32), id: 0.3 + 0.4 * R(), root: 0.12, loose: 0.1, sh: 0.92 + 0.22 * R() });
      }
      for (let i = 0; i < 26; i++) { const az = (i + 0.5) / 26 * 2 * PI, h = hairline(az); m.ribbon(between(skull(az, h * 0.985, 1.03), skull(az + 0.55, h * 0.72, 1.36), 5, 1.06, 0.05), { w: 0.02, k1: 0.12, loose: 0, root: 0.1, sh: 0.92 + 0.18 * R(), keep: i % 2 === 0 }); }   // swept off the hairline into the first turn
      const c = F(1).add(V(0, 0.017, 0)), b = m.B(c); m.ball(c, 0.021, 0.02, 0.021, 0xd81e2c, b, 10, 8); m.tube(spline([c.clone().add(V(0, 0.016, 0)), c.clone().add(V(0.006, 0.04, 0)), c.clone().add(V(0.022, 0.058, 0.004))], 4), () => 0.0018, 4, { hex: 0x5a7a2c, b, root: 0 });
    },
    (m, R) => { // antenna braids: two thick braids that never heard of gravity
      m.cap({ th: (az, e) => 1.1 });
      m.edge();
      for (const sx of [-1, 1]) {
        const p = V(sx * 0.074, 0.073, 0.02);
        for (let i = 0; i < 15; i++) { const t = i / 14, a = skull(t < 0.55 ? PI : 0, t < 0.55 ? 0.98 * (1 - t / 0.55) : (t - 0.55) / 0.45 * 1.6, 1.08); a.x = sx * 0.002; const low = i % 3 === 2 ? skull(sx > 0 ? 1.1 + t : -1.1 - t, 1.4, 1.06) : a; m.ribbon(between(low, p.clone().multiplyScalar(1.02), 6, 1.12, 0.05), { w: 0.02, k1: 0.15, loose: 0, root: 0.1, sh: 0.9 + 0.2 * R() }); }
        const q = [p, V(sx * 0.115, 0.115, 0.022), V(sx * 0.165, 0.2, 0.03), V(sx * 0.17, 0.3, 0.035), V(sx * 0.215, 0.375, 0.03)];
        m.scrunchie(V(sx * 0.093, 0.094, 0.021), V(sx, 1, 0), 0.023, 0xffc21f);
        m.braid(q, 0.0245, 4.6, { k0: 0.05, k1: 0.95, c: V(sx * 0.12, 0.2, 0.4), loose: 0.3 });
        const e = q[4], d = V(sx * 0.6, 1, -0.05); m.scrunchie(e.clone().add(V(sx * -0.004, -0.008, 0)), d, 0.0135, 0xffc21f);
        for (let k = 0; k < 8; k++) m.ribbon(path(e, V(sx * 0.6 + Math.sin(k * 0.8) * 0.75, 1, Math.cos(k * 0.8) * 0.75), 0.085 + 0.02 * R(), 0.5, null, 4), { w: 0.014, c: e, k0: 0.9, k1: 1, loose: 0.4, root: 0.3 });
      }
      bangs(m, 9, { sweep: 0.3, k: 0.35 });
    },
    (m, R) => { // troll doll: a candle flame of soft hair, straight up
      const f = (az, v, k) => { const h0 = skull(az, hairline(az), 1.0), a = az + 0.55 * v * v, r = curve([[0, 1.02], [0.14, 1.17], [0.36, 1.34], [0.58, 1.16], [0.8, 0.74], [1, 0.3]], v) * k; return V(Math.sin(a) * RX * r * lerp(Math.sin(hairline(az)), 1, smooth(0, 0.2, v)), lerp(h0.y, 0.39, Math.pow(v, 0.94)), Math.cos(a) * RZ * r * lerp(Math.sin(hairline(az)), 1, smooth(0, 0.2, v)) * (1 - 0.12 * v) + 0.004 + 0.03 * v * v); };
      m.C = V(0, 0.14, 0.015);
      m.shell((u, v) => f(u * 2 * PI, v * 0.86, 0.92), { nu: 20, nv: 10, rep: 1, vary: 0.9, k: (u, v) => v * 0.8, sh: (u, v) => 0.6 + 0.3 * v });
      m.edge({ len: 1.2 });
      for (let l = 0; l < 3; l++) for (let i = 0; i < 20; i++) {
        const az = (i + l * 0.33 + 0.4 * (R() - 0.5)) / 20 * 2 * PI, v0 = l * 0.13 + 0.02, L = 0.6 + 0.17 * l + 0.3 * R(), k = 0.98 + 0.045 * R() + 0.035 * l, p = [], fl = 0.05 + 0.16 * R();
        for (let j = 0; j <= 8; j++) { const t = j / 8, v = lerp(v0, L, t), q = f(az, Math.min(1, v), k + fl * t * t); if (v > 1) q.y += (v - 1) * 0.4; p.push(q); }
        m.ribbon(p, { w: 0.03, prof: t => t < 0.3 ? 0.7 + t : 1 - 0.75 * (t - 0.3), k0: v0, k1: 0.3 + 0.75 * L, cup: 0.4, loose: 0.3, root: l ? 0.3 : 0.45, sh: 0.92 + 0.2 * R() });
      }
      for (let i = 0; i < 9; i++) m.ribbon(path(f(i * 0.7, 0.86, 0.7), V(Math.sin(i * 0.7) * 0.12, 1, Math.cos(i * 0.7) * 0.12), 0.1 + 0.05 * R(), 0, V(-0.2, 0, 0.2), 4), { w: 0.018, k0: 0.9, k1: 1, loose: 0.5, root: 0.1, prof: t => 1 - 0.6 * t });
    },
    (m, R) => { // pineapple dreads: ropes round the shoulders and a palm tree on top
      m.cap({ th: () => 1.07 }); m.edge({ len: 0.6 });
      const rope = (pts, id) => { const r = 0.0112 + 0.003 * R(), ph = R() * 6, tip = 0.35 + 0.65 * R(); m.tube(pts, t => r * (t > 0.99 ? 0.5 : 1 + 0.14 * Math.sin(t * 31 + ph) - 0.12 * t), 5, { k1: tip, rep: 2, spin: 3, id, root: 0.4, vol: 0.2, loose: 0.35 }); if (R() < 0.4) { const j = Math.round(pts.length * (0.55 + 0.3 * R())); m.tube([pts[j - 1].clone().lerp(pts[j], 0.4), pts[j]], () => r * 1.35, 6, { hex: R() < 0.5 ? 0xe0ad3e : 0xd9d4cc, b: m.B(pts[j]), root: 0 }); } };
      for (let i = 0; i < 34; i++) {
        const az = (R() - 0.5) * 0.3 + (i / 34 * 2 - 1) * 2.35, el = lerp(0.98, 1.0, R()) * lerp(1.26, 1.5, i % 3 / 2), p = skull(az, Math.min(el, hairline(az) * 0.96), 0.98), o = V(p.x, 0, p.z - 0.004).normalize(), L = 0.2 + 0.09 * R(), sp = 0.034 + 0.03 * R() + 0.012 * (i % 3);
        rope(spline([p, p.clone().addScaledVector(o, sp).add(V(0, -0.004, 0)), p.clone().addScaledVector(o, sp + 0.026).add(V(0, -L * 0.45, 0.012)), p.clone().addScaledVector(o, sp + 0.05 + 0.03 * R()).add(V((R() - 0.5) * 0.05, -L, 0.024 + 0.02 * R()))], 7), R());
      }
      if (m.cover) return;
      const b = V(0, 0.135, 0.022);
      for (let i = 0; i < 18; i++) { const az = i / 18 * 2 * PI; m.tube(between(skull(az, Math.min(1.25, hairline(az) * 0.95), 1.05), V(Math.sin(az) * 0.012, 0.118, 0.02 + Math.cos(az) * 0.012), 5, 1.1, 0.02), t => 0.0135 * (1 - 0.35 * t), 5, { k1: 0.1, rep: 1.5, spin: 2, root: 0.1, vol: 0.3 }); }
      m.scrunchie(b, UP, 0.03, 0x22b8a6);
      for (let i = 0; i < 20; i++) { const a = i * 2.39996, s = Math.sqrt((i + 0.5) / 20), h = 0.17 - 0.06 * s + 0.03 * R(), q = V(Math.sin(a), 0, Math.cos(a)), out = 0.05 + 0.12 * s; rope(spline([b, b.clone().addScaledVector(q, 0.02 * s).add(V(0, h * 0.6, 0)), b.clone().addScaledVector(q, out * 0.55).add(V(0, h, 0)), b.clone().addScaledVector(q, out).add(V(0, h - 0.03 - 0.06 * s, 0)), b.clone().addScaledVector(q, out + 0.03).add(V(0, h - 0.12 - 0.05 * s, 0))], 7), R()); }
    },
    (m, R) => { // corkscrew perm: a triangle of curls, wider at the ears than anything has a right to be
      const C = V(0, 0.035, 0.02); m.C = C; m.edge();
      const lim = az => curve([[0, 1], [1.7, 1], [2.25, 0.5], [2.6, 0.3], [PI, 0.27]], Math.abs(Math.atan2(Math.sin(az), Math.cos(az))));   // how far down it falls, by angle: short over the face
      const S = (az, v, o) => { const w = curve([[0, 0.02], [0.12, 0.62], [0.3, 1.12], [0.6, 1.66], [0.88, 1.95], [1, 1.82]], v) * (1 + (o || 0) + 0.05 * Math.sin(az * 6 + v * 9) + 0.04 * Math.sin(v * 21 + az * 2)), f = 1 - 0.12 * Math.max(0, -Math.cos(az)); return V(Math.sin(az) * RX * w, lerp(0.158, -0.115, Math.pow(v, 1.12)) * (1 + 0.3 * (o || 0)), Math.cos(az) * RZ * w * 0.86 * f + 0.012); };
      m.shell((u, v) => { const az = u * 2 * PI, l = lim(az); return v < 0.88 ? S(az, v / 0.88 * l) : S(az, l).lerp(skull(az, hairline(az), 1), (v - 0.88) / 0.12); }, { nu: 26, nv: 13, c: C, col: C_CURL, rep: 3, vol: 0.35, vary: 0.8, k: (u, v) => 0.2 + 0.6 * v, sh: (u, v) => 0.85 - 0.4 * smooth(0.85, 1, v) });
      for (let i = 0; i < 118; i++) {   // the curls: wavy locks wound round the shape, each on its own little swing
        const az = i * 2.39996, l = lim(az), v0 = l * 0.72 * Math.sqrt(R()), L = Math.min(l * 1.06 + 0.02, v0 + 0.42 + 0.25 * R()), ph = R() * 6, amp = 0.05 + 0.05 * R(), p = [];
        for (let j = 0; j <= 8; j++) { const t = j / 8, v = lerp(v0, L, t), a = t * 12 + ph; p.push(S(az + amp * Math.sin(a) / (0.5 + v), Math.min(1.08, v), 0.05 + 0.02 * Math.cos(a) + 0.03 * R() * (j === 8))); }
        m.ribbon(p, { w: 0.022, col: C_WAVE, id: 0.3 + 0.4 * R(), k0: v0 * 0.7, k1: Math.min(1, 0.3 + 0.7 * L), cup: 0.5, vol: 0.6, root: 0.25, loose: 0.4, sh: 0.92 + 0.22 * R() });
      }
      m.fuzz(90, i => { const az = i * 2.39996, v = lim(az) * (0.08 + 0.9 * ((i * 0.618) % 1)), p = S(az, v, 0.03); return { p, d: p.clone().sub(C).normalize() }; }, { len: 0.036, w: 0.018, k: 0.7 });
    },
    (m, R) => { // wind tunnel: the head stands still, the hair is doing 200
      m.cap({ th: (az, e) => 1.12 }); m.edge({ turn: 1.2 });
      const D = V(0.86, 0.2, 0.52).normalize(), sd = V(0, 1, 0).cross(D).normalize(), up = D.clone().cross(sd), C0 = V(0.01, 0.045, 0.014); m.C = V(-0.03, 0.03, 0);
      m.shell((u, v) => { const a = u * 2 * PI, r = curve([[0, 0.86], [0.2, 1.08], [0.55, 0.72], [1, 0.12]], v), w = 0.028 * v * Math.sin(v * 7); return C0.clone().addScaledVector(D, v * 0.36 - 0.01).addScaledVector(sd, Math.cos(a) * 0.088 * r).addScaledVector(up, Math.sin(a) * 0.082 * r + w + 0.012); }, { nu: 14, nv: 9, c: V(0.1, 0.06, 0.06), vary: 0.9, k: (u, v) => v * 0.85, sh: (u, v) => 0.62 + 0.25 * v });
      for (let i = 0; i < 104; i++) {
        const az = PI + (R() - 0.5) * 5.4, el = hairline(az) * (0.12 + 0.86 * Math.sqrt(R())), p = skull(az, el, 1.07), L = 0.27 + 0.2 * R(), ph = p.y * 26, y = p.clone().sub(C0), a = y.dot(sd), b = y.dot(up), al = y.dot(D), pts = [p], id = R();
        const sh = 1.13 + 0.12 * R();
        for (let j = 1; j <= 8; j++) { const t = j / 8, s = al + (L + 0.06 - al) * t, thin = curve([[0, 1.08], [0.35, 1], [1, 0.42]], clamp(s / 0.4, 0, 1)), q = C0.clone().addScaledVector(D, s).addScaledVector(sd, a * thin).addScaledVector(up, b * thin + 0.028 * clamp(s / 0.36, 0, 1.2) * Math.sin(clamp(s / 0.36, 0, 1.3) * 7 + ph * 0.12) + 0.012 * t);
          const d = Math.hypot(q.x / RX, q.y / CROWN, (q.z - 0.004) / RZ); if (d < sh) { q.x *= sh / d; q.y *= sh / d; q.z = (q.z - 0.004) * sh / d + 0.004; } pts.push(q); }
        m.ribbon(pts, { w: 0.021 + 0.007 * R(), c: C0.clone().addScaledVector(D, 0.12), id, k0: 0, k1: 1, loose: 0.45, root: 0.4, cup: 0.3, sh: 0.9 + 0.22 * R(), roll: (R() - 0.5) * 0.4 });
      }
    },
    (m, R) => { // mad professor: bald on top, two thunderclouds at the sides, one brave comb-over
      m.shell((u, v) => { const az = (u - 0.5) * 2 * 2.12, low = hairline(az), hi = 1.12; return skull(az, lerp(hi, low, v), v < 0.05 || v > 0.95 ? 0.99 : 1.1); }, { nu: 18, nv: 4, open: true, sh: () => 0.7, vary: 0.8 });
      for (const sx of [-1, 1]) {
        const C = V(sx * 0.128, 0.022, 0.026), S = (e, o) => { const a = Math.atan2(e.x, e.z), r = 1 + 0.09 * Math.sin(a * 3 + e.y * 5 + sx) + 0.06 * Math.sin(e.y * 9 + a * 2) + (o || 0); return V(C.x + e.x * 0.062 * r, C.y + e.y * 0.085 * r, C.z + e.z * 0.078 * r); };
        m.shell((u, v) => { const th = v * PI, a = u * 2 * PI; return S(V(Math.sin(th) * Math.sin(a), Math.cos(th), Math.sin(th) * Math.cos(a))); }, { nu: 14, nv: 9, c: C, col: C_CURL, rep: 2, vary: 0.8, k: (u, v) => 0.55, sh: (u, v) => 0.98 - 0.25 * v });
        m.fuzz(150, i => { const y = 1 - (i + 0.5) / 150 * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.sin(a) * q, y, Math.cos(a) * q); return { p: S(d), d }; }, { len: 0.046, w: 0.023, k: 0.62 });
        for (let i = 0; i < 26; i++) {   // the static
          const y = 1 - (i + 0.5) / 26 * 1.7, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(sx * (0.25 + Math.abs(Math.sin(a) * q)), y + 0.15, Math.cos(a) * q).normalize();
          m.ribbon(path(S(d), d, 0.05 + 0.05 * R(), 0.5 * (R() - 0.2), V((R() - 0.5) * 1.8, 0.5 * R(), (R() - 0.5) * 1.8), 5), { w: 0.028, c: C, col: C_WISP, flat: true, k0: 0.6, k1: 1, loose: 0.6, root: 0, vol: 0.8, sh: 1.1 });
        }
      }
      for (let i = 0; i < 12; i++) { const az = (i / 11 - 0.5) * 1.8, p = skull(az, 1.5, 1.06); m.ribbon(path(p, V(p.x * 4, 0.1, 1), 0.09 + 0.04 * R(), 0.5, null, 4), { w: 0.022, col: C_WAVE, k1: 0.8 }); }
      if (!m.cover) for (let i = 0; i < 6; i++) { const z = -0.05 + i * 0.017, a = V(-0.076, 0.052, z), b = V(0.07, 0.066, z + 0.012); m.ribbon(between(a, b, 7, 1.05, 0.03 + 0.05 * (i === 2)), { w: 0.0075, col: i % 2 ? C_WISP : 1, k1: 0.3, loose: 0.3, root: 0.1, keep: true }); }
    },
    (m, R) => { // pompom buns: three fluffy planets
      m.cap({ th: () => 1.09 }); m.edge();
      for (const [x, y, z, r, az0, hex] of [[-0.122, 0.135, 0.008, 0.066, -1, 0xff6fa8], [0.122, 0.135, 0.008, 0.066, 1, 0xff6fa8], [0, 0.215, 0.036, 0.08, 0, 0xff6fa8]]) {
        const C = V(x, y, z), root = C.clone().multiplyScalar(0.55).add(V(0, 0.02, 0)), d = C.clone().sub(root).normalize();
        m.shell((u, v) => { const th = v * PI, a = u * 2 * PI; return V(x + Math.sin(th) * Math.sin(a) * r * 0.9, y + Math.cos(th) * r * 0.9, z + Math.sin(th) * Math.cos(a) * r * 0.9); }, { nu: 12, nv: 8, c: C, k: () => 0.7, sh: () => 0.8, vary: 0.8 });
        m.scrunchie(C.clone().addScaledVector(d, -r * 0.93), d, r * 0.4, hex);
        const n = x ? 120 : 150;   // fur: short tufts fanned out all over, every one leaning a little the same way
        for (let i = 0; i < n; i++) { const h = 1 - (i + 0.5) / n * 2, a = i * 2.39996, q = Math.sqrt(1 - h * h), e = V(Math.sin(a) * q, h, Math.cos(a) * q), sw = V(-e.z + 0.5 * (R() - 0.5), 0.5 * (R() - 0.5), e.x + 0.5 * (R() - 0.5)); m.ribbon(path(C.clone().addScaledVector(e, r * 0.84), e.clone().addScaledVector(sw, 0.75), r * (0.42 + 0.16 * R()), 0.15, null, 2), { w: r * 0.24, c: C, col: i % 2, v0: 0.4, k0: 0.6, k1: 1, loose: 0.12, root: 0.28, vol: 0.9, cup: 0, flat: true, prof: t => 1 - 0.3 * t, sh: 0.9 + 0.22 * R(), nn: [e, e, e], lit: e }); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + 0.2, az = az0 ? az0 * 1.57 + Math.sin(a) * 1.35 : a, el = az0 ? 0.8 - Math.cos(a) * 0.66 : 0.95, s = skull(az, Math.min(el, hairline(az) * 0.96), 1.06), e = C.clone().addScaledVector(d, -r * 0.9); if (s.distanceTo(e) < 0.03) continue; m.ribbon(between(s, e, 5, 1.12), { w: 0.019, k1: 0.2, loose: 0, root: 0.1, sh: 0.9 + 0.2 * R() }); }
      }
      bangs(m, 10, { sweep: -0.2, k: 0.4 });
    },
    (m, R) => { // peacock crown: a tail of nine great feathers of hair, eyes and all
      m.cap({ th: () => 1.1 }); m.edge(); m.C = V(0, 0.0, 0.16);
      for (let i = 0; i < 18; i++) { const az = PI + (i - 8.5) / 8.5 * 1.9; m.ribbon(between(skull(az, hairline(az) * 0.97, 1.05), V(skull(az, 0.4).x * 1.1, 0.108, 0.03), 5, 1.12, 0.03), { w: 0.02, k1: 0.2, loose: 0, root: 0.1, c: V(0, 0, 0) }); }
      for (let l = 0; l < 2; l++) for (let i = 0; i < (l ? 8 : 9); i++) {
        const n = l ? 7 : 8, a = (i / n - 0.5) * 2 * (l ? 1.45 : 1.62), L = (l ? 0.245 : 0.31) - 0.035 * Math.abs(a) / 1.6, zb = l ? 0.014 : 0.03, d = V(Math.sin(a), Math.cos(a), 0), s = V(Math.cos(a), -Math.sin(a), 0), p0 = V(Math.sin(a) * RX * 0.75, Math.cos(a) * CROWN * 0.72, zb), W = l ? 0.036 : 0.044;
        const at = (t, x, o) => p0.clone().addScaledVector(d, L * t).addScaledVector(s, x).add(V(0, 0, 0.06 * t * t + o + 7 * x * x));
        const wd = t => W * curve([[0, 0.4], [0.3, 0.62], [0.74, 1.05], [0.9, 0.86], [1, 0.3]], t), id = R();
        for (const f of [-1, 1]) m.ribbon([0, 1, 2, 3, 4, 5, 6, 7].map(j => at(j / 7 * 0.97, 0, f * 0.003)), { w: 1, prof: wd, nn: Array(8).fill(V(0, 0.25, f)), vol: 0, cup: f * -0.15, col: C_FULL, k0: 0.12, k1: 0.9, root: 0.4, id, keep: true, loose: 0.22, sh: f > 0 ? 0.95 : 0.88 });
        for (let j = 0; j < 7; j++) { const x = (j / 6 - 0.5) * 2, p = []; for (let q = 0; q <= 5; q++) { const t = lerp(0.12, 0.8 + 0.27 * (1 - x * x * 0.7) + 0.04 * R(), q / 5); p.push(at(t, x * wd(Math.min(1, t)) * 0.92, -0.007 - 0.003 * (j % 2))); } m.ribbon(p, { w: W * 0.42, nn: Array(6).fill(V(x * 0.5 * Math.cos(a), 0.2, -1)), vol: 0, flat: true, cup: 0, k0: 0.05, k1: 0.95, id: (id + (j % 3) * 0.03) % 1, loose: 0.24, root: 0.45, sh: 1 + 0.2 * R() }); }
        const c = at(0.76, 0, -0.013), b = m.B(c);   // the feather's eye: a flat coil of hair, darker in the middle
        for (const [r, k, z, sh] of [[0.6, 1, 0, 1.18], [0.36, 0.05, -0.005, 0.6], [0.15, 1, -0.009, 1.35]]) m.shell((u, v) => c.clone().addScaledVector(s, Math.sin(u * 2 * PI) * W * r * v).addScaledVector(d, Math.cos(u * 2 * PI) * W * r * 1.2 * v).add(V(0, 0, z - 0.006 * (1 - v * v))), { nu: 12, nv: 2, c: c.clone().add(V(0, 0, 0.2)), along: 'u', rep: 1, k: () => k, sh: () => sh, b, id });
      }
    },
    (m, R) => { // tidal wave: a pompadour with its own surf report. It rises from the nape, hangs over the forehead and curls in
      m.cap({ th: () => 1.1 }); m.edge({ len: 0.7 }); m.C = V(0, 0.12, -0.07);
      const N = 44, prof = spline([V(0, 0.02, 0.112), V(0, 0.078, 0.098), V(0, 0.128, 0.06), V(0, 0.176, 0.002), V(0, 0.236, -0.055), V(0, 0.283, -0.135), V(0, 0.28, -0.225), V(0, 0.225, -0.292), V(0, 0.15, -0.298), V(0, 0.1, -0.252), V(0, 0.112, -0.202), V(0, 0.155, -0.192), V(0, 0.182, -0.222)], N);
      const wide = t => curve([[0, 0.066], [0.3, 0.092], [0.6, 0.106], [0.8, 0.1], [1, 0.06]], t), mid = V(0, 0.17, -0.19);
      // x -1..1 across, t along the wave, o out from it; one side breaks a little before the other
      const at = (x, t, o) => { t = clamp(t * (1 + 0.05 * x), 0, 1); const i = t * N, a = Math.min(N - 1, i | 0), p = prof[a].clone().lerp(prof[a + 1], i - a), n = prof[a + 1].clone().sub(prof[a]).normalize(), out = V(0, -n.z, n.y); p.addScaledVector(out, o); const e = Math.pow(Math.abs(x), 3) * 0.3 * smooth(0.12, 0.5, t); p.lerp(mid, e); p.x = x * wide(t); return p; };
      const nrm = (x, t) => at(0, t, 1).sub(at(0, t, 0)).add(V(x * 0.7, 0, 0));
      m.shell((u, v) => at((u - 0.5) * 2, v * 0.97, -0.004), { nu: 12, nv: 24, open: true, vol: 0, rep: 1.4, vary: 0.9, k: (u, v) => Math.pow(v, 1.5) * 0.9, sh: (u, v) => 0.72 + 0.2 * v });
      m.shell((u, v) => { const x = (u - 0.5) * 2; return V(x * lerp(0.07, 0.09, v), lerp(0.062, 0.235, Math.pow(v, 0.8)), lerp(-0.09, -0.125, v * v)); }, { nu: 6, nv: 4, open: true, c: V(0, 0.15, 0.1), sh: () => 0.5, k: () => 0.1 });   // the wall behind the barrel
      for (const sx of [-1, 1]) {
        m.shell((u, v) => { const e = at(sx, 0.04 + 0.6 * u, -0.002), c = V(sx * 0.078, lerp(0.0, 0.066, smooth(0, 0.6, u)), lerp(0.075, -0.09, u)); return e.lerp(c, v).add(V(sx * 0.014 * Math.sin(v * PI), 0, 0)); }, { nu: 8, nv: 4, open: true, c: V(0, 0.1, 0), sh: () => 0.74, k: () => 0.1 });
        for (let i = 0; i < 15; i++) { const u = i / 14, c = skull(sx * lerp(0.7, 2.55, u), lerp(1.6, 1.2, u), 1.08), t1 = 0.2 + 0.46 * u, p = [c, c.clone().lerp(at(sx * 0.98, t1 * 0.8, 0.006), 0.5).add(V(sx * 0.016, 0, 0))]; if (u > 0.6) c.y = Math.max(c.y, 0.05); for (let j = 0; j <= 3; j++) p.push(at(sx * (0.98 - 0.05 * j), t1 + (0.14 + 0.06 * u) * j, 0.006)); m.ribbon(spline(p, 9), { w: 0.021, k0: 0, k1: 0.95, loose: 0.12, root: 0.35, c: V(-sx * 0.1, 0.12, -0.05), sh: 0.92 + 0.18 * R() }); }
      }
      for (let i = 0; i < 80; i++) { const x = ((i * 0.61803) % 1 * 2 - 1) * 0.96, t0 = 0.55 * R() * R(), t1 = i % 4 ? 0.99 : Math.min(0.99, t0 + 0.4 + 0.4 * R()), p = [], nn = [], o = 0.002 + 0.008 * R(), dr = (R() - 0.5) * 0.12; for (let j = 0; j <= 9; j++) { const t = lerp(t0, t1, j / 9), xx = clamp(x + dr * Math.sin(t * 5 + i), -1, 1); p.push(at(xx, t, o + (j === 9 ? 0.005 : 0))); nn.push(nrm(x, t)); } m.ribbon(p, { w: 0.022, nn, vol: 0, k0: Math.pow(t0, 1.5), k1: Math.pow(t1, 1.3), root: 0.2, loose: 0.16, sh: 0.92 + 0.18 * R() }); }
      for (let i = 0; i < 12; i++) { const x = (i / 11 - 0.5) * 1.9, t = 0.45 + 0.4 * R(), p = []; for (let j = 0; j <= 4; j++) p.push(at(x + 0.06 * Math.sin(i + j), t + 0.045 * j, 0.006 + 0.005 * j * j * (0.4 + 0.6 * R()) * 0.5)); m.ribbon(p, { w: 0.016, col: C_WISP, k0: Math.pow(t, 1.3), k1: 1, loose: 0.6, root: 0, flat: true, sh: 1.08 }); }   // spray
      const c = V(0.015, 0.303, -0.165), b = m.B(c), Y = 0xffcf2e;   // the surfer
      m.ball(c, 0.021, 0.005, 0.064, 0xff5a4e, b, 10, 4); m.ball(c.clone().add(V(0, 0.022, 0.006)), 0.019, 0.017, 0.025, Y, b, 10, 7); m.ball(c.clone().add(V(0, 0.047, -0.01)), 0.0155, 0.015, 0.0155, Y, b, 10, 7); m.ball(c.clone().add(V(0, 0.044, -0.027)), 0.0085, 0.0032, 0.0085, 0xff8a1f, b, 6, 4);
      for (const sx of [-1, 1]) { m.ball(c.clone().add(V(sx * 0.008, 0.051, -0.0225)), 0.0026, 0.0034, 0.0022, 0x15151a, b, 5, 4); m.ball(c.clone().add(V(sx * 0.019, 0.026, 0.008)), 0.004, 0.009, 0.015, 0xf2b81c, b, 6, 4); }
    },
    (m, R) => { // beehive with a tenant: thirty-five centimetres of hairspray and a rent-paying bird
      m.C = V(0, 0.14, 0.02); m.sway = 0.75;
      const r = v => curve([[0, 1.0], [0.2, 1.17], [0.46, 1.27], [0.72, 1.04], [0.9, 0.7], [1, 0.42]], v), S = (az, v, o) => { const h = skull(az, hairline(az), 1).y, y = lerp(h, 0.365, v), band = Math.abs(Math.sin((v * 6.2 + az / (2 * PI)) * PI)), q = r(v) * (0.94 + 0.075 * Math.pow(band, 0.6)) + (o || 0), e = lerp(Math.sin(hairline(az)), 1, smooth(0, 0.18, v)); return V(Math.sin(az) * RX * q * e, y, Math.cos(az) * RZ * q * e * 0.95 + 0.004 + 0.035 * v); };
      m.shell((u, v) => S(u * 2 * PI, v), { nu: 22, nv: 26, along: 'u', rep: 3, vary: 0.2, k: (u, v) => v * 0.8, sh: (u, v) => { const b = Math.abs(Math.sin((v * 6.2 + u) * PI)); return 0.55 + 0.45 * Math.pow(b, 0.5); } });
      m.edge();
      for (let i = 0; i < 64; i++) { const v0 = 0.12 + 0.84 * i / 64, a0 = R() * 6.28, L = 1.3 + 1.1 * R(), p = [], nn = []; const v1 = (Math.round(v0 * 6.2 + a0 / (2 * PI)) + 0.5 + (R() - 0.5) * 0.55 - a0 / (2 * PI)) / 6.2; for (let j = 0; j <= 7; j++) { const a = a0 + L * j / 7, q = S(a, clamp(v1 - (L * j / 7) / (2 * PI) / 6.2, 0.05, 1), 0.02 + (j === 7 ? 0.04 : 0)); p.push(q); nn.push(V(q.x, 0.02, q.z - 0.02)); } m.ribbon(p, { w: 0.0165, nn, vol: 0.2, cup: 0.5, k0: v0 * 0.8, k1: Math.min(1, v0 * 0.8 + 0.12), id: 0.35 + 0.3 * R(), root: 0.15, loose: 0.08, sh: 0.95 + 0.2 * R() }); }
      for (let i = 0; i < 20; i++) { const az = PI + (i - 9.5) / 9.5 * 2.6; m.ribbon([0, 1, 2, 3, 4].map(j => S(az + j * 0.1, 0.01 + j * 0.055, 0.03 + 0.02 * Math.sin(j / 4 * PI))), { w: 0.02, k1: 0.15, loose: 0, root: 0.15, sh: 0.95 + 0.15 * R() }); }
      const N0 = V(0, 0.372, 0.034), b = m.B(N0);   // the nest, two eggs and the landlord
      for (let i = 0; i < 26; i++) { const a = i * 2.39996, y = (i % 5) * 0.0055 - 0.006, p = []; for (let j = 0; j <= 3; j++) { const t = a + (j - 1.5) * 0.42, q = 0.043 + 0.008 * R() + 0.004 * (i % 5); p.push(N0.clone().add(V(Math.sin(t) * q, y + 0.006 * (R() - 0.5), Math.cos(t) * q))); } m.tube(p, () => 0.0026, 3, { hex: [0x7a5a36, 0x94703f, 0x5f4428][i % 3], b, root: 0, lod: 1 }); }
      m.ball(N0, 0.04, 0.012, 0.04, 0x5f4428, b, 10, 4);
      for (const [x, z] of [[0.02, 0.016], [-0.016, 0.02]]) m.ball(N0.clone().add(V(x, 0.014, z)), 0.011, 0.0145, 0.011, 0x8fd3d8, b, 7, 6);
      const B = N0.clone().add(V(0, 0.03, -0.012)), bl = 0x3f8fe0; m.ball(B, 0.022, 0.023, 0.03, bl, b, 10, 8); m.ball(B.clone().add(V(0, -0.003, -0.012)), 0.0175, 0.018, 0.02, 0xf0a35a, b, 8, 6); m.ball(B.clone().add(V(0, 0.028, -0.017)), 0.0175, 0.0165, 0.0175, bl, b, 10, 8);
      m.tube([B.clone().add(V(0, 0.027, -0.03)), B.clone().add(V(0, 0.025, -0.05))], t => 0.0058 * (1 - t) + 0.0005, 5, { hex: 0xffb01f, b, root: 0 }); m.tube([B.clone().add(V(0, 0.002, 0.02)), B.clone().add(V(0, 0.022, 0.062))], () => 0.009, 5, { hex: 0x2f6fb8, b, root: 0 });
      for (const sx of [-1, 1]) { m.ball(B.clone().add(V(sx * 0.0095, 0.033, -0.0295)), 0.0042, 0.0046, 0.0035, 0xffffff, b, 6, 5); m.ball(B.clone().add(V(sx * 0.0095, 0.033, -0.0325)), 0.0022, 0.0026, 0.002, 0x15151a, b, 5, 4); m.ball(B.clone().add(V(sx * 0.021, 0.002, 0.005)), 0.006, 0.014, 0.02, 0x2f6fb8, b, 6, 5); }
    },
    (m, R) => { // cat on the head: brushed, sprayed and purring
      m.cap({ th: () => 1.12, k: () => 0.12 }); m.edge(); m.sway = 0.4; m.faceY = 0.05;
      const parts = [[V(0, 0.103, 0.045), 0.096, 0.076, 0.112, 0.12], [V(0, 0.168, -0.062), 0.066, 0.056, 0.057, 0.2], [V(-0.066, 0.06, 0.07), 0.044, 0.058, 0.062, 0.12], [V(0.066, 0.06, 0.07), 0.044, 0.058, 0.062, 0.12]];
      for (let i = 0; i < 74; i++) {   // the head's own hair: the same striped fur, brushed down to the hairline
        const az = i * 2.39996, h = hairline(az), f = Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) > 2.2, e = h * (f ? 0.7 : 0.5 + 0.34 * Math.sqrt((i % 9) / 8)), p = [], st = Math.sin(e * 15) > 0.35 ? 0.9 : 0.12;
        for (let j = 0; j <= 4; j++) p.push(skull(az, Math.min(h * 1.0, e + (f ? 0.27 : 0.42) * j / 4), 1.14 + 0.03 * Math.sin(j / 4 * PI) - 0.07 * smooth(2, 4, j)));
        m.ribbon(p, { w: 0.02, k0: st, k1: st, root: 0.12, loose: 0, sh: 0.92 + 0.2 * R(), keep: i % 2 === 0 });
      }
      const fur = (C, rx, ry, rz, k, n, flow, len) => {
        m.shell((u, v) => { const th = v * PI, a = u * 2 * PI; return V(C.x + Math.sin(th) * Math.sin(a) * rx, C.y + Math.cos(th) * ry, C.z + Math.sin(th) * Math.cos(a) * rz); }, { nu: 14, nv: 9, c: C, k: () => k, sh: () => 0.8, vary: 0.5 });
        for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.7, a = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), e = V(Math.sin(a) * q, y, Math.cos(a) * q), p = C.clone().add(V(e.x * rx, e.y * ry, e.z * rz).multiplyScalar(0.97)), nn = V(e.x / rx, e.y / ry, e.z / rz).normalize(), f = flow.clone().addScaledVector(nn, -flow.dot(nn)).normalize(); const st = Math.sin((p.z + 0.02) * 95) > 0.45 && y > -0.1 ? 0.95 : k; m.ribbon(path(p, f.multiplyScalar(1).addScaledVector(nn, 0.42), len * (0.8 + 0.5 * R()), 0, nn.clone().multiplyScalar(-0.42), 3), { w: 0.0145, c: C, vol: 0.8, col: i % 2, v0: 0.25, k0: st, k1: st, root: 0.3, loose: 0.08, sh: 0.92 + 0.22 * R() }); }
      };
      const bk = V(0, -0.15, 1);
      fur(...parts[0], 84, bk, 0.052); fur(...parts[1], 56, bk, 0.03); const dn = V(0, -1, 0.25); fur(...parts[2], 34, dn, 0.04); fur(...parts[3], 34, dn, 0.04);
      for (const sx of [-1, 1]) { fur(V(sx * 0.094, 0.018, 0.004), 0.017, 0.044, 0.024, 0.2, 22, V(0, -1, 0), 0.026); fur(V(sx * 0.097, -0.03, -0.002), 0.0185, 0.017, 0.026, 0.95, 12, V(0, -0.4, -1), 0.016); }   // its back legs hang down in front of the ears: sideburns
      const H0 = parts[1][0], b = m.B(H0) ;
      for (const sx of [-1, 1]) {
        const e = H0.clone().add(V(sx * 0.038, 0.04, 0.004)), tip = e.clone().add(V(sx * 0.016, 0.052, 0.004));
        m.tube([e, e.clone().lerp(tip, 0.4), e.clone().lerp(tip, 0.75), tip], t => 0.027 * Math.pow(1 - t, 0.85) + 0.001, 7, { flat: 0.5, c: e.clone().add(V(0, 0, 0.5)), k0: 0.2, k1: 1, root: 0, vol: 0, loose: 0 });
        m.tube([e.clone().add(V(0, 0.004, -0.011)), e.clone().lerp(tip, 0.75).add(V(0, 0, -0.006))], t => 0.015 * (1 - t) + 0.001, 5, { flat: 0.4, c: e.clone().add(V(0, 0, 0.5)), hex: 0xf0a0a8, b, root: 0 });
        const E = H0.clone().add(V(sx * 0.026, 0.006, -0.0555));   // eyes shut, delighted
        m.tube(spline([E.clone().add(V(-0.0125, -0.003, 0.002 + (sx < 0 ? 0.006 : 0))), E.clone().add(V(0, 0.0065, -0.001)), E.clone().add(V(0.0125, -0.003, 0.002 + (sx > 0 ? 0.006 : 0)))], 6), () => 0.0022, 4, { hex: 0x1a1518, b, root: 0, lod: 1 });
        m.ball(H0.clone().add(V(sx * 0.0125, -0.0215, -0.054)), 0.0155, 0.0125, 0.012, 0xf4efe6, b, 8, 6);
        for (const y of [-1, 0, 1]) m.bar(H0.clone().add(V(sx * 0.02, -0.02 + y * 0.004, -0.06)), H0.clone().add(V(sx * 0.082, -0.018 + y * 0.013, -0.062)), 0.0008, 0xffffff, b);
        fur(V(sx * 0.036, 0.09, -0.098), 0.021, 0.016, 0.03, 0.9, 12, V(0, 0, -1), 0.018);   // paws on the forehead
      }
      m.ball(H0.clone().add(V(0, -0.0105, -0.0645)), 0.0062, 0.0045, 0.004, 0xef7f8d, b, 6, 5);
      const tail = spline([V(0.02, 0.09, 0.14), V(0.06, 0.1, 0.19), V(0.105, 0.18, 0.195), V(0.09, 0.265, 0.16), V(0.045, 0.285, 0.14), V(0.035, 0.25, 0.145)], 16);
      m.tube(tail, t => 0.02 * (1 - 0.45 * t), 7, { k1: 1, rep: 2, c: V(0.07, 0.25, 0.17), loose: 0.6 });
      for (let i = 0; i < 40; i++) { const j = 1 + i % 14, a = i * 2.4, t = tail[j + 1].clone().sub(tail[j]).normalize(), s = t.clone().cross(V(0, 0, 1)).normalize(), u = t.clone().cross(s), e = s.multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)); m.ribbon(path(tail[j].clone().addScaledVector(e, 0.013), t.clone().addScaledVector(e, 0.5), 0.045, 0, null, 2), { w: 0.013, c: tail[j], vol: 0.8, col: 1, v0: 0.25, k0: j / 14, k1: j / 14, root: 0.2, loose: 0.3 }); }
    },
    (m, R) => { // mullet cape: business in the front, superhero in the back
      m.cap({ th: (az, e) => 1.2 - 0.06 * e }); m.edge();
      for (let i = 0; i < 46; i++) { const az = PI + (R() - 0.5) * 4.2, el = hairline(az) * (0.3 + 0.62 * R()), p = skull(az, el, 1.12), f = -Math.cos(az); m.ribbon(path(p, V(p.x * 3, 0.55 + 0.6 * Math.max(0, f) * (el > 0.7 ? 1 : 0.4), 0.55 + p.z * 1.5), 0.075 + 0.03 * R(), 0.55, V(0, 0, 0.7), 4), { w: 0.02, k1: 0.35, loose: 0.12, root: 0.4, sh: 0.92 + 0.2 * R() }); }   // the business
      const keyY = [[0, 0.055], [0.18, -0.02], [0.4, -0.16], [0.7, -0.36], [1, -0.53]], keyZ = [[0, 0.108], [0.18, 0.142], [0.4, 0.182], [0.7, 0.232], [0.92, 0.29], [1, 0.33]], keyW = [[0, 0.07], [0.18, 0.105], [0.4, 0.165], [0.7, 0.225], [1, 0.275]];
      const S = (x, v, o) => { const e = Math.abs(x), z = curve(keyZ, v) - 0.075 * e * e * (1 - 0.35 * v) + 0.017 * smooth(0.15, 0.6, v) * Math.cos(x * 9.5 + 0.6 * v) + (o || 0); return V(x * curve(keyW, v), curve(keyY, v) + 0.03 * e * e * v, z); };
      m.shell((u, v) => S((u - 0.5) * 2, v * 0.93), { nu: 18, nv: 11, open: true, c: V(0, 0, -0.3), rep: 1.5, vol: 0.05, vary: 0.9, k: (u, v) => v * 0.8, sh: (u, v) => 0.72 + 0.12 * v });
      for (let i = 0; i < 84; i++) { const x = (i * 0.61803 % 1) * 2 - 1, v0 = i % 3 ? 0.02 + 0.12 * R() : 0.2 + 0.4 * R(), L = Math.min(1.14, v0 + 0.5 + 0.5 * R()), p = [], o = 0.004 + 0.014 * R(), wv = 0.05 + 0.05 * R(), ph = x * 4 + R(); for (let j = 0; j <= 8; j++) { const v = lerp(v0, L, j / 8), q = S(x * (1 - 0.1 * v) + wv * Math.sin(v * 9 + ph) * v, Math.min(1, v), o + 0.012 * Math.sin(v * 9 + ph + 1.2) * v); if (v > 1) { q.z += (v - 1) * 0.35; q.y += (v - 1) * 0.12; } p.push(q); } m.ribbon(p, { w: 0.027, c: V(x * 0.1, p[4].y, -0.25), k0: v0 * 0.8, k1: Math.min(1, L), root: 0.2, loose: 0.4, sh: 0.92 + 0.16 * R(), col: i % 2 ? C_WAVE : undefined, roll: (R() - 0.5) * 0.35 }); }
    },
    (m, R) => { // perfect bowl: cut with a laser level, two sizes too big. One hair disagrees.
      const f = (az, v, o) => { const a = Math.atan2(Math.sin(az), Math.cos(az)), rim = curve([[0, -0.052], [1.2, -0.03], [2.0, 0.012], [2.5, 0.036], [PI, 0.04]], Math.abs(a)), th = v * 1.62, q = 1 + (o || 0), y = lerp(rim, 0.158 * q, Math.pow(Math.max(0, Math.cos(th * 0.97)), 0.92)); const s = Math.pow(Math.sin(Math.min(th, 1.5708)), 0.86) * q * (v > 0.86 ? 1 - 0.05 * (v - 0.86) / 0.14 : 1); return V(Math.sin(az) * 0.142 * s, y, Math.cos(az) * 0.15 * s + 0.006); };
      m.C = V(0, 0.02, 0.006); m.faceY = 0.032;
      m.shell((u, v) => { const az = u * 2 * PI; return v < 0.84 ? f(az, v / 0.84) : f(az, 1).lerp(skull(az, Math.min(1.5, hairline(az)), 1.0), (v - 0.84) / 0.16); }, { nu: 32, nv: 13, rep: 1, vol: 0.45, vary: 0.9, k: (u, v) => v, sh: (u, v) => (v > 0.88 ? 0.42 : 0.92) });
      for (let l = 0; l < 2; l++) for (let i = 0; i < 27; i++) { const az = (i + l * 0.5) / 27 * 2 * PI, p = []; for (let j = 0; j <= 7; j++) p.push(f(az + 0.12 * (1 - j / 7), 0.06 + 0.945 * j / 7, 0.012 + 0.012 * l)); m.ribbon(p, { w: 0.0215, col: 2, v0: 0.05, v1: 0.6, prof: t => 0.25 + 0.75 * Math.sin(Math.min(1, t * 1.3) * PI / 2), cup: 0.12, vol: 0.8, k0: 0, k1: 1, root: 0.1, loose: 0.1, id: 0.4 + 0.25 * R(), sh: 0.98 + 0.08 * R() }); }
      m.ribbon(spline([V(0.004, 0.155, 0.02), V(0.012, 0.225, 0.03), V(-0.012, 0.27, 0.0), V(-0.05, 0.262, -0.035), V(-0.066, 0.235, -0.05)], 9), { w: 0.013, k1: 1, col: 0, loose: 0.9, keep: true, prof: t => 1 - 0.55 * t, root: 0.1 });
    },
    (m, R) => { // question-mark braid: nobody knows why, least of all the braid
      m.cap({ th: () => 1.09 }); m.edge(); m.sway = 0.8;
      for (let l = 0; l < 2; l++) for (let i = 0; i < 24; i++) { const az = (i + l * 0.5) / 24 * 2 * PI, s = skull(az, hairline(az) * (l ? 0.7 : 0.97), 1.06); m.ribbon(between(s, V(Math.sin(az) * 0.016, 0.128, 0.016 + Math.cos(az) * 0.016), 6, 1.12 + 0.03 * l, 0.02), { w: 0.02, k1: 0.12, loose: 0, root: 0.1, sh: 0.9 + 0.2 * R() }); }
      const D = V(0, 0.158, 0.016), c = [V(0, 0.19, 0.02), V(0, 0.235, 0.022), V(-0.012, 0.283, 0.022), V(-0.06, 0.33, 0.022), V(-0.084, 0.385, 0.022), V(-0.06, 0.442, 0.022), V(0, 0.466, 0.022), V(0.058, 0.445, 0.022), V(0.082, 0.392, 0.022)];
      const bun = []; for (let i = 0; i <= 34; i++) { const t = i / 34, a = t * 2 * PI * 2.6, th = 0.35 + t * 2.3; bun.push(D.clone().add(V(Math.sin(th) * Math.sin(a) * 0.026, -Math.cos(th) * 0.026, Math.sin(th) * Math.cos(a) * 0.026))); }
      m.tube(bun, t => 0.0165 * (1 - 0.3 * t), 7, { k0: 0.2, k1: 0.35, rep: 4, root: 0, c: D, vol: 0.4 });
      m.scrunchie(V(0, 0.196, 0.02), UP, 0.0165, 0x8b5cff);
      m.braid(c, 0.029, 7, { k0: 0.2, k1: 1, thin: t => 0.62 + 0.38 * smooth(0, 0.3, t) - 0.18 * smooth(0.7, 1, t), c: V(0, 0.38, 0.4), loose: 0.15 });
      const e = c[8]; m.scrunchie(e, V(0.2, -1, 0), 0.016, 0x8b5cff);
      for (let k = 0; k < 9; k++) m.ribbon(path(e, V(0.12 + Math.sin(k * 0.7) * 0.42, -1, Math.cos(k * 0.7) * 0.42), 0.075 + 0.02 * R(), -0.35, null, 4), { w: 0.014, c: e, k0: 0.95, k1: 1, loose: 0.5, root: 0.2 });
    },
    // ---- the ordinary ones (PLAIN): no jokes, close to the head
    (m, R) => { // short: combed forward, a tidy fringe
      m.cap({ th: (az, e) => 1.13 - 0.05 * e }); m.edge({ len: 0.5 });
      crop(m, 64, { from: V(0.012, 0.115, 0.05), k: 1.12, L: 0.55 });
      if (!m.cover) bangs(m, 9, { sweep: -0.35, w: 0.018, k: 0.3, wide: 0.8 });
    },
    (m, R) => { m.cap({ th: () => 1.13 }); m.edge({ len: 0.6 }); fall(m, -0.27, 1.95, 62); },   // long: down over the shoulders
    (m, R) => { // bun: everything combed up to a knot at the back
      const C = V(0, 0.128, 0.088); back(m, C);
      if (m.cover) return;
      m.shell((u, v) => { const th = v * PI, a = u * 2 * PI; return V(C.x + Math.sin(th) * Math.sin(a) * 0.044, C.y + Math.cos(th) * 0.04, C.z + Math.sin(th) * Math.cos(a) * 0.044); }, { nu: 12, nv: 8, c: C, sh: () => 0.8, vary: 0.8 });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, p = []; for (let j = 0; j <= 6; j++) { const th = 0.25 + j / 6 * 2.3, b = a + j * 0.28; p.push(V(C.x + Math.sin(th) * Math.sin(b) * 0.047, C.y + Math.cos(th) * 0.043, C.z + Math.sin(th) * Math.cos(b) * 0.047)); } m.ribbon(p, { w: 0.016, c: C, k1: 0.25, root: 0.1, loose: 0, vol: 0.7, sh: 0.9 + 0.2 * R(), keep: i % 2 === 0 }); }
    },
    (m, R) => { // ponytail: pulled back, the tail down to the shoulder blades
      const C = V(0, 0.075, 0.118); back(m, C);
      m.scrunchie(C.clone().add(V(0, 0, 0.006)), V(0, 0.1, 1), 0.017, 0x2b6cb0);
      const tail = spline([C, V(0, 0.082, 0.155), V(0, 0.03, 0.185), V(0, -0.07, 0.18), V(0, -0.17, 0.165)], 14), wd = t => 0.034 * curve([[0, 0.45], [0.3, 1], [0.7, 0.92], [1, 0.3]], t);
      m.tube(tail, wd, 9, { k1: 0.5, rep: 1.2, c: V(0, 0, 0.17), vol: 0.5, loose: 0.3 });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; m.ribbon(tail.filter((q, j) => j % 2 === 0).map((p, j, A) => { const t = j / (A.length - 1), w = wd(t) * 1.06; return V(p.x + Math.sin(a) * w, p.y - (j === A.length - 1 ? 0.03 * R() : 0), p.z + Math.cos(a) * w); }), { w: 0.013, c: V(0, 0, 0.17), k1: 0.6, root: 0.2, loose: 0.4, vol: 0.6, sh: 0.9 + 0.2 * R(), keep: i % 2 === 0 }); }
    },
    (m, R) => { // curly: a neat round head of curls
      const C = V(0, 0.03, 0.012), k = (az, v) => 1.2 + 0.2 * Math.sin(Math.min(1, v * 1.15) * PI) * (1 - 0.35 * Math.max(0, -Math.cos(az))), S = (az, v, o) => skull(az, Math.max(0.02, hairline(az) * v), m.cover && v < 0.75 ? 0.97 : k(az, v) + (o || 0)); m.C = C;
      m.shell((u, v) => { const az = u * 2 * PI; return v < 0.86 ? S(az, v / 0.86) : S(az, 1).lerp(skull(az, hairline(az), 0.99), (v - 0.86) / 0.14); }, { nu: 24, nv: 11, c: C, col: C_CURL, rep: 3, vol: 0.5, vary: 0.9, k: () => 0.3, sh: (u, v) => 0.95 - 0.4 * smooth(0.82, 1, v) });
      m.fuzz(230, i => { const az = i * 2.39996, v = Math.sqrt((i + 0.5) / 230) * 0.98, p = S(az, m.cover ? 0.78 + 0.2 * v : v, 0.02); return { p, d: p.clone().sub(C).normalize() }; }, { len: 0.034, w: 0.02, k: 0.35 });
    },
    (m, R) => { // spiky: a short gelled crop, finger-long points
      m.cap({ th: () => 1.08 }); m.edge({ len: 0.5 });
      if (m.cover) { crop(m, 40, { from: V(0, 0.115, 0.03), k: 1.1, L: 0.45 }); return; }
      for (let i = 0; i < 74; i++) { const az = i * 2.39996, v = Math.sqrt((i + 0.5) / 74), p = skull(az, hairline(az) * v * 0.94, 1.02), d = V(p.x * 6, 0.75 - 0.45 * v, p.z * 5 - 0.12).normalize(); m.ribbon(path(p, d, (0.05 - 0.02 * v) * (0.85 + 0.3 * R()), 0.1, null, 3), { w: 0.018, k1: 0.5, root: 0.45, loose: 0.05, cup: 0.6, prof: t => 1 - 0.85 * t, sh: 0.95 + 0.2 * R(), keep: i % 2 === 0 }); }
    },
    (m, R) => { m.cap({ th: () => 1.15 }); m.edge({ len: 0.5 }); fall(m, -0.088, 2.12, 58, 0.01); if (!m.cover) bangs(m, 11, { w: 0.019, k: 0.3, wide: 0.75 }); },   // bob: to the jaw, with a fringe
    (m, R) => { // thin on top: a shiny crown, short sides
      const hi = 1.12;
      if (!m.cover) m.shell((u, v) => skull(u * 2 * PI, Math.max(0.01, 1.24 * v), 1.075 - 0.1 * smooth(0.84, 1, v)), { nu: 24, nv: 8, c: V(0, 0, 0), hex: SKIN, b: 0 });
      m.shell((u, v) => { const az = (u - 0.5) * 2 * 2.1, low = hairline(az), a = Math.min(low * 0.9, hi); return skull(az, lerp(a, low, v), v < 0.05 || v > 0.95 ? 1.02 : 1.12); }, { nu: 18, nv: 4, open: true, sh: () => 0.78, vary: 0.8 });
      for (let i = 0; i < 54; i++) { const az = (i / 53 - 0.5) * 2 * 2.05, low = hairline(az), e = lerp(Math.min(low * 0.88, hi), low * 0.93, R()), s = Math.sign(az) || 1, p = []; for (let j = 0; j <= 3; j++) p.push(skull(az - s * 0.07 * j, e + 0.09 * j, 1.125 + 0.015 * Math.sin(j))); m.ribbon(p, { w: 0.017, k1: 0.2, root: 0.15, loose: 0, sh: 0.92 + 0.18 * R() }); }
    },
    (m, R) => { // side part: combed over from one side, a clean line
      m.cap({ th: (az, e) => 1.14 - 0.05 * e }); m.edge({ len: 0.5 });
      if (m.cover) { crop(m, 44, { from: V(0.03, 0.11, 0.03), k: 1.1, L: 0.5 }); return; }
      for (let l = 0; l < 2; l++) for (let i = 0; i < 24; i++) { const z = lerp(-0.082, 0.06, (i + 0.5 * l) / 23), a = V(0.044, 0.092 - 4 * z * z, z), az = Math.atan2(-RX, z * (1.1 + 0.4 * R())), b = skull(az, hairline(az) * (l ? 0.8 : 0.96), 1.09); m.ribbon(between(a, b, 7, 1.13 + 0.02 * l, z < 0 ? 0.09 : 0.03), { w: 0.016, k1: 0.35, root: 0.3, loose: 0.03, sh: 0.92 + 0.18 * R(), keep: i % 2 === 0 }); }
      for (let i = 0; i < 20; i++) { const z = lerp(-0.078, 0.07, i / 19), a = V(0.048, 0.09 - 4 * z * z, z), az = Math.atan2(RX, z * 1.2), b = skull(az, hairline(az) * 0.95, 1.08); m.ribbon(between(a, b, 5, 1.12), { w: 0.016, k1: 0.25, root: 0.3, loose: 0, sh: 0.9 + 0.18 * R(), keep: i % 2 === 0 }); }
      crop(m, 26, { from: V(0, 0.112, 0.06), k: 1.12, L: 0.5, az: 1.3 });
    },
  ];

  // how much dye a point takes: k = how far along the lock, r1 r2 = the lock's own luck
  const DYE = [
    (k, r1, r2) => smooth(0.18 + 0.3 * r2, 0.95, k) * (0.4 + 0.6 * r1),                          // balayage: painted by hand
    (k, r1, r2) => r1 < 0.36 ? smooth(0.02, 0.2, k) * 0.94 : smooth(0.6, 1, k) * 0.12,            // streaks: some locks, nearly all the way
    (k, r1, r2) => smooth(0.46 + 0.1 * r2, 0.6 + 0.1 * r2, k),                                    // dip-dye: a line across
    (k, r1, r2) => 0.12 + smooth(0, 0.14, k) * (0.8 + 0.08 * r1),                                 // all of it, the roots growing out
    (k, r1, r2) => smooth(0.03, 0.25, k) * 0.92,                                                  // rainbow
    (k, r1, r2) => smooth(0.1, 1, k) * (0.35 + 0.65 * r1),                                        // sun-kissed
  ];
  const shadeSkin = c => rgb(c).reduce((a, v, i) => a << 8 | Math.round(v * [0.9, 0.8, 0.7][i]), 0);   // next to the face it sits on
  const _a = new THREE.Color(), _b = new THREE.Color(), _h = new THREE.Color();
  function base(style, cover, lo) {
    const key = style + (cover ? 'c' : '') + (lo ? 'l' : '');
    let b = bases.get(key);
    if (!b) { const R = rnd(style * 977 + 13), m = Maker(R, { lo, cover }); MAKE[style](m, R); bases.set(key, b = m.build()); }
    return b;
  }

  // a full beard and moustache grown on a measured face: face(az, y) -> how far the skin is from the middle line (az 0 = the
  // nose, + = right; y from the nose tip, metres), z0 = where that line is. In the Head bone's metres, origin = the nose tip's height.
  function beard(face, z0, root, tip, lo) {
    const R = rnd(4242), m = Maker(R, { lo }); m.faceY = -9; m.C = V(0, -0.03, z0); m.sway = 0;
    const top = az => curve([[0, -0.05], [0.3, -0.046], [0.52, -0.022], [0.9, -0.012], [1.35, 0.03]], Math.abs(az)), bot = az => curve([[0, -0.098], [0.5, -0.09], [1.0, -0.066], [1.35, -0.035]], Math.abs(az));
    const at = (az, v, o) => { const y = lerp(top(az), bot(az), v), r = face(az, Math.max(-0.078, y)) + (o || 0) + 0.003 + 0.005 * smooth(0.5, 1, Math.abs(az)) + 0.009 * Math.sin(PI * clamp(v * 0.8 + 0.06, 0, 1)); return V(Math.sin(az) * r, y, z0 - Math.cos(az) * r); };
    m.shell((u, v) => { const az = (u - 0.5) * 2.7; return v < 0.85 ? at(az, v / 0.85) : at(az, 1).lerp(V(0, bot(az) + 0.004, z0 - 0.03), (v - 0.85) / 0.15 * 0.7); }, { nu: 22, nv: 8, open: true, c: V(0, -0.03, z0), rep: 0.5, vary: 0.8, k: () => 0, sh: (u, v) => 0.8 - 0.1 * v, b: 0 });
    for (let i = 0; i < 60; i++) { const az = (i / 59 - 0.5) * 2.6, v0 = 0.3 * (i % 3) - 0.02, p = []; for (let j = 0; j <= 3; j++) p.push(at(az * (1 - 0.03 * j), Math.min(1.08, v0 + 0.5 * j / 3), 0.003 + 0.001 * j)); m.ribbon(p, { w: 0.009, k1: 0.3, root: 0.1, loose: 0, b: 0, sh: 0.92 + 0.2 * R(), keep: i % 2 === 0 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const p = []; for (let j = 0; j <= 4; j++) { const t = j / 4, az = s * lerp(0.03, 0.5, t), y = lerp(-0.0175 - 0.0022 * i, -0.036 - 0.003 * i, t * t), r = face(az, y) + 0.0065 * (1 - 0.5 * t); p.push(V(Math.sin(az) * r, y, z0 - Math.cos(az) * r)); } m.ribbon(p, { w: 0.0055, k1: 0.2, root: 0.1, loose: 0, b: 0, sh: 0.9 + 0.2 * R(), keep: true, prof: t => 1 - 0.45 * t }); }
    const b = m.build(), n = b.K.length, C = new Uint8Array(n * 3), a = rgb(root), t = rgb(tip);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) C[i * 3 + c] = Math.min(255, lerp(a[c], t[c], b.K[i] * 0.4) * b.SH[i]);
    const g = new THREE.BufferGeometry();
    for (const [k, v] of [['position', b.pos], ['normal', b.nor], ['uv', b.uv], ['ht', b.ht], ['hw', b.hw], ['mk', b.mk]]) g.setAttribute(k, v);
    g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setIndex(b.index); g.computeBoundingSphere();
    return g;
  }

  const H = {
    beard, natural, STYLES, PLAIN, CROWN, RX, RZ, MODES, DYES,
    texture(low) {
      if (!tex) { tex = new THREE.CanvasTexture(paintAtlas(low ? 128 : 256)); tex.flipY = false; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; }
      return tex;
    },
    geo(style, root, tip, o) {
      o = o || {}; style = ((style | 0) % MAKE.length + MAKE.length) % MAKE.length;
      const mode = o.mode || 0, key = [style, root, tip, mode, o.cover ? 1 : 0, o.lo ? 1 : 0, style === STYLES.length + 7 ? o.skin : 0].join('|');
      let g = cache.get(key);
      if (!g) {
        const b = base(style, o.cover, o.lo), n = b.K.length, C = new Uint8Array(n * 3), f = DYE[mode] || DYE[0], put = (i, r, g2, b2) => { C[i * 3] = Math.min(255, r * 255); C[i * 3 + 1] = Math.min(255, g2 * 255); C[i * 3 + 2] = Math.min(255, b2 * 255); };
        _a.setHex(root); { const l = 0.3 * _a.r + 0.59 * _a.g + 0.11 * _a.b, k = 0.075 * (1 - smooth(0.05, 0.4, l)); _a.r += k * 1.25; _a.g += k * 0.9; _a.b += k * 0.85; } _b.setHex(tip).multiplyScalar(0.88);
        for (let i = 0; i < n; i++) {
          if (b.HX[i] >= 0) { _h.setHex(b.HX[i] === SKIN ? (shadeSkin(o.skin == null ? 0xe9b98f : o.skin)) : b.HX[i]); put(i, _h.r, _h.g, _h.b); continue; }
          const id = b.ID[i], r1 = Math.abs(id * 13.7 % 1), r2 = Math.abs(id * 29.3 % 1), r3 = Math.abs(id * 53.9 % 1), d = clamp(f(b.K[i], r1, r2), 0, 1), l = 0.91 + 0.18 * r3, w = (r2 - 0.5) * 0.05, t = mode === 4 ? _b.setHSL((b.P[i * 3] * 2.3 + b.P[i * 3 + 1] * 1.9 + r2 * 0.12 + 1) % 1, 0.72, 0.55) : _b;
          const q = l * b.SH[i]; put(i, lerp(_a.r, t.r, d) * q * (1 + w), lerp(_a.g, t.g, d) * q, lerp(_a.b, t.b, d) * q * (1 - w));
        }
        g = new THREE.BufferGeometry();
        for (const [k, v] of [['position', b.pos], ['normal', b.nor], ['uv', b.uv], ['ht', b.ht], ['hw', b.hw], ['mk', b.mk]]) g.setAttribute(k, v);
        g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setIndex(b.index); g.computeBoundingSphere();
        cache.set(key, g);
      }
      return g;
    },
    pick(look, own, shirt) {   // own = the model's real hair colour (the root matches what shows underneath)
      if (look && look.me && look.wild < 0) look = Object.assign({}, look, { wild: null });   // the old "None": the plain Style now
      if (!look || look.wild === -1 || look.silly === 'cone' || look.silly === 'antlers' || look.silly === 'propeller') return null;
      const c = v => v == null ? 0 : v, cover = !!(look.hat || look.beanie || look.crown || look.hatted || look.silly === 'party');
      const seed = look.hs != null ? look.hs * 7 + (c(look.shirt) % 97) : (c(look.hair) % 89) + (c(look.shirt) % 97) + 5;
      let style = look.wild != null ? look.wild : seed % STYLES.length;
      if (look.me && look.wild == null) style = STYLES.length + (c(look.style) % PLAIN.length + PLAIN.length) % PLAIN.length;   // you: what you picked is what you get
      else if (cover && !(look.named && HATTED.includes(look.wild))) style = HATTED[seed % 2];
      // the nearest real hair colour, so people share shapes instead of each building their own
      const root = natural(own != null ? own : c(look.hair));
      const s2 = seed * 5 + style * 3, p = s2 % 14, mode = look.dyeM != null ? look.dyeM : p < 4 ? (style === 3 || style === 11 ? 0 : 5) : p < 9 ? 0 : p < 11 ? 1 : 2;
      // you, with no dye chosen: your own colour, a little lighter at the tips (2026-12-25: "dark brown came out red and black"); -2 = surprise me
      if (look.me && look.dye == null && look.dyeM == null) look = Object.assign({}, look, { dye: -1 });
      let tip = look.dye != null && look.dye >= 0 ? look.dye : p >= 12 ? DYES[s2 % DYES.length] : SOFT[s2 % SOFT.length];
      if (style === 14 && look.dye == null) look = Object.assign({}, look, { dye: -1 });   // a cat keeps a cat's colours
      if (look.dye == null && shirt != null && !look.me && mode !== 5) { const q = goesWith(shirt); if (q != null && s2 % 3) tip = q; }   // two in three: hair that goes with the clothes
      if (look.dye === -1 || (look.dye == null && mode === 5)) { const [r, g, b] = rgb(root), f = (1.16 + 0.5 * (1 - r / 255)) * (look.me ? 0.85 : 1), up = (v, a) => Math.min(255, Math.round(v * f + a)); tip = (up(r, 16) << 16) | (up(g, 9) << 8) | up(b * 0.92, 3); return { style, root, tip, mode: 5, cover, skin: look.skin }; }
      return { style, root, tip, mode, cover, skin: look.skin };
    },
  };
  return H;
}
window.CFTHair = { create, STYLES, PLAIN };
})();
