/* Everybody and everything alive in the city, moved out of cft-world.js on 2026-12-28 (no line changed): the people drawn from
   simple shapes, how they walk, skate, sit, fight and climb, the realistic bodies laid over them (cast, townspeople, you),
   faces and mouths, animals, and the figments' built bodies.
     CFTFigures.create(X)   called once by cft-world.js; X = what it needs from the world (three.js, the shape builder Merge,
                            materials, the camera); sets W.person, W.animate, W.mouth, W.mood, W.animal, W.monster ... on W
                            and returns the few names the world itself uses
   What changes while the game runs is asked for each time: X.me() = your own figure, X.destroyed(), X.monModel(kind).
   Hair: cft-hair.js. Faces: cft-faces.js. The models' files and clips: docs/dev/models.md. */
(function () {
'use strict';

function create(X) {
  const { opts, THREE, LOW, GFX, camera, MAT, _c, Merge, CYL, SPHERE, CONE, CYL8, TAPER, seg, SHARED, shared, W, CHAR_K,
    PERF, hash, angDiff } = X;

  // ---------------------------------------------------------------- builders: people, animals, vehicles, labels
  const SKINS = [0xf1c9a5, 0xe9b98f, 0xd39d6c, 0xb57b4a, 0x8d5a33, 0x6b4126, 0xf6d7c0];
  const HAIRS = [0x2b1a10, 0x3a2618, 0x6b4423, 0xb98545, 0xe1c06a, 0x1d1d1d, 0x8a8a8a, 0xb24a2a, 0xd9d4cc];
  const CLOTH = [0xe8453c, 0x2b6cb0, 0x2f9e6e, 0xf2b134, 0x7b52c7, 0xef6aa5, 0x1f2937, 0xf4f1ea, 0x3aa6b9, 0xff8a3d, 0x6d8b3a, 0x9b2c4f];
  const PANTS = [0x2b4c7e, 0x1f2937, 0x5b4636, 0x6b7280, 0x2d3a2e, 0x8a6e4b, 0x24324a, 0xc2b59b];
  const SHOES = [0xf2f2f2, 0x222222, 0xe8453c, 0x2b6cb0, 0x8a5a2b, 0xf2b134, 0x3a3f4a];
  // Who looks like a child (small: height under KID_H). Kids are never flirted with or flirt (W.isKid / ped.type 'kid').
  const KID_H = 0.78;
  W.isKid = (look, type) => type === 'kid' || !!(look && (look.h || 1) < KID_H);
  W.randomLook = function (seed) {
    const r = i => hash(seed * 31 + i);
    const pick = (a, i) => a[Math.floor(r(i) * a.length) % a.length];
    return { skin: pick(SKINS, 1), hair: pick(HAIRS, 2), shirt: pick(CLOTH, 3), pants: pick(PANTS, 4), shoe: pick(SHOES, 5),
      long: r(6) < 0.4, dress: r(7) < 0.15, hat: r(8) < 0.12 ? pick(CLOTH, 9) : null, bag: r(10) < 0.25 ? pick(CLOTH, 11) : null, h: 0.92 + r(12) * 0.16,
      hs: Math.floor(r(13) * 24), sleeve: r(14) < 0.45 ? 'short' : 'long', shorts: r(15) < 0.14, glasses: r(16) < 0.14, beard: r(17) < 0.1 && r(6) >= 0.4,
      stripes: r(18) < 0.16 ? pick(CLOTH, 19) : null, logo: r(20) < 0.2 ? pick(CLOTH, 21) : null, phones: r(22) < 0.07 ? pick(CLOTH, 23) : null,
      build: 0.92 + r(24) * 0.2, scarf: r(25) < 0.06 ? pick(CLOTH, 26) : null, collar: r(27) < 0.2,
      fig: Math.min(1, Math.max(0, r(28) * 0.45 + (r(7) < 0.15 ? 0.5 : 0) + (r(6) < 0.4 ? 0.25 : 0) - (r(17) < 0.1 ? 0.3 : 0))),
      tuck: r(30) < 0.5, silly: r(31) < 0.09 ? W.SILLY[Math.floor(r(32) * W.SILLY.length) % W.SILLY.length] : null };
  };
  const ARM_Z = 0.11;  // arms hang a little away from the body
  // The shapes people are made of (smooth-shaded). Three levels of roundness: you and the story's cast get the smoothest, the
  // dozens of passers-by a lighter one, one step down each on low quality.
  // Realism pass (2026-11-17, user: "more realistic... but keep the silliness"): about six and a half heads tall (a little
  // cartoon left in the head and the eyes), a shaped torso (torsoGeo: chest, waist, hips from look.fig and look.build, a belly
  // for big builds), lathe-turned limbs (LIMB: thighs, calves, deltoids, forearms), hands with a thumb, shoes with soles and
  // toe caps, a face with lids, irises, a real nose and lips. The silliness stays in the walk and in look.silly (SILLY).
  const LIMB = {
    thigh: [[0, -1.04], [0.5, -1.02], [0.64, -0.94], [0.68, -0.8], [0.76, -0.55], [0.88, -0.3], [0.98, -0.1], [0.95, 0.02], [0.62, 0.1], [0, 0.13]],
    shin: [[0, -1.03], [0.55, -1.01], [0.6, -0.92], [0.6, -0.78], [0.72, -0.55], [0.95, -0.3], [0.98, -0.16], [0.86, 0], [0.55, 0.08], [0, 0.1]],
    upper: [[0, -1.05], [0.6, -1.02], [0.8, -0.92], [0.84, -0.7], [0.9, -0.4], [0.98, -0.15], [0.92, 0.02], [0.6, 0.12], [0, 0.16]],
    fore: [[0, -1.03], [0.62, -1.0], [0.7, -0.9], [0.74, -0.6], [0.9, -0.3], [0.97, -0.1], [0.86, 0.02], [0, 0.08]],
    sleeve: [[0.86, -0.55], [1.04, -0.52], [1.06, -0.3], [1.02, -0.06], [0.94, 0.05], [0.62, 0.16], [0, 0.19]],  // a short sleeve / shorts leg over a limb (scaled by the limb's full length)
  };
  const prims = (su, sv, mu, mv, cs, cr, du, dv, rr, ln) => {
    const o = { sph: new THREE.SphereGeometry(0.5, su, sv).toNonIndexed(), sm: new THREE.SphereGeometry(0.5, mu, mv).toNonIndexed(),
      cap: new THREE.CapsuleGeometry(0.5, 1, cs, cr).toNonIndexed(),                                  // 2 tall, 1 wide
      dome: new THREE.SphereGeometry(0.5, du, dv, 0, Math.PI * 2, 0, Math.PI * 0.46).toNonIndexed(),
      skirt: new THREE.CylinderGeometry(0.3, 0.5, 1, rr).toNonIndexed(), ring: new THREE.CylinderGeometry(0.5, 0.5, 1, rr, 1, true).toNonIndexed(), seg: rr };
    for (const k in LIMB) o[k] = new THREE.LatheGeometry(LIMB[k].map(p => new THREE.Vector2(p[0], p[1])), ln).toNonIndexed();
    return o;
  };
  const PRIM_HI = prims(26, 18, 14, 10, 6, 18, 26, 9, 22, 18), PRIM_MID = LOW ? prims(10, 7, 6, 3, 2, 8, 10, 4, 10, 8) : prims(14, 10, 8, 5, 3, 10, 14, 5, 12, 10),  // smoother since 2026-11-19 (high quality)
    PRIM_LO = prims(8, 5, 5, 3, 1, 6, 8, 3, 8, 6);
  // brows, lash lines and fingers (the face pass): small, so a few sides are plenty
  const FINGER = new THREE.CapsuleGeometry(0.5, 1, 2, 7).toNonIndexed();
  const DUCK_RING = new THREE.TorusGeometry(0.5, 0.16, 6, 16).rotateX(Math.PI / 2).toNonIndexed();
  const shade = (c, k) => { _c.set(c).multiplyScalar(k); return _c.getHex(); };
  const mix = (a, b, t) => { _c.set(a).lerp(new THREE.Color(b), t); return _c.getHex(); };
  const LONG_HAIR = [1, 3, 6, 2, 1, 6], SHORT_HAIR = [0, 4, 5, 0, 8, 0, 7, 4];
  const HAIR = window.CFTHair ? window.CFTHair.create(THREE) : null;   // crazy hair for everyone (cft-hair.js, 2026-12-16)
  W.WILD_HAIR = HAIR ? HAIR.STYLES : []; W.HAIR_DYE = HAIR ? HAIR.MODES : [];
  // The hair material (2026-12-24), one for everybody: the strand atlas in alphaMap (R brightness, G the cut-out, which the
  // shadow pass reads too, B shifts the highlights), alpha-tested, both sides lit by the groomed normals, and two highlights
  // across the strands (Kajiya-Kay: a sharp pale one, a wide one in the hair's own colour) from the sun or the moon.
  function hairify(mat) {
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey();
    mat.alphaMap = HAIR.texture(LOW); mat.defines = Object.assign(mat.defines || {}, { CFT_RIMW: '0.05' }); mat.alphaTest = 0.45; mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.vertexShader = 'attribute vec3 ht; attribute vec4 hw;\nvarying vec3 vHT; varying float vHG;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvHT = normalMatrix * ht + vec3(1e-5); vHG = hw.w;');
      sh.fragmentShader = 'varying vec3 vHT; varying float vHG;\nfloat hS = 0.5, hR = 0.5;\n' + sh.fragmentShader
        .replace('#include <alphamap_fragment>', `{
	vec2 hpx = vUv * vec2(${HAIR.texture().image.width}.0, 1024.0); float hm = max(0.0, 0.5 * log2(max(max(dot(dFdx(hpx), dFdx(hpx)), dot(dFdy(hpx), dFdy(hpx))), 1e-6)));
	vec3 hc = texture2D(alphaMap, vUv).rgb; hS = hc.b; hR = hc.r;
	diffuseColor.a *= min(1.0, hc.g * (1.0 + hm * 0.28));                    // small mip levels keep their tips
	if (vHG > 0.25) diffuseColor.rgb = min(diffuseColor.rgb * (0.5 + 1.12 * hc.r), vec3(0.9)) * (gl_FrontFacing ? 1.0 : 0.7); }`)   // the underside of a lock is in its own shade
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n\tif (vHG > 0.25) { material.specularColor *= 0.3; material.specularF90 *= 0.25; }')   // the strands have their own shine, below
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
	#if NUM_DIR_LIGHTS > 0
	if (vHG > 0.55) {
		vec3 hL = directionalLights[0].direction, hH = normalize(hL + normalize(vViewPosition)), hT = normalize(vHT);
		float a1 = dot(normalize(hT + normal * (0.10 + 0.5 * (hS - 0.5))), hH), a2 = dot(normalize(hT + normal * (-0.12 + 0.6 * (hS - 0.5))), hH);
		float h1 = pow(max(1.0 - a1 * a1, 0.0), 90.0), h2 = pow(max(1.0 - a2 * a2, 0.0), 13.0), hn = smoothstep(-0.1, 0.65, dot(normal, hL)), hc1 = 1.0 - 0.7 * min(1.0, dot(diffuseColor.rgb, vec3(0.4)));
		reflectedLight.directDiffuse += directionalLights[0].color * RECIPROCAL_PI * hn * (0.3 + 1.5 * hR) * (h1 * (0.2 * diffuseColor.rgb + vec3(0.032) * hc1) + h2 * 0.25 * diffuseColor.rgb);
	}
	#endif`);
    };
    mat.customProgramCacheKey = () => key0 + '|hair';
    return mat;
  }
  if (HAIR) { MAT.hair = hairify(GFX ? GFX.pbr({ hair: true }) : new THREE.MeshLambertMaterial({ vertexColors: true })); if (GFX) GFX.rim(MAT.hair); if (GFX && GFX.softCut) GFX.softCut(MAT.hair, 0.45); }
  W.HAIR_STYLES = ['Short', 'Long', 'Bun', 'Ponytail', 'Curly', 'Spiky', 'Bob', 'Thin on top', 'Side part'];
  const EYES = [0x5a3a22, 0x3b2616, 0x6b8e4e, 0x4a7ab0, 0x8a6a3a, 0x2c2c2c];
  // Silly extras about one passer-by in eleven wears (W.SILLY): the city is realistic, its people are not quite.
  W.SILLY = ['propeller', 'party', 'cone', 'antlers', 'stache', 'nosegl', 'flower', 'duckring', 'balloon', 'baguette'];
  // A torso as one smooth ring-by-ring shape. Rows: [y, half width, half depth, z offset (+ = back), 1 = trousers colour].
  function torsoGeo(look, n, top, bottom) {
    const f = look.fig != null ? look.fig : 0.5, b = Math.max(0, (look.build || 1) - 1.04);
    const belt = [1.02, 0.157 + 0.01 * f + b * 0.1, 0.108 + b * 0.25, -b * 0.08];
    const R = [
      [0.83, 0.14, 0.09, 0.004, 1], [0.88, 0.155 + 0.016 * f, 0.104 + 0.01 * f, 0.006, 1], [0.97, 0.162 + 0.016 * f, 0.11 + 0.004 * f, 0.002, 1],
      belt.concat(1), belt.concat(0),
      [1.1, 0.152 - 0.016 * f + b * 0.18, 0.104 - 0.004 * f + b * 0.45, -b * 0.15, 0],                                   // waist (a belly for big builds)
      [1.22, 0.16 - 0.008 * f + b * 0.1, 0.112 + b * 0.25, -0.005 - b * 0.08, 0],
      [1.32, 0.168 - 0.014 * f, 0.121 + 0.016 * f, -0.012 - 0.01 * f, 0],                                                // chest
      [1.4, 0.174 - 0.02 * f, 0.11, -0.006, 0], [1.448, 0.172 - 0.022 * f, 0.092, 0.0, 0],                                 // shoulders, rounding
      [1.48, 0.145 - 0.018 * f, 0.078, 0.004, 0], [1.503, 0.1, 0.062, 0.008, 0], [1.525, 0.055, 0.048, 0.01, 0],                 // into the neck
    ];
    const pos = [], col = [], idx = [], ct = new THREE.Color(top), cb = new THREE.Color(bottom);
    for (const r of R) for (let j = 0; j <= n; j++) {
      const a = j / n * Math.PI * 2, c = r[4] ? cb : ct;
      pos.push(Math.cos(a) * r[1], r[0], r[3] + Math.sin(a) * r[2]); col.push(c.r, c.g, c.b);
    }
    const row = n + 1;
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) {
      const A = i * row + j, B = A + 1, C = A + row, D = C + 1;
      idx.push(A, C, B, B, C, D);
    }
    const bot = pos.length / 3; pos.push(0, 0.81, 0.004); col.push(cb.r, cb.g, cb.b);
    const tp = pos.length / 3; pos.push(0, 1.535, 0.01); col.push(ct.r, ct.g, ct.b);
    const last = (R.length - 1) * row;
    for (let j = 0; j < n; j++) { idx.push(bot, j, j + 1); idx.push(tp, last + j + 1, last + j); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    // where the surface is at height y: front z (negative), back z, half width
    const at = y => { let i = 0; while (i < R.length - 2 && R[i + 1][0] < y) i++; const p = R[i], q = R[i + 1], t = Math.min(1, Math.max(0, (y - p[0]) / ((q[0] - p[0]) || 1))); const hw = p[1] + (q[1] - p[1]) * t, hd = p[2] + (q[2] - p[2]) * t, zo = p[3] + (q[3] - p[3]) * t; return { hw, hd, zo, front: zo - hd, back: zo + hd }; };
    return { geo: g.toNonIndexed(), at };
  }
  // The face pass (2026-11-24, the user: "more effort into the model design... more advanced, more edges and better looking.
  // Most importantly the face"). The skull, jaw and chin are one sculpted surface turned ring by ring (HEAD_ROWS: [y, half
  // width, front depth, back depth] in the head group's metres, a superellipse per ring so the face is flatter than the back
  // of the head), then shaped by bumps on the front: brow ridge, eye sockets, cheekbones, the muzzle round the mouth, the
  // chin and the groove under the lower lip. Vertex colours carry the soft parts: a blush on the cheeks, shade in the eye
  // sockets and under the brow. headZ(x, y, f) = the front surface at (x, y): the eyes, brows, nose and lips sit on it.
  // look.fig narrows the jaw a little (f quantised to 0 / 0.5 / 1 so passers-by share a few cached shapes per skin).
  const HEAD_ROWS = [
    [0.004, 0.022, 0.072, 0.02], [0.016, 0.04, 0.097, 0.034], [0.03, 0.054, 0.104, 0.047], [0.046, 0.065, 0.105, 0.059],
    [0.062, 0.074, 0.106, 0.071], [0.08, 0.083, 0.106, 0.084], [0.1, 0.091, 0.106, 0.095], [0.118, 0.095, 0.104, 0.101],
    [0.136, 0.0965, 0.102, 0.104], [0.154, 0.096, 0.104, 0.106], [0.172, 0.092, 0.1, 0.106], [0.19, 0.085, 0.092, 0.102],
    [0.207, 0.074, 0.08, 0.092], [0.222, 0.058, 0.063, 0.076], [0.234, 0.037, 0.04, 0.05], [0.2405, 0.012, 0.013, 0.017],
  ];
  const HEAD_ZC = 0.005, HEAD_E = 0.9, HEAD_EF = 0.8;
  const gss = (x, y, x0, y0, sx, sy) => Math.exp(-((x - x0) / sx) * ((x - x0) / sx) - ((y - y0) / sy) * ((y - y0) / sy));
  // how far the front of the face moves forward (negative z) at (x, y), before the ring's own curve
  function headBump(x, y) {
    const ax = Math.abs(x);
    return -0.005 * Math.exp(-((y - 0.152) / 0.012) * ((y - 0.152) / 0.012)) * Math.exp(-Math.pow(x / 0.07, 4))   // brow ridge
      + 0.007 * gss(ax, y, 0.04, 0.128, 0.022, 0.016)                                                               // eye sockets
      - 0.004 * gss(ax, y, 0.058, 0.098, 0.02, 0.02)                                                                // cheekbones
      - 0.003 * gss(x, y, 0, 0.068, 0.035, 0.03)                                                                    // muzzle
      - 0.004 * gss(x, y, 0, 0.022, 0.022, 0.014)                                                                   // chin
      + 0.0025 * gss(x, y, 0, 0.04, 0.025, 0.006);                                                                  // under the lower lip
  }
  function headRow(y, f) {
    const R = HEAD_ROWS;
    let i = 0; while (i < R.length - 2 && R[i + 1][0] < y) i++;
    const p = R[i], q = R[i + 1], t = Math.min(1, Math.max(0, (y - p[0]) / (q[0] - p[0])));
    const jaw = 1 - 0.07 * f * Math.min(1, Math.max(0, (0.11 - y) / 0.08));
    return [(p[1] + (q[1] - p[1]) * t) * jaw, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t];
  }
  function headZ(x, y, f) {
    const r = headRow(y, f || 0), s = Math.min(0.999, Math.pow(Math.min(1, Math.abs(x) / r[0]), 1 / HEAD_E)), c = Math.sqrt(1 - s * s);
    return HEAD_ZC - r[1] * Math.pow(c, HEAD_EF) + headBump(x, y) * c;
  }
  const headCache = new Map();
  function headGeo(skin, f, n) {
    const fq = Math.round(f * 2) / 2, key = skin + '|' + fq + '|' + n;
    if (headCache.has(key)) return headCache.get(key);
    const R = HEAD_ROWS, pos = [], col = [], idx = [], base = new THREE.Color(skin), blush = new THREE.Color(0xe0806a), c = new THREE.Color();
    const row = n + 1;
    for (const r0 of R) {
      const [hw, fd, bd] = headRow(r0[0], fq), y = r0[0];
      for (let j = 0; j <= n; j++) {
        const th = j / n * Math.PI * 2, s = Math.sin(th), cs = Math.cos(th);   // th = 0 at the back: the seam hides under the hair
        let x = hw * Math.sign(s) * Math.pow(Math.abs(s), HEAD_E), z;
        if (cs >= 0) z = HEAD_ZC + bd * Math.pow(cs, HEAD_E);
        else {
          const fw = -cs;
          z = HEAD_ZC - fd * Math.pow(fw, HEAD_EF) + headBump(x, y) * fw;
          x += Math.sign(x) * 0.003 * gss(Math.abs(x), y, 0.058, 0.098, 0.02, 0.02) * fw;          // cheekbones stand out a little sideways too
        }
        x *= 1 - 0.035 * Math.exp(-((y - 0.165) / 0.03) * ((y - 0.165) / 0.03)) * Math.max(0, Math.abs(s) - 0.6) / 0.4;   // temples
        pos.push(x, y, z);
        const front = Math.max(0, -cs), ax = Math.abs(x);
        c.copy(base).lerp(blush, 0.2 * gss(ax, y, 0.052, 0.09, 0.024, 0.02) * front);                                 // cheeks
        c.multiplyScalar(1 - 0.1 * gss(ax, y, 0.04, 0.132, 0.024, 0.018) * front - 0.05 * gss(ax, y, 0.03, 0.144, 0.03, 0.008) * front);  // sockets, under the brow
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const A = i * row + j, B = A + 1, C2 = A + row, D2 = C2 + 1; idx.push(A, B, C2, B, D2, C2); }
    const bot = pos.length / 3; pos.push(0, -0.002, -0.028); col.push(base.r, base.g, base.b);
    const top = pos.length / 3; pos.push(0, 0.2425, 0.012); col.push(base.r, base.g, base.b);
    const last = (R.length - 1) * row;
    for (let j = 0; j < n; j++) { idx.push(bot, j + 1, j); idx.push(top, last + j, last + j + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const out = g.toNonIndexed();
    if (headCache.size > 80) headCache.clear();
    headCache.set(key, out);
    return out;
  }
  W.headZ = headZ;
  // ---- roller skates (2026-12-16, the user: "let's give everyone 4 wheel (2 by 2) roller skates"): a laced high boot on a
  // plate, two trucks, four wheels side by side in pairs, a toe stop. Modelled for a foot SKATE.W wide and SKATE.L long with
  // the sole at y = 0 and the middle of the foot at z = 0 (toes to -z); the wheels touch the ground SKATE.H below the sole.
  // Built figures wear it on footL / footR (buildPerson), realistic models on their foot bones, stretched to fit (wearSkates).
  const SKATE = { W: 0.112, L: 0.262, H: 0.092 };
  const SKATE_COLS = [[0xf4f1ea, 0xff5c8a], [0xf4f1ea, 0x38bdf8], [0x24262e, 0xe8453c], [0x7fd1c7, 0xffc21f], [0xef6aa5, 0xf4f1ea], [0x2b6cb0, 0xff8a3d], [0xc98a4b, 0x7b52c7], [0x7b52c7, 0x8fe36b]];   // [boot, wheels]
  const skateGeos = new Map();
  function loft(m, col, rings, n) {   // a skin over closed rings of n points ({x, y, z}), the last one capped
    const pos = [], ix = [];
    for (const r of rings) for (let j = 0; j < n; j++) { const p = r(j / n * Math.PI * 2); pos.push(p[0], p[1], p[2]); }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
    for (const [i0, flip] of [[0, true], [(rings.length - 1) * n, false]]) for (let j = 1; j < n - 1; j++) ix.push(i0, i0 + (flip ? j + 1 : j), i0 + (flip ? j : j + 1));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    m.add(g, col);
  }
  // one soft line on a face (2026-12-31, smooth brows, lids and lips): n + 1 rings of k points along f(t) = [x, y, z, ry, rz], x growing (flip: falling);
  // down: a line that runs downwards, its rings lie flat
  const strand = (m, col, n, k, f, flip, down) => loft(m, col, Array.from({ length: n + 1 }, (_, i) => { const p = f(i / n), q = flip ? -1 : 1; return down ? a => [p[0] + Math.cos(a) * p[3], p[1], p[2] + Math.sin(a) * p[4]] : a => [p[0], p[1] + Math.cos(a) * p[3], p[2] + Math.sin(a) * p[4] * q]; }), k);
  // an eyelid: the piece of a shell round the eyeball above (up) or below the line lo(a), a = -1..1 from corner to corner
  function lidShell(m, col, ex, ey, ez, R, n, lo, up) {
    const pos = [], ix = [], V = 4, s = up ? 1 : -1;
    for (let v = 0; v <= V; v++) for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1, az = a * 1.45, e0 = lo(a), el = e0 + (1.5 - e0) * v / V, k = v ? 1 : 0.985; pos.push(ex + Math.sin(az) * Math.cos(el) * R[0] * k, ey + s * Math.sin(el) * R[1] * k, ez - Math.cos(az) * Math.cos(el) * R[2] * k); }
    for (let v = 0; v < V; v++) for (let i = 0; i < n; i++) { const a = v * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (up) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); m.add(g, col);
  }
  function skateGeo(boot, wheel) {
    const key = boot + '|' + wheel;
    let g = skateGeos.get(key);
    if (g) return g;
    const m = new Merge(), n = LOW ? 8 : 14, W2 = SKATE.W / 2, sole = 0x5b4030, metal = 0xb9c0c8, sgn = v => (v < 0 ? -1 : 1);
    // the boot: cross-sections from heel to toe, [z, half width, height], flat underneath; then the cuff round the ankle
    m.as(9);
    loft(m, boot, [[0.128, 0.55, 0.06], [0.12, 0.8, 0.092], [0.085, 0.9, 0.112], [0.04, 0.88, 0.112], [0, 0.92, 0.098], [-0.045, 1, 0.08], [-0.085, 0.98, 0.066], [-0.115, 0.82, 0.054], [-0.13, 0.5, 0.036]]
      .map(([z, w, h]) => a => { const c = Math.cos(a), s = Math.sin(a); return [sgn(c) * Math.pow(Math.abs(c), 0.75) * w * W2, s < 0 ? 0 : Math.pow(s, 0.8) * h, z]; }).reverse(), n);
    loft(m, boot, [[0.06, 0.054, 0.07, 0.05], [0.1, 0.059, 0.074, 0.05], [0.14, 0.061, 0.074, 0.05], [0.172, 0.064, 0.076, 0.05], [0.18, 0.058, 0.07, 0.05]].map(([y, rx, rz, z]) => a => [Math.cos(a) * rx, y, z - Math.sin(a) * rz]), n);
    m.add(CYL, wheel, 0, 0.168, 0.05, 0, 0, 0, 0.134, 0.016, 0.158);                                     // a stripe round the top, in the wheels' colour
    m.as(6); m.box(0.034, 0.008, 0.1, 0xf4f1ea, 0, 0.094, -0.03, -0.42);                                   // tongue and laces
    if (!LOW) for (let k = 0; k < 4; k++) m.box(0.05, 0.006, 0.008, boot === 0xf4f1ea ? 0x9a9a9a : 0xfafafa, 0, 0.111 - k * 0.0105, 0.004 - k * 0.023, -0.42);
    m.as(0); m.box(SKATE.W * 0.9, 0.014, 0.17, sole, 0, -0.005, -0.04); m.box(SKATE.W * 0.8, 0.02, 0.07, sole, 0, -0.008, 0.088);   // sole and heel
    m.as(3); m.box(0.052, 0.01, 0.235, metal, 0, -0.02, 0);                                                 // the plate
    for (const z of [-0.078, 0.082]) {
      m.box(0.034, 0.03, 0.034, metal, 0, -0.036, z, 0.3); m.add(CYL8, 0x8a9099, 0, -SKATE.H + 0.031, z, 0, 0, Math.PI / 2, 0.012, 0.128, 0.012);   // truck and axle
      for (const sx of [-1, 1]) {
        m.as(9); m.add(LOW ? CYL8 : CYL, wheel, sx * 0.046, -SKATE.H + 0.031, z, 0, 0, Math.PI / 2, 0.062, 0.034, 0.062);
        m.as(3); m.add(CYL8, 0xe9edf0, sx * 0.0625, -SKATE.H + 0.031, z, 0, 0, Math.PI / 2, 0.028, 0.006, 0.028);   // hub
      }
    }
    m.as(9); m.add(CYL8, wheel, 0, -0.045, -0.128, -0.55, 0, 0, 0.036, 0.034, 0.036);                       // toe stop
    g = shared(m.build()); skateGeos.set(key, g);
    return g;
  }
  // which pair: your own shoes' colour for the boot when you chose one, else one of SKATE_COLS by the look's seed
  function skateFor(look, npc) {
    const c = SKATE_COLS[(look.hs || 0) % SKATE_COLS.length];
    const boot = npc || look.shoe == null ? c[0] : look.shoe;
    return skateGeo(boot, colGap(boot, c[1]) < 0.15 ? 0xff5c8a : c[1]);   // never wheels the colour of the boot
  }
  // A person, facing -z. userData: {body, head, legL, legR, kneeL, kneeR, footL, footR (the skates), lift, armL, armR, elbowL, elbowR, handL, handR, prop}:
  // the body group holds a head and four limbs, each limb a pivot with a second pivot (knee / elbow) inside, so people can
  // walk, run, sit, pedal, wave and dance; handR/handL are in the palm (weapons attach there).
  // look: {skin, hair, shirt, pants, shoe, h, build, fig 0-1 (straight -> curvy), eye, style | long + hs, sleeve: 'short' |
  //   'long' | 'none', shorts, dress, hat, beanie, crown, glasses, beard, bag, apron, cape, coat, scarf, stripes, logo, phones,
  //   collar, tie, tuck, mood: 'angry', silly (one of W.SILLY)}. npc: true = only the big parts cast shadows.
  // surface classes for a person's parts, by colour (cft-gfx: skin, hair strands, cloth weave, glossy eyes)
  function personKOF(look) {
    const t = { raw: 6 }, h = c => _c.set(c).getHex();
    for (const c of [look.shirt, look.pants, look.coat, look.scarf, look.apron, look.cape, look.stripes, look.tie]) if (c != null) t[h(c)] = 6;
    if (look.shoe != null) t[h(look.shoe)] = 9; else t[0x222222] = 9;
    if (look.bag != null) t[h(look.bag)] = 9;
    if (look.hair != null) t[h(look.hair)] = 7;
    t[0xffffff] = 5; t[0x111111] = 5;
    if (look.skin != null) t[h(look.skin)] = 4;
    return t;
  }
  W.person = function (look, npc) {
    look = look || W.randomLook(Math.random() * 1e6 | 0);
    let g;
    if (!GFX) g = buildPerson(look, npc);
    else { const prev = Merge.KOF; Merge.KOF = personKOF(look); try { g = buildPerson(look, npc); } finally { Merge.KOF = prev; } }
    if (look.model && modelEntry(look.model)) wearModel(g, look.model, look.mk, look);   // a cast member or a townsperson (see "the cast as real people")
    if (npc && MO) g.userData.gait = MO.gait();   // everybody rolls along in their own way
    return g;
  };
  function buildPerson(look, npc) {
    const P = npc ? (LOW ? PRIM_LO : PRIM_MID) : (LOW ? PRIM_MID : PRIM_HI);
    const { sph: P_SPH, sm: P_SM, cap: P_CAP, dome: P_DOME, skirt: P_SKIRT, ring: P_RING } = P;
    const g = new THREE.Group(), body = new THREE.Group(), lift = new THREE.Group();   // lift: the height of the skates under everything
    lift.position.y = SKATE.H; g.add(lift); lift.add(body);
    const skin = look.skin, hair = look.hair, shirt = look.coat || look.shirt, pants = look.pants;
    const kid = W.isKid(look), f = look.fig != null ? look.fig : 0.5, silly = look.silly || null;
    const part = (m, shadow) => { const mesh = m.mesh(); mesh.castShadow = !LOW && (shadow || !npc); return mesh; };
    // ---- torso
    const T = torsoGeo(look, P.seg + 2, shirt, look.dress ? shirt : pants), at = T.at;
    const t = new Merge();
    t.addRaw(T.geo);
    t.add(CYL8, skin, 0, 1.51, 0.005, 0, 0, 0, 0.1, 0.12, 0.092);                                          // neck
    const tucked = look.tuck != null ? look.tuck : !((look.hs || 0) % 2);
    if (look.dress) t.add(P_SKIRT, shirt, 0, 0.79, 0.004, 0, 0, 0, 0.62, 0.48, 0.5);
    else if (!look.coat) {
      const w = at(1.02);
      if (tucked) { t.add(P_RING, shade(pants, 0.45), 0, 1.02, w.zo, 0, 0, 0, w.hw * 2 + 0.012, 0.04, w.hd * 2 + 0.012); t.box(0.035, 0.03, 0.01, 0xc9ced3, 0, 1.02, w.front - 0.008); }
      else { const h = at(1.0); t.add(P_RING, shirt, 0, 0.995, h.zo, 0, 0, 0, h.hw * 2 + 0.02, 0.05, h.hd * 2 + 0.02); }  // an untucked hem
    }
    if (look.coat) { // a coat: skirts to the knee, lapels, buttons
      const h = at(0.97), c = at(1.3);
      t.add(P_SKIRT, look.coat, 0, 0.8, h.zo, 0, 0, 0, h.hw * 3.4, 0.4, h.hd * 3.6);
      t.box(0.05, 0.2, 0.012, shade(look.coat, 0.75), -0.045, 1.37, c.front - 0.004, 0, 0, -0.25); t.box(0.05, 0.2, 0.012, shade(look.coat, 0.75), 0.045, 1.37, c.front - 0.004, 0, 0, 0.25);
      for (const y of [1.2, 1.1, 1.0]) t.add(P_SM, shade(look.coat, 0.5), 0.02, y, at(y).front - 0.004, 0, 0, 0, 0.018, 0.018, 0.01);
    }
    if (look.stripes) for (const y of [1.18, 1.3]) { const w = at(y); t.add(P_RING, look.stripes, 0, y, w.zo, 0, 0, 0, w.hw * 2 + 0.01, 0.045, w.hd * 2 + 0.01); }
    if (look.logo && !look.apron && !look.tie) t.add(P_SM, look.logo, 0.035, 1.3, at(1.3).front + 0.002, 0, 0, 0, 0.07, 0.07, 0.016);
    if (look.collar || look.tie) { const z = at(1.49).front - 0.006; t.box(0.065, 0.045, 0.025, 0xf4f1ea, -0.035, 1.485, z, 0, 0, 0.5); t.box(0.065, 0.045, 0.025, 0xf4f1ea, 0.035, 1.485, z, 0, 0, -0.5); }
    if (look.collar && !look.tie && !look.coat && !look.apron && !npc && !LOW) for (const y of [1.42, 1.34, 1.26, 1.18]) t.add(P_SM, shade(shirt, 0.6), 0, y, at(y).front - 0.003, 0, 0, 0, 0.014, 0.014, 0.006);   // shirt buttons
    if (look.tie) { const z = at(1.3).front - 0.008; t.box(0.045, 0.28, 0.012, look.tie, 0, 1.3, z, 0.08); t.box(0.05, 0.045, 0.02, look.tie, 0, 1.45, at(1.45).front - 0.008); }
    if (look.apron) { t.box(0.3, 0.56, 0.018, look.apron, 0, 1.08, at(1.15).front - 0.012); t.box(0.22, 0.03, 0.018, look.apron, 0, 1.38, at(1.38).front - 0.01); }
    if (look.cape) t.box(0.4, 0.82, 0.025, look.cape, 0, 1.08, at(1.3).back + 0.03, -0.08);
    if (look.scarf) { t.add(P_RING, look.scarf, 0, 1.49, 0.01, 0, 0, 0, 0.21, 0.075, 0.19); t.box(0.07, 0.26, 0.025, look.scarf, 0.05, 1.36, at(1.36).front - 0.012); }
    if (look.bag) { // a backpack with straps
      const bz = at(1.25).back;
      t.add(P_CAP, look.bag, 0, 1.24, bz + 0.07, 0, 0, 0, 0.27, 0.17, 0.15);
      t.add(P_SM, shade(look.bag, 0.75), 0, 1.15, bz + 0.15, 0, 0, 0, 0.18, 0.13, 0.05);
      for (const sx of [-1, 1]) t.box(0.035, 0.3, 0.012, shade(look.bag, 0.6), sx * 0.095, 1.27, at(1.27).front - 0.006, -0.12);
    }
    if (silly === 'duckring') { const w = at(1.06); t.add(DUCK_RING, 0xffd23f, 0, 1.0, w.zo, 0, 0, 0, w.hw * 2 + 0.16, 0.6, w.hd * 2 + 0.2); t.add(P_SM, 0xffd23f, 0, 1.1, w.front - 0.1, 0, 0, 0, 0.11, 0.11, 0.11); t.add(P_SM, 0xff8a3d, 0, 1.09, w.front - 0.17, 0, 0, 0, 0.06, 0.03, 0.06); t.add(P_SM, 0x1c1a24, 0.03, 1.13, w.front - 0.14, 0, 0, 0, 0.015, 0.015, 0.01); t.add(P_SM, 0x1c1a24, -0.03, 1.13, w.front - 0.14, 0, 0, 0, 0.015, 0.015, 0.01); }
    if (silly === 'baguette') { t.add(P_CAP, 0xd9a35b, -0.17, 1.2, -0.02, 1.25, 0, 0.12, 0.055, 0.2, 0.055); for (let k = -1; k <= 1; k++) t.box(0.012, 0.012, 0.05, 0xf0d29a, -0.17, 1.2 + k * 0.07 * 0.32, -0.02 - k * 0.07 * 0.95 - 0.03, 0.4); }
    body.add(part(t, true));
    // ---- head (its own group: it turns and nods). Skull, jaw and chin; the face sits on their curve.
    const head = new THREE.Group();
    head.position.set(0, 1.535, 0);
    if (kid) head.scale.setScalar(1.22);
    body.add(head);
    const hm = new Merge(), dark = 0x1c1a24, angry = look.mood === 'angry', eye = look.eye != null ? look.eye : EYES[(look.hs || 0) % EYES.length];
    const lip = mix(skin, 0xa84848, 0.38), lid = shade(skin, 0.94), hi = !npc && !LOW;   // hi = you and the cast: every detail
    const fz = (x, y) => headZ(x, y, f);   // the face's front surface here
    const old = shade(hair, 1) === 0x8a8a8a || shade(hair, 1) === 0xd9d4cc, lashes = !look.beard && (f > 0.55 || !!look.long || look.style === 1 || look.style === 3 || look.style === 6);
    const skinK = Merge.KOF && Merge.KOF[_c.set(skin).getHex()];
    hm.as(skinK || 0); hm.addRaw(headGeo(skin, f, npc ? (LOW ? 12 : 20) : (LOW ? 20 : 40))); hm.k = null;   // skull, jaw, cheeks, chin: one sculpted surface
    for (const sx of [-1, 1]) {   // ears: rim, the hollow inside, the lobe
      hm.add(P_SM, shade(skin, 0.95), sx * 0.095, 0.112, 0.012, 0, sx * 0.25, 0, 0.022, 0.056, 0.036);
      hm.add(P_SM, shade(skin, 0.74), sx * 0.104, 0.114, 0.01, 0, sx * 0.25, 0, 0.008, 0.034, 0.02);
      if (hi) hm.add(P_SM, shade(skin, 0.97), sx * 0.099, 0.082, 0.014, 0, 0, 0, 0.014, 0.017, 0.015);
    }
    // nose: bridge, tip, wings and nostrils
    const NS = hi ? 12 : LOW ? 4 : 7, NK = hi ? 10 : LOW ? 5 : 7;   // steps along a line of the face, points round it
    strand(hm, skin, NS, NK + 2, t => { const y = 0.137 - 0.0525 * t, e = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)), w = 0.0045 + 0.0078 * t * t, tip = t > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.86) / 0.14) ** 2)) : 1; return [0, y, fz(0, y) + 0.0035 - 0.0065 * t * t, w * Math.max(0.45, Math.min(1, e * 2.2)) * tip, (0.0065 + 0.0065 * t) * tip]; }, false, true);   // bridge and tip in one piece
    for (const sx of [-1, 1]) {
      hm.add(P_SM, skin, sx * 0.0102, 0.0838, fz(0.0102, 0.0838) + 0.0008, 0, sx * 0.35, sx * 0.3, 0.0125, 0.0115, 0.0165);
      hm.add(P_SM, shade(skin, 0.4), sx * 0.0075, 0.0785, fz(0.0075, 0.0785) - 0.0045, 0.3, 0, 0, 0.0075, 0.0035, 0.006);
    }
    for (const sx of [-1, 1]) {
      const ex = sx * 0.04, ey = 0.128, ez = fz(ex, ey) - 0.003;
      hm.add(P_SM, 0xf6f3ee, ex, ey, ez + 0.0015, 0, 0, 0, 0.034, 0.028, 0.026);                                      // eyeball
      hm.add(P_SM, shade(eye, 0.5), ex, ey - 0.001, ez - 0.0125, 0, 0, 0, 0.025, 0.026, 0.008);              // the dark ring round the iris
      hm.add(P_SM, eye, ex, ey - 0.001, ez - 0.0135, 0, 0, 0, 0.021, 0.022, 0.01);                          // iris
      if (hi) hm.add(P_SM, mix(eye, 0xffffff, 0.3), ex, ey - 0.001, ez - 0.0162, 0, 0, 0, 0.014, 0.015, 0.006);   // lighter flecks round the pupil
      hm.add(P_SM, dark, ex, ey - 0.001, ez - 0.0168, 0, 0, 0, 0.01, 0.011, 0.006);                         // pupil
      hm.add(P_SM, 0xffffff, ex + 0.006, ey + 0.006, ez - 0.0195, 0, 0, 0, 0.0065, 0.0065, 0.003);          // glints: a big one, a small one
      if (hi) hm.add(P_SM, 0xffffff, ex - 0.005, ey - 0.005, ez - 0.019, 0, 0, 0, 0.003, 0.003, 0.002);
      // lids that follow the eyeball, the lash line along the edge of the upper one
      const RL = [0.0182, 0.0152, 0.0146], z0 = ez + 0.0015, top = a => (angry ? 0.3 + 0.28 * sx * a : 0.62) * Math.sqrt(Math.max(0, 1 - a * a * 0.97)) + 0.03, low = a => 0.72 * Math.sqrt(Math.max(0, 1 - a * a * 0.97)) + 0.03;
      lidShell(hm, lid, ex, ey, z0, RL, NS, top, true); lidShell(hm, shade(skin, 0.97), ex, ey, z0, RL, NS, low, false);
      strand(hm, dark, NS, 5, t => { const a = t * 1.96 - 0.98, el = top(a), az = a * 1.45, out = sx * a, w = 0.0008 + 0.0011 * Math.sqrt(Math.max(0, 1 - a * a)) + (out > 0 ? 0.0005 * out : 0); return [ex + Math.sin(az) * Math.cos(el) * 0.0187, ey + Math.sin(el) * 0.0155, z0 - Math.cos(az) * Math.cos(el) * 0.0151, w, w]; });
      if (lashes) strand(hm, dark, 4, 5, t => [ex + sx * (0.0165 + 0.009 * t), ey + 0.0015 + 0.006 * t * t, z0 - 0.0035 + 0.005 * t, 0.0014 * (1 - t * 0.85), 0.0013 * (1 - t * 0.85)], sx < 0);   // a flick at the outer corner
      if (old) hm.box(0.016, 0.0025, 0.003, shade(skin, 0.8), ex + sx * 0.03, ey - 0.006, fz(ex + sx * 0.03, ey - 0.006) - 0.0005, 0, sx * 0.6, sx * 0.4);   // crow's feet
      // brows: three tapered pieces along an arch (angry: low and slanted in)
      const bc = shade(hair, 0.78), bt = look.beard || (!look.long && f < 0.4) ? 1.25 : 1;
      strand(hm, bc, NS, NK, t => { const x = 0.0135 + 0.052 * t, y = angry ? 0.1435 + 0.0165 * Math.sin(t * 1.75) : 0.1545 + 0.0085 * Math.sin(Math.PI * Math.pow(t, 0.8)) - 0.003 * t, w = bt * (0.0008 + 0.0042 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * Math.pow(t, 0.72))), 0.8)); return [sx * x, y, fz(x, y) - 0.0012, w, 0.0008 + w * 0.42]; }, sx < 0);   // one brow, thick near the nose, thin at the temple
    }
    // freckles (fair skin, one in four) and laugh lines (grey hair)
    if (((look.hs || 0) % 4 === 1) && _c.set(skin).getHSL({}).l > 0.68) for (let k = 0; k < (hi ? 9 : 5); k++) {
      const sx = k % 2 ? 1 : -1, fx = sx * (0.03 + hash(k * 7 + (look.hs || 0)) * 0.035), fy = 0.098 + hash(k * 13 + 3) * 0.018;
      hm.add(P_SM, shade(skin, 0.8), fx, fy, fz(fx, fy) + 0.0004, 0, 0, 0, 0.0032, 0.0032, 0.002);
    }
    if (old) for (const sx of [-1, 1]) hm.box(0.0035, 0.032, 0.004, shade(skin, 0.82), sx * 0.033, 0.072, fz(sx * 0.033, 0.072) - 0.0004, 0, 0, sx * 0.38);
    if (look.beard) { // a beard following the jaw, a moustache in two halves
      hm.add(P_SPH, hair, 0, 0.044, -0.03, 0, 0, 0, 0.152 - 0.012 * f, 0.1, 0.152);
      hm.add(P_SM, hair, 0, 0.022, fz(0, 0.022) + 0.006, 0, 0, 0, 0.06, 0.05, 0.04);
      for (const sx of [-1, 1]) hm.add(P_SM, hair, sx * 0.018, 0.071, fz(0.018, 0.071) - 0.002, 0, 0, -sx * 0.25, 0.042, 0.016, 0.018);
    }
    if (!look.beard || angry) {   // lips: a cupid's bow on top, a fuller lower lip, the line between them, smile corners
      const mz = fz(0, 0.058) + 0.001;
      const LX = 0.0245, bend = angry ? -0.0042 : look.beard ? 0 : 0.0036, ly = u => 0.0568 + bend * u * u * (0.4 + 0.6 * u * u), at = u => fz(Math.abs(u) * LX, 0.057) + 0.0012;   // the line between the lips, u = -1..1
      const LN = NS + (hi ? 6 : 2), env = u => Math.pow(Math.max(0, 1 - u * u), 0.62);
      strand(hm, lip, LN, NK, t => { const u = t * 2 - 1, w = 0.0004 + (0.0036 + 0.0013 * Math.exp(-(((Math.abs(u) - 0.3) / 0.2) ** 2)) - 0.0007 * Math.exp(-((u / 0.12) ** 2))) * env(u); return [u * LX, ly(u) + w * 0.92, at(u) + 0.0004, w, 0.0006 + 0.0062 * env(u)]; });   // a cupid's bow
      strand(hm, shade(lip, 1.08), LN, NK, t => { const u = t * 2 - 1, w = 0.0004 + 0.0062 * Math.pow(Math.max(0, 1 - u * u), 0.8); return [u * LX * 0.95, ly(u) - w * 0.95, at(u) + 0.0004, w, 0.0006 + 0.0068 * env(u)]; });
      strand(hm, shade(lip, 0.5), LN, 5, t => { const u = (t * 2 - 1) * 1.06; return [u * LX, ly(u), at(Math.min(1, Math.abs(u))) - 0.0052 * env(u) + 0.0002, 0.0005 + 0.0006 * env(u), 0.0016]; });
    }
    const gl = look.glasses || silly === 'nosegl';
    if (gl) {
      const fr = silly === 'nosegl' ? 0x111111 : dark, th = silly === 'nosegl' ? 0.01 : 0.006;
      for (const sx of [-1, 1]) {
        const x = sx * 0.041;
        hm.box(0.054, th, th, fr, x, 0.147, -0.108); hm.box(0.054, th, th, fr, x, 0.111, -0.108);
        hm.box(th, 0.036, th, fr, x - 0.027, 0.129, -0.108); hm.box(th, 0.036, th, fr, x + 0.027, 0.129, -0.108);
        hm.box(0.005, 0.005, 0.11, fr, sx * 0.094, 0.135, -0.055);
      }
      hm.box(0.022, 0.005, 0.005, fr, 0, 0.133, -0.11);
    }
    // ---- silly face and head extras (in the head's own coordinates)
    if (silly === 'nosegl') { hm.add(P_SM, 0xf2a3a3, 0, 0.09, -0.125, 0, 0, 0, 0.055, 0.05, 0.06); hm.box(0.1, 0.02, 0.02, 0x222222, 0, 0.069, -0.11); for (const sx of [-1, 1]) hm.box(0.05, 0.02, 0.016, 0x222222, sx * 0.041, 0.164, -0.104, 0, 0, -sx * 0.15); }
    if (silly === 'stache') { hm.box(0.1, 0.024, 0.022, hair === 0xd9d4cc ? 0xd9d4cc : 0x2b1a10, 0, 0.073, -0.11); for (const sx of [-1, 1]) { hm.add(P_SM, 0x2b1a10, sx * 0.06, 0.08, -0.106, 0, 0, 0, 0.035, 0.03, 0.022); hm.add(P_SM, 0x2b1a10, sx * 0.078, 0.098, -0.1, 0, 0, 0, 0.022, 0.022, 0.016); } }
    if (silly === 'flower') { const fx = 0.088, fy = 0.17, fz = 0.03; for (let k = 0; k < 5; k++) { const a = k * 1.2566; hm.add(P_SM, 0xff6fa8, fx + 0.012, fy + Math.cos(a) * 0.024, fz + Math.sin(a) * 0.024, 0, 0, 0, 0.012, 0.026, 0.026); } hm.add(P_SM, 0xffd23f, fx + 0.02, fy, fz, 0, 0, 0, 0.014, 0.022, 0.022); }
    // hair, hats, the crown and headphones: built round the old big head, then fitted to the new skull
    const hr = new Merge();
    const style = look.style != null ? look.style : (look.long ? LONG_HAIR[(look.hs || 0) % LONG_HAIR.length] : SHORT_HAIR[(look.hs || 0) % SHORT_HAIR.length]);
    const beanie = look.beanie || (silly === 'propeller' ? 0xe8453c : null);
    const covered = look.hat || beanie || silly === 'cone' || silly === 'party';
    const wp = HAIR && !opts.plainhair && HAIR.pick(look), noCap = wp && !wp.cover;   // a crazy hairdo brings its own cap: no plain one under it
    if (noCap) { /* wearHair, below */ }
    else if (style === 4) hr.add(P_SPH, hair, 0, 0.26, 0.035, 0, 0, 0, covered ? 0.44 : 0.53, covered ? 0.38 : 0.48, 0.49);
    else if (style === 7) { hr.add(P_SM, hair, -0.175, 0.2, 0.04, 0, 0, 0, 0.1, 0.17, 0.26); hr.add(P_SM, hair, 0.175, 0.2, 0.04, 0, 0, 0, 0.1, 0.17, 0.26); hr.add(P_SM, hair, 0, 0.16, 0.16, 0, 0, 0, 0.32, 0.22, 0.1); }
    else {
      hr.add(P_DOME, hair, 0, 0.17, 0.012, 0.5, 0, 0, 0.405, 0.44, 0.415);                              // the cap of hair, tipped back off the forehead
      if (!covered && style !== 5) hr.add(P_SM, hair, style === 8 ? -0.05 : 0, 0.325, -0.105, 0.55, 0, style === 8 ? 0.35 : 0, 0.33, 0.1, 0.2);   // a fringe
    }
    if (!noCap && style === 1) { hr.add(P_CAP, hair, 0, 0, 0.14, 0.12, 0, 0, 0.38, 0.27, 0.16); hr.add(P_CAP, hair, -0.18, 0.06, 0.03, 0, 0, 0, 0.09, 0.2, 0.17); hr.add(P_CAP, hair, 0.18, 0.06, 0.03, 0, 0, 0, 0.09, 0.2, 0.17); }
    if (!noCap && style === 2) hr.add(P_SM, hair, 0, 0.39, 0.1, 0, 0, 0, 0.18, 0.17, 0.18);
    if (!noCap && style === 3) { hr.add(P_SM, hair, 0, 0.31, 0.2, 0, 0, 0, 0.1, 0.1, 0.1); hr.add(P_CAP, hair, 0, 0.14, 0.29, 0.5, 0, 0, 0.1, 0.18, 0.1); }
    if (!noCap && style === 5 && !covered) for (let k = 0; k < 5; k++) hr.add(CONE, hair, 0, 0.405 - Math.abs(k - 2) * 0.012, -0.12 + k * 0.068, -0.5 + k * 0.25, 0, 0, 0.12, 0.18, 0.12);
    if (!noCap && style === 6) hr.add(P_CAP, hair, 0, 0.12, 0.075, 0, 0, 0, 0.45, 0.2, 0.31);
    if (look.hat) { hr.add(P_DOME, look.hat, 0, 0.235, 0.005, 0.1, 0, 0, 0.425, 0.39, 0.435); hr.add(P_SM, look.hat, 0, 0.272, -0.25, 0.1, 0, 0, 0.31, 0.035, 0.27); hr.add(P_SM, shade(look.hat, 0.7), 0, 0.43, 0.03, 0, 0, 0, 0.05, 0.03, 0.05); }
    if (beanie) { hr.add(P_DOME, beanie, 0, 0.21, 0.01, 0.3, 0, 0, 0.432, 0.46, 0.44); hr.add(P_RING, shade(beanie, 0.8), 0, 0.272, 0.012, 0.3, 0, 0, 0.437, 0.08, 0.445); if (silly !== 'propeller') hr.add(P_SM, 0xf4f1ea, 0, 0.46, 0.05, 0, 0, 0, 0.1, 0.1, 0.1); }
    if (look.crown) { // a cardboard crown, worn with pride
      hr.add(P_RING, 0xf2c14e, 0, 0.385, 0.01, 0, 0, 0, 0.32, 0.1, 0.32);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; hr.add(CONE, 0xf2c14e, Math.sin(a) * 0.145, 0.475, 0.01 - Math.cos(a) * 0.145, 0, 0, 0, 0.09, 0.12, 0.09); }
      hr.add(P_SM, 0xe8453c, 0, 0.385, -0.155, 0, 0, 0, 0.06, 0.06, 0.03);
    }
    if (look.phones) { hr.add(P_RING, 0x24262e, 0, 0.2, 0.01, 0, 0, Math.PI / 2, 0.44, 0.04, 0.42); for (const sx of [-1, 1]) hr.add(P_SM, look.phones, sx * 0.21, 0.15, 0.01, 0, 0, 0, 0.07, 0.15, 0.15); }
    hm.addMerge(hr, 0, 0.0316, 0.005, 0.5, 0.5625, 0.566);
    if (silly === 'party' && !look.crown && !look.hat) { hm.add(CONE, 0x7b52c7, 0.015, 0.31, 0, 0, 0, -0.22, 0.12, 0.17, 0.12); hm.add(P_RING, 0xffd23f, 0.007, 0.28, 0, 0, 0, -0.22, 0.095, 0.022, 0.095); hm.add(P_SM, 0xff6fa8, 0.035, 0.4, 0, 0, 0, 0, 0.04, 0.04, 0.04); }
    if (silly === 'cone' && !look.crown && !look.hat) { hm.add(CONE, 0xff6a1a, 0, 0.36, 0.005, 0, 0, 0, 0.17, 0.27, 0.17); hm.add(P_RING, 0xf4f1ea, 0, 0.35, 0.005, 0, 0, 0, 0.115, 0.035, 0.115); hm.box(0.2, 0.025, 0.2, 0xff6a1a, 0, 0.235, 0.005); }
    if (silly === 'antlers' && !look.crown) { hm.add(P_RING, 0x5b4636, 0, 0.215, 0.01, 0.15, 0, Math.PI / 2, 0.2, 0.015, 0.21); for (const sx of [-1, 1]) { seg(hm, TAPER, 0x8a5a2b, sx * 0.07, 0.22, 0.01, sx * 0.15, 0.37, 0.03, 0.014); seg(hm, TAPER, 0x8a5a2b, sx * 0.11, 0.29, 0.02, sx * 0.07, 0.36, -0.02, 0.008); seg(hm, TAPER, 0x8a5a2b, sx * 0.13, 0.33, 0.025, sx * 0.21, 0.37, 0.0, 0.008); } }
    head.add(part(hm, true));
    const wild = wearHair(g, look, head, { y: 0.127, z: 0.004, sx: 1.12, sy: 1.12, sz: 1.12 }, 1, null, LOW && npc);
    let prop = null;
    if (silly === 'propeller' && !look.crown && !look.hat) { // spins faster the faster they walk (W.animate)
      const pm = new Merge(); pm.add(CYL8, 0x33373f, 0, 0.0, 0, 0, 0, 0, 0.012, 0.05, 0.012); pm.box(0.2, 0.006, 0.035, 0xffd23f, 0.09, 0.025, 0, 0.3, 0, 0); pm.box(0.2, 0.006, 0.035, 0x2b6cb0, -0.09, 0.025, 0, -0.3, 0, 0); pm.add(P_SM, 0xe8453c, 0, 0.03, 0, 0, 0, 0, 0.025, 0.02, 0.025);
      prop = part(pm, false); prop.position.set(0, 0.272, 0.01); head.add(prop);
    }
    // ---- limbs: a pivot at the hip / shoulder, a second at the knee / elbow, a tip in the palm / sole
    const limb = (x, y, lenA, lenB, upper, lower, tipY) => {
      const pivot = new THREE.Group(); pivot.position.set(x, y, 0); body.add(pivot);
      const a = new Merge(); upper(a, lenA); pivot.add(part(a, true));
      const joint = new THREE.Group(); joint.position.set(0, -lenA, 0); pivot.add(joint);
      const b = new Merge(); lower(b, lenB); joint.add(part(b, false));
      const tip = new THREE.Group(); tip.position.set(0, tipY != null ? tipY : -lenB, 0); joint.add(tip);
      return [pivot, joint, tip];
    };
    const bare = look.dress || look.shorts, thighR = 0.09 + 0.006 * f, shinR = 0.064;
    const thigh = (m, len) => {
      m.add(P.thigh, look.dress || look.shorts ? skin : pants, 0, 0, 0, 0, 0, 0, thighR, len, thighR * 0.96);
      if (look.shorts && !look.dress) m.add(P.sleeve, pants, 0, 0, 0, 0, 0, 0, thighR * 1.08, len * 1.1, thighR * 1.05);
    };
    const shin = (m, len) => {
      m.add(P.shin, bare ? skin : pants, 0, 0, 0, 0, 0, 0, shinR, len, shinR * 1.02);
      if (bare) m.add(P_RING, 0xf4f1ea, 0, -len + 0.06, 0, 0, 0, 0, 0.085, 0.05, 0.085);                     // socks
    };
    const [legL, kneeL, footL] = limb(-0.092, 0.92, 0.44, 0.41, thigh, shin);
    const [legR, kneeR, footR] = limb(0.092, 0.92, 0.44, 0.41, thigh, shin);
    const skGeo = skateFor(look, npc);
    for (const ft of [footL, footR]) { const sk = new THREE.Mesh(skGeo, MAT.vc); sk.position.set(0, -0.07, -0.042); sk.castShadow = !LOW && !npc; ft.add(sk); }   // the ankle is 7 cm over the sole
    const sleeve = look.dress && look.sleeve == null ? 'none' : look.coat ? 'long' : look.sleeve || 'long';
    const armR0 = 0.059 - 0.005 * f, foreR = 0.049 - 0.004 * f;
    const upper = (m, len) => {
      m.add(P.upper, sleeve === 'long' ? shirt : skin, 0, 0, 0, 0, 0, 0, armR0, len, armR0 * 0.95);
      if (sleeve === 'short') m.add(P.sleeve, shirt, 0, 0, 0, 0, 0, 0, armR0 * 1.1, len, armR0 * 1.07);
    };
    const fore = (m, len) => {
      m.add(P.fore, sleeve === 'long' ? shirt : skin, 0, 0, 0, 0, 0, 0, foreR, len, foreR * 0.9);
      if (sleeve === 'long') m.add(P_RING, shade(shirt, 0.8), 0, -len + 0.03, 0, 0, 0, 0, foreR * 2.15, 0.035, foreR * 2.0);
      m.add(P_SM, skin, 0, -len - 0.045, -0.004, 0, 0, 0, 0.034, 0.09, 0.075);                               // palm (facing the thigh)
      if (hi) { // four fingers, slightly curled, the middle one longest; knuckles
        [[-0.023, 0.052], [-0.006, 0.058], [0.011, 0.054], [0.026, 0.044]].forEach(([fzz, fl]) => {
          m.add(FINGER, skin, 0, -len - 0.088 - fl * 0.5, fzz - 0.004, 0.18, 0, 0, 0.019, fl * 0.5, 0.018);
          m.add(P_SM, shade(skin, 0.97), 0.002, -len - 0.087, fzz - 0.002, 0, 0, 0, 0.022, 0.016, 0.019);
        });
      } else m.add(P_SM, skin, 0, -len - 0.108, -0.008, 0.12, 0, 0, 0.028, 0.075, 0.066);                     // fingers
      m.add(P_CAP, skin, 0, -len - 0.05, -0.038, 0.5, 0, 0, 0.022, 0.03, 0.022);                             // thumb
    };
    const sw = 0.19 - 0.018 * f;
    const [armL, elbowL, handL] = limb(-sw, 1.425, 0.29, 0.26, upper, fore, -0.26 - 0.075);
    const [armR, elbowR, handR] = limb(sw, 1.425, 0.29, 0.26, upper, fore, -0.26 - 0.075);
    armL.rotation.z = -ARM_Z; armR.rotation.z = ARM_Z;
    if (silly === 'balloon') { // a balloon on a string, held in the left hand
      const bm = new Merge(), bc = [0xe8453c, 0x2b6cb0, 0xffd23f, 0x2f9e6e, 0xef6aa5][(look.hs || 0) % 5];
      bm.box(0.004, 1.1, 0.004, 0xf4f1ea, 0, 0.55, 0); bm.add(P_SPH, bc, 0, 1.28, 0, 0, 0, 0, 0.32, 0.38, 0.32); bm.add(CONE, bc, 0, 1.08, 0, Math.PI, 0, 0, 0.05, 0.05, 0.05);
      const bal = part(bm, false); bal.castShadow = false; handL.add(bal); g.userData.balloon = bal;
    }
    let shield = null;
    if (look.shield) { shield = W.shieldMesh(look.shield.kind, look.shield.col); shield.position.set(-0.31, 1.0, 0.03); shield.rotation.y = Math.PI / 2; body.add(shield); if (shield.userData.umbrella) handL.add(shield.userData.at = new THREE.Object3D()); }   // (the empty one makes the hand slot follow a real model's palm)
    g.userData = Object.assign(g.userData || {}, { body, head, legL, legR, kneeL, kneeR, footL, footR, armL, armR, elbowL, elbowR, handL, handR, lift, liftH: SKATE.H, skGeo, phase: Math.random() * 6, kind: 'person', kid, shield, prop, silly, hair: wild });
    body.scale.x = 1 + ((look.build || 1) - 1) * 0.6;
    g.scale.setScalar((look.h || 1) * CHAR_K);
    return g;
  }
  // Walk / run / idle and the poses (sit, ground, ride, pedal, air, wave, dance) for anything made by W.person or W.animal.
  // Limbs hang down, so a positive rotation.x swings them forward; knees bend back (negative), elbows forward (positive).
  W.animate = function (g, speed, dt, pose) {
    const u = g.userData;
    if (u.kind === 'animal') {
      if (u.mm) { if (g.getWorldPosition(coatV).distanceToSquared(camera.position) < 4900) W.creatureStep(u.mm, dt, speed); return; }   // the sculpted dog or cat
      u.phase += dt * (4 + speed * 3);
      const a = Math.min(1, speed / 2) * 0.6;
      u.legs.forEach((l, i) => { l.rotation.x = Math.sin(u.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * a; });
      if (u.tail) u.tail.rotation.y = Math.sin(u.phase * 1.7) * 0.6;
      if (u.head && speed < 0.1) u.head.rotation.x = Math.max(0, Math.sin(u.phase * 0.5)) * 0.5;
      return;
    }
    if (u.mkind) { W.animateMonster(g, dt, speed); return; }   // a figment with a part in the story: the goose
    if (!u.legL) return;   // the snail, the goose, an odd machine: nothing to swing (2026-12-29: a filmed talk with the snail stopped here)
    if (u.prop) u.prop.rotation.y += dt * (5 + speed * 4);
    if (u.balloon) u.balloon.rotation.z = Math.sin((u.phase || 0) * 0.7) * 0.12;
    const L = u.legL.rotation, R = u.legR.rotation, KL = u.kneeL.rotation, KR = u.kneeR.rotation, AL = u.armL.rotation, AR = u.armR.rotation, EL = u.elbowL.rotation, ER = u.elbowR.rotation, B = u.body, H = u.head.rotation;
    L.y = R.y = L.z = R.z = 0; B.position.x = B.position.z = 0; if (u.footL) { u.footL.rotation.set(0, 0, 0); u.footR.rotation.set(0, 0, 0); } AL.z = -ARM_Z; AR.z = ARM_Z; AL.y = AR.y = 0; EL.y = EL.z = ER.y = ER.z = 0; B.rotation.set(0, 0, 0); H.x = H.y = H.z = 0; B.position.y = 0;
    if (pose && W.poses && W.poses[pose]) { W.poses[pose](u, dt); return; }   // cft-crowd.js: what passers-by do
    if (pose === 'sit') { L.x = R.x = 1.66; KL.x = KR.x = -1.66; B.position.y = -0.45; AL.x = AR.x = 0.35; EL.x = ER.x = 0.5; return; }
    if (pose === 'ground') { // on a blanket, legs crossed, hands in the lap
      u.phase += dt;
      L.x = R.x = 1.4; L.z = -0.55; R.z = 0.55; KL.x = KR.x = -2.0; B.position.y = -0.74; B.rotation.x = -0.06;
      AL.x = AR.x = 0.5; AL.z = -0.2; AR.z = 0.2; EL.x = ER.x = 0.9; H.y = Math.sin(u.phase * 0.5) * 0.35; H.x = Math.sin(u.phase * 0.31) * 0.08;
      return;
    }
    if (pose === 'pedal') u.phase += dt * speed * 1.15;   // the crank turns with it (W.rollRide)
    if (RIDE_FIT[pose]) { rideFit(u, RIDE_FIT[pose], pose === 'pedal' ? u.phase : null); return; }
    if (pose === 'air' && u.air && MO) { MO.air(u, dt); return; }   // you: it follows how fast you rise or fall (cft-motion.js)
    if (pose === 'air') { L.x = 0.75; KL.x = -1.0; R.x = -0.3; KR.x = -0.55; AL.x = 2.5; AR.x = 2.7; AL.z = -0.35; AR.z = 0.35; EL.x = ER.x = 0.3; return; }
    if (pose === 'glide') { // the jacket is open (cft-cape.js): arms wide, a long body, legs trailing; the head's lift is set with the lean
      u.phase += dt;
      const s = Math.sin(u.phase * 2.1), s2 = Math.sin(u.phase * 1.3 + 1);
      AL.z = -1.7 - s * 0.05; AR.z = 1.7 + s * 0.05; AL.x = AR.x = 0.1; EL.x = ER.x = 0.1; EL.z = -0.12; ER.z = 0.12;
      L.x = -0.1 + s2 * 0.06; R.x = -0.02 - s2 * 0.06; L.z = -0.09; R.z = 0.09; KL.x = -0.24 - s2 * 0.08; KR.x = -0.42 + s2 * 0.08;
      if (u.footL) { u.footL.rotation.x = -0.55; u.footR.rotation.x = -0.5; }
      return;
    }
    if (pose === 'wave') {
      u.phase += dt * 6;
      const s = Math.sin(u.phase);
      L.x = R.x = KL.x = KR.x = 0; AL.x = 0; EL.x = 0.15;
      AR.x = 0; AR.z = 2.5 + s * 0.12; ER.x = 0; ER.z = 0.55 + s * 0.45; H.z = -0.08; H.y = 0;
      return;
    }
    // cut-scene poses (cft-cine.js): talk (u.talk 0..1 = how loud the voice is right now: the hands move with it),
    // cheer (both arms up, a little hop: a mission accepted or done), phone (right hand at the ear)
    if (pose === 'talk') {
      const k = u.talk || 0;
      u.phase += dt * (2.2 + k * 4);
      u.talkK = (u.talkK || 0) + (k - (u.talkK || 0)) * Math.min(1, dt * 6);
      const s = Math.sin(u.phase), s2 = Math.sin(u.phase * 0.63 + 1.3), kk = u.talkK;
      L.x = R.x = KL.x = KR.x = 0;
      AR.x = 0.25 + kk * 0.75 + s * 0.2 * kk; AR.z = ARM_Z + 0.12 + s2 * 0.1 * kk; ER.x = 0.55 + kk * 0.9 + s2 * 0.3 * kk;
      AL.x = 0.12 + kk * 0.45 * (0.5 + 0.5 * s2); AL.z = -ARM_Z - 0.05 * kk; EL.x = 0.3 + kk * 0.7;
      H.x = -0.03 + Math.sin(u.phase * 1.7) * 0.07 * kk; H.y = Math.sin(u.phase * 0.37) * 0.14; H.z = s2 * 0.05 * kk;
      B.rotation.y = Math.sin(u.phase * 0.29) * 0.07; B.rotation.x = -0.03 * kk;
      return;
    }
    if (pose === 'cheer') {
      u.phase += dt * 9;
      const s = Math.abs(Math.sin(u.phase));
      AL.x = AR.x = 2.75; AL.z = -0.5 - s * 0.15; AR.z = 0.5 + s * 0.15; EL.x = ER.x = 0.25 + s * 0.2;
      L.x = R.x = s * 0.25; KL.x = KR.x = -s * 0.5; B.position.y = s * 0.16; H.x = -0.15;
      return;
    }
    if (pose === 'phone') {
      u.phase += dt;
      AR.x = 1.05; AR.z = ARM_Z + 0.45; ER.x = 2.45; ER.z = 0; AL.x = 0.15; EL.x = 0.25;   // elbow forward and out, forearm folded back up to the ear
      H.z = 0.12; H.y = Math.sin(u.phase * 0.6) * 0.12; H.x = Math.sin(u.phase * 0.9) * 0.05;
      L.x = R.x = KL.x = KR.x = 0;
      return;
    }
    if (pose === 'dance') {
      u.phase += dt * 7;
      const s = Math.sin(u.phase), c = Math.cos(u.phase);
      AL.x = 2.3 + s * 0.7; AR.x = 2.3 - s * 0.7; AL.z = -0.3; AR.z = 0.3; EL.x = 0.7 + c * 0.4; ER.x = 0.7 - c * 0.4;
      L.x = s * 0.4; R.x = -s * 0.4; KL.x = -Math.max(0, c) * 0.9; KR.x = -Math.max(0, -c) * 0.9;
      B.position.y = Math.abs(s) * 0.12; B.rotation.y = s * 0.3; H.z = s * 0.15;
      return;
    }
    if (u.footL) { skatePose(u, speed, dt); return; }
    // walking and running (older figures without skates): legs swing, the knee of the leg coming forward folds, arms counter-swing
    u.phase += dt * (3 + speed * 1.25);
    const run = Math.min(1, Math.max(0, (speed - 6) / 5)), amp = Math.min(1, speed / 6) * (0.75 + run * 0.3);
    const s = Math.sin(u.phase), c = Math.cos(u.phase);
    L.x = s * amp; R.x = -s * amp;
    KL.x = -(Math.max(0, c) * (1.0 + run * 0.7) + 0.08) * amp; KR.x = -(Math.max(0, -c) * (1.0 + run * 0.7) + 0.08) * amp;
    AL.x = -s * amp * (0.8 + run * 0.4); AR.x = s * amp * (0.8 + run * 0.4);
    EL.x = 0.12 + amp * (0.35 + run * 0.9) + Math.max(0, -s) * amp * 0.3; ER.x = 0.12 + amp * (0.35 + run * 0.9) + Math.max(0, s) * amp * 0.3;
    B.position.y = Math.abs(c) * 0.06 * amp;
    B.rotation.x = -Math.min(0.3, speed / 36);
    B.rotation.y = -s * amp * 0.12;
    B.rotation.z = c * amp * 0.035;   // the hips roll over the standing leg
    H.y = s * amp * 0.1;
    // standing (2026-12-15: faded in as you slow down instead of switching on below a threshold, so stopping never
    // jerks the head round): breathing, the weight shifting from foot to foot, a look around now and then
    const iw = Math.max(0, 1 - amp / 0.18);
    if (iw > 0) {
      const k = Math.sin(u.phase * 0.5), sh = Math.sin(u.phase * 0.13);
      AL.z += (-ARM_Z - k * 0.012 - AL.z) * iw; AR.z += (ARM_Z + k * 0.012 - AR.z) * iw; EL.x += (0.14 - EL.x) * iw; ER.x += (0.14 - ER.x) * iw;
      H.y += (Math.sin(u.phase * 0.17) * 0.3 - H.y) * iw; H.x += (Math.sin(u.phase * 0.11) * 0.06 - H.x) * iw;
      B.rotation.z += sh * 0.03 * iw; L.z += Math.max(0, sh) * 0.05 * iw; R.z -= Math.max(0, -sh) * 0.05 * iw;   // hip drops to the resting side
      KL.x -= Math.max(0, -sh) * 0.08 * iw; KR.x -= Math.max(0, sh) * 0.08 * iw;                               // the free knee softens
    }
  };
  // ---- skating (2026-12-16, the user: "the walking animation is not good, so let's give everyone 4 wheel roller skates")
  // A quad-skate stride instead of a walk: glide on one bent leg, push the other out to the side and behind, lift it, bring it
  // back under you, change over. skatePose moves the hips, the trunk and the arms and says where each foot should be
  // (u.ft: x sideways, y up, z back, pitch, yaw, measured on the ground under you); skateLegs then bends hip, knee and
  // ankle so the foot really is there (two-bone inverse kinematics), so wheels stay flat on the ground whatever the body does.
  // One foot over a stride, t = 0..1: [t, out, back, up, toe down, toe out] (metres and radians at full effort)
  const STRIDE = [[0, 0.0, -0.1, 0, 0, 0.05], [0.28, 0.0, 0.0, 0, 0, 0.06], [0.5, 0.05, 0.1, 0, 0, 0.22], [0.7, 0.3, 0.33, 0, 0.04, 0.5], [0.8, 0.27, 0.42, 0.09, 0.38, 0.42], [0.91, 0.08, 0.16, 0.09, 0.12, 0.14], [1, 0.0, -0.1, 0, 0, 0.05]];
  const HIP_X = 0.092, HIP_Y = 0.92, LEG_A = 0.44, LEG_B = 0.41, ANKLE = 0.07;
  function strideAt(t, out) {   // Catmull-Rom through STRIDE, round and round
    t -= Math.floor(t);
    const n = STRIDE.length - 1;
    let i = 0; while (i < n - 1 && t > STRIDE[i + 1][0]) i++;
    const A = STRIDE[(i + n - 1) % n], B = STRIDE[i], C = STRIDE[i + 1], D = STRIDE[(i + 2) > n ? 1 : i + 2], k = (t - B[0]) / (C[0] - B[0]), k2 = k * k, k3 = k2 * k;
    for (let c = 1; c < 6; c++) out[c - 1] = 0.5 * (2 * B[c] + (C[c] - A[c]) * k + (2 * A[c] - 5 * B[c] + 4 * C[c] - D[c]) * k2 + (3 * B[c] - A[c] - 3 * C[c] + D[c]) * k3);
    out[2] = Math.max(0, out[2]);
    return out;
  }
  const _st = [0, 0, 0, 0, 0], MO = X.motion || null, GAIT0 = { cad: 1, arm: 1, sway: 1, out: 0, head: 0, back: 0 }, _mo = { acc: 0, speed: 0, near: false, fresh: false };
  function skatePose(u, speed, dt) {
    const move = Math.min(1, speed / 1.2), run = Math.min(1, Math.max(0, (speed - 3) / 10)), amp = move * (0.5 + 0.5 * run);
    const q = u.gait || GAIT0; u.phase += dt * (3 + Math.min(speed, 17) * 0.24) * q.cad;   // about 2 s a stride at a stroll, 1 s flat out
    const ph = u.phase, s = Math.sin(ph), B = u.body, H = u.head.rotation;
    const swing = 0.85 * q.arm, AL = u.armL.rotation, AR = u.armR.rotation, EL = u.elbowL.rotation, ER = u.elbowR.rotation;
    // the trunk: over the gliding leg, low and leaning forward the faster you go, banking into bends (u.bank)
    const lean = 0.05 * move + 0.3 * run + q.back * move, sway = s * amp * q.sway, bank = u.bank || 0;
    B.rotation.set(-lean, -s * amp * 0.16, sway * 0.09 + bank);
    u.hip = u.hip || { x: 0, y: 0, z: 0 };
    u.hip.x = -sway * 0.07 - bank * 0.5; u.hip.y = -0.022 - 0.035 * move - 0.085 * run - 0.02 * Math.cos(ph * 2) * amp; u.hip.z = 0.03 * run;
    u.ft = u.ft || [{}, {}];
    for (let i = 0; i < 2; i++) {
      const f = u.ft[i], sd = i ? 1 : -1, st = strideAt(ph / 6.283185 + (i ? 0.5 : 0), _st);
      f.x = sd * (0.1 - 0.02 * move + st[0] * amp); f.z = (i ? 0.035 : -0.035) * (1 - move) + st[1] * amp; f.y = st[2] * amp; f.pitch = -st[3] * amp; f.yaw = -sd * (0.14 * (1 - move) + st[4] * amp);
    }
    // the arms swing against the legs, a little out for balance, and the head looks where you're going
    AL.x = -s * amp * swing + 0.12 * move; AR.x = s * amp * swing + 0.12 * move;
    AL.z = -ARM_Z - 0.16 * amp - Math.max(0, s) * 0.12 * amp - q.out * move; AR.z = ARM_Z + 0.16 * amp + Math.max(0, -s) * 0.12 * amp + q.out * move;
    EL.x = 0.14 + amp * (0.35 + run * 0.6); ER.x = EL.x;
    H.x = lean * 0.75 + q.head * move; H.y = s * amp * 0.12; H.z = -(sway * 0.06 + bank * 0.6);
    // standing on your skates: breathing, the weight shifting, a look around now and then (faded in as you slow down)
    const iw = 1 - move;
    if (iw > 0) {
      const k = Math.sin(ph * 0.5), sh = Math.sin(ph * 0.13);
      AL.z -= k * 0.012 * iw; AR.z += k * 0.012 * iw;
      H.y += Math.sin(ph * 0.17) * 0.3 * iw; H.x += Math.sin(ph * 0.11) * 0.06 * iw;
      B.rotation.z += sh * 0.03 * iw; u.hip.x -= sh * 0.02 * iw; u.hip.y -= 0.004 * (1 + k) * iw;
    }
    hipsAt(u);
  }
  // Puts the body where the hips should be. A built figure turns about the ground, a realistic model about its hips.
  const _sh = new THREE.Vector3(), _sq1 = new THREE.Quaternion(), _sq2 = new THREE.Quaternion(), _se = new THREE.Euler(0, 0, 0, 'YXZ');
  function hipsAt(u) {
    const B = u.body, h = u.hip;
    if (u.model) { B.position.set(h.x, h.y, h.z); return; }
    _sh.set(0, HIP_Y, 0).applyQuaternion(B.quaternion);
    B.position.set(h.x - _sh.x, h.y + HIP_Y - _sh.y, h.z - _sh.z);
  }
  function skateLegs(u) {
    if (!u.ft || !u.footL) return;
    const B = u.body;
    for (let i = 0; i < 2; i++) {
      const f = u.ft[i], leg = i ? u.legR : u.legL, knee = i ? u.kneeR : u.kneeL, foot = i ? u.footR : u.footL;
      // the hip joint now, then the way to the ankle in the body's own frame
      if (u.model) _sh.set(i ? HIP_X : -HIP_X, 0, 0).applyQuaternion(B.quaternion).add(B.position).setY(_sh.y + HIP_Y);
      else _sh.set(i ? HIP_X : -HIP_X, HIP_Y, 0).applyQuaternion(B.quaternion).add(B.position);
      _sh.set(f.x - _sh.x, f.y + ANKLE - _sh.y, f.z - _sh.z).applyQuaternion(_sq1.copy(B.quaternion).invert());
      const d = Math.min(LEG_A + LEG_B - 0.002, Math.max(0.3, _sh.length())), kn = -Math.acos(Math.max(-1, Math.min(1, (d * d - LEG_A * LEG_A - LEG_B * LEG_B) / (2 * LEG_A * LEG_B))));
      _sh.setLength(d);
      const ey = -LEG_A - LEG_B * Math.cos(kn), ez = -LEG_B * Math.sin(kn), side = Math.asin(Math.max(-1, Math.min(1, _sh.x / -ey)));
      const th = Math.atan2(_sh.z, _sh.y) - Math.atan2(ez, ey * Math.cos(side));
      leg.rotation.set(Math.atan2(Math.sin(th), Math.cos(th)), 0, side);
      knee.rotation.set(kn, 0, 0);
      // the ankle undoes hip and knee, so the skate lies flat, turned out and tipped as the stride says
      _sq1.copy(B.quaternion).multiply(leg.quaternion).multiply(knee.quaternion).invert();
      foot.quaternion.copy(_sq1.multiply(_sq2.setFromEuler(_se.set(f.pitch, f.yaw, 0))));
    }
  }
  // On a ride (2026-12-28): hips on the saddle, soles on the pedals or the deck, hands round the grips; the joints follow from that.
  // Metres in the figure's own space (its feet at y = 0; applyRidePose says how high that is on the ride): hip = moved from where the
  // hips rest, lean = forwards, feet / grips = left and right [x, y, z] of the sole's middle and of the wrist. Models: tools/models_rides.py.
  const RIDE_FIT = {
    pedal: { hip: [0, -0.2, 0.17], lean: 0.2, crank: [0.08, 0.04, 0.155], x: 0.125, grips: [0.235, 0.75, -0.285], head: 0.14 },
    moped: { hip: [0, -0.15, -0.06], lean: 0.12, feet: [[-0.12, 0.225, -0.4], [0.12, 0.225, -0.4]], toe: 0.12, grips: [0.235, 1.015, -0.475], head: 0.08 },
    scoot: { hip: [0, -0.09, 0.03], lean: 0.13, feet: [[-0.035, -0.028, -0.1], [0.035, -0.028, 0.17]], toe: 0.1, grips: [0.19, 0.94, -0.36], head: 0.1 },
    ride: { hip: [0, -0.1, 0.01], lean: 0.1, feet: [[-0.23, -0.015, 0], [0.21, -0.015, 0]], toe: -0.12, head: 0 },
  }, ARM_A = 0.29, ARM_B = 0.26;
  function rideFit(u, F, ph) {
    const B = u.body, AL = u.armL.rotation, AR = u.armR.rotation;
    B.rotation.set(-F.lean, 0, 0); u.head.rotation.set(F.head || 0, 0, 0);
    if (u.footL) {
      u.hip = u.hip || { x: 0, y: 0, z: 0 }; u.hip.x = F.hip[0]; u.hip.y = F.hip[1]; u.hip.z = F.hip[2]; u.ft = u.ft || [{}, {}];
      for (let i = 0; i < 2; i++) {
        const f = u.ft[i], q = F.feet && F.feet[i], a = (ph || 0) + i * Math.PI; f.yaw = (i ? -1 : 1) * (F.toe || 0); f.pitch = 0;
        if (q) { f.x = q[0]; f.y = q[1]; f.z = q[2]; } else { f.x = i ? F.x : -F.x; f.y = F.crank[0] + Math.cos(a) * F.crank[2] + 0.018; f.z = F.crank[1] - Math.sin(a) * F.crank[2] + 0.06; f.pitch = -0.12 + Math.sin(a) * 0.14; }
      }
      hipsAt(u); skateLegs(u);
    }
    u.fist = F.grips ? 0.95 : 0;   // the open hand closes round the grip
    if (!F.grips) { AL.x = AR.x = 0.25; AL.z = -0.55; AR.z = 0.55; u.elbowL.rotation.x = u.elbowR.rotation.x = 0.4; return; }
    for (let i = 0; i < 2; i++) {   // the arm solved like a leg, the elbow bending the other way and a little outwards
      const s = i ? 1 : -1, arm = i ? u.armR : u.armL, el = i ? u.elbowR : u.elbowL;
      _sh.set(0, HIP_Y, 0); if (u.model) _sh.add(B.position); else _sh.applyQuaternion(B.quaternion).add(B.position);
      _sh.set(s * F.grips[0] - _sh.x, F.grips[1] - _sh.y, F.grips[2] - _sh.z).applyQuaternion(_sq1.copy(B.quaternion).invert()).sub(arm.position); _sh.y += HIP_Y;
      const d = Math.min(ARM_A + ARM_B - 0.004, Math.max(0.15, _sh.length())), e = Math.acos(Math.max(-1, Math.min(1, (d * d - ARM_A * ARM_A - ARM_B * ARM_B) / (2 * ARM_A * ARM_B))));
      _sh.setLength(d); const ey = -ARM_A - ARM_B * Math.cos(e), ez = -ARM_B * Math.sin(e), side = Math.asin(Math.max(-1, Math.min(1, _sh.x / -ey))), th = Math.atan2(_sh.z, _sh.y) - Math.atan2(ez, ey * Math.cos(side));
      arm.rotation.set(Math.atan2(Math.sin(th), Math.cos(th)), 0, side); el.rotation.set(e, 0, 0);
    }
  }
  // Smooth movement (2026-12-15, the user: "blend smoothly between idle, movement, and action states with natural weight
  // shift, follow-through, and clean grounding"). W.animate above sets every joint for one pose; this wrapper:
  //  - eases the speed it animates with (u.spd), so the stride winds up and down instead of starting or stopping in a frame;
  //  - leans the body on a little spring when you speed up or brake (u.lean): forward into a start, back and then
  //    settling past upright when you stop (follow-through);
  //  - cross-fades for POSE_BLEND seconds from wherever the joints were (last frame, overrides like a punch included)
  //    whenever the pose changes (walking, jumping, sitting, riding, talking...), so nothing snaps.
  // Animals and the old figure-less objects pass straight through.
  const POSE_BLEND = 0.16, JOINT_KEYS = ['legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR', 'armL', 'armR', 'elbowL', 'elbowR', 'head'];
  function jointSnap(u, out) {
    let i = 0;
    for (const k of JOINT_KEYS) { const r = u[k].rotation; out[i++] = r.x; out[i++] = r.y; out[i++] = r.z; }
    const B = u.body; out[i++] = B.rotation.x; out[i++] = B.rotation.y; out[i++] = B.rotation.z; out[i++] = B.position.y; out[i++] = B.position.x; out[i++] = B.position.z;
    return out;
  }
  const animatePose = W.animate;
  W.animate = function (g, speed, dt, pose) {
    const u = g.userData;
    if (u.kind === 'animal' || !u.footL || !u.body) return animatePose(g, speed, dt, pose);
    dt = Math.min(dt, 0.1); u.clap = null;
    const key = pose || 'move';
    if (u.poseKey !== key) {
      if (u.poseKey !== undefined && dt > 0) { u.blendFrom = jointSnap(u, u.blendFrom || new Float32Array(JOINT_KEYS.length * 3 + 6)); u.blendT = 0; }
      if (u.fist && RIDE_FIT[u.poseKey]) u.fist = 0;
      u.poseKey = key;
    }
    // on a board, a bike or the ground: no skates' height (and no skates on a board or a bike)
    const off = !!RIDE_FIT[pose], low = off || pose === 'sit' || pose === 'ground' || !!(W.lowPoses && W.lowPoses[pose]);
    u.lift.position.y = low ? 0 : u.liftH;
    if (u.skOff !== off) { u.skOff = off; for (const ft of [u.footL, u.footR]) ft.visible = !off; }
    const sp0 = u.spd == null ? speed : u.spd;
    u.spd = sp0 + (speed - sp0) * Math.min(1, dt * (speed > sp0 ? 10 : 7));
    animatePose(g, key === 'move' ? u.spd : speed, dt, pose);
    if (key === 'move' && dt > 0) {   // lean on a spring: accelerating tips you forward, braking back, then it settles
      const acc = (u.spd - sp0) / dt, target = Math.max(-0.1, Math.min(0.12, acc * 0.006));
      u.leanV = (u.leanV || 0) + ((target - (u.lean || 0)) * 140 - (u.leanV || 0) * 13) * dt;
      u.lean = (u.lean || 0) + u.leanV * dt;
      u.body.rotation.x -= u.lean;
      u.head.rotation.x += u.lean * 0.5;   // the head stays level-ish: it counters the lean
      if (MO) { _mo.acc = acc; _mo.speed = speed; _mo.near = g === X.me() || !!(u.model && !u.model.lo && u.model.obj.visible); _mo.fresh = !!u.blendFrom && u.blendT === 0; MO.move(u, dt, _mo); }
      if (u.hip) { hipsAt(u); skateLegs(u); }
    } else { u.lean = 0; u.leanV = 0; if (u.sp && !(key === 'air' && u.air)) u.sp.x = u.sp.y = u.sp.z = 0; }
    if (u.blendFrom) {
      u.blendT += dt;
      const k = Math.min(1, u.blendT / POSE_BLEND), w = 1 - k * k * (3 - 2 * k);   // weight of the old pose, smoothstep
      if (w <= 0.001) u.blendFrom = null;
      else {
        const f = u.blendFrom; let i = 0;
        for (const jk of JOINT_KEYS) { const r = u[jk].rotation; r.x += (f[i++] - r.x) * w; r.y += (f[i++] - r.y) * w; r.z += (f[i++] - r.z) * w; }
        const B = u.body; B.rotation.x += (f[i++] - B.rotation.x) * w; B.rotation.y += (f[i++] - B.rotation.y) * w; B.rotation.z += (f[i++] - B.rotation.z) * w; B.position.y += (f[i++] - B.position.y) * w; B.position.x += (f[i++] - B.position.x) * w; B.position.z += (f[i++] - B.position.z) * w;
      }
    }
  };
  // for the poses of cft-crowd.js: the hips at (x, y, z) from where they rest, the feet on the ground w apart, one `step` ahead
  function plantFeet(u, x, y, z, w, step) {
    if (!u.footL) return;
    u.hip = u.hip || { x: 0, y: 0, z: 0 }; u.hip.x = x; u.hip.y = y; u.hip.z = z; u.ft = u.ft || [{}, {}];
    for (let i = 0; i < 2; i++) { const f = u.ft[i], sd = i ? 1 : -1; f.x = sd * (w || 0.1); f.z = sd * (step || 0); f.y = 0; f.pitch = 0; f.yaw = -sd * 0.16; }
    hipsAt(u); skateLegs(u);
  }
  // Animals: dog, cat, pigeon, duck (realism pass 2026-11-17: rounded bodies, snouts, floppy or pointed ears, tails, wings).
  // userData: {kind: 'animal', legs (4 pivots; none for birds), head, tail, bird}. Faces -z.
  // A mouth that opens with the voice (cft-cine.js): made the first time someone talks in a cut-scene, a dark oval
  // between the lips (over a beard), 0 = closed and hidden, 1 = wide open. The head is merged, so the mouth is its own mesh.
  let MOUTH = null;
  W.mouth = function (fig, k) {
    const u = fig && fig.userData;
    if (!u || u.kind !== 'person' || !u.head) return;
    if (u.modelId) { u.mouthOpen = Math.max(0, Math.min(1, k || 0)); if (u.model) { if (u.mouth) u.mouth.visible = false; return; } }   // a cast model: its lip bone
    if (!u.mouth) {
      if (!k) return;
      if (!MOUTH) MOUTH = { g: new THREE.SphereGeometry(1, 14, 10), m: new THREE.MeshBasicMaterial({ color: 0x3a1418 }), t: new THREE.MeshBasicMaterial({ color: 0xf4f1ea }) };
      const mo = new THREE.Group(), cav = new THREE.Mesh(MOUTH.g, MOUTH.m), teeth = new THREE.Mesh(MOUTH.g, MOUTH.t);
      cav.scale.set(0.026, 0.016, 0.008); teeth.scale.set(0.02, 0.004, 0.006); teeth.position.set(0, 0.009, -0.002);
      mo.add(cav, teeth);
      mo.position.set(0, 0.056, -0.108);
      u.head.add(mo); u.mouth = mo;
    }
    const o = Math.max(0, Math.min(1, k || 0));
    u.mouth.visible = o > 0.04;
    u.mouth.scale.set(0.85 + o * 0.25, 0.25 + o * 1.25, 1);
  };
  // ---------------------------------------------------------------- the cast as real people (2026-11-24)
  // Actor Troop's 11 characters (CC0 MakeHuman bodies + procedural clothes and hair, exported from Godot and slimmed by
  // tools/cast_models/build.py) live on R2 as <media base>models/cft/<file> (D.CAST_MODELS). W.person(look) with
  // look.model = id builds the usual figure first (it keeps every pose, the hand slots, shields and balloons), loads the
  // model and, once it is there, hides the built parts: the model's bones copy the figure's joints right before every
  // frame is drawn (syncModels in draw), so walking, fighting, climbing, riding, talking all work unchanged. The Actor
  // Troop rig uses our conventions (faces -z, right hand +x, +x swings a limb forward, elbows +x, knees -x). The mouth
  // (W.mouth) swings LipLower like Actor Troop does; the eyes blink now and then.
  // Clapping (2027-01-01, the user: "make the palms touch. keep fingers straight during the clap"): a pose sets u.clap = how far each palm is from
  // the middle in metres (0 = they touch), every time it runs; W.animate clears it. The arms are solved from the shoulders to where the hands must
  // be, so it fits every build; the hands stand upright, palm to palm, the fingers in one straight line up and forward.
  const CLAP_UP = 0.8, _ch = { S: new THREE.Vector3(), W: new THREE.Vector3(), E: new THREE.Vector3(), D: new THREE.Vector3(), P: new THREE.Vector3(), X: new THREE.Vector3(), Y: new THREE.Vector3(), Z: new THREE.Vector3(), a: new THREE.Matrix4(), b: new THREE.Matrix4(), QH: new THREE.Quaternion(), QA: new THREE.Quaternion(), QF: new THREE.Quaternion(), q: new THREE.Quaternion() };
  function boneBasis(out, along) { const { X, Y, Z } = _ch; Y.copy(along).normalize().negate(); X.set(1, 0, 0).addScaledVector(Y, -Y.x).normalize(); Z.crossVectors(X, Y); return out.makeBasis(X, Y, Z); }   // y against the bone, x as near to sideways as it goes
  function boneTurn(out, rest, along) { boneBasis(_ch.a, along); boneBasis(_ch.b, rest); return out.setFromRotationMatrix(_ch.a.multiply(_ch.b.transpose())); }
  function clapHands(m, B, gap, dt) {
    const w = m.clapW = gap == null ? Math.max(0, m.clapW - dt * 7) : Math.min(1, (m.clapW || 0) + dt * 7); if (gap != null) m.clapGap = gap; flatHands(m, w > 0);
    const L = B.LeftUpperArm, R = B.RightUpperArm; if (!L || !R || !B.LeftHand || !B.RightHand) return;
    const c = _ch, k = w * w * (3 - 2 * w), mx = (L.position.x + R.position.x) / 2, my = (L.position.y + R.position.y) / 2, mz = (L.position.z + R.position.z) / 2;
    for (const [A, E, H, sd] of [[L, B.LeftLowerArm, B.LeftHand, -1], [R, B.RightLowerArm, B.RightHand, 1]]) {
      const a = E.position.length(), f = H.position.length(), len = a + f; c.S.copy(A.position);
      c.W.set(mx + sd * (f * CLAP_PALM + m.clapGap / (m.k || 1)), my - len * 0.3, mz - len * 0.58);
      c.D.subVectors(c.W, c.S); const d = Math.min(c.D.length(), len * 0.995), ca = Math.max(-1, Math.min(1, (a * a + d * d - f * f) / (2 * a * d))); c.D.normalize();
      c.P.set(sd * 0.55, -1, 0.1).addScaledVector(c.D, -c.P.dot(c.D)).normalize();   // the elbow hangs down and a little out
      c.E.copy(c.S).addScaledVector(c.D, a * ca).addScaledVector(c.P, a * Math.sqrt(1 - ca * ca));
      boneTurn(c.QA, E.position, c.P.subVectors(c.E, c.S)); boneTurn(c.QF, H.position, c.P.subVectors(c.W, c.E));
      c.QH.setFromAxisAngle(XAX, Math.PI / 2 + CLAP_UP);
      c.QH.premultiply(c.q.copy(c.QF).invert()); c.QF.premultiply(c.q.copy(c.QA).invert());
      A.quaternion.slerp(c.QA, k); E.quaternion.slerp(c.QF, k); H.quaternion.identity().slerp(c.QH, k);
    }
  }
  const CLAP_PALM = 0.006;   // the face of the flat palm, from the line of the bones, in forearms
  // The hands are sculpted a little curled and have no finger bones. For a clap the skin gets a copy with flat hands: palm and fingers
  // are moved into one plane (the thumb goes along as it is). Made once per model, in use only while the hands clap.
  const flatOf = new WeakMap(), flatFrom = new WeakMap(), _fv = new THREE.Vector3(), _fm = new THREE.Matrix4(), _fi = new THREE.Matrix4();
  function flatGeo(o) {
    const g = o.geometry; if (flatOf.has(g)) return flatOf.get(g); flatOf.set(g, null);
    const A = g.attributes, sk = o.skeleton; if (!A.skinIndex || !A.skinWeight || !sk) return null; let pos = null;
    for (const name of ['LeftHand', 'RightHand']) {
      const b = sk.bones.findIndex(q => q.name === name); if (b < 0) continue; _fm.multiplyMatrices(sk.boneInverses[b], o.bindMatrix); _fi.copy(_fm).invert();
      const P = []; let L = 0;
      for (let i = 0; i < A.position.count; i++) { let w = 0; for (const k of ['X', 'Y', 'Z', 'W']) if (A.skinIndex['get' + k](i) === b) w += A.skinWeight['get' + k](i); if (w < 0.02) continue; _fv.fromBufferAttribute(A.position, i).applyMatrix4(_fm); P.push({ i, w, x: _fv.x, y: _fv.y, z: _fv.z }); if (w > 0.5) L = Math.max(L, -_fv.y); }
      if (P.length < 60 || !(L > 0)) continue;
      // how far the palm side stands out round every place (a little wider than a finger), smoothed: taken away, palm and fingers lie in one plane
      const sd = name === 'LeftHand' ? 1 : -1, flat = P.filter(q => q.w > 0.5 && !(q.z < -0.28 * L && -q.y < 0.66 * L)), r1 = (0.075 * L) ** 2, r2 = (0.1 * L) ** 2; if (flat.length < 40) continue;
      for (const q of flat) { let m = -9; for (const o of flat) { const d = (o.y - q.y) ** 2 + (o.z - q.z) ** 2; if (d < r1 && o.x * sd > m) m = o.x * sd; } q.m = m; }
      const out = q => { let a = 0, n = 0, near = 9, m = 0; for (const o of flat) { const d = (o.y - q.y) ** 2 + (o.z - q.z) ** 2; if (d < near) { near = d; m = o.m; } if (d < r2) { const k = (1 - d / r2) ** 2; a += o.m * k; n += k; } } return n > 0.01 ? a / n : m; };
      const root = out({ y: -0.4 * L, z: -0.16 * L }), sm = (v, lo, hi) => { const k = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return k * k * (3 - 2 * k); }, bend = q => { const th = sm(-q.z / L, 0.18, 0.3) * (1 - sm(-q.y / L, 0.62, 0.72)); return th >= 1 ? root : out(q) * (1 - th) + root * th; };   // the thumb moves in one piece
      if (!pos) { pos = new Float32Array(A.position.count * 3); for (let i = 0; i < A.position.count; i++) { pos[i * 3] = A.position.getX(i); pos[i * 3 + 1] = A.position.getY(i); pos[i * 3 + 2] = A.position.getZ(i); } }
      for (const q of P) { const u = Math.max(0, -q.y / L), k = Math.min(1, u / 0.25) * q.w; _fv.set(q.x - sd * bend(q) * k, q.y, q.z).applyMatrix4(_fi); pos[q.i * 3] = _fv.x; pos[q.i * 3 + 1] = _fv.y; pos[q.i * 3 + 2] = _fv.z; }
    }
    if (!pos) return null;
    const f = new THREE.BufferGeometry(); for (const k in A) f.setAttribute(k, A[k]); f.setAttribute('position', new THREE.BufferAttribute(pos, 3)); f.setIndex(g.index); for (const q of g.groups) f.addGroup(q.start, q.count, q.materialIndex); f.boundingSphere = g.boundingSphere; f.boundingBox = g.boundingBox; f.userData = g.userData;
    flatFrom.set(f, g); flatOf.set(g, f); if (loGeoOf.has(g)) loGeoOf.set(f, loGeoOf.get(g)); return f;
  }
  function flatHands(m, on) {
    if (!m.handSkins) { m.handSkins = []; m.obj.traverse(o => { if (o.isSkinnedMesh) m.handSkins.push(o); }); }
    for (const o of m.handSkins) { const was = flatFrom.get(o.geometry); if (on) { if (!was) { const f = flatGeo(o); if (f) o.geometry = f; } } else if (was) o.geometry = was; }
  }
  const MODEL_JOINTS = [['body', 'Hips'], ['head', 'Head'], ['legL', 'LeftUpperLeg'], ['kneeL', 'LeftLowerLeg'], ['legR', 'RightUpperLeg'],
    ['kneeR', 'RightLowerLeg'], ['footL', 'LeftFoot'], ['footR', 'RightFoot'], ['armL', 'LeftUpperArm'], ['elbowL', 'LeftLowerArm'], ['armR', 'RightUpperArm'], ['elbowR', 'RightLowerArm']];
  const castSrc = {}, castWait = {}, modelPeople = new Set(), _mv = new THREE.Vector3(), XAX = new THREE.Vector3(1, 0, 0);
  W.modelPeople = modelPeople;
  const modelBase = () => window.CFT_MODEL_BASE || ((window.CFT_VO_BASE || (window.ArkMusic && window.ArkMusic.base) || 'https://arkvital-media.addanapp.workers.dev/').replace(/music\/?$/, '') + 'models/cft/');
  W.castModels = () => (window.CFT_DATA && window.CFT_DATA.CAST_MODELS) || {};
  W.crowdModels = () => (window.CFT_DATA && window.CFT_DATA.CROWD_MODELS) || {};
  const modelEntry = id => W.castModels()[id] || W.crowdModels()[id];
  W.modelsOn = () => !!(THREE.GLTFLoader && THREE.SkeletonUtils) && !opts.nomodels && !/[?&]nomodels=1/.test(location.search);
  function castModel(id, cb) {
    const e = modelEntry(id);
    if (!e || !W.modelsOn()) return;
    const have = castSrc[id];
    if (have) { if (have !== 'fail') cb(have); return; }
    if (castWait[id]) { castWait[id].push(cb); return; }
    castWait[id] = [cb];
    new THREE.GLTFLoader().load(modelBase() + e.file, gl => {
      if (X.destroyed()) return;
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        o.frustumCulled = false; o.castShadow = !LOW;   // skinned + quantized: the bind-pose bounds are wrong, never cull
        const m = o.material;
        if (m.map) { m.map.encoding = THREE.LinearEncoding; m.map.anisotropy = 4; m.map.needsUpdate = true; }   // this game draws in display colours
        if (m.envMapIntensity != null) m.envMapIntensity = 0.5;
        m.metalness = 0;
        if (m.normalMap) { m.normalMap.dispose(); m.normalMap = null; }   // the relief pictures of the Actor Troop clothes are empty: they lit the clothes from the wrong side (2026-12-30)
        if (GFX) GFX.rim(m);
        if (e.crowd) { m.alphaTest = 0.35; m.transparent = false; if (GFX && GFX.softCut) GFX.softCut(m, 0.35, true); }   // one atlas material: hair cards and brows cut out
        else if (m.alphaTest > 0 && !m.transparent && GFX && GFX.softCut) GFX.softCut(m, m.alphaTest);   // the quest givers' curls
        else if (/body/i.test(m.name || '') && GFX && GFX.softHairline) GFX.softHairline(m);
      });
      gl.scene.traverse(o => { if (o.isSkinnedMesh) { const lo = loSkin(o.geometry); if (lo) { const pair = [o.geometry, lo]; loGeoOf.set(o.geometry, pair); loGeoOf.set(lo, pair); } } });
      if (TAILOR) TAILOR.heal(id, gl.scene);   // no more round symbol in the shirts
      // its pictures go to the graphics card first, one at a time: the first look at somebody new was a stutter
      const go = () => { if (X.destroyed()) return; const cbs = castWait[id] || []; delete castWait[id]; castSrc[id] = { scene: gl.scene }; cbs.forEach(f => f(castSrc[id])); };
      if (W.preUpload) W.preUpload(gl.scene).then(go, go); else go();
    }, undefined, () => { castSrc[id] = 'fail'; delete castWait[id]; });
  }
  // A person further than PERF.modelLoR: the same figure with corners closer than ~1/60 of its height welded together, per bone
  // and per patch of its texture (15,000 triangles -> about 3,000). Same skeleton, so only the geometry is swapped.
  function loSkin(g) {
    const P = g.attributes.position, S = g.attributes.skinIndex, Wt = g.attributes.skinWeight, U = g.attributes.uv, N = g.attributes.normal, C = g.attributes.color, I = g.index, n = I ? I.count : P.count;
    if (!S || !N || n < 3 * 2500) return null;
    g.computeBoundingBox();
    const sz = g.boundingBox.getSize(new THREE.Vector3()), cell = Math.max(sz.x, sz.y, sz.z) / 62, map = new Map(), at = new Uint32Array(P.count), o = { p: [], n: [], u: [], s: [], w: [], q: [], c: [] };
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0;
      const key = ((((((Math.floor(x / cell) + 64) * 128 + Math.floor(y / cell) + 64) * 128 + Math.floor(z / cell) + 64) * 256 + S.getX(i)) * 256) + (Math.floor(u * 14) & 255)) * 256 + (Math.floor(v * 14) & 255);   // one number, not a string: a third of the time
      let k = map.get(key);
      if (k == null) { map.set(key, k = o.q.length); o.p.push(0, 0, 0); o.n.push(0, 0, 0); o.u.push(0, 0); o.q.push(0); if (C) o.c.push(0, 0, 0); o.s.push(S.getX(i), S.getY(i), S.getZ(i), S.getW(i)); o.w.push(Wt.getX(i), Wt.getY(i), Wt.getZ(i), Wt.getW(i)); }
      o.p[k * 3] += x; o.p[k * 3 + 1] += y; o.p[k * 3 + 2] += z; o.n[k * 3] += nx; o.n[k * 3 + 1] += ny; o.n[k * 3 + 2] += nz; o.u[k * 2] += u; o.u[k * 2 + 1] += v; if (C) { o.c[k * 3] += C.getX(i); o.c[k * 3 + 1] += C.getY(i); o.c[k * 3 + 2] += C.getZ(i); } o.q[k]++; at[i] = k;
    }
    for (let k = 0; k < o.q.length; k++) { const l = Math.hypot(o.n[k * 3], o.n[k * 3 + 1], o.n[k * 3 + 2]) || 1; for (let e = 0; e < 3; e++) { o.p[k * 3 + e] /= o.q[k]; o.n[k * 3 + e] /= l; if (C) o.c[k * 3 + e] /= o.q[k]; } o.u[k * 2] /= o.q[k]; o.u[k * 2 + 1] /= o.q[k]; }
    const ix = [];
    for (let t = 0; t < n; t += 3) { const a = at[I ? I.getX(t) : t], b = at[I ? I.getX(t + 1) : t + 1], c = at[I ? I.getX(t + 2) : t + 2]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
    if (ix.length > n * 0.6) return null;
    const lo = new THREE.BufferGeometry(), F = (k, a, m) => lo.setAttribute(k, new THREE.Float32BufferAttribute(a, m));
    F('position', o.p, 3); F('normal', o.n, 3); if (U) F('uv', o.u, 2); if (C) F('color', o.c, 3);   // the baked shading: without it the whole person is multiplied by black
    F('skinWeight', o.w, 4); lo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.s, 4)); lo.setIndex(ix);
    lo.boundingSphere = g.boundingSphere;
    return shared(lo);
  }
  W.preloadCast = id => castModel(id, () => {});
  // Puts a hairdo on a head: parent = the head joint or the model's Head bone, fit = {y, z, sx, sy, sz} where the middle of the
  // skull is there and how much bigger than cft-hair's (headFit), k = metres to the bone's units, light = always the light one
  function wearHair(g, look, parent, fit, k, own, light, shirt) {   // shirt = the colour of the model's top: the dye goes with it
    const p = HAIR && !opts.plainhair && HAIR.pick(look, own, shirt);
    if (!p) return null;
    const geo = lo => { const o = HAIR.geo(p.style, p.root, p.tip, { mode: p.mode, cover: p.cover, lo, skin: p.skin }); SHARED.add(o); return o; };
    const m = new THREE.Mesh(geo(!!light), MAT.hair);
    m.userData.lod = lo => { lo = lo || !!light; if (m.userData.lo !== lo) { m.userData.lo = lo; m.geometry = geo(lo); } };   // syncModels: the light one further away
    m.scale.set(fit.sx * k, fit.sy * k, fit.sz * k); m.position.set(0, fit.y * k, fit.z * k);
    m.castShadow = !LOW;
    m.userData.wild = p.style;
    parent.add(m);
    return m;
  }
  // A model's skull, measured once per model in its Head bone's space (metres): the nose tip gives the eye level, the rest how
  // far its own baked hair stands out, so the hairdo's cap covers it. k as in wearHair.
  function headFit(obj, bone, k, hat, gone) {   // gone: corners that no longer count (bareHead); hidden meshes don't either
    const v = new THREE.Vector3(), inv = new THREE.Matrix4(), j4 = new THREE.Vector4(), w4 = new THREE.Vector4(), pts = [];
    obj.updateMatrixWorld(true); inv.copy(bone.matrixWorld).invert();
    obj.traverse(o => {
      if (!o.isSkinnedMesh || !o.visible) return;
      const at = o.skeleton.bones.indexOf(bone), J = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position;
      if (at < 0) return;
      o.skeleton.update();
      for (let i = 0; i < P.count; i++) {
        if (gone && gone[i]) continue;
        j4.fromBufferAttribute(J, i); w4.fromBufferAttribute(S, i);
        let w = 0; for (let c = 0; c < 4; c++) if (j4.getComponent(c) === at) w += w4.getComponent(c);
        if (w > 0.6) { o.boneTransform(i, v.fromBufferAttribute(P, i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv).divideScalar(k); pts.push(v.x, v.y, v.z); }
      }
    });
    let top = -9; for (let i = 0; i < pts.length; i += 3) top = Math.max(top, pts[i + 1]);
    if (pts.length < 300) return null;
    let nose = 0, ny = top - 0.165; for (let i = 0; i < pts.length; i += 3) if (Math.abs(pts[i]) < 0.012 && pts[i + 1] > top - 0.23 && pts[i + 1] < top - 0.12 && pts[i + 2] < nose) { nose = pts[i + 2]; ny = pts[i + 1]; }
    const y = ny + 0.034; let hw = 0, f = 0, b = 0;
    for (let i = 0; i < pts.length; i += 3) { const q = pts[i + 1] - y; if (q > 0.02) hw = Math.max(hw, Math.abs(pts[i])); if (q > 0.05) { f = Math.min(f, pts[i + 2]); b = Math.max(b, pts[i + 2]); } }
    const c = (x, a, z) => Math.min(z, Math.max(a, x));
    // the face, for a beard: how far the skin is from a line behind the mouth, by angle and height under the nose tip
    const z0 = nose + 0.085, NA = 15, NY = 9, G = new Float32Array(NA * NY), look = (ia, iy) => G[Math.min(NY - 1, Math.max(0, iy)) * NA + Math.min(NA - 1, Math.max(0, ia))];
    for (let i = 0; i < pts.length; i += 3) {
      const q = pts[i + 1] - ny, az = Math.atan2(pts[i], z0 - pts[i + 2]), iy = Math.round((0.035 - q) / 0.015), ia = Math.round((Math.abs(az) / 1.5) * (NA - 1));   // both halves together: faces are even
      if (iy >= 0 && iy < NY && ia < NA && q < 0.04) G[iy * NA + ia] = Math.max(G[iy * NA + ia], Math.min(0.1, Math.hypot(pts[i], z0 - pts[i + 2])));
    }
    for (let pass = 0; pass < 12; pass++) for (let iy = 0; iy < NY; iy++) for (let ia = 0; ia < NA; ia++) if (!G[iy * NA + ia]) { let a = 0, n = 0; for (const [x, w] of [[look(ia - 1, iy), 2], [look(ia + 1, iy), 2], [look(ia, iy - 1), 1], [look(ia, iy + 1), 1]]) if (x) { a += x * w; n += w; } if (n) G[iy * NA + ia] = a / n; }
    const face = { z0, ny, r: (az, q) => { const a = Math.min(NA - 1.001, Math.abs(az) / 1.5 * (NA - 1)), h = Math.min(NY - 1.001, Math.max(0, (0.035 - q) / 0.015)), i = a | 0, j = h | 0, u = a - i, v = h - j; return (look(i, j) * (1 - u) + look(i + 1, j) * u) * (1 - v) + (look(i, j + 1) * (1 - u) + look(i + 1, j + 1) * u) * v || 0.08; } };
    if (hat) return { y, nose, face, z: 0.002, sx: 1.12, sy: 1.12, sz: 1.08 };
    const fit = { y, nose, face, z: c((f + b) / 2 - 0.004, -0.02, 0.02), sx: c((hw + 0.003) / 0.0905, 0.8, 1.3), sy: c((top - y + 0.004) / 0.1145, 0.8, 1.45), sz: c(((b - f) / 2 + 0.003) / 0.111, 0.8, 1.25) };
    // a head is not an egg: where the crown or the back of it comes out further than the measured skull, the fit grows that way
    if (HAIR) {
      let up = 1, bk = 1, sd = 1;
      for (let i = 0; i < pts.length; i += 3) {
        const X = pts[i] / (HAIR.RX * fit.sx), Y = (pts[i + 1] - y) / (HAIR.CROWN * fit.sy), Z = (pts[i + 2] - fit.z - 0.004 * fit.sz) / (HAIR.RZ * fit.sz), r = Math.hypot(X, Y, Z);
        if (Y < 0.12 || r < 1) continue;
        if (Y > Z && Y > Math.abs(X)) up = Math.max(up, r); else if (Z > Math.abs(X) * 0.8) bk = Math.max(bk, r); else if (Y > 0.45) sd = Math.max(sd, r);
      }
      const g = (r, m) => Math.min(m, Math.max(1, r / 1.015)), gb = g(bk, 1.16), d = HAIR.RZ * fit.sz * (gb - 1);   // the sides hardly: the hair has to meet the temples
      fit.sy *= g(up, 1.07); fit.sx *= g(sd, 1.055); fit.sz *= (1 + gb) / 2; fit.z += d / 2;
    }
    return fit;
  }
  // Your own colours on a townsperson's body (2026-12-25: "my character isn't mine"). A townsperson is one mesh with one picture
  // (build_crowd.py: skin bottom left, clothes and hair in cells of their own), so you get your own copy of that picture:
  // every triangle is sorted once per model by the bones it hangs on (skin, shirt, hair; at the hips the colour decides shirt
  // or trousers), then each part keeps its light and shade and takes the colour you chose. look.me = this is the player.
  const SKIN_BAKE = 0.57;   // how bright a hand is in those pictures, next to the swatch that looks the same in the game
  const meTex = new Map();   // 'model|skin|shirt|hair' -> picture; the last few are kept, so the look editor doesn't pile them up
  // which triangle of a townsperson hangs on which bones (grp per corner) and which quarters of its picture are skin and hair. Once per model.
  function sortTris(src, o) {
    if (src.tris) return src.tris;
    const uv = o.geometry.attributes.uv;
    const g = o.geometry, J = g.attributes.skinIndex, S = g.attributes.skinWeight, I = g.index, n = uv.count, names = o.skeleton.bones.map(b => /Head|Neck|Lid|Lip/.test(b.name) ? 0 : /Chest|Spine|Arm/.test(b.name) ? 1 : /Hips/.test(b.name) ? 2 : /Hand/.test(b.name) ? 3 : 4);
    const grp = new Uint8Array(n), sum = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) { sum.fill(0); for (const [a, b] of [[J.getX(i), S.getX(i)], [J.getY(i), S.getY(i)], [J.getZ(i), S.getZ(i)], [J.getW(i), S.getW(i)]]) sum[names[a]] += b; grp[i] = sum.indexOf(Math.max(...sum)); if (grp[i] === 4 && sum[1] + sum[2] > 0.12 * (sum[0] + sum[1] + sum[2] + sum[3] + sum[4])) grp[i] = 2; }   // a shirt's hem can hang on the leg bones
    const T = I ? I.count / 3 : n / 3, at = I ? k => I.getX(k) : k => k, cell = i => (uv.getX(i) > 0.5 ? 1 : 0) + (uv.getY(i) > 0.5 ? 2 : 0), heads = [0, 0, 0, 0], legs = [0, 0, 0, 0], hands = [0, 0, 0, 0], tops = [0, 0, 0, 0];   // the picture's four quarters
    for (let t = 0; t < T; t++) { const a = at(t * 3), c = cell(a); if (grp[a] === 0) heads[c]++; else if (grp[a] === 4) legs[c]++; else if (grp[a] === 3) hands[c]++; else if (grp[a] === 1) tops[c]++; }
    const skinCell = hands.indexOf(Math.max(...hands)), hairCell = c => c !== skinCell && heads[c] > 60 && !legs[c] && heads[c] > neck[c];   // a collar moves with the neck too: that quarter is a shirt, not hair
    const neck = tops.map(v => v * 0.25);
    tops[skinCell] = 0;
    return (src.tris = { grp, T, at, cell, skinCell, hairCell, topCell: tops.indexOf(Math.max(...tops)) });
  }
  function mePaint(src) {   // -> {w, h, px (the original), part: 0 leave, 1 skin, 2 shirt, 3 hair, mean: [, hands, shirt, hair]} or null
    if (src.paint !== undefined) return src.paint;
    src.paint = null;
    let o = null; src.scene.traverse(q => { if (q.isSkinnedMesh && !o) o = q; });
    const im = o && o.material.map && o.material.map.image, uv = o && o.geometry.attributes.uv;
    if (!im || !uv) return null;
    const w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    let px; try { px = cx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    const { grp, T, at, cell, skinCell, hairCell, topCell } = sortTris(src, o), hairTri = [], raw = new Uint8Array(w * h);   // 1 skin, 2 shirt, 3 hair, 4 trousers, 5 shirt or trousers, 6 a hand (the skin to measure)
    for (let t = 0; t < T; t++) {
      const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2), q = cell(a), k = [grp[a], grp[b], grp[c]].sort()[1];
      const v = q === skinCell ? (k === 3 ? 6 : 1) : hairCell(q) ? 3 : k === 1 || (k === 0 && q === topCell) ? 2 : k === 2 ? 5 : k === 4 ? 4 : 0;
      if (!v) continue;
      if (v === 3) hairTri.push(t);
      const ax = uv.getX(a) * w, ay = uv.getY(a) * h, bx = uv.getX(b) * w, by = uv.getY(b) * h, dx = uv.getX(c) * w, dy = uv.getY(c) * h, A = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay);
      if (Math.abs(A) < 1e-6) continue;
      const pad = 1.5 * Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(dx - ax, dy - ay), Math.hypot(dx - bx, dy - by)) / Math.abs(A);   // a pixel and a half over the edge
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, dy) - 2)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, dy) + 2)); y <= y1; y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, dx) - 2)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, dx) + 2)); x <= x1; x++) {
        const l1 = ((bx - x - 0.5) * (dy - y - 0.5) - (dx - x - 0.5) * (by - y - 0.5)) / A, l2 = ((dx - x - 0.5) * (ay - y - 0.5) - (ax - x - 0.5) * (dy - y - 0.5)) / A, l3 = 1 - l1 - l2;
        if (l1 < -pad || l2 < -pad || l3 < -pad) continue;
        if (!raw[y * w + x] || (l1 >= 0 && l2 >= 0 && l3 >= 0)) raw[y * w + x] = v;
      }
    }
    const M = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < raw.length; i++) { const m = M[raw[i]]; if (px[i * 4 + 3] < 90) continue; m[0] += px[i * 4]; m[1] += px[i * 4 + 1]; m[2] += px[i * 4 + 2]; m[3]++; }
    for (const m of M) for (let c = 0; c < 3; c++) m[c] /= m[3] || 1;
    const lum3 = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b + 8;
    const far = (i, m) => { const a = lum3(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), b = lum3(m[0], m[1], m[2]); let q = 0; for (let c = 0; c < 3; c++) q += (px[i * 4 + c] / a - m[c] / b) ** 2; return Math.sqrt(q) * 110 + Math.abs(a - b) * 0.5; };   // the hue counts most: shade doesn't turn trousers into a shirt
    const part = new Uint8Array(raw.length);   // 4 = trousers: only an outfit paints them
    for (let i = 0; i < raw.length; i++) { const v = raw[i]; part[i] = v === 6 ? 1 : v === 5 ? (far(i, M[2]) < far(i, M[4]) ? 2 : 4) : v; }
    let nn = 0; for (let i = 0; i < part.length; i++) if (part[i]) nn++;
    const idx = new Uint32Array(nn); nn = 0; for (let i = 0; i < part.length; i++) if (part[i]) idx[nn++] = i;
    return (src.paint = { w, h, px, part, idx, hairTri, mean: [null, M[6][3] ? M[6] : M[1], M[2], M[3], M[4]] });
  }
  // The hair a townsperson came with is gone under a hairdo (2026-12-29, the user: the crazy hair looks "dissociated with the head":
  // a mohawk stood on somebody's long straight hair). All of it goes (brows, lashes and beard are not part of it), and the skull
  // is measured without it (headFit), so the new hair grows out of the head itself. The scalp in the picture is short-cropped hair in
  // their own colour, and that old hair's shadow is out of it (tools/cast_models/mpfb/bare_scalp.py). Once per model; the light version too.
  function bareHead(obj, src, bone, k) {
    if (src.bare !== undefined) return src.bare;
    src.bare = null;
    let o = null; obj.traverse(q => { if (q.isSkinnedMesh && !o) o = q; });
    if (!o || !o.geometry.index || !o.geometry.attributes.uv) return null;
    const g = o.geometry, I = g.index, K = sortTris(src, o), out = [], gone = new Uint8Array(g.attributes.position.count);
    for (let t = 0; t < K.T; t++) {   // hair has a quarter of the picture to itself: brows, lashes and beards are not in it
      const a = I.getX(t * 3), b = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2);
      if (K.hairCell(K.cell(a))) gone[a] = gone[b] = gone[c] = 1; else out.push(a, b, c);
    }
    const n = new THREE.BufferGeometry(); for (const a in g.attributes) n.setAttribute(a, g.attributes[a]);
    n.morphAttributes = g.morphAttributes; n.morphTargetsRelative = g.morphTargetsRelative; n.setIndex(out); n.boundingSphere = g.boundingSphere; SHARED.add(n);
    const lo = loSkin(n); if (lo) { const pair = [n, lo]; loGeoOf.set(n, pair); loGeoOf.set(lo, pair); }
    return (src.bare = { geo: n, fit: headFit(obj, bone, k, false, gone) || src.fit });
  }
  // the same for a character with a name: their hair is a mesh of its own
  const WIG = /\.(bob|ponytail|short|afro|long|braid)\d/i, isWig = o => o.isSkinnedMesh && WIG.test(o.material.name);
  function bareCast(obj, src, bone, k) {
    let any = false; obj.traverse(o => { if (isWig(o)) { o.visible = false; any = true; } });
    if (src.bare === undefined) src.bare = any ? { fit: headFit(obj, bone, k, false) || src.fit } : null;
    return src.bare;
  }
  function meColours(obj, src, id, look) {
    const P = mePaint(src);
    if (!P) return;
    const want = [0, look.skin, look.shirt, look.hair].concat(look.legs == null ? [] : [look.legs]), key = id + want.join('|') + (look.even ? 'e' : '');
    let tex = meTex.get(key), map0 = null;
    obj.traverse(o => { if (o.isSkinnedMesh && !map0) map0 = o.material.map; });
    if (!tex) {
      const out = new Uint8Array(P.px), lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], T = want.map(c => c == null ? null : [c >> 16 & 255, c >> 8 & 255, c & 255]), E = modelEntry(id), rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255], L = P.mean.map(m => m ? Math.max(6, lum(m)) : 1);
      if (E.tc != null && !look.even) L[2] = Math.max(12, L[2] * 0.6 + lum(rgb(E.tc)) * 0.4);   // the baked picture is a little darker than the cloth's own colour: keep some of that
      const skinK = [0, 1, 2].map(c => T[1] ? Math.min(2, Math.max(0.35, SKIN_BAKE * (0.5 * lum(T[1]) / L[1] + 0.5 * T[1][c] / Math.max(12, P.mean[1][c])))) : 1), px = P.px;
      for (const i of P.idx) {
        const j = i * 4, v = P.part[i], t = T[v];
        if (!t) continue;
        if (v === 1) { for (let c = 0; c < 3; c++) out[j + c] = Math.min(255, px[j + c] * skinK[c]); continue; }   // skin: lips and cheeks keep their own hue
        const k = px[j + 3] ? Math.min(1.7, Math.max(0.25, (px[j] * 0.299 + px[j + 1] * 0.587 + px[j + 2] * 0.114) / L[v])) : 1, up = Math.max(0, k - 1) * 0.35;   // folds and strands
        for (let c = 0; c < 3; c++) out[j + c] = Math.min(255, t[c] * k * (1 - up) + 255 * up * 0.4);
      }
      tex = new THREE.DataTexture(out, P.w, P.h, THREE.RGBAFormat);
      Object.assign(tex, { flipY: false, encoding: map0.encoding, anisotropy: map0.anisotropy, wrapS: map0.wrapS, wrapT: map0.wrapT, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
      if (meTex.size > 7) { const [k0, t0] = meTex.entries().next().value; meTex.delete(k0); t0.dispose(); }
    } else meTex.delete(key);
    meTex.set(key, tex);
    obj.traverse(o => { if (o.isSkinnedMesh) { const m = o.material.clone(); m.map = tex; o.material = GFX ? GFX.rim(m) : m; if (GFX && GFX.softCut) GFX.softCut(m, 0.35, true); } });
  }
  W.meTest = () => { const u = X.me() && X.me().userData; let m = null; if (u && u.model) u.model.obj.traverse(o => { if (o.isSkinnedMesh) m = o; }); return { id: u && u.modelId, ready: !!(u && u.model), hair: u && u.hair, map: m && m.material.map, paint: u && castSrc[u.modelId] && castSrc[u.modelId].paint }; };   // tests
  // glasses for a townsperson who came without: two rims, a bridge and the arms, at eye level
  function meGlasses(fit) {
    const m = new Merge(), z = fit.nose + 0.012, y = fit.y - 0.004, c = 0x1f2430;
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; m.box(0.0175, 0.0055, 0.006, c, s * 0.033 + Math.cos(a) * 0.026, y + Math.sin(a) * 0.022, z, 0, 0, Math.atan2(Math.cos(a) * 0.022, -Math.sin(a) * 0.026)); } m.box(0.004, 0.005, 0.085, c, s * 0.069, y + 0.006, z + 0.046); m.box(0.012, 0.005, 0.005, c, s * 0.063, y + 0.006, z + 0.003); }
    m.box(0.018, 0.005, 0.005, c, 0, y + 0.004, z);
    const o = m.mesh(); o.castShadow = false; return o;
  }
  // your beard, on whatever face you got (2026-12-25: "I ticked Beard and nothing happened"): shaped to that face (headFit), hair colour
  function meBeard(fit, own, id) {
    const c = HAIR.natural(own), key = 'beard|' + id + '|' + c;
    let g = meBeards.get(key);
    if (!g) { const up = v => Math.min(255, Math.round(v * 1.25 + 8)); meBeards.set(key, g = HAIR.beard(fit.face.r, fit.face.z0, c, up(c >> 16 & 255) << 16 | up(c >> 8 & 255) << 8 | up(c & 255), LOW)); SHARED.add(g); }
    const m = new THREE.Mesh(g, MAT.hair); m.position.y = fit.face.ny; m.castShadow = false; m.userData.beard = true;
    const o = new THREE.Group(); o.add(m); return o;
  }
  const meBeards = new Map();
  // the hair the Actor Troop characters come with: the roots of a hairdo match it
  const CAST_HAIR = { ava: 0x1a1412, diego: 0x1c1512, grace: 0xc8c4be, kenji: 0x15110f, lena: 0xd2ab6c, marcus: 0x120f0e, nora: 0x241812, otis: 0xa8a49e, raj: 0x15110f, zoe: 0x241812, vitalijs: 0x34221a };
  // the clothes of a character with a name are meshes of their own: a plain colour for a costume
  function tintCast(obj, c) { obj.traverse(o => { if (o.isSkinnedMesh && /suit|shirt|dress|skirt|pants|jeans|trouser|coat|jacket|sweater|top\d/i.test(o.material.name)) { const m = o.material.clone(); m.map = null; m.color.set(c); m.needsUpdate = true; o.material = m; } }); }
  function wearModel(g, id, mk, look) {
    const u = g.userData, built = [];
    const keep = new Set([u.shield, u.prop, u.balloon].filter(Boolean));
    const walk = o => { if (keep.has(o)) return; if (o.isMesh) built.push(o); for (const c of o.children) walk(c); };
    walk(g);
    u.modelId = id;
    castModel(id, src => {
      if (u.model) return;
      const obj = THREE.SkeletonUtils.clone(src.scene), bones = {};
      obj.traverse(o => { if (o.isBone) bones[o.name] = o; });
      if (!bones.Hips) return;
      for (const m of built) m.visible = false;
      if (u.mouth) u.mouth.visible = false;
      const holder = obj.getObjectByName('Body') || obj;
      if (mk) obj.scale.setScalar(mk);   // townspeople: g is scaled by look.h, the model has its own height (W.crowdFor)
      if (look && look.me && modelEntry(id).crowd) meColours(obj, src, id, look);   // you: the colours you chose
      else if (look && look.outfit && (W.outfits()[look.outfit] || {}).paint) { const p = W.outfits()[look.outfit].paint; if (modelEntry(id).crowd) meColours(obj, src, id, { shirt: p.top, legs: p.legs, even: 1 }); else tintCast(obj, p.top); }   // a suit is one colour all over
      else if (look && look.paint != null) meColours(obj, src, id, { shirt: look.paint });   // two people with one body: another shirt
      g.add(obj);
      u.model = { obj, bones, hip: bones.Hips.position.clone(), k: 1 / ((holder.scale.y || 1) * (mk || 1)), blinkT: 1 + Math.random() * 4, blink: 0, miss: 0 };
      { const e = modelEntry(id), h = look && look.me && e.crowd ? look.hair : e.hc != null ? e.hc : CAST_HAIR[id] != null ? CAST_HAIR[id] : look && look.hair; u.model.crowd = !!e.crowd; u.model.browC = HAIR && look && look.me && h != null ? HAIR.natural(h) : h; }   // brows go with the hair (cft-faces.js)
      wearSkates(u, src, obj, bones, g);
      if (bones.Head) {
        if (src.top == null) {   // the crown of the head above the Head bone, in metres (rest pose), measured once per model
          obj.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(obj), hp = bones.Head.getWorldPosition(new THREE.Vector3());
          src.top = Math.min(0.32, Math.max(0.12, (box.max.y - hp.y) / Math.max(1e-6, g.scale.y * (mk || 1)) * 0.94));
        }
        const me = modelEntry(id), hatted = id === 'otis' || id === 'm5';   // these two have a hat in the model
        if (src.fit === undefined) src.fit = headFit(obj, bones.Head, u.model.k, hatted) || { y: src.top - 0.075, z: 0, sx: 1.12, sy: 1.17, sz: 1.08 };
        const does = HAIR && !opts.plainhair && (!look || !look.me || me.crowd || look.wild >= 0) && HAIR.pick(look), bare = does && !hatted && (me.crowd ? bareHead : bareCast)(obj, src, bones.Head, u.model.k), fit = bare ? bare.fit : src.fit; u.model.fit = fit;
        if (bare && bare.geo) obj.traverse(o => { if (o.isSkinnedMesh) o.geometry = bare.geo; });
        if (does) u.hair = wearHair(g, hatted ? Object.assign({}, look, { hatted }) : look, bones.Head, fit, u.model.k, look && look.me && me.crowd ? look.hair : me.hc != null ? me.hc : CAST_HAIR[id] != null ? CAST_HAIR[id] : (look && look.hair), false, look && look.paint != null ? look.paint : me.tc);   // you as one of the characters: their own hair, like the portrait you picked
        if (look && (look.me || look.named && me.crowd) && src.fit.nose) for (const x of [look.glasses && !me.gl && meGlasses(src.fit), look.beard && !(look.named && me.fb) && HAIR && meBeard(src.fit, look.named ? me.hc : me.crowd || CAST_HAIR[id] == null ? look.hair : CAST_HAIR[id], id)]) if (x) { x.scale.setScalar(u.model.k); bones.Head.add(x); }   // what you ticked shows on every body
        if (look && look.outfit) dressUp(look, src, obj, bones, u, fit);
        const t = u.silly && u.silly !== 'balloon' && !look.outfit ? sillyTopper(u.silly, src.top) : null;
        if (t) { t.scale.setScalar(u.model.k); bones.Head.add(t); }
      }
      if (look && look.clothes && !look.outfit && TAILOR) TAILOR.wear(look.clothes, id, src, obj, u, !!modelEntry(id).crowd);   // a costume (wedding) wins
      modelPeople.add(g);
    });
  }
  // ---- outfits (2026-12-29): costumes and accessories over any body, all of them in cft-street-outfits.js
  const DG = { SPHERE: new THREE.SphereGeometry(0.5, 14, 10).toNonIndexed(), CYL: new THREE.CylinderGeometry(0.5, 0.5, 1, 18).toNonIndexed(), CONE: new THREE.ConeGeometry(0.5, 1, 14).toNonIndexed(), RING: new THREE.TorusGeometry(0.42, 0.08, 8, 22).toNonIndexed() };
  const vtx = (m, x, y, z, nx, ny, nz) => { m.p.push(x, y, z); m.n.push(nx, ny, nz); m.c.push(_dc.r, _dc.g, _dc.b); m.mk.push(0); }, _dc = new THREE.Color();
  // a turned shape: [[radius, y], ...] from the inside out and round; sz = how much deeper than wide
  function lathe(m, col, pts, x, y, z, sx, sz) {
    sx = sx || 1; sz = sz || 1; const N = 24; _dc.set(col);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / l, nr = (y1 - y0) / l;
      for (let k = 0; k < N; k++) {
        const a = k * Math.PI * 2 / N, b = (k + 1) * Math.PI * 2 / N, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)];
        const q = (r, yy, d, f) => vtx(m, x + d[0] * r * sx, y + yy, z + d[1] * r * sz, d[0] * nr * f, ny * f, d[1] * nr * f);
        q(r0, y0, A, 1); q(r0, y0, B, 1); q(r1, y1, B, 1); q(r0, y0, A, 1); q(r1, y1, B, 1); q(r1, y1, A, 1);
        q(r0, y0, A, -1); q(r1, y1, B, -1); q(r0, y0, B, -1); q(r0, y0, A, -1); q(r1, y1, A, -1); q(r1, y1, B, -1);
      }
    }
  }
  // cloth over a body from height y0 to y1 and from angle a0 to a1 (0 = front), off = how loose, flare = looser still towards the bottom
  function cloth(m, col, b, y0, y1, a0, a1, off, flare) {
    const NA = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.2)), NY = Math.max(1, Math.ceil((y1 - y0) / 0.05)), at = (i, j) => { const a = a0 + (a1 - a0) * i / NA, y = y0 + (y1 - y0) * j / NY, r = Math.max(b.r(a, y), b.r(a - 0.24, y) * 0.985, b.r(a + 0.24, y) * 0.985, b.r(a, y - 0.045), b.r(a, y + 0.045)) + (off || 0.012) + (y < 0 ? Math.min(0.03, -y * 0.16) : 0) + 0.008 + (flare || 0) * (1 - j / NY); return [Math.sin(a) * r, y, -Math.cos(a) * r, Math.sin(a), 0.1, -Math.cos(a)]; }; _dc.set(col);
    for (let i = 0; i < NA; i++) for (let j = 0; j < NY; j++) {
      const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1);
      for (const v of [p, s, r, p, r, q]) vtx(m, ...v); for (const v of [p, r, s, p, q, r]) vtx(m, v[0] * 0.99, v[1], v[2] * 0.99, -v[3] * 0.4, 0.85, -v[5] * 0.4);
    }
  }
  function strap(m, col, b, pts, width, off) {   // a band along [[angle, y], ...]
    const at = ([a, y]) => { const r = b.r(a, Math.min(y, b.shoulder - 0.005)) + (off || 0.014); return new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r); }, P = [];
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 5; k++) P.push(at([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k / 5, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k / 5])); P.push(at(pts[pts.length - 1]));
    _dc.set(col); const t = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3(), E = P.map((p, i) => { t.subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); n.set(p.x, 0.02, p.z).normalize(); w.crossVectors(t, n).normalize().multiplyScalar(width / 2); return { a: p.clone().add(w), b: p.clone().sub(w), n: n.clone() }; });
    for (let i = 0; i + 1 < E.length; i++) { const p = E[i], q = E[i + 1]; for (const [v, o] of [[p.a, p], [p.b, p], [q.b, q], [p.a, p], [q.b, q], [q.a, q]]) vtx(m, v.x, v.y, v.z, o.n.x, o.n.y, o.n.z); for (const [v, o] of [[p.a, p], [q.b, q], [p.b, p], [p.a, p], [q.a, q], [q.b, q]]) vtx(m, v.x, v.y, v.z, o.n.x, o.n.y, o.n.z); }
  }
  // A model's trunk, measured once (rest pose, metres, y = 0 at the hip joint): how far it reaches at every height and angle
  function bodyFit(obj, bones, k) {
    const inv = new THREE.Matrix4(), v = new THREE.Vector3(), j4 = new THREE.Vector4(), w4 = new THREE.Vector4(), NA = 28, Y0 = -0.45, DY = 0.03, NY = 40, R = new Float32Array(NA * NY), hip = bones.Hips, hy = n => bones[n] ? v.setFromMatrixPosition(bones[n].matrixWorld).applyMatrix4(inv).y / k : 0;
    obj.updateMatrixWorld(true); inv.copy(hip.matrixWorld).invert();
    obj.traverse(o => {
      if (!o.isSkinnedMesh || !o.visible) return; o.skeleton.update();
      const ok = o.skeleton.bones.map(b => /^(Hips|Spine|Chest|Neck|LeftUpperLeg|RightUpperLeg)$/.test(b.name)), J = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) {
        j4.fromBufferAttribute(J, i); w4.fromBufferAttribute(S, i); let w = 0; for (let c = 0; c < 4; c++) if (ok[j4.getComponent(c)]) w += w4.getComponent(c); if (w < 0.55) continue;
        o.boneTransform(i, v.fromBufferAttribute(P, i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv).divideScalar(k);
        const j = Math.round((v.y - Y0) / DY), a = Math.atan2(v.x, -v.z), n = ((Math.round(a / (Math.PI * 2) * NA) % NA) + NA) % NA; if (j >= 0 && j < NY) R[j * NA + n] = Math.max(R[j * NA + n], Math.hypot(v.x, v.z));
      }
    });
    for (let j = 0; j < NY; j++) for (let n = 0; n < NA; n++) { const m = (NA - n) % NA, q = Math.max(R[j * NA + n], R[j * NA + m]); R[j * NA + n] = R[j * NA + m] = q; }   // both halves alike
    const g = (n, j) => { n = ((n % NA) + NA) % NA; j = Math.max(0, Math.min(NY - 1, j)); for (let d = 0; d < 9; d++) for (const [x, y] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const q = R[Math.max(0, Math.min(NY - 1, j + y)) * NA + (((n + x) % NA) + NA) % NA]; if (q) return q; } return 0.12; };
    const r = (a, y) => { const u = a / (Math.PI * 2) * NA, h = (y - Y0) / DY, i = Math.floor(u), j = Math.floor(h), f = u - i, e = h - j; return (g(i, j) * (1 - f) + g(i + 1, j) * f) * (1 - e) + (g(i, j + 1) * (1 - f) + g(i + 1, j + 1) * f) * e; };
    const b = { shoulder: hy('LeftUpperArm') + 0.045, neck: hy('Neck') + 0.02, chest: hy('Chest'), r, front: y => -r(0, y), back: y => r(Math.PI, y), side: y => r(Math.PI / 2, y) }; b.waist = Math.max(0.08, b.chest * 0.62); return b;
  }
  let OUT = null;
  W.outfits = () => OUT || (OUT = window.CFTStreetOutfits ? window.CFTStreetOutfits({ G: DG, lathe, cloth, strap, shade }) : {});
  // somebody in the street gets one now and then (cft-world.js spawnPed), or the one a scene asks for
  W.outfitFor = function (look, type, want) {
    const L = W.outfits(), M = look.model && W.crowdModels()[look.model]; look.outfit = null; if (!M || (want && !L[want])) return null;
    let id = want || null;
    if (!id) { const kid = !!M.kid, old = M.age >= 60, T = (opts.tune && opts.tune.crowd) || {}; if (Math.random() > (kid ? T.costumes : T.outfits)) return null; const l = Object.keys(L).filter(k => { const o = L[k]; return o.w > 0 && (kid ? o.who === 'kid' : !o.who || (o.who === 'elder' && old)) && (o.g == null || o.g === M.g); }); let n = 0; for (const k of l) n += L[k].w; n *= Math.random(); for (const k of l) if ((n -= L[k].w) <= 0) { id = k; break; } }
    if (!id) return null; look.outfit = id; look.bag = null; if (L[id].head) look.silly = null; if (L[id].hat) look.hatted = true; return id;
  };
  function dressUp(look, src, obj, bones, u, fit) {
    const o = W.outfits()[look.outfit], k = u.model.k, v = (look.hs || 0) % 3; if (!o) return;
    const b = src.body || (src.body = bodyFit(obj, bones, k)), top = fit.y + 0.1145 * (fit.sy || 1.1) + 0.006, h = { top: fit.top != null ? fit.top : top, eye: fit.y, nose: fit.nose == null ? -0.11 : fit.nose, rx: 0.0905 * (fit.sx || 1.1) + 0.006, rz: 0.111 * (fit.sz || 1.05) + 0.004, z: fit.z || 0 };
    const on = (part, bone, a, dy) => { if (!o[part] || !bone) return; const m = new Merge(); o[part](m, a, v); const q = m.mesh(); q.scale.setScalar(k); q.position.y = -dy * k; q.frustumCulled = false; bone.add(q); (u.model.outfit || (u.model.outfit = [])).push(q); };
    on('head', bones.Head, h, 0); on('body', bones.Chest || bones.Spine, b, b.chest); on('hips', bones.Hips, b, 0);
    if (o.sleeves != null) sleeves(o, src, obj, bones, u);
    if (o.spin) for (const q of u.model.outfit || []) q.castShadow = true;
  }
  // long sleeves (outfit.sleeves = their colour): a tube round each half of the arm, as wide as that body's arm there
  function sleeves(o, src, obj, bones, u) {
    const v = new THREE.Vector3(), inv = new THREE.Matrix4(), j4 = new THREE.Vector4(), w4 = new THREE.Vector4(), R = src.arms || (src.arms = {}), up = new THREE.Vector3(0, 1, 0);
    for (const s of ['Left', 'Right']) for (const [a, b] of [['UpperArm', 'LowerArm'], ['LowerArm', 'Hand']]) {
      const bone = bones[s + a], end = bones[s + b]; if (!bone || !end) continue;
      const L = end.position.length(), ax = end.position.clone().divideScalar(L || 1);
      if (!R[s + a]) {   // the width at the near and the far end, measured once
        const far = [[], []]; obj.updateMatrixWorld(true); inv.copy(bone.matrixWorld).invert();
        obj.traverse(q => { if (!q.isSkinnedMesh) return; const at = q.skeleton.bones.indexOf(bone), g = q.geometry.attributes, J = g.skinIndex, W4 = g.skinWeight, P = g.position; if (at < 0) return; q.skeleton.update();
          for (let i = 0; i < P.count; i += 2) { j4.fromBufferAttribute(J, i); w4.fromBufferAttribute(W4, i); let w = 0; for (let c = 0; c < 4; c++) if (j4.getComponent(c) === at) w += w4.getComponent(c); if (w < 0.6) continue; q.boneTransform(i, v.fromBufferAttribute(P, i)).applyMatrix4(q.matrixWorld).applyMatrix4(inv); const d = v.dot(ax), r = Math.sqrt(Math.max(0, v.lengthSq() - d * d)); if (d > -0.05 * L && d < 1.05 * L) far[d < L / 2 ? 0 : 1].push(r); } });
        R[s + a] = far.map(l => { l.sort((x, y) => x - y); return l.length ? l[Math.floor(l.length * 0.9)] : L * 0.17; });
      }
      const [r0, r1] = R[s + a], fore = a === 'LowerArm', m = new Merge(), k = 1.12;
      lathe(m, o.sleeves, [[0.001, -r0 * 0.7], [r0 * 0.8, -r0 * 0.45], [r0 * k, 0], [(r0 * 0.4 + r1 * 0.6) * k, L * 0.55], [r1 * k, L * (fore ? 0.93 : 1)], [fore ? r1 * 0.9 : r1 * 0.8, L * (fore ? 0.93 : 1) + (fore ? 0 : r1 * 0.45)]], 0, 0, 0);
      if (fore && o.cuffs != null) lathe(m, o.cuffs, [[r1 * 1.05, L * 0.92], [r1 * 1.05, L * 0.975], [r1 * 0.8, L * 0.975]], 0, 0, 0);
      const q = m.mesh(); q.quaternion.setFromUnitVectors(up, ax); q.frustumCulled = false; bone.add(q); (u.model.outfit || (u.model.outfit = [])).push(q);
    }
  }
  // A model's skates: its foot is measured once (the vertices that follow the foot bone, in that bone's own space), the skate
  // is stretched round it and hung on the bone, and the figure stands as much higher as the wheels need.
  function footBox(obj, bone) {
    const box = new THREE.Box3(), v = new THREE.Vector3(), inv = new THREE.Matrix4(), j4 = new THREE.Vector4(), w4 = new THREE.Vector4();
    obj.updateMatrixWorld(true); inv.copy(bone.matrixWorld).invert();
    obj.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const at = o.skeleton.bones.indexOf(bone), J = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position;
      if (at < 0) return;
      o.skeleton.update();
      for (let i = 0; i < P.count; i++) {
        j4.fromBufferAttribute(J, i); w4.fromBufferAttribute(S, i);
        let w = 0; for (let c = 0; c < 4; c++) if (j4.getComponent(c) === at) w += w4.getComponent(c);
        if (w > 0.6) box.expandByPoint(o.boneTransform(i, v.fromBufferAttribute(P, i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv));
      }
    });
    return box;
  }
  function wearSkates(u, src, obj, bones, g) {
    if (!bones.LeftFoot || !bones.RightFoot || !u.footL) return;
    u.model.skates = [];
    for (const [name, i] of [['LeftFoot', 0], ['RightFoot', 1]]) {
      const bone = bones[name], b = (src.feet || (src.feet = []))[i] || (src.feet[i] = footBox(obj, bone));
      if (b.isEmpty()) return;
      const sk = new THREE.Mesh(u.skGeo, MAT.vc), sx = (b.max.x - b.min.x + 0.012) / SKATE.W, sz = (b.max.z - b.min.z + 0.014) / SKATE.L, sy = (sx + sz) / 2;
      sk.scale.set(sx, sy, sz); sk.position.set((b.min.x + b.max.x) / 2, b.min.y + 0.004, (b.min.z + b.max.z) / 2);
      sk.frustumCulled = false; sk.castShadow = !LOW;
      bone.add(sk); u.model.skates.push(sk);
      if (!i) { // wheels on the ground: from the bone's height at rest (the model stands on y = 0), in the figure's units
        const k = 1 / u.model.k, rest = bone.getWorldPosition(_mv).y - g.getWorldPosition(_gp).y;
        const gs = Math.max(1e-6, g.getWorldScale(_ws).y);
        u.lift.position.y = u.liftH = (SKATE.H * sy - sk.position.y) * k - rest / gs;
        u.model.leg = (bones.LeftUpperLeg.getWorldPosition(_mv).y - _gp.y - rest) / gs / (LEG_A + LEG_B);   // longer or shorter legs than the built figure: it crouches that much more or less
      }
    }
  }
  const _ws = new THREE.Vector3();
  W.hasModel = g => !!(g && g.userData && g.userData.model);
  // Townspeople (2026-11-27): D.CROWD_MODELS = realistic MPFB passers-by built in Blender (tools/cast_models/mpfb/
  // build_crowd.py: one skinned mesh + one 1024 px atlas each). W.crowdFor(look, type) picks the one closest to a random
  // look: kid or adult, woman (long hair or a dress) or man, an older body for elders, the nearest skin tone, then the
  // look's own seed (look.hs) among the three best. Sets look.model + look.mk (model scale, so the height stays the
  // model's own whatever look.h is; kids keep their small look.h for W.isKid). Everyone on low quality stays built.
  // Since 2026-11-27 (the user: "some models are up to date, and some are not") everybody is realistic, not only the
  // passers-by: how = { match: true } also weighs the look's hair and shirt colour, beard, glasses and long hair against
  // each townsperson (D.CROWD_MODELS hc / tc / fb / gl / lh) and takes the single closest one. Used for your own look
  // (W.setLook), story characters without an Actor Troop model (cft-game castLook), your kids, sweethearts, street folk,
  // shopkeepers and crew bosses. Passers-by with a silly extra are realistic too: the extra goes on the model's head
  // (sillyTopper) or stays in the hand (the balloon).
  const skinTone = c => { _c.set(c == null ? 0xe9b98f : c); return 0.299 * _c.r + 0.587 * _c.g + 0.114 * _c.b; };
  const _c2 = new THREE.Color();
  const colGap = (a, b) => { if (a == null || b == null) return 0.3; _c.set(a); _c2.set(b); return Math.hypot(_c.r - _c2.r, _c.g - _c2.g, _c.b - _c2.b) / 1.732; };
  const ME_BODY = new Set(['w1', 'w10', 'w11', 'm1', 'm12']);   // bodies whose own hair, beard and glasses don't show through what you picked (toxic round 2)
  W.crowdFor = function (look, type, how) {
    const M = W.crowdModels(), ids = Object.keys(M);
    if (!ids.length || LOW || !W.modelsOn() || look.model) return null;
    const own = how && how.own;   // somebody with a name: the look D.OWN_LOOK gives them
    if (own && M[own.b]) { W.ownHair(look, own); Object.assign(look, { model: own.b, mk: 1 / (look.h || 1), glasses: !!own.gl, beard: !!own.fb, paint: own.sh }); return own.b; }
    const match = !!(how && how.match), me = !!look.me, mine = !me && !match && X.me() ? X.me().userData.modelId : null, grey = look.hair === 0xd9d4cc || look.hair === 0xc8c4be;
    const kid = W.isKid(look, type), fem = !!(look.dress || (look.long && !(me && look.beard))), old = type === 'elder' || (match && grey), tone = skinTone(look.skin);
    const gap = id => {
      const m = M[id];
      let d = Math.abs(m.tone - tone) + (old ? (m.age >= 60 ? 0 : 0.4) : (m.age >= 60 ? 0.25 : 0));
      if (me) d += (m.age >= 60 ? 0.3 : m.age > 35 ? 0.1 : 0) + (skinTone(m.tc) < 0.25 ? 0.15 : 0) + (m.fb ? 0.5 : 0) + (ME_BODY.has(id) || kid ? 0 : 1) + (look.style === 7 && id === 'm1' ? 0.6 : 0);   // you: a young face that takes your colours well (a black shirt hardly does); hair, shirt and skin are painted (meColours), a beard is grown on (meBeard: a baked one keeps its own colour)
      else if (match) d += 0.5 * colGap(m.hc, look.hair) + 0.35 * colGap(m.tc, look.shirt) + (look.beard ? (m.fb ? 0 : 0.3) : (m.fb ? 0.12 : 0))
        + (look.glasses ? (m.gl ? 0 : 0.15) : (m.gl ? 0.08 : 0)) + (m.lh != null && !!m.lh !== !!look.long ? 0.12 : 0);
      return d;
    };
    const best = ids.filter(id => id !== mine && !!M[id].kid === kid && (kid || (M[id].g === 0) === fem))
      .map(id => [gap(id), id]).sort((a, b) => a[0] - b[0]).slice(0, match ? 1 : 3);
    if (!best.length) return null;
    const id = best[(look.hs || 0) % best.length][1];
    look.model = id;
    look.mk = kid ? 0.95 / 0.62 : match ? 1 / (look.h || 1) : (0.97 + ((look.hs || 0) % 7) * 0.01) / (look.h || 1);
    return id;
  };
  W.ownHair = (look, own) => Object.assign(look, { named: true, wild: own.w, dye: own.dye, dyeM: own.dye === -1 ? null : own.m, silly: null, hat: null, beanie: null });
  // W.realPerson(look, type): W.person with the closest realistic townsperson (a copy of look: saves keep the built look)
  // (type 'player': your own look, with your colours; no passer-by gets the same body, see `mine`)
  W.realPerson = (look, type, own) => { const l = Object.assign({}, look); if (type === 'player') l.me = true; W.crowdFor(l, type, { match: true, own }); return W.person(l); };
  // A silly extra on a realistic model (2026-11-27): a party hat, a traffic cone, antlers, a propeller cap or a flower,
  // parented to the model's Head bone (its rest frame matches the figure's head: +y up, -z forward). top = the crown of
  // the head above the bone, measured once per model. Face and belly extras (moustache, nose glasses, duck ring,
  // baguette) become a party hat or a cone; the balloon stays in the hand (it is kept, see wearModel).
  const TOPPER_OF = { stache: 'party', nosegl: 'cone', duckring: 'party', baguette: 'cone' };
  function sillyTopper(kind, top) {
    kind = TOPPER_OF[kind] || kind;
    const m = new Merge(), { sm: SM, ring: P_RING, dome: P_DOME } = PRIM_MID;
    if (kind === 'party') { m.add(CONE, 0x7b52c7, 0.01, top + 0.1, 0.01, 0, 0, -0.2, 0.09, 0.2, 0.09); m.add(SM, 0xffd23f, 0.03, top + 0.21, 0.01, 0, 0, 0, 0.035, 0.035, 0.035); }
    else if (kind === 'cone') { m.add(CONE, 0xff6a1a, 0, top + 0.12, 0, 0, 0, 0, 0.12, 0.26, 0.12); m.box(0.24, 0.025, 0.24, 0xff6a1a, 0, top - 0.005, 0); m.add(P_RING, 0xf4f1ea, 0, top + 0.1, 0, 0, 0, 0, 0.08, 0.03, 0.08); }
    else if (kind === 'antlers') { for (const sx of [-1, 1]) { seg(m, TAPER, 0x8a5a2b, sx * 0.06, top - 0.02, 0, sx * 0.14, top + 0.16, 0.02, 0.016); seg(m, TAPER, 0x8a5a2b, sx * 0.1, top + 0.07, 0.01, sx * 0.05, top + 0.15, -0.02, 0.009); seg(m, TAPER, 0x8a5a2b, sx * 0.12, top + 0.12, 0.015, sx * 0.21, top + 0.15, 0, 0.009); } }
    else if (kind === 'propeller') { m.add(P_DOME, 0xe8453c, 0, top - 0.04, 0, 0, 0, 0, 0.2, 0.13, 0.21); m.add(SM, 0xffd23f, 0, top + 0.05, 0, 0, 0, 0, 0.02, 0.05, 0.02); m.box(0.3, 0.008, 0.04, 0x2b6cb0, 0, top + 0.09, 0); }
    else if (kind === 'flower') { for (let k = 0; k < 5; k++) { const a = k * 1.2566; m.add(SM, 0xff6fa8, 0.075, top - 0.05 + Math.cos(a) * 0.022, 0.02 + Math.sin(a) * 0.022, 0, 0, 0, 0.012, 0.024, 0.024); } m.add(SM, 0xffd23f, 0.085, top - 0.05, 0.02, 0, 0, 0, 0.013, 0.02, 0.02); }
    else return null;
    const o = m.mesh();
    o.castShadow = false;
    return o;
  }
  const _frus = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(new THREE.Vector3(), 1.6), _gp = new THREE.Vector3();
  // The hairdo lags behind the head: a little spring driven by how you move (models and, since 2026-12-18, your own built
  // figure: the user asked for hair that moves very slightly when moving). st keeps the spring's state; p = world position.
  function hairSpring(u, st, p, dt) {
    const k = 1 / Math.max(dt, 0.004), first = st.lx == null;
    const vx = first ? 0 : (p.x - st.lx) * k, vz = first ? 0 : (p.z - st.lz) * k, vy = first ? 0 : (p.y - st.ly) * k;
    st.lx = p.x; st.ly = p.y; st.lz = p.z;
    const yaw = u.face0 != null ? u.face0 : 0, turn = st.ly0 == null ? 0 : Math.atan2(Math.sin(yaw - st.ly0), Math.cos(yaw - st.ly0)) * k; st.ly0 = yaw;
    const sp = Math.min(9, Math.hypot(vx, vz)), h = Math.min(dt, 0.04);
    const tx = Math.min(0.3, sp * 0.027) + Math.max(-0.15, Math.min(0.15, vy * 0.015)) + Math.sin((u.phase || 0) * 2) * Math.min(0.04, sp * 0.008);
    const tz = Math.max(-0.08, Math.min(0.08, -turn * 0.02)) + Math.sin(u.phase || 0) * Math.min(0.04, sp * 0.01);
    // half the lean it had: the hairdo has a hairline now, which must not lift off the forehead
    st.hv = (st.hv || 0) + ((tx * 0.45 - (st.hx || 0)) * 90 - (st.hv || 0) * 6.5) * h; st.hx = Math.max(-0.12, Math.min(0.17, (st.hx || 0) + st.hv * h));
    st.zv = (st.zv || 0) + ((tz * 0.7 - (st.hz || 0)) * 80 - (st.zv || 0) * 6.5) * h; st.hz = Math.max(-0.08, Math.min(0.08, (st.hz || 0) + st.zv * h));
    u.hair.rotation.x = st.hx; u.hair.rotation.z = st.hz;
  }
  // Your own hair bends (2026-12-18, the user: "I didn't notice hair moving... my expectation is that it folds or bends, or
  // has some kind of momentum"). The hairdo tilting as one piece (hairSpring) barely showed, so your hair gets its own
  // copy of its material whose vertex shader moves each point by uBend times how far out from the scalp it is (0 on the
  // skull, 1 out at the tips, squared so a lock curves instead of tilting), and turns the tips round the head (uTwist) when
  // you turn. A damped spring with some bounce drives it: the tips trail when you run, swing on when you stop, lift as you
  // jump and flop down when you land. How far out a point is comes with the hairdo since 2026-12-24 (cft-hair's `hw`: x its
  // share of the swing, y the lock's own loose end, z its beat), so what sits in the hair (a bird, a cat's eyes) moves as one.
  const HAIR_BEND = `
    { float bw = hw.x, bl = hw.y, tw = uTwist * (bw + 0.35 * bl), bc = cos(tw), bs = sin(tw);
      transformed.xz = vec2(bc * transformed.x - bs * transformed.z, bs * transformed.x + bc * transformed.z);
      // 2026-12-24, the user: "make it move better, with more motion": the tips follow late (uTip, a second, looser spring), a
      // wave runs down every lock while you move (uWave: strength, uHT: time) and each lock has its own beat
      float lk = hw.z, ln = position.y * 26.0;
      vec3 off = uBend * (bw + 0.25 * bl * (1.0 + 0.6 * sin(lk))) + uTip * (bw * bw * 0.9 + 0.55 * bl);
      off += vec3(sin(uHT * 9.0 - ln + lk * 0.4), 0.45 * sin(uHT * 12.0 - ln + lk), cos(uHT * 7.7 - ln + lk * 0.7)) * uWave * (0.45 * bw + 1.5 * bl);
      float ol = length(off), mx = 0.004 + 0.17 * bw + 0.09 * bl;
      if (ol > mx) off *= mx / ol;                        // never further than a lock is long
      transformed += off; transformed.y -= 0.35 * dot(off.xz, off.xz) / 0.15; }   // swinging out also swings a little down
`;
  function bendHair(m) {
    const base = m.material, mat = GFX ? GFX.rim(base.clone()) : base.clone(), U = { uBend: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, uTwist: { value: 0 }, uWave: { value: 0 }, uHT: { value: 0 } };
    mat.onBeforeCompile = function (sh, r) {
      if (base.onBeforeCompile) base.onBeforeCompile.call(this, sh, r);
      for (const k in U) sh.uniforms[k] = U[k];
      sh.vertexShader = 'uniform vec3 uBend, uTip;\nuniform float uTwist, uWave, uHT;\n' + sh.vertexShader.replace('#include <project_vertex>', HAIR_BEND + '#include <project_vertex>');
    };
    const key = base.customProgramCacheKey ? base.customProgramCacheKey.bind(base) : () => '';
    mat.customProgramCacheKey = () => key() + '|hairbend3';
    m.material = mat;
    m.rotation.set(0, 0, 0);
    return (m.userData.bend = { U, o: new THREE.Vector3(), ov: new THREE.Vector3(), q: new THREE.Vector3(), qv: new THREE.Vector3(), wv: 0, pa: null, pv: new THREE.Vector3(), yaw: null, tw: 0, twv: 0 });
  }
  const _hbv = new THREE.Vector3(), _hba = new THREE.Vector3(), _hbt = new THREE.Vector3(), _hbq = new THREE.Quaternion(), _hbs = new THREE.Vector3(), _hbd = new THREE.Vector3(), _hbf = new THREE.Vector3();
  function hairBend(hair, dt) {
    const b = hair.userData.bend || bendHair(hair), h = Math.min(Math.max(dt, 0.001), 0.05);
    hair.getWorldPosition(_hbf); hair.getWorldQuaternion(_hbq); hair.getWorldScale(_hbs);
    const yaw = Math.atan2(_hbd.set(0, 0, 1).applyQuaternion(_hbq).x, _hbd.z);
    if (!b.pa) { b.pa = _hbf.clone(); b.yaw = yaw; b.pv.set(0, 0, 0); }
    const v = _hbv.copy(_hbf).sub(b.pa).divideScalar(h);
    if (v.lengthSq() > 2500) v.set(0, 0, 0);   // a teleport, not a run
    const acc = _hba.copy(v).sub(b.pv).divideScalar(h).clampLength(0, 60);
    b.pv.copy(v); b.pa.copy(_hbf);
    // where the tips want to be: trailing the way you move (air), a little up as you fall and down as you rise
    _hbt.set(-v.x * 0.017, -v.y * 0.015, -v.z * 0.017).clampLength(0, 0.17);
    // spring (k 70, damping 6.5: it overshoots, so it swings), pushed back by how the head speeds up or stops
    for (const a of ['x', 'y', 'z']) b.ov[a] += ((_hbt[a] - b.o[a]) * 62 - b.ov[a] * 4.6 - acc[a] * 1.25) * h;
    b.o.addScaledVector(b.ov, h).clampLength(0, 0.22);
    // the tips: a looser spring hung on the first one, so they arrive late, overshoot and whip round
    for (const a of ['x', 'y', 'z']) b.qv[a] += ((b.o[a] * 0.9 - b.q[a]) * 34 - b.qv[a] * 2.9 - acc[a] * 0.55) * h;
    b.q.addScaledVector(b.qv, h).clampLength(0, 0.24);
    b.U.uHT.value = (b.U.uHT.value + h) % 628.318;
    b.wv += ((0.0035 + Math.min(1, v.length() / 14) * 0.017) - b.wv) * Math.min(1, h * 5);   // standing: a breath of wind
    const yr = angDiff(yaw, b.yaw) / h; b.yaw = yaw;
    const tt = Math.max(-0.75, Math.min(0.75, -yr * 0.12));
    b.twv += ((tt - b.tw) * 48 - b.twv * 4.4) * h; b.tw = Math.max(-0.9, Math.min(0.9, b.tw + b.twv * h));
    b.U.uBend.value.copy(b.o).applyQuaternion(_hbq.invert()).divideScalar(_hbs.x || 1);
    b.U.uTip.value.copy(b.q).applyQuaternion(_hbq).divideScalar(_hbs.x || 1);
    b.U.uWave.value = b.wv;
    b.U.uTwist.value = b.tw;
  }
  function hairRest(hair) { const b = hair.userData.bend; for (const a of [b.o, b.ov, b.q, b.qv, b.pv, b.U.uBend.value, b.U.uTip.value]) a.set(0, 0, 0); b.wv = b.tw = b.twv = b.U.uWave.value = b.U.uTwist.value = 0; }
  const loGeoOf = new Map();   // full skin geometry -> [full, light] (userData doesn't survive a clone with geometries in it)
  // clothes of their own for everybody with a name (cft-clothes.js sews, cft-cast-outfits.js says what): look.clothes = their D.CAST id
  const TAILOR = W.tailor = window.CFTClothes ? window.CFTClothes.create({ THREE, LOW, GFX, W, shared, lo: loGeoOf }) : null;
  W.lightSkin = o => (loOf(o) || [])[1] || null;   // tests: the light version of somebody's skin
  function loOf(o) { return loGeoOf.get(o.userData.faceOf || o.geometry) || null; }
  // faces that feel something (cft-faces.js): W.mood(figure or null = you, mood, seconds) and W.moodRest(figure or null, mood) = how
  // they look in between. Only you and the people somebody asks a mood of (quest givers); passers-by keep their plain face.
  const FACES = !LOW && window.CFTFaces ? window.CFTFaces.create(THREE, shared) : null;
  W.faces = FACES;
  W.mood = (g, mood, secs) => { const u = g ? g.userData : X.me() && X.me().userData; if (FACES && u) FACES.set(u, mood, secs); };
  W.moodRest = (g, mood) => { const u = g ? g.userData : X.me() && X.me().userData; if (FACES && u) FACES.rest(u, mood); };
  function anySeen(o) {   // does anything under this joint get drawn?
    if (!o.visible) return false;
    if (o.isMesh || o.isSprite || o.isPoints || o.isLine) return true;
    for (const c of o.children) if (anySeen(c)) return true;
    return false;
  }
  const _twq = new THREE.Quaternion(), _twi = new THREE.Quaternion(), _twe = new THREE.Euler();
  function syncModels(dt0, only) {   // only = just this figure, wherever it is (W.headShot)
    camera.updateMatrixWorld();
    _frus.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = camera.position.x, cz = camera.position.z;
    for (const g of only ? [only] : modelPeople) {
      const u = g.userData, m = u.model, dt = X.still && X.still() && g !== X.me() ? 0 : dt0;   // time stands still (cft-focus.js)
      if (!g.parent) { if (++m.miss > 240) { modelPeople.delete(g); if (FACES) FACES.drop(u); } continue; }
      m.miss = 0;
      g.getWorldPosition(_gp);
      const d = Math.hypot(_gp.x - cx, _gp.z - cz);
      _sph.center.set(_gp.x, _gp.y + 0.9, _gp.z);
      const show = g === X.me() || !!only || (d < PERF.modelR && _frus.intersectsSphere(_sph));
      if (m.obj.visible !== show) m.obj.visible = show;
      if (!m.lazy) { m.lazy = true; m.obj.updateMatrixWorld = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; }   // out of sight: 60 bones that nobody needs
      // the built figure under a model is all hidden: its 30 joints need no matrices, unless something visible hangs on it (a prop, a balloon)
      if (g !== X.me() && u.lift) {
        if (!m.liftOwn) { m.liftOwn = true; m.liftT = Math.random() * 30 | 0; u.lift.updateMatrixWorld = function (f) { if (!m.still) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; }
        if (--m.liftT <= 0) { m.liftT = 30; m.bare = !anySeen(u.lift); }
        m.still = m.bare && (d > 14 || !show);
      }
      if (!show) continue;   // hidden: no bones to copy (the built figure keeps animating; it is hidden too)
      const lo = g !== X.me() && !only && d > PERF.modelLoR + (m.lo ? 0 : 2);
      if (u.hair) u.hair.userData.lod(lo && d > 5);
      if (m.lo !== lo) { m.lo = lo; if (!m.skins) { m.skins = []; m.obj.traverse(o => { if (o.isSkinnedMesh && loOf(o)) m.skins.push(o); }); } if (lo && m.hi) { FACES.wearFine(m, false); m.hi = false; } for (const o of m.skins) o.geometry = loOf(o)[lo ? 1 : 0]; }
      if (FACES) { const hi = !lo && (g === X.me() || !!only || d < (u.mood || u.moodRest || m.face ? 14 : 7) + (m.hi ? 1.5 : 0)); if (!!m.hi !== hi && FACES.wearFine(m, hi, !!only)) { m.hi = hi; if (hi) for (const x of m.fine) { const p = loGeoOf.get(x.full); if (p && !loGeoOf.has(x.geo)) loGeoOf.set(x.geo, p); } } }   // near you the skin has smooth lids and lips
      const sh = !LOW && PERF.shadows && d < PERF.modelShadowR;
      if (m.sh !== sh) { m.sh = sh; m.obj.traverse(o => { if (o.isMesh) o.castShadow = sh && !o.userData.noShadow; }); }
      const B = m.bones;
      m.obj.position.y = u.lift.position.y;
      if (m.skates) { const on = !u.skOff && d < 60; if (m.skOn !== on) { m.skOn = on; for (const sk of m.skates) sk.visible = on; if (m.cutY) TAILOR.boots(m, on || d >= 60); } }
      for (const [j, b] of MODEL_JOINTS) if (B[b] && u[j]) B[b].quaternion.copy(u[j].quaternion);
      if (u.clap != null || m.clapW > 0) clapHands(m, B, u.clap, dt);
      const S = u.sp, V = m.sp || (m.sp = { x: 0, y: 0, z: 0 }), sk = Math.min(1, dt * 16);   // cft-motion.js: the chest against the hips, eased so a change of pose never snaps the back
      V.x += ((S ? S.x : 0) - V.x) * sk; V.y += ((S ? S.y : 0) - V.y) * sk; V.z += ((S ? S.z : 0) - V.z) * sk;
      const tx = V.x + (u.tw ? u.tw.x : 0), ty = V.y + (u.tw ? u.tw.y : 0), tz = V.z;
      if (Math.abs(tx) + Math.abs(ty) + Math.abs(tz) > 0.003 && B.Spine && B.Chest) {   // a blow turns and bends through the spine: the hips give back a share, spine and chest take it (cft-strike.js)
        _twq.setFromEuler(_twe.set(tx, ty, tz)); B.Hips.quaternion.multiply(_twi.copy(_twq).invert());
        for (const l of ['LeftUpperLeg', 'RightUpperLeg']) if (B[l]) B[l].quaternion.premultiply(_twq);
        _twe.set(tx / 2, ty / 2, tz / 2); B.Spine.quaternion.setFromEuler(_twe); B.Chest.quaternion.copy(B.Spine.quaternion); m.twisted = true;
      } else if (m.twisted) { m.twisted = false; B.Spine.quaternion.identity(); B.Chest.quaternion.identity(); }
      if (u.fist || m.fisted) { const f = u.fist || 0; m.fisted = f > 0; for (const h of ['RightHand', 'LeftHand']) if (B[h]) B[h].scale.set(1 + f * 0.25, 1 - f * 0.42, 1 + f * 0.25); }   // no finger bones: the open hand draws up into a fist
      const bp = u.body.position;
      const bk = m.k * (m.leg || 1);
      B.Hips.position.set(m.hip.x + bp.x * bk, m.hip.y + bp.y * bk, m.hip.z + bp.z * bk);
      if (u.hair) {   // yours, and everybody's close by, really bends; further off it leans as a whole
        const bend = g === X.me() || (!LOW && d < (m.hb ? 15 : 12));
        if (m.hb !== bend) { m.hb = bend; if (bend) u.hair.rotation.set(0, 0, 0); if (u.hair.userData.bend) { if (bend) u.hair.userData.bend.pa = null; else hairRest(u.hair); } }
        if (bend) hairBend(u.hair, dt); else hairSpring(u, m, _gp, dt);
      }
      const fc = FACES && FACES.tick(u, m, dt, !!m.hi);
      if (fc && B.Head) B.Head.quaternion.multiply(_twq.setFromEuler(_twe.set(-fc.nod, 0, fc.tilt)));
      if (B.LipLower) B.LipLower.quaternion.setFromAxisAngle(XAX, 0.03 - Math.min(1, (u.mouthOpen || 0) + (fc ? fc.op : 0)) * 0.27);
      m.blinkT -= dt;
      if (m.blinkT <= 0) { m.blink = 0.16; m.blinkT = 2.5 + Math.random() * 4; }
      const shut = m.blink > 0 ? Math.sin(Math.PI * Math.max(0, 1 - (m.blink -= dt) / 0.16)) : 0;
      for (const l of ['LidL', 'LidR']) if (B[l]) B[l].quaternion.setFromAxisAngle(XAX, -(fc ? shut + (1 - shut) * fc.lid : shut) * 0.77);
      // the hand slots (weapons, balloons) follow the model's palms
      for (const [slot, elbow, bone] of [['handR', 'elbowR', 'RightHand'], ['handL', 'elbowL', 'LeftHand']]) {
        const h = u[slot];
        if (!h || !h.children.length || !B[bone]) continue;
        g.updateMatrixWorld(true);
        _mv.set(0, -0.07, 0).applyMatrix4(B[bone].matrixWorld);
        h.position.copy(u[elbow].worldToLocal(_mv));
      }
    }
  }
  W.animal = function (kind, color) {
    const g = new THREE.Group(), body = new Merge(), { sph: S, sm: SM, cap: CAP } = PRIM_LO;
    const c = color || (kind === 'dog' ? 0xc8894a : kind === 'cat' ? 0x6b6b6b : kind === 'duck' ? 0x8a6a3a : 0x8b8f9c);
    const legs = [], dark = 0x15151a;
    let head = null, tail = null;
    if (kind === 'pigeon' || kind === 'duck') {
      const s = kind === 'duck' ? 1.45 : 1, hc = kind === 'duck' ? 0x2f6b3a : 0x5c6f8a, beak = kind === 'duck' ? 0xf0a030 : 0x3a3a3a;
      body.add(S, c, 0, 0.15 * s, 0.01 * s, -0.15, 0, 0, 0.17 * s, 0.16 * s, 0.3 * s);                          // body
      body.add(S, kind === 'duck' ? 0x8a6a3a : 0x9aa0ad, 0, 0.13 * s, -0.06 * s, 0, 0, 0, 0.15 * s, 0.15 * s, 0.16 * s);   // breast
      body.add(SM, shade(c, 0.8), 0, 0.17 * s, 0.17 * s, 0.35, 0, 0, 0.12 * s, 0.04 * s, 0.16 * s);              // tail
      for (const sx of [-1, 1]) body.add(SM, shade(c, 0.85), sx * 0.075 * s, 0.17 * s, 0.03 * s, -0.1, 0, sx * 0.25, 0.05 * s, 0.11 * s, 0.24 * s);   // wings
      body.add(SM, hc, 0, 0.27 * s, -0.12 * s, 0, 0, 0, 0.1 * s, 0.1 * s, 0.11 * s);                            // head
      if (kind === 'pigeon') body.add(SM, 0x6aa38a, 0, 0.22 * s, -0.1 * s, 0, 0, 0, 0.09, 0.05, 0.08);           // the shiny neck
      body.add(CONE, beak, 0, 0.26 * s, -0.19 * s, -Math.PI / 2, 0, 0, 0.035 * s, 0.07 * s, kind === 'duck' ? 0.02 * s : 0.03 * s);
      for (const sx of [-1, 1]) body.add(SM, dark, sx * 0.04 * s, 0.285 * s, -0.15 * s, 0, 0, 0, 0.02 * s, 0.02 * s, 0.015 * s);
      for (const sx of [-1, 1]) body.box(0.012 * s, 0.07 * s, 0.012 * s, 0xd9734a, sx * 0.035 * s, 0.035 * s, 0);
      const m = body.mesh(); m.castShadow = false; g.add(m);   // a contact shadow is enough for a bird
      g.userData = { kind: 'animal', legs: [], phase: Math.random() * 6, bird: true, head: m };
      return g;
    }
    const cat = kind === 'cat', L = cat ? 0.45 : 0.62, H = cat ? 0.19 : 0.27, legH = cat ? 0.2 : 0.28, belly = shade(c, cat ? 1.1 : 1.2);
    body.add(CAP, c, 0, legH + H / 2, 0, Math.PI / 2, 0, 0, H * 0.95, L * 0.42, H);                            // body (a capsule lying down)
    body.add(S, c, 0, legH + H * 0.6, -L * 0.3, 0, 0, 0, H * 1.05, H * 1.1, H * 1.0);                         // chest
    body.add(S, belly, 0, legH + H * 0.3, -L * 0.05, 0, 0, 0, H * 0.7, H * 0.4, L * 0.6);                    // belly
    g.add(body.mesh());
    const hm = new Merge();
    hm.add(S, c, 0, 0, -0.06, 0, 0, 0, cat ? 0.2 : 0.22, cat ? 0.18 : 0.2, cat ? 0.19 : 0.22);                // head
    hm.add(S, cat ? belly : c, 0, -0.04, cat ? -0.15 : -0.2, 0, 0, 0, cat ? 0.09 : 0.11, cat ? 0.07 : 0.09, cat ? 0.08 : 0.17);   // snout
    hm.add(SM, dark, 0, cat ? -0.02 : -0.01, cat ? -0.19 : -0.285, 0, 0, 0, 0.035, 0.028, 0.03);              // nose
    for (const sx of [-1, 1]) {
      hm.add(SM, cat ? 0x9ccf5a : 0x2a1a10, sx * 0.055, 0.03, -0.14, 0, 0, 0, 0.035, 0.035, 0.02);            // eyes
      hm.add(SM, dark, sx * 0.055, 0.03, -0.152, 0, 0, 0, cat ? 0.01 : 0.02, 0.026, 0.01);
      if (cat) hm.add(CONE, c, sx * 0.065, 0.11, -0.04, 0, 0, sx * -0.25, 0.07, 0.09, 0.04);                  // pointed ears
      else hm.add(SM, shade(c, 0.7), sx * 0.1, 0.0, -0.03, 0, 0, sx * 0.35, 0.05, 0.14, 0.09);                // floppy ears
    }
    if (!cat) hm.add(SM, 0xe86a7a, 0, -0.085, -0.25, 0.3, 0, 0, 0.04, 0.01, 0.05);                           // a happy tongue
    head = new THREE.Group(); head.position.set(0, legH + H + 0.04, -L / 2); head.add(hm.mesh()); g.add(head);
    const tm = new Merge();
    seg(tm, TAPER, c, 0, 0, 0, 0, cat ? 0.3 : 0.16, cat ? 0.14 : 0.2, cat ? 0.03 : 0.035);
    if (cat) seg(tm, TAPER, c, 0, 0.29, 0.14, 0, 0.36, 0.06, 0.02);
    tail = new THREE.Group(); tail.position.set(0, legH + H * 0.75, L / 2); tail.add(tm.mesh()); g.add(tail);
    for (const [x, z] of [[-0.075, -L / 2 + 0.08], [0.075, -L / 2 + 0.08], [-0.075, L / 2 - 0.08], [0.075, L / 2 - 0.08]]) {
      const p = new THREE.Group(); p.position.set(x, legH, z);
      const lm = new Merge(); lm.add(CAP, c, 0, -legH / 2 + 0.01, 0, 0, 0, 0, 0.065, legH * 0.42, 0.065); lm.add(SM, shade(c, 0.85), 0, -legH + 0.02, -0.02, 0, 0, 0, 0.07, 0.04, 0.09);
      const leg = lm.mesh(); leg.castShadow = false; p.add(leg); g.add(p); legs.push(p);
    }
    const u = g.userData = { kind: 'animal', legs, head, tail, phase: Math.random() * 6 };
    // the sculpted one (tools/creatures_c.py) takes over when it is here, as tall as this one, in the same coat colour
    if (!LOW) W.creature(kind, new THREE.Box3().setFromObject(g).max.y, mm => {
      for (const o of g.children.slice()) { g.remove(o); o.traverse(q => { if (q.isMesh) q.geometry.dispose(); }); }
      mm.obj.traverse(o => { if (o.isMesh) o.material = coatOf(kind, c, o.material); });
      u.mm = mm; g.add(mm.obj);
    });
    g.scale.setScalar(CHAR_K);
    return g;
  };
  // A dog's or cat's coat: its colour map is painted in greys where there is fur, warm or bright everywhere else (markings, eyes, collar);
  // the greys are dyed once per colour, and everyone in that coat shares the material (never dispose it).
  const COATS = new Map(), coatV = new THREE.Vector3();
  function coatOf(kind, color, mat) {
    const key = kind + color; let m = COATS.get(key); if (m) return m;
    m = mat.clone(); m.defines = Object.assign({}, mat.defines); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey;
    const im = mat.map && mat.map.image;
    try {
      const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, cv.width, cv.height), a = d.data, k = [(color >> 16 & 255) / 200, (color >> 8 & 255) / 200, (color & 255) / 200];
      for (let i = 0; i < a.length; i += 4) {
        const hi = Math.max(a[i], a[i + 1], a[i + 2]), w = hi < 8 ? 0 : Math.max(0, Math.min(1, (0.2 - (hi - Math.min(a[i], a[i + 1], a[i + 2])) / hi) / 0.08));   // 1 = fur
        for (let j = 0; j < 3; j++) a[i + j] *= 1 + (k[j] - 1) * w;
      }
      x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = mat.map.flipY; t.wrapS = mat.map.wrapS; t.wrapT = mat.map.wrapT; t.encoding = mat.map.encoding; t.anisotropy = 4; m.map = t;
    } catch (e) { m.color = new THREE.Color(color); }   // no canvas to paint on: a plain tint
    COATS.set(key, m); return m;
  }
  // Monsters (cartoon figments: you bonk them, they pop into coins). Each has googly eyes and its own wobble.
  // kind: slime | bin | cone | sock | pigeon | goose | duck | blob (the big purple boss) | rat | raccoon | wisp | cart | spider | worm | gargoyle | brute. W.animateMonster(g, dt, speed) moves it.
  const eye = (m, x, y, z, r) => { m.add(SPHERE, 0xffffff, x, y, z, 0, 0, 0, r, r, r); m.add(SPHERE, 0x111111, x, y, z - r * 0.36, 0, 0, 0, r * 0.5, r * 0.5, r * 0.4); };
  const slimeMat = GFX ? GFX.pbr({ transparent: true, opacity: 0.86, rough: 0.15 }) : new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.86 });
  W.monster = function (as) {
    const g0 = builtOrModel(STAND_IN[as] && !MON_MODELS[as].some(n => monSrc[n]) ? STAND_IN[as] : as);
    g0.userData.mkind = as;
    return g0;
  };
  function builtOrModel(kind) {
    const g = new THREE.Group(), body = new THREE.Group(), m = new Merge();
    g.add(body);
    let mat = MAT.vc, h = 1, lid = null, wings = null;
    if (kind === 'slime' || kind === 'blob') {
      const c = kind === 'blob' ? 0x9b5cf6 : [0x4ade80, 0x38bdf8, 0xf472b6, 0xfacc15][Math.random() * 4 | 0];
      m.add(SPHERE, c, 0, 0.5, 0, 0, 0, 0, 1.3, 1.0, 1.3);
      m.add(SPHERE, c, 0, 0.18, 0, 0, 0, 0, 1.5, 0.4, 1.5);
      eye(m, -0.24, 0.72, -0.5, 0.26); eye(m, 0.24, 0.72, -0.5, 0.26);
      m.box(0.34, 0.06, 0.06, 0x111111, 0, 0.42, -0.62);
      if (kind === 'blob') { m.box(0.5, 0.12, 0.5, 0xf2c14e, 0, 1.04, 0); for (const cx of [-0.2, 0, 0.2]) m.box(0.1, 0.2, 0.1, 0xf2c14e, cx, 1.18, -0.2); }
      mat = slimeMat; h = kind === 'blob' ? 3 : 1;
    } else if (kind === 'bin') {
      m.add(CYL, 0x5d6b78, 0, 0.62, 0, 0, 0, 0, 0.8, 1.0, 0.8);
      m.box(0.16, 0.2, 0.28, 0x2f8f5b, -0.22, 0.1, -0.05); m.box(0.16, 0.2, 0.28, 0x2f8f5b, 0.22, 0.1, -0.05);
      eye(m, -0.18, 1.0, -0.36, 0.2); eye(m, 0.18, 1.0, -0.36, 0.2);
      m.box(0.4, 0.05, 0.05, 0x111111, 0, 0.7, -0.41); for (const tx of [-0.12, 0, 0.12]) m.box(0.07, 0.09, 0.04, 0xffffff, tx, 0.65, -0.42);
      const lm = new Merge(); lm.add(CYL, 0x48535e, 0, 0.05, 0.42, 0, 0, 0, 0.9, 0.1, 0.9); lm.box(0.2, 0.08, 0.08, 0x2a3138, 0, 0.14, 0.42);
      lid = new THREE.Group(); lid.position.set(0, 1.13, -0.42); lid.add(lm.mesh()); body.add(lid);
      h = 1.25;
    } else if (kind === 'duck') { // the nightmare: one shape, ten colours, every size
      const c = [0xffd93b, 0xf7f4ec, 0xff8ac2, 0x5cc8ff, 0xa66bff, 0xff6b5e, 0x63e08a, 0xff9f43, 0x3fd9c9, 0x4a4560][Math.random() * 10 | 0], o = 0xff8a1a;
      m.add(SPHERE, c, 0, 0.5, 0.08, 0, 0, 0, 0.82, 0.68, 1.12); m.add(SPHERE, c, 0, 0.56, -0.28, 0, 0, 0, 0.62, 0.6, 0.6);   // body, chest
      m.add(CONE, c, 0, 0.72, 0.66, 0.95, 0, 0, 0.42, 0.5, 0.3);   // tail, up
      m.add(SPHERE, c, 0, 1.0, -0.4, 0, 0, 0, 0.58, 0.56, 0.56);   // head
      m.add(SPHERE, o, 0, 0.95, -0.74, 0, 0, 0, 0.36, 0.1, 0.36); m.add(SPHERE, 0xd96a0a, 0, 0.88, -0.7, 0, 0, 0, 0.28, 0.07, 0.28);   // bill
      eye(m, -0.17, 1.1, -0.6, 0.17); eye(m, 0.17, 1.1, -0.6, 0.17);
      for (const sx of [-1, 1]) { m.add(SPHERE, c, sx * 0.4, 0.56, 0.12, 0.2, 0, sx * 0.25, 0.18, 0.4, 0.7); m.box(0.07, 0.2, 0.07, o, sx * 0.18, 0.14, 0.02); m.box(0.22, 0.05, 0.32, o, sx * 0.18, 0.03, -0.08); }
      h = 1.3;
    } else if (kind === 'cone') {
      m.add(CONE, 0xff7a1a, 0, 0.75, 0, 0, 0, 0, 0.8, 1.3, 0.8); m.box(0.9, 0.1, 0.9, 0xff7a1a, 0, 0.15, 0);
      m.add(CYL, 0xffffff, 0, 0.62, 0, 0, 0, 0, 0.56, 0.16, 0.56);
      eye(m, -0.14, 0.92, -0.2, 0.17); eye(m, 0.14, 0.92, -0.2, 0.17);
      m.box(0.12, 0.14, 0.2, 0x333333, -0.2, 0.05, -0.1); m.box(0.12, 0.14, 0.2, 0x333333, 0.2, 0.05, -0.1);
      h = 1.2;
    } else if (kind === 'sock') {
      m.box(0.5, 1.2, 0.34, 0xf4f1ea, 0, 1.1, 0); m.box(0.5, 0.34, 0.72, 0xf4f1ea, 0, 0.45, -0.18);
      m.box(0.52, 0.12, 0.36, 0xe8453c, 0, 1.55, 0); m.box(0.52, 0.12, 0.36, 0x2b6cb0, 0, 1.35, 0);
      eye(m, -0.13, 1.1, -0.2, 0.18); eye(m, 0.13, 1.1, -0.2, 0.18);
      m.box(0.2, 0.2, 0.04, 0x111111, 0, 0.82, -0.18);
      h = 1.8;
    } else if (kind === 'rat') {
      const c = 0x8a8f99, pink = 0xf2a7b8;
      m.add(SPHERE, c, 0, 0.45, 0.08, 0, 0, 0, 0.9, 0.62, 1.35);
      m.add(SPHERE, c, 0, 0.6, -0.62, 0, 0, 0, 0.56, 0.5, 0.62);
      m.add(SPHERE, pink, 0, 0.56, -0.94, 0, 0, 0, 0.13, 0.11, 0.12);
      m.add(SPHERE, pink, -0.22, 0.9, -0.58, 0, 0, 0, 0.26, 0.26, 0.08); m.add(SPHERE, pink, 0.22, 0.9, -0.58, 0, 0, 0, 0.26, 0.26, 0.08);
      eye(m, -0.13, 0.7, -0.86, 0.12); eye(m, 0.13, 0.7, -0.86, 0.12);
      for (const sx of [-1, 1]) for (const k of [0, 1]) m.box(0.34, 0.012, 0.012, 0x333333, sx * 0.2, 0.56 + k * 0.04, -0.9, 0, 0, sx * (0.12 - k * 0.24));
      m.add(CYL, pink, 0, 0.34, 0.95, 1.25, 0, 0, 0.06, 1.1, 0.06);
      for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.4], [0.25, 0.4]]) m.box(0.14, 0.18, 0.2, pink, x, 0.09, z);
      m.box(0.14, 0.05, 0.03, 0xffffff, 0, 0.46, -0.9);
      h = 1.05;
    } else if (kind === 'raccoon') {
      const c = 0x7d7d84, mask = 0x2b2b2b, light = 0xd9d4cc;
      m.add(SPHERE, c, 0, 0.55, 0.05, 0, 0, 0, 0.9, 0.85, 1.05);
      m.add(SPHERE, light, 0, 0.5, -0.36, 0, 0, 0, 0.55, 0.55, 0.3);
      m.add(SPHERE, c, 0, 1.05, -0.3, 0, 0, 0, 0.66, 0.58, 0.6);
      m.box(0.56, 0.15, 0.08, mask, 0, 1.08, -0.58);
      m.add(SPHERE, light, 0, 0.97, -0.62, 0, 0, 0, 0.26, 0.2, 0.24); m.add(SPHERE, mask, 0, 1.0, -0.75, 0, 0, 0, 0.09, 0.07, 0.07);
      m.add(CONE, c, -0.22, 1.38, -0.28, 0, 0, 0.2, 0.18, 0.24, 0.12); m.add(CONE, c, 0.22, 1.38, -0.28, 0, 0, -0.2, 0.18, 0.24, 0.12);
      eye(m, -0.13, 1.1, -0.64, 0.1); eye(m, 0.13, 1.1, -0.64, 0.1);
      for (let k = 0; k < 5; k++) m.add(CYL, k % 2 ? mask : c, 0, 0.4 + k * 0.1, 0.55 + k * 0.17, -0.9, 0, 0, 0.24 - k * 0.02, 0.18, 0.24 - k * 0.02);
      m.add(SPHERE, mask, -0.36, 0.7, -0.35, 0, 0, 0, 0.16, 0.16, 0.16); m.add(SPHERE, mask, 0.36, 0.7, -0.35, 0, 0, 0, 0.16, 0.16, 0.16);
      m.box(0.2, 0.14, 0.24, mask, -0.22, 0.07, -0.1); m.box(0.2, 0.14, 0.24, mask, 0.22, 0.07, -0.1);
      h = 1.45;
    } else if (kind === 'wisp') {
      const c = 0xbfe3ff, deep = 0x8fc8f5;
      m.add(SPHERE, c, 0, 0.95, 0, 0, 0, 0, 0.95, 0.85, 0.95);
      m.add(SPHERE, c, 0, 1.5, 0.02, 0, 0, 0, 0.72, 0.62, 0.72);
      m.add(SPHERE, c, 0.05, 1.88, 0.06, 0, 0, 0.3, 0.42, 0.4, 0.42);
      m.add(SPHERE, deep, 0, 0.45, 0.05, 0, 0, 0, 0.5, 0.4, 0.5); m.add(SPHERE, deep, 0, 0.16, 0.1, 0, 0, 0, 0.24, 0.2, 0.24);
      eye(m, -0.16, 1.05, -0.4, 0.18); eye(m, 0.16, 1.05, -0.4, 0.18);
      m.add(SPHERE, 0x1c2a4a, 0, 0.78, -0.44, 0, 0, 0, 0.2, 0.14, 0.05);
      mat = slimeMat; h = 2.0;
    } else if (kind === 'cart') {
      const wire = 0xb9c0c8, dark = 0x3a3f4a;
      m.box(0.92, 0.6, 1.2, wire, 0, 0.9, 0); m.box(0.8, 0.5, 1.08, 0x8a929c, 0, 0.94, 0);
      for (let k = -2; k <= 2; k++) m.box(0.94, 0.03, 0.03, dark, 0, 0.9 + k * 0.12, -0.61);
      m.box(0.3, 0.3, 0.3, 0xe8453c, -0.18, 1.32, 0.15, 0, 0.4, 0); m.box(0.26, 0.4, 0.2, 0xf2b134, 0.2, 1.36, -0.05, 0, -0.3, 0); m.add(SPHERE, 0x2f9e6e, 0.05, 1.3, 0.4, 0, 0, 0, 0.3, 0.26, 0.3);
      m.add(CYL, 0xe8453c, 0, 1.3, 0.66, 0, 0, Math.PI / 2, 0.08, 1.0, 0.08);
      for (const [x, z] of [[-0.38, -0.5], [0.38, -0.5], [-0.38, 0.5], [0.38, 0.5]]) { m.box(0.05, 0.5, 0.05, dark, x, 0.36, z); m.add(CYL, 0x222428, x, 0.1, z, 0, 0, Math.PI / 2, 0.2, 0.08, 0.2); }
      eye(m, -0.22, 1.02, -0.66, 0.17); eye(m, 0.22, 1.02, -0.66, 0.17);
      for (let k = -2; k <= 2; k++) m.box(0.07, 0.1, 0.03, 0xffffff, k * 0.11, 0.72, -0.63);
      h = 1.45;
    } else if (kind === 'spider') {
      const c = 0x1f2229, red = 0xff3b30;
      m.add(SPHERE, c, 0, 0.55, -0.1, 0, 0, 0, 0.8, 0.55, 0.85);
      m.add(SPHERE, c, 0, 0.65, 0.55, 0, 0, 0, 0.95, 0.8, 1.0);
      m.add(SPHERE, red, 0, 0.82, 0.62, 0, 0, 0, 0.3, 0.2, 0.36);
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
        const z = -0.32 + i * 0.22;
        m.box(0.62, 0.06, 0.06, c, sx * 0.55, 0.62, z, 0, sx * (i - 1.5) * 0.3, sx * 0.5);
        m.box(0.06, 0.6, 0.06, c, sx * 0.86, 0.32, z + sx * 0 - (i - 1.5) * 0.06, 0, 0, sx * -0.2);
      }
      eye(m, -0.14, 0.72, -0.48, 0.14); eye(m, 0.14, 0.72, -0.48, 0.14);
      for (const [x, y] of [[-0.26, 0.6], [0.26, 0.6], [-0.08, 0.86], [0.08, 0.86]]) m.add(SPHERE, red, x, y, -0.46, 0, 0, 0, 0.06, 0.06, 0.04);
      h = 1.0;
    } else if (kind === 'worm') {
      const c = 0xd98c9a, belly = 0xf2c4cc;
      m.add(CYL, 0x3a3f4a, 0, 0.04, 0, 0, 0, 0, 1.7, 0.08, 1.7); m.add(CYL, 0x1c1e22, 0, 0.06, 0, 0, 0, 0, 1.3, 0.06, 1.3);
      for (let k = 0; k < 5; k++) m.add(SPHERE, k % 2 ? c : belly, 0, 0.32 + k * 0.32, -k * 0.04, 0, 0, 0, 0.78 - k * 0.05, 0.42, 0.78 - k * 0.05);
      m.add(SPHERE, c, 0, 1.85, -0.18, 0, 0, 0, 0.72, 0.66, 0.72);
      m.add(CYL, 0x3a1020, 0, 1.74, -0.5, Math.PI / 2, 0, 0, 0.42, 0.06, 0.42);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; m.add(CONE, 0xffffff, Math.cos(a) * 0.16, 1.74 + Math.sin(a) * 0.16, -0.53, Math.PI / 2, 0, a + Math.PI / 2, 0.06, 0.1, 0.06); }
      eye(m, -0.18, 2.06, -0.4, 0.15); eye(m, 0.18, 2.06, -0.4, 0.15);
      h = 2.3;
    } else if (kind === 'gargoyle') {
      const c = 0x8c8b88, dark = 0x6b6a67;
      m.add(SPHERE, c, 0, 0.78, 0.05, 0, 0, 0, 0.92, 0.95, 0.82);
      m.add(SPHERE, c, 0, 1.38, -0.22, 0, 0, 0, 0.6, 0.55, 0.58);
      m.add(CONE, dark, -0.17, 1.72, -0.2, -0.3, 0, 0.35, 0.12, 0.3, 0.12); m.add(CONE, dark, 0.17, 1.72, -0.2, -0.3, 0, -0.35, 0.12, 0.3, 0.12);
      m.box(0.95, 0.65, 0.06, dark, -0.6, 1.2, 0.3, 0, 0.55, 0.35); m.box(0.95, 0.65, 0.06, dark, 0.6, 1.2, 0.3, 0, -0.55, -0.35);
      for (const sx of [-1, 1]) { m.add(SPHERE, 0xffd23f, sx * 0.13, 1.44, -0.48, 0, 0, 0, 0.14, 0.12, 0.06); m.add(SPHERE, 0x111111, sx * 0.13, 1.44, -0.51, 0, 0, 0, 0.05, 0.08, 0.03); }
      for (let k = -1; k <= 1; k++) m.add(CONE, 0xf4f1ea, k * 0.08, 1.24, -0.5, Math.PI, 0, 0, 0.05, 0.08, 0.05);
      m.box(0.24, 0.2, 0.34, dark, -0.26, 0.1, -0.12); m.box(0.24, 0.2, 0.34, dark, 0.26, 0.1, -0.12);
      m.box(0.16, 0.4, 0.16, dark, -0.4, 0.55, -0.36); m.box(0.16, 0.4, 0.16, dark, 0.4, 0.55, -0.36);
      h = 1.85;
    } else if (kind === 'brute') {
      const c = 0xb5533c, mortar = 0xd9c7b8, dark = 0x8a3a2a;
      m.box(1.1, 1.0, 0.72, c, 0, 1.28, 0);
      for (let k = 0; k < 4; k++) m.box(1.12, 0.04, 0.74, mortar, 0, 0.88 + k * 0.25, 0);
      for (let k = 0; k < 4; k++) m.box(0.04, 0.22, 0.74, mortar, (k % 2 ? -0.2 : 0.2), 1.0 + k * 0.25, 0);
      m.box(0.52, 0.44, 0.48, c, 0, 2.0, -0.04); m.box(0.54, 0.04, 0.5, mortar, 0, 1.92, -0.04);
      eye(m, -0.12, 2.04, -0.28, 0.1); eye(m, 0.12, 2.04, -0.28, 0.1);
      m.box(0.24, 0.05, 0.03, 0x2a1410, 0, 1.88, -0.29, 0, 0, 0.1);
      m.box(0.38, 0.92, 0.38, c, -0.8, 1.15, 0); m.box(0.38, 0.92, 0.38, c, 0.8, 1.15, 0);
      m.box(0.46, 0.36, 0.46, dark, -0.8, 0.56, -0.02); m.box(0.46, 0.36, 0.46, dark, 0.8, 0.56, -0.02);
      m.box(0.42, 0.78, 0.42, dark, -0.28, 0.39, 0); m.box(0.42, 0.78, 0.42, dark, 0.28, 0.39, 0);
      h = 2.3;
    } else if (kind === 'spitter') { // the Spitball Gremlin: big ears, puffed cheeks, spits green goo from a distance
      const c = 0x5fd068, d = 0x3f9a4a;
      m.add(SPHERE, c, 0, 0.55, 0.05, 0, 0, 0, 0.8, 0.82, 0.72); m.add(SPHERE, c, 0, 1.15, -0.05, 0, 0, 0, 0.82, 0.74, 0.78);
      m.add(CONE, c, -0.48, 1.32, 0, 0, 0, 1.25, 0.26, 0.6, 0.14); m.add(CONE, c, 0.48, 1.32, 0, 0, 0, -1.25, 0.26, 0.6, 0.14);
      m.add(SPHERE, 0x8ff09a, -0.24, 1.02, -0.32, 0, 0, 0, 0.3, 0.26, 0.24); m.add(SPHERE, 0x8ff09a, 0.24, 1.02, -0.32, 0, 0, 0, 0.3, 0.26, 0.24);
      m.add(CYL, 0x2a1b2e, 0, 1.0, -0.4, Math.PI / 2, 0, 0, 0.16, 0.1, 0.16); eye(m, -0.15, 1.32, -0.34, 0.15); eye(m, 0.15, 1.32, -0.34, 0.15);
      m.box(0.34, 0.05, 0.05, 0x1f1a3d, -0.15, 1.48, -0.36, 0, 0, -0.35); m.box(0.34, 0.05, 0.05, 0x1f1a3d, 0.15, 1.48, -0.36, 0, 0, 0.35);
      m.box(0.16, 0.38, 0.16, d, -0.18, 0.18, 0); m.box(0.16, 0.38, 0.16, d, 0.18, 0.18, 0); m.box(0.14, 0.38, 0.14, d, -0.42, 0.62, -0.05, 0, 0, 0.5); m.box(0.14, 0.38, 0.14, d, 0.42, 0.62, -0.05, 0, 0, -0.5);
      h = 1.6;
    } else if (kind === 'tomato') { // the Tomato Tosser: a grumpy tomato with a crate of ammunition
      const r = 0xe8453c;
      m.add(SPHERE, r, 0, 0.75, 0, 0, 0, 0, 1.2, 1.05, 1.2); m.add(SPHERE, 0xff7a6e, -0.2, 0.95, -0.42, 0, 0, 0, 0.3, 0.24, 0.12);
      for (let k = 0; k < 5; k++) { const a = k * 1.257; m.add(CONE, 0x35a05a, Math.cos(a) * 0.2, 1.3, Math.sin(a) * 0.2, Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2, 0.16, 0.42, 0.06); }
      m.box(0.06, 0.22, 0.06, 0x2f7a3a, 0, 1.4, 0); eye(m, -0.18, 0.92, -0.5, 0.13); eye(m, 0.18, 0.92, -0.5, 0.13);
      m.box(0.26, 0.05, 0.05, 0x1f1a3d, -0.18, 1.08, -0.53, 0, 0, -0.4); m.box(0.26, 0.05, 0.05, 0x1f1a3d, 0.18, 1.08, -0.53, 0, 0, 0.4); m.box(0.3, 0.05, 0.05, 0x1f1a3d, 0, 0.62, -0.58);
      m.box(0.6, 0.34, 0.4, 0xc9a26a, 0.62, 0.42, 0.1); for (const [x, z] of [[0.5, 0.02], [0.72, 0.18], [0.6, 0.2]]) m.add(SPHERE, r, x, 0.66, z, 0, 0, 0, 0.24, 0.22, 0.24);
      m.box(0.12, 0.3, 0.12, 0x2f7a3a, -0.22, 0.15, 0); m.box(0.12, 0.3, 0.12, 0x2f7a3a, 0.22, 0.15, 0);
      h = 1.5;
    } else if (kind === 'gull') { // the Seagull Sniper: flies over you, drops "presents". Wings flap (userData.wings)
      m.add(SPHERE, 0xffffff, 0, 0, 0.05, 0, 0, 0, 0.62, 0.55, 1.15); m.add(SPHERE, 0xffffff, 0, 0.22, -0.55, 0, 0, 0, 0.5, 0.48, 0.52);
      m.box(0.12, 0.1, 0.36, 0xffc21f, 0, 0.16, -0.92); m.add(SPHERE, 0xe8453c, 0, 0.11, -0.98, 0, 0, 0, 0.06, 0.06, 0.06);
      eye(m, -0.15, 0.32, -0.74, 0.08); eye(m, 0.15, 0.32, -0.74, 0.08); m.box(0.2, 0.04, 0.04, 0x1f1a3d, -0.14, 0.42, -0.76, 0, 0, -0.4); m.box(0.2, 0.04, 0.04, 0x1f1a3d, 0.14, 0.42, -0.76, 0, 0, 0.4);
      m.box(0.36, 0.08, 0.36, 0xb9c0c8, 0, 0.02, 0.62, 0.2); m.box(0.05, 0.3, 0.05, 0xff8a1a, -0.12, -0.38, 0.05); m.box(0.05, 0.3, 0.05, 0xff8a1a, 0.12, -0.38, 0.05);
      wings = {};
      for (const sx of [-1, 1]) { const wm = new Merge(); wm.box(1.1, 0.06, 0.55, 0xd6dbe3, sx * 0.55, 0, 0); wm.box(0.35, 0.065, 0.45, 0x5b5f66, sx * 1.0, 0, 0.05); const wg = new THREE.Group(); wg.position.set(sx * 0.28, 0.12, 0.05); wg.add(wm.mesh()); body.add(wg); wings[sx < 0 ? 'wl' : 'wr'] = wg; }
      h = 0.9;
    } else if (kind === 'wifi') { // the Wi-Fi Wraith: a haunted router that fires lag at you. Getting hit = buffering
      m.box(1.0, 0.28, 0.66, 0x2b2b33, 0, 1.0, 0); m.box(1.02, 0.04, 0.68, 0x6b4eff, 0, 0.87, 0);
      for (const x of [-0.36, 0, 0.36]) { m.box(0.06, 0.62, 0.06, 0x2b2b33, x, 1.44, 0.22); m.add(SPHERE, 0x35e06a, x, 1.78, 0.22, 0, 0, 0, 0.1, 0.1, 0.1); }
      for (let k = 0; k < 4; k++) m.add(SPHERE, k % 2 ? 0x35e06a : 0xffc21f, -0.3 + k * 0.2, 1.0, -0.34, 0, 0, 0, 0.06, 0.06, 0.04);
      eye(m, 0, 1.06, -0.3, 0.2); m.add(CONE, 0x6b4eff, 0, 0.6, 0, Math.PI, 0, 0, 0.75, 0.6, 0.5);
      for (const sx of [-1, 1]) m.box(0.1, 0.36, 0.1, 0x2b2b33, sx * 0.6, 0.88, 0, 0, 0, sx * 0.6);
      h = 1.9;
    } else { // pigeon (a very large one) and goose (a very angry one)
      const goose = kind === 'goose', c = goose ? 0xf4f1ea : 0x8b8f9c;
      m.add(SPHERE, c, 0, 0.75, 0.05, 0, 0, 0, 0.9, 0.8, 1.3);
      m.box(0.5, 0.1, 0.5, c, 0, 0.72, 0.75, 0.3);
      if (goose) { m.box(0.2, 0.9, 0.2, c, 0, 1.4, -0.5, 0.25); m.box(0.3, 0.26, 0.34, c, 0, 1.9, -0.62); m.box(0.16, 0.1, 0.34, 0xff8a1a, 0, 1.86, -0.92); eye(m, -0.14, 1.96, -0.74, 0.1); eye(m, 0.14, 1.96, -0.74, 0.1); }
      else { m.add(SPHERE, 0x5c6f8a, 0, 1.3, -0.5, 0, 0, 0, 0.6, 0.6, 0.6); m.box(0.14, 0.1, 0.26, 0xe0a030, 0, 1.26, -0.86); eye(m, -0.2, 1.4, -0.7, 0.18); eye(m, 0.2, 1.4, -0.7, 0.18); m.box(0.5, 0.06, 0.06, 0x333333, 0, 1.56, -0.74, 0, 0, 0.3); }
      m.box(0.08, 0.36, 0.08, 0xe0a030, -0.2, 0.18, 0); m.box(0.08, 0.36, 0.08, 0xe0a030, 0.2, 0.18, 0);
      h = goose ? 2.1 : 1.7;
    }
    const mm = X.monModel(kind);   // a rigged, animated figment model once it has loaded (2026-11-19), else the built one
    if (mm) {
      if (wings) body.remove(wings.wl, wings.wr);   // the stand-in's own
      body.add(mm.obj);
      g.userData = { kind: 'monster', mkind: kind, body, lid: null, wings: null, phase: Math.random() * 6, h: mm.h, hurt: 0, model: mm };
      return g;
    }
    const mesh = m.mesh(mat);
    body.add(mesh);
    g.userData = { kind: 'monster', mkind: kind, body, lid, wings, phase: Math.random() * 6, h, hurt: 0 };
    return g;
  }
  // ---- figment models (2026-11-19 graphics overhaul): Quaternius "Ultimate Monsters" (CC0), packed by tools/monster_models.py
  // into theme/assets/mon-*.glb. MON_MODELS = monster kind -> model files (one picked at random); MON_H = height in metres.
  // Kinds not listed (bin, cone, cart, tomato, wifi, rat, spider, goose) keep their built models: they are jokes about
  // real objects. Loaded in the background after the world starts; until then (or without THREE.GLTFLoader) every
  // figment is the built one. W.animateMonster plays the clips: idle / walk / run, the attack while it winds up
  // (userData.act = 'wind', set by cft-fun), a flinch when hurt.
  const MON_MODELS = { slime: ['greenblob', 'pinkblob'], blob: ['spikyblob'], sock: ['ghost'], wisp: ['ghostskull'], pigeon: ['fatpigeon'],
    gull: ['pigeon'], raccoon: ['ninja'], worm: ['fish'], gargoyle: ['bluedemon'], brute: ['orc'], spitter: ['alien'],
    // our own, sculpted in Blender by tools/figment_models.py (2026-12-24): the old boxes remade, then the city's absurdities
    cone: ['cone'], bin: ['bin'], cart: ['cart'], tomato: ['tomato'], wifi: ['wifi'], rat: ['rat'], spider: ['spider'], goose: ['goose'],
    pothole: ['pothole'], jelly: ['jelly'], meter: ['meter'], hermit: ['hermit'], squeeze: ['squeeze'], stairs: ['stairs'], stoplight: ['stoplight'], plow: ['plow'] };
  // loaded only when somebody asks (W.needMonster, from cft-fun canSpawn by your level); the rest load after the start
  // everything a new player won't meet for a while (cft-foes asks two levels ahead)
  const MON_LAZY = new Set(['spitter', 'jelly', 'gull', 'wisp', 'tomato', 'pothole', 'spider', 'cart', 'squeeze', 'gargoyle', 'meter', 'wifi', 'hermit', 'worm', 'stairs', 'brute', 'stoplight', 'plow']);
  // until a new kind's model is in (or without models) it borrows an old built body
  const STAND_IN = { pothole: 'slime', jelly: 'wisp', meter: 'cone', hermit: 'cart', squeeze: 'wifi', stairs: 'cart', stoplight: 'brute', plow: 'brute' };
  const MON_H = { greenblob: 1.05, pinkblob: 1.05, spikyblob: 1.15, fatpigeon: 1.5, ghost: 1.55, ghostskull: 1.6, pigeon: 1.25, ninja: 1.75, fish: 1.85, bluedemon: 2.0, orc: 2.15, alien: 1.6,
    cone: 1.3, bin: 1.4, cart: 1.65, tomato: 1.35, wifi: 1.8, rat: 1.0, spider: 1.15, goose: 1.75, pothole: 1.35, jelly: 1.9, meter: 2.1, hermit: 2.1, squeeze: 1.7, stairs: 1.65, stoplight: 2.5, plow: 2.3 };
  // kinds that come with their own data file (D.FOE_MODELS, cft-foes-late.js): one model of the same name, fetched when it is due
  const FOE_MODELS = (window.CFT_DATA && window.CFT_DATA.FOE_MODELS) || {};
  for (const k in FOE_MODELS) { MON_MODELS[k] = [k]; MON_LAZY.add(k); STAND_IN[k] = FOE_MODELS[k].stand; MON_H[k] = FOE_MODELS[k].h; }
  // kinds that bring their own row (D.MONSTERS[k].model = { h, like }, cft-foes-mid.js and later): mon-<kind>.glb, loaded when due
  for (const [k, d] of Object.entries((window.CFT_DATA || {}).MONSTERS || {})) if (d.model) { MON_MODELS[k] = [k]; MON_LAZY.add(k); MON_H[k] = d.model.h; STAND_IN[k] = d.model.like; }
  const monSrc = {};
  W.monModels = monSrc;
  // Street furniture from Blender (tools/models_pave.py -> theme/assets/props.glb, 2026-12-15): bevelled, turned and with
  // baked occlusion. The shapes are swapped inside the shared geometries, so everything already standing changes with them.

  return { shade, hipsAt, skateLegs, RIDE_FIT, plantFeet, castSrc, modelPeople, modelEntry, hairBend, FACES, syncModels,
    MON_MODELS, MON_LAZY, MON_H, monSrc };
}

window.CFTFigures = { create };
})();
