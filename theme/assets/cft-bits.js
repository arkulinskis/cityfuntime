/* City Fun Time: every small thing in the world is a real 3D object (2026-12-28, the user: "everything that is not a gui menu
   item, and is 2d like stars from hits, and other things, need their own beautiful 3d render").
   Nothing is downloaded. The common ones (stars, sparks, hearts, coins, smoke, flames, drops...) are modelled here; every
   other emoji, comic word and marker is INFLATED: its picture is turned into a rounded shape by the distance to its edge,
   like a foil balloon, front and back.
   One shader lights them all (sun, sky, a mirrored sky for metal, a bright rim), so nothing is compiled while you play, and
   everything W.burst throws is drawn with one call per kind.
     const B = CFTBits.create(THREE, {scene, camera, font, low, keep(geometry)})
     B.make(emoji, size)          one object that turns gently towards you (W.emojiSprite)
     B.token(text, {bg, fg, border})   a marker: a thick medal with raised signs (W.label with one or two signs)
     B.word(text, {fg, stroke})   puffy letters (W.pop)            both one unit high; material.map.userData.aspect = width
     B.thing(emoji)               for pickups: turns with its own rotation and throws a shadow
     B.flash(x, y, z, size, hex, secs)   the burst of a hit
     B.tick(dt, {night, sun, sunC, sky, fog}, fx)   every frame; fx = the flying ones: {k (kind), sp.position, s, t, life...}
   material.opacity, .rotation (radians, on the screen), .color and .dispose() work the way they did for sprites. */
(function () {
'use strict';
const TAU = Math.PI * 2;
const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const VS = `
attribute vec3 color; attribute vec3 mt;
#ifdef INST
attribute vec4 iP; attribute vec4 iR; attribute vec4 iC;
#else
uniform float mode, seed, roll, pull;
#endif
uniform float t, op; uniform vec3 tint;
varying vec3 vC, vM, vN, vW; varying vec2 vU; varying float vO;
vec3 turn(vec3 v, vec3 a, float w) { float c = cos(w), s = sin(w); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }
void main() {
  vec3 p = position, n = normal, c, w;
  #ifdef INST
    c = iP.xyz; w = c + turn(p, iR.xyz, iR.w) * iP.w; n = turn(n, iR.xyz, iR.w); vC = color * iC.rgb; vO = iC.a;
  #else
    vC = color * tint; vO = op;
    c = modelMatrix[3].xyz;
    if (mode > 1.5) { w = (modelMatrix * vec4(p, 1.0)).xyz; n = mat3(modelMatrix) * n; }
    else {   // faces you, and turns a little from side to side so its shape shows
      vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 0.0); s.z = s.y;
      vec3 f = normalize(cameraPosition - c + vec3(0.0, 0.0001, 0.0002)), r = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, r);
      float a = sin(t * 1.9 + seed) * (mode > 0.5 ? 0.2 : 0.55), q = roll; p *= s;
      p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz; n.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * n.xz;
      p.xy = mat2(cos(q), sin(q), -sin(q), cos(q)) * p.xy; n.xy = mat2(cos(q), sin(q), -sin(q), cos(q)) * n.xy;
      w = c + r * p.x + u * p.y + f * p.z; n = r * n.x + u * n.y + f * n.z;
    }
  #endif
  vN = n; vW = w; vM = mt; vU = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const FS = `
uniform sampler2D map; uniform vec3 sunD, sunC, sky, gnd, fogC; uniform vec2 fogR; uniform float kind, night;
varying vec3 vC, vM, vN, vW; varying vec2 vU; varying float vO;
void main() {
  vec3 c = vC; float a = vO;
  if (vU.x >= 0.0) { vec4 q = texture2D(map, vU); if (q.a < 0.3) discard; a *= smoothstep(0.3, 0.62, q.a); c *= q.rgb; }
  if (a < 0.004) discard;
  vec3 V = normalize(cameraPosition - vW), n = normalize(vN); float nv = dot(n, V); if (nv < 0.0) { n = -n; nv = -nv; }
  float d = max(dot(n, sunD), 0.0), wrap = 0.5 + 0.5 * dot(n, sunD), up = n.y * 0.5 + 0.5;
  vec3 amb = mix(gnd, sky, up), R = reflect(-V, n), H = normalize(sunD + V);
  vec3 lit = c * (amb + sunC * (0.62 * d + 0.2 * wrap));
  float env = smoothstep(-0.25, 0.1, R.y) * 0.55 + smoothstep(0.35, 0.95, R.y) * 0.75 + 0.18;   // a sky with a dark horizon: what makes metal look like metal
  lit = mix(lit, c * (env * (0.75 + 0.45 * sky) + sunC * 0.25 * d), vM.y);
  float fr = pow(1.0 - nv, 3.0);
  lit += sunC * pow(max(dot(n, H), 0.0), 60.0) * vM.x * 0.9 + sky * fr * (0.16 + 0.34 * vM.x);
  lit = mix(lit, c * (1.05 + 0.35 * nv), vM.z);                                                       // its own light
  if (kind > 1.5) { lit = mix(vec3(0.75, 0.9, 1.0), 0.5 + 0.5 * cos(6.2832 * (nv * 1.3 + vec3(0.0, 0.33, 0.67))), 0.5) * (0.7 + 0.5 * sky); lit += pow(max(dot(n, H), 0.0), 90.0); a *= 0.1 + 0.8 * pow(1.0 - nv, 2.0) + pow(max(dot(n, H), 0.0), 90.0); }   // a bubble
  else if (kind > 0.5) a *= smoothstep(0.05, 0.75, nv);                                               // smoke: soft at its edge
  float fg = smoothstep(fogR.x, fogR.y, length(cameraPosition - vW)); lit = mix(lit, fogC, fg * (1.0 - 0.7 * vM.z));
  gl_FragColor = vec4(lit, a);
}`;

function create(THREE, o) {
  const { scene, low, font } = o, keep = o.keep || (g => g);
  const S = { t: { value: 0 }, sunD: { value: new THREE.Vector3(0.4, 0.8, 0.4) }, sunC: { value: new THREE.Color(1, 1, 1) }, sky: { value: new THREE.Color(0.7, 0.75, 0.85) }, gnd: { value: new THREE.Color(0.35, 0.33, 0.32) },
    fogC: { value: new THREE.Color(0.7, 0.8, 0.9) }, fogR: { value: new THREE.Vector2(120, 600) }, night: { value: 0 } };
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  let seeds = 0;
  function material(e, x) {
    x = x || {};
    const u = Object.assign({}, S, { map: { value: e.tex || white }, op: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, kind: { value: e.kind || 0 }, mode: { value: x.mode || 0 }, seed: { value: (seeds += 1.7) % TAU }, roll: { value: 0 }, pull: { value: 0 } });
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, defines: x.inst ? { INST: 1 } : {}, uniforms: u, transparent: true, side: x.top ? THREE.FrontSide : THREE.DoubleSide, depthTest: !x.top, depthWrite: !x.top && !e.kind });
    Object.defineProperty(m, 'opacity', { get: () => u.op.value, set: v => { u.op.value = v; } });
    Object.defineProperty(m, 'rotation', { get: () => u.roll.value, set: v => { u.roll.value = v; } });
    if (x.mode !== 2) m.map = { userData: { aspect: e.aspect || 1, shared: true }, dispose() { /* shared by everything of this kind */ } };   // not on things that throw a shadow: the shadow pass would take it for a real picture
    m.color = u.tint.value; m.isBits = true; return m;
  }
  const cache = new Map();
  function object(e, x) {
    const g = e.geo, m = new THREE.Mesh(g, material(e, x)); m.raycast = () => {}; m.castShadow = m.receiveShadow = false; m.userData.bits = true; m.userData.recv = false; return m;
  }

  // ------------------------------------------------------------------ building shapes: parts are added one after another
  function maker() {
    const P = [], N = [], C = [], M = [], U = [], v = new THREE.Vector3(), mx = new THREE.Matrix4(), nm = new THREE.Matrix3(), eu = new THREE.Euler();
    const B = {
      // g = any three.js geometry; col = 0xRRGGBB or (x, y, z) -> [r, g, b]; q = {p, r, s (number or [x, y, z]), gloss, metal, glow, flat, bend(v)}
      add(g, col, q) {
        q = q || {}; if (q.bend) { g = g.clone(); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); q.bend(v); a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); }
        if (q.flat) { g = g.index ? g.toNonIndexed() : g.clone(); g.computeVertexNormals(); }
        const s = q.s == null ? [1, 1, 1] : typeof q.s === 'number' ? [q.s, q.s, q.s] : q.s, p = q.p || [0, 0, 0], r = q.r || [0, 0, 0];
        mx.makeRotationFromEuler(eu.set(r[0], r[1], r[2])); mx.scale(v.set(s[0], s[1], s[2])); mx.setPosition(p[0], p[1], p[2]); nm.getNormalMatrix(mx);
        const a = g.attributes.position, n = g.attributes.normal, ix = g.index, c0 = typeof col === 'number' ? rgb(col) : null, cnt = ix ? ix.count : a.count;
        for (let k = 0; k < cnt; k++) {
          const i = ix ? ix.getX(k) : k; v.fromBufferAttribute(a, i); const c = c0 || col(v.x, v.y, v.z);
          v.applyMatrix4(mx); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
          C.push(c[0], c[1], c[2]); M.push(q.gloss == null ? 0.5 : q.gloss, q.metal || 0, q.glow || 0); U.push(-1, -1);
        }
        return B;
      },
      raw(a) { for (let i = 0; i < a.p.length; i++) P.push(a.p[i]); for (const x of a.n) N.push(x); for (const x of a.u) U.push(x); for (let i = 0; i < a.p.length / 3; i++) { C.push(1, 1, 1); M.push(a.gloss, 0, a.glow); } return B; },
      done(k) {
        const g = new THREE.BufferGeometry(), f = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s));
        if (k) for (let i = 0; i < P.length; i++) P[i] *= k;
        f('position', P, 3); f('normal', N, 3); f('color', C, 3); f('mt', M, 3); f('uv', U, 2); g.computeBoundingSphere(); g.boundingSphere.center.set(0, 0, 0); g.boundingSphere.radius = 1.1; return keep(g);
      },
    };
    return B;
  }
  const q = low ? 0.6 : 1, sph = (a, b) => new THREE.SphereGeometry(0.5, Math.round((a || 18) * q), Math.round((b || 12) * q)), cyl = (n, r1, r2, h) => new THREE.CylinderGeometry(r1, r2, h, n || 20), cone = (n, r, h) => new THREE.ConeGeometry(r, h, n);
  const extrude = (pts, d, b) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, steps: 1 }).translate(0, 0, -d / 2); };
  // a five-pointed star with a ridge along every ray, front and back
  function starGeo(r1, r2, th) {
    const p = [], rim = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? r2 : r1; rim.push([Math.sin(a) * r, Math.cos(a) * r, 0]); }
    for (let i = 0; i < 10; i++) { const a = rim[i], b = rim[(i + 1) % 10]; p.push(0, 0, th, ...b, ...a, 0, 0, -th, ...a, ...b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }
  const heart = v => { const x = v.x * 2, y = v.y * 2; v.set(x * 0.47, y * 0.42 + Math.abs(x) * 0.36 - 0.13 - 0.08 * (1 - Math.abs(x)), v.z * (0.62 + 0.1 * y)); };
  const drop = v => { const y = v.y + 0.5, k = 1.25 * Math.pow(Math.max(0, 1 - y), 0.62) * Math.min(1, 0.75 + y); v.x *= k * 0.8; v.z *= k * 0.8; };
  const flame = (tw, k) => v => { const y = v.y + 0.5, a = y * tw, r = (1.35 * Math.pow(Math.max(0, 1 - y), 0.8) * Math.min(1, 0.55 + y * 1.5)) * (1 + 0.14 * Math.sin(Math.atan2(v.z, v.x) * 3 + y * 5)) * k, x = v.x * r, z = v.z * r; v.x = x * Math.cos(a) - z * Math.sin(a) + Math.sin(y * 4) * 0.05 * y; v.z = x * Math.sin(a) + z * Math.cos(a); };
  const fireCol = (x, y) => { const k = y + 0.5; return k < 0.35 ? [1, 0.93 - k * 0.5, 0.55 - k] : k < 0.7 ? [1, 0.75 - (k - 0.35) * 1.1, 0.16] : [0.95 - (k - 0.7) * 0.7, 0.36 - (k - 0.7) * 0.6, 0.08]; };
  const spikes = (B, n, col, r0, r1, w, x) => { for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), L = r0 + (r1 - r0) * ((i * 7) % 5) / 4, e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); B.add(cone(4, w, L), col[i % col.length], Object.assign({ p: [d.x * L / 2, d.y * L / 2, d.z * L / 2], r: [e.x, e.y, e.z], flat: true }, x)); } return B; };
  const ball = (c, x) => () => ({ geo: maker().add(sph(), c, Object.assign({ gloss: 0.8, s: 0.8 }, x)).done() });
  const hearts = (c, x) => () => ({ geo: maker().add(sph(28, 20), c, Object.assign({ bend: heart, gloss: 1, glow: 0.18, s: 0.95 }, x)).done() });
  const MODELS = {
    '⭐': () => ({ geo: maker().add(starGeo(0.52, 0.23, 0.17), 0xffc526, { gloss: 1, metal: 0.3, glow: 0.22, flat: true }).done() }),
    '🌟': () => ({ geo: maker().add(starGeo(0.52, 0.25, 0.18), 0xffdf55, { gloss: 1, metal: 0.15, glow: 0.6, flat: true }).done() }),
    '💫': () => ({ geo: maker().add(starGeo(0.36, 0.16, 0.13), 0xffd23f, { gloss: 1, metal: 0.2, glow: 0.4, flat: true, p: [0, 0.06, 0] }).add(new THREE.TorusGeometry(0.42, 0.028, 6, 36), 0xffe9a8, { r: [1.15, 0.25, 0], glow: 0.7 }).done() }),
    '✨': () => ({ geo: (B => { for (const [r, L, w] of [[[0, 0, 0], 0.5, 0.085], [[Math.PI, 0, 0], 0.5, 0.085], [[0, 0, Math.PI / 2], 0.38, 0.08], [[0, 0, -Math.PI / 2], 0.38, 0.08], [[Math.PI / 2, 0, 0], 0.38, 0.08], [[-Math.PI / 2, 0, 0], 0.38, 0.08]]) { const e = new THREE.Vector3(0, L / 2, 0).applyEuler(new THREE.Euler(...r)); B.add(cone(4, w, L), 0xfff0a6, { r, p: [e.x, e.y, e.z], flat: true, gloss: 1, glow: 0.8 }); } return B.done(); })(maker()) }),
    '💥': () => ({ geo: spikes(maker().add(new THREE.IcosahedronGeometry(0.24, 1), 0xfff3b8, { glow: 0.95, flat: true }), 22, [0xffd23f, 0xff8a1f, 0xff5a2a], 0.34, 0.54, 0.1, { glow: 0.55, gloss: 0.6 }).done() }),
    flash: () => ({ geo: spikes(maker().add(new THREE.IcosahedronGeometry(0.2, 1), 0xffffff, { glow: 1 }), 26, [0xffffff, 0xf2e6c8], 0.3, 0.6, 0.07, { glow: 0.85, gloss: 1 }).done() }),
    '💨': () => ({ kind: 1, geo: (B => { for (const [x, y, z, s] of [[0, 0, 0, 0.6], [0.27, 0.05, 0.08, 0.42], [-0.27, 0.0, -0.05, 0.46], [0.08, 0.22, -0.1, 0.4], [-0.1, -0.12, 0.2, 0.42], [0.12, -0.1, -0.22, 0.36]]) B.add(sph(14, 10), 0xe9e6e1, { p: [x, y, z], s, gloss: 0 }); return B.done(); })(maker()) }),
    '💧': () => ({ geo: maker().add(sph(20, 16), 0x4fb6ff, { bend: drop, gloss: 1, metal: 0.25, glow: 0.12 }).done() }),
    '💦': () => ({ geo: maker().add(sph(16, 12), 0x5cc0ff, { bend: drop, gloss: 1, metal: 0.25, glow: 0.12, s: 0.66, r: [0, 0, -0.5], p: [0.16, 0.08, 0] }).add(sph(14, 10), 0x7fd0ff, { bend: drop, gloss: 1, metal: 0.25, glow: 0.12, s: 0.42, r: [0, 0, 0.7], p: [-0.22, 0.12, 0.1] }).add(sph(12, 8), 0x9adcff, { gloss: 1, metal: 0.25, s: 0.18, p: [-0.02, -0.28, 0.05] }).done() }),
    '❤': hearts(0xf0304a), '🧡': hearts(0xff8a2a), '💛': hearts(0xffcf33), '💚': hearts(0x37c768), '💙': hearts(0x3f8cff), '💜': hearts(0x9b5cf6), '💖': hearts(0xff5c9e, { glow: 0.4 }),
    '💕': () => ({ geo: maker().add(sph(24, 16), 0xff4f8b, { bend: heart, gloss: 1, glow: 0.18, s: 0.7, p: [-0.12, -0.08, 0.06], r: [0, 0, 0.2] }).add(sph(20, 14), 0xff8fb8, { bend: heart, gloss: 1, glow: 0.18, s: 0.46, p: [0.27, 0.2, -0.06], r: [0, 0, -0.25] }).done() }),
    '🔥': () => ({ geo: maker().add(sph(22, 18), fireCol, { bend: flame(1.6, 0.86), glow: 0.85, gloss: 0.2 }).add(sph(14, 12), fireCol, { bend: flame(-1.4, 0.7), glow: 0.85, gloss: 0.2, s: 0.55, p: [-0.24, -0.2, 0.08], r: [0, 0, 0.3] }).add(sph(14, 12), fireCol, { bend: flame(1.2, 0.7), glow: 0.85, gloss: 0.2, s: 0.5, p: [0.25, -0.22, -0.04], r: [0, 0, -0.3] }).done() }),
    '⚡': () => ({ geo: maker().add(extrude([[0.1, 0.5], [-0.24, -0.06], [-0.03, -0.06], [-0.12, -0.5], [0.26, 0.1], [0.04, 0.1], [0.2, 0.5]], 0.08, 0.035), 0xffd92e, { gloss: 1, glow: 0.55 }).done() }),
    '🪙': () => ({ geo: maker().add(cyl(36, 0.46, 0.46, 0.07), 0xf2b21c, { r: [Math.PI / 2, 0, 0], gloss: 1, metal: 0.8, glow: 0.1 }).add(new THREE.TorusGeometry(0.45, 0.05, 10, 40), 0xffcf4a, { gloss: 1, metal: 0.85, glow: 0.1 }).add(starGeo(0.27, 0.125, 0.085), 0xffe07a, { gloss: 1, metal: 0.7, glow: 0.18, flat: true }).done() }),
    '💰': () => ({ geo: maker().add(sph(22, 16), 0xb9854a, { gloss: 0.25, s: [0.86, 0.74, 0.76], p: [0, -0.13, 0] }).add(cone(14, 0.2, 0.24), 0xa8743c, { p: [0, 0.31, 0], r: [Math.PI, 0, 0], gloss: 0.2 }).add(new THREE.TorusGeometry(0.13, 0.035, 8, 20), 0xe8453c, { p: [0, 0.22, 0], r: [Math.PI / 2, 0, 0] }).add(cyl(24, 0.17, 0.17, 0.06), 0xffcf4a, { r: [Math.PI / 2, 0, 0], p: [0, -0.12, 0.38], gloss: 1, metal: 0.8 }).add(cyl(24, 0.17, 0.17, 0.06), 0xffcf4a, { r: [Math.PI / 2, 0, 0], p: [0, -0.12, -0.38], gloss: 1, metal: 0.8 }).done() }),
    '💵': () => ({ geo: (B => { for (let i = 0; i < 3; i++) B.add(new THREE.BoxGeometry(1, 0.5, 0.05, 8, 1, 1), [0x3f9e5c, 0x56b873, 0x6cc886][i], { p: [0, 0, (i - 1) * 0.065], bend: v => { v.z += v.x * v.x * 0.16 * (i - 1); }, gloss: 0.3 }); for (const z of [-1, 1]) B.add(cyl(22, 0.15, 0.15, 0.03), 0xd8f5dc, { r: [Math.PI / 2, 0, 0], p: [0, 0, z * 0.1], gloss: 0.3 }); return B.add(new THREE.BoxGeometry(0.14, 0.53, 0.235), 0xf6edd2, { p: [0.33, 0, 0], gloss: 0.2 }).done(); })(maker()) }),
    '💎': () => ({ geo: maker().add(new THREE.LatheGeometry([[0, -0.5], [0.48, 0.12], [0.33, 0.36], [0, 0.36]].map(a => new THREE.Vector2(a[0], a[1])), 8), 0x59d6ff, { flat: true, gloss: 1, metal: 0.55, glow: 0.3 }).done() }),
    '🎵': () => ({ geo: (B => { const c = 0x7c5cff, x = { gloss: 1, glow: 0.2 }; for (const s of [-1, 1]) B.add(sph(16, 12), c, Object.assign({ s: [0.32, 0.23, 0.2], r: [0, 0, 0.4], p: [s * 0.26 - 0.08, -0.32 + s * 0.05, 0] }, x)).add(cyl(8, 0.032, 0.032, 0.64), c, Object.assign({ p: [s * 0.26 + 0.05, 0.02 + s * 0.05, 0] }, x)); return B.add(new THREE.BoxGeometry(0.585, 0.13, 0.075), c, Object.assign({ p: [0.05, 0.33, 0], r: [0, 0, 0.19] }, x)).done(); })(maker()) }),
    '🎉': () => ({ tints: [0xff5c8a, 0xffc21f, 0x38bdf8, 0x35e06a, 0x9b5cf6, 0xff8a3d], flat: true, geo: maker().add(new THREE.BoxGeometry(0.26, 0.78, 0.03, 1, 8, 1), 0xffffff, { bend: v => { v.z += Math.sin(v.y * 7) * 0.12; }, gloss: 0.9, glow: 0.15 }).done() }),
    '🍅': () => ({ geo: maker().add(sph(24, 16), 0xe8392c, { gloss: 1, s: [0.94, 0.8, 0.94], bend: v => { const a = Math.atan2(v.z, v.x), k = 1 + 0.05 * Math.cos(a * 5); v.x *= k; v.z *= k; v.y -= 0.16 * Math.exp(-(v.x * v.x + v.z * v.z) * 30) * Math.sign(v.y); } }).add(starGeo(0.26, 0.09, 0.05), 0x3f9b46, { r: [-Math.PI / 2, 0, 0], p: [0, 0.34, 0], gloss: 0.3 }).add(cyl(7, 0.025, 0.035, 0.14), 0x3f7d38, { p: [0, 0.41, 0] }).done() }),
    '🪨': () => ({ geo: maker().add(new THREE.IcosahedronGeometry(0.44, 1), 0x8d8a86, { flat: true, gloss: 0.1, bend: v => { const k = 0.82 + 0.3 * Math.abs(Math.sin(v.x * 9.1 + v.y * 5.3 + v.z * 7.7)); v.multiplyScalar(k); v.y *= 0.8; } }).done() }),
    '🧱': () => ({ geo: (B => { B.add(new THREE.BoxGeometry(0.94, 0.56, 0.4), 0xcfc4b5, { gloss: 0.05 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const w = r % 2 ? [0.2, 0.44, 0.2][i] : i > 1 ? 0 : 0.45, x = r % 2 ? [-0.37, 0, 0.37][i] : [-0.24, 0.24][i]; if (w) B.add(new THREE.BoxGeometry(w, 0.155, 0.46), [0xb5482f, 0xa53f2a, 0xc4573b][(r + i) % 3], { p: [x + (r % 2 ? 0 : 0), (r - 1) * 0.187, 0], gloss: 0.12 }); } return B.done(); })(maker()) }),
    '💩': () => ({ geo: (B => { const c = 0x7a4a26; [[0.86, 0.3, -0.3], [0.66, 0.28, -0.1], [0.45, 0.26, 0.09], [0.24, 0.26, 0.27]].forEach(([w, h, y]) => B.add(sph(20, 12), c, { s: [w, h, w * 0.9], p: [0, y, 0], gloss: 0.8 })); for (const s of [-1, 1]) B.add(sph(12, 10), 0xffffff, { s: [0.17, 0.2, 0.1], p: [s * 0.13, 0.01, 0.27] }).add(sph(10, 8), 0x1c1410, { s: 0.08, p: [s * 0.12, 0, 0.32], gloss: 1 }); return B.add(new THREE.TorusGeometry(0.12, 0.024, 6, 14, Math.PI), 0xffffff, { r: [0, 0, Math.PI], p: [0, -0.17, 0.37] }).done(); })(maker()) }),
    '⬆': () => ({ geo: maker().add(cone(24, 0.36, 0.44), 0x3ee07a, { p: [0, 0.26, 0], gloss: 0.9, glow: 0.35 }).add(cyl(20, 0.15, 0.15, 0.5), 0x2fc766, { p: [0, -0.2, 0], gloss: 0.9, glow: 0.35 }).done() }),
    '💣': () => ({ geo: maker().add(sph(22, 16), 0x23242c, { gloss: 1, s: 0.8, p: [0, -0.08, 0] }).add(cyl(12, 0.1, 0.1, 0.12), 0x3b3d47, { p: [0.12, 0.33, 0], r: [0, 0, -0.35] }).add(cyl(6, 0.02, 0.02, 0.18), 0xcfb98a, { p: [0.2, 0.43, 0], r: [0, 0, -0.7] }).add(starGeo(0.12, 0.05, 0.05), 0xffc21f, { p: [0.28, 0.48, 0], glow: 0.9 }).done() }),
    '☂': () => ({ geo: (B => { const c = [0x7b52c7, 0xffc21f]; for (let i = 0; i < 8; i++) B.add(new THREE.SphereGeometry(0.5, 4, 8, i * TAU / 8, TAU / 8, 0, 1.35), c[i % 2], { s: [1, 0.72, 1], p: [0, 0.08, 0], gloss: 0.7 }); return B.add(cyl(8, 0.018, 0.018, 0.86), 0x4b3a2c, { p: [0, 0.02, 0] }).add(new THREE.TorusGeometry(0.07, 0.02, 6, 14, Math.PI), 0x4b3a2c, { p: [0.07, -0.41, 0], r: [0, 0, Math.PI] }).done(); })(maker()) }),
    '❄': () => ({ geo: (B => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = r => [Math.sin(a) * r, Math.cos(a) * r, 0], x = { gloss: 1, glow: 0.35 }; B.add(cyl(6, 0.03, 0.03, 0.46), 0xc9efff, Object.assign({ p: d(0.23), r: [0, 0, -a] }, x)); for (const s of [-1, 1]) B.add(cyl(5, 0.022, 0.022, 0.18), 0xe4f8ff, Object.assign({ p: [d(0.32)[0] + Math.sin(a + s) * 0.08, d(0.32)[1] + Math.cos(a + s) * 0.08, 0], r: [0, 0, -a - s] }, x)); } return B.done(); })(maker()) }),
    '🫧': () => ({ kind: 2, geo: maker().add(sph(20, 14), 0xffffff, { s: 0.7, p: [-0.1, -0.08, 0] }).add(sph(16, 12), 0xffffff, { s: 0.4, p: [0.28, 0.2, 0.05] }).add(sph(12, 8), 0xffffff, { s: 0.24, p: [0.2, -0.3, 0.1] }).done() }),
    '⚪': ball(0xf4f1ea), '🟢': ball(0x35c05a), '🟤': ball(0x7a4a26), '🔴': ball(0xe8453c), '🟣': ball(0x9b5cf6), '🟡': ball(0xffc21f), '🔵': ball(0x3f8cff),
  };
  MODELS['☁'] = MODELS['💨']; MODELS['🎊'] = MODELS['🎉']; MODELS['🎶'] = MODELS['🎵']; MODELS['♥'] = MODELS['❤'];

  // ------------------------------------------------------------------ inflating a picture
  // cv = the canvas, D = how far from the edge it reaches full thickness (pixels), th = half its thickness (1 = its height),
  // cell = pixels per mesh square, back = with a back side. Returns loose triangles in a box one unit high, `aspect` wide.
  function inflate(cv, D, th, cell, back, gloss, glow) {
    const w = cv.width, h = cv.height, im = cv.getContext('2d').getImageData(0, 0, w, h).data, d = new Float32Array(w * h), I = 1e3;
    for (let i = 0; i < w * h; i++) d[i] = im[i * 4 + 3] > 110 ? I : 0;
    const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
    const nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), Z = new Float32Array((nx + 1) * (ny + 1)), on = new Uint8Array(nx * ny), id = (x, y) => y * (nx + 1) + x;
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) {
      const px = Math.min(w - 1, x * cell), py = Math.min(h - 1, y * cell), k = Math.min(1, at(px, py) / D), i = (py * w + px) * 4;
      Z[id(x, y)] = k > 0 ? th * Math.sqrt(1 - (1 - k) * (1 - k)) + th * 0.22 * k * ((im[i] * 0.3 + im[i + 1] * 0.59 + im[i + 2] * 0.11) / 255 - 0.5) : 0;   // light parts stand out a little
    }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let a = 0; for (let v = y * cell; v < Math.min(h, (y + 1) * cell) && !a; v++) for (let u = x * cell; u < Math.min(w, (x + 1) * cell); u++) if (im[(v * w + u) * 4 + 3] > 60) { a = 1; break; } on[y * nx + x] = a; }
    const N = [], p = [], n = [], uv = [], z = (x, y) => Z[id(Math.max(0, Math.min(nx, x)), Math.max(0, Math.min(ny, y)))], e = cell / h;
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { const gx = (z(x + 1, y) - z(x - 1, y)) / (2 * e), gy = (z(x, y - 1) - z(x, y + 1)) / (2 * e), l = Math.hypot(gx, gy, 1); N.push([-gx / l, -gy / l, 1 / l]); }
    const put = (x, y, s) => { const i = id(x, y); p.push(((x * cell) / w - 0.5), 0.5 - (y * cell) / h, Z[i] * s); n.push(N[i][0], N[i][1], N[i][2] * s); uv.push(Math.min(1, x * cell / w), 1 - Math.min(1, y * cell / h)); };
    for (const s of back ? [1, -1] : [1]) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (on[y * nx + x]) { const t = s > 0 ? [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]] : [[0, 0], [1, 1], [0, 1], [0, 0], [1, 0], [1, 1]]; for (const [a, b] of t) put(x + a, y + b, s); }
    return { p, n, u: uv, gloss, glow };
  }
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const texOf = cv => { const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const plain = s => String(s).replace(/\uFE0F/g, '');
  function entry(emoji) {
    const k = plain(emoji); let e = cache.get(k); if (e) return e;
    if (MODELS[k]) e = MODELS[k]();
    else if (/^#[0-9a-f]{6}$/i.test(k)) e = ball(parseInt(k.slice(1), 16))();   // a colour = a little ball of it
    else {
      const S = 128, c = paper(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.font = '100px ' + font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(emoji, S / 2, S * 0.55);
      e = { geo: maker().raw(inflate(c, 20, 0.15, low ? 6 : 4, true, 0.55, 0.12)).done(), tex: texOf(c) };
    }
    e.key = k; cache.set(k, e); return e;
  }
  const B = { made: 0, entry };
  B.make = function (emoji, size) { const m = object(entry(emoji)); m.scale.setScalar(size || 1); B.made++; return m; };
  B.thing = function (emoji) { const e = entry(emoji), m = new THREE.Mesh(e.geo, e.own || (e.own = material(e, { mode: 2 }))); m.raycast = () => {}; m.castShadow = !low && !e.kind; m.userData.bits = true; return m; };
  // words and markers: kept by what they say, the oldest go when there are too many
  const texts = new Map();
  function kept(key, build) {
    let e = texts.get(key); if (e) { texts.delete(key); texts.set(key, e); return e; }
    e = build(); texts.set(key, e);
    if (texts.size > 160) { const [k0, old] = texts.entries().next().value; texts.delete(k0); old.geo.dispose(); old.tex.dispose(); }   // still on the screen? it is simply sent to the card again
    return e;
  }
  B.word = function (text, x) {
    x = x || {}; const e = kept('w|' + text + '|' + x.fg + '|' + x.stroke, () => {
      const f = 60, c = paper(8, 8), g0 = c.getContext('2d'), ft = '800 ' + f + 'px Fredoka, Nunito, system-ui, ' + font; g0.font = ft;
      const w = Math.min(960, Math.ceil(g0.measureText(text).width) + 34), h = 88; c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.font = ft; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = x.stroke || '#1f1a3d'; g.lineWidth = 13; g.strokeText(text, w / 2, h / 2 + 4, w - 14); g.fillStyle = x.fg || '#ffc21f'; g.fillText(text, w / 2, h / 2 + 4, w - 14);
      return { geo: maker().raw(inflate(c, 15, 0.17, 4, false, 0.9, 0.62)).done(), tex: texOf(c), aspect: w / h };
    });
    return object(e, { mode: 1, top: x.top });
  };
  const css = (() => { const c = paper(1, 1).getContext('2d', { willReadFrequently: true }); return s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return d[0] << 16 | d[1] << 8 | d[2]; }; })();
  B.token = function (text, x) {
    x = x || {}; const e = kept('t|' + text + '|' + x.bg + '|' + x.fg + '|' + x.border, () => {
      const S = 128, c = paper(S, S), g = c.getContext('2d', { willReadFrequently: true }), n = [...plain(text)].length; g.font = '800 ' + (n > 1 ? 66 : 88) + 'px Fredoka, Nunito, system-ui, ' + font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = x.fg || '#ffffff'; g.fillText(text, S / 2, S * 0.54, S * 0.8);
      const a = inflate(c, 9, 0.09, 4, false, 0.8, 0.3); for (let i = 2; i < a.p.length; i += 3) a.p[i] += 0.085;
      const bg = css(x.bg || '#ffc21f'), rim = css(x.border || '#1f1a3d'), M = maker();
      M.add(cyl(40, 0.45, 0.45, 0.15), bg, { r: [Math.PI / 2, 0, 0], gloss: 0.9, glow: 0.35 }).add(new THREE.TorusGeometry(0.45, 0.055, 10, 44), rim, { gloss: 1, metal: 0.2 }).raw(a);
      return { geo: M.done(), tex: texOf(c), aspect: 1 };
    });
    return object(e, { mode: 1, top: x.top });
  };

  // ------------------------------------------------------------------ everything that flies about: one draw per kind
  const CAP = 64, pools = new Map();
  function pool(k) {
    let P = pools.get(k); if (P) return P;
    const e = entry(k), g = new THREE.InstancedBufferGeometry(), at = {};
    for (const n of ['position', 'normal', 'color', 'mt', 'uv']) g.setAttribute(n, e.geo.attributes[n]);
    for (const n of ['iP', 'iR', 'iC']) { at[n] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at[n]); }
    g.instanceCount = 0;
    const m = new THREE.Mesh(keep(g), material(e, { inst: true })); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = e.kind ? 6 : 5; m.visible = false; m.userData.bits = true; scene.add(m);
    pools.set(k, P = { m, g, at, e, n: 0 }); return P;
  }
  const WHITE = [1, 1, 1];
  // what a flying thing needs besides its place: a colour, an axis to tumble round, how fast
  B.fly = function (emoji) {
    const k = plain(emoji), e = entry(k), a = Math.random() * TAU, y = Math.random() * 1.6 - 0.8, r = Math.sqrt(1 - y * y);
    pool(k); return { k, ax: Math.cos(a) * r, ay: y, az: Math.sin(a) * r, a0: Math.random() * TAU, w: e.kind === 1 ? 0.7 : (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5), c: e.tints ? rgb(e.tints[Math.floor(Math.random() * e.tints.length)]) : WHITE, puff: e.kind === 1 };
  };
  const flashes = [];
  B.flash = function (x, y, z, size, hex, secs) {
    if (flashes.length > 14) flashes.shift();
    const f = B.fly('flash'); f.w = 0; f.c = rgb(hex == null ? 0xffffff : hex).map(v => 0.35 + 0.75 * v); flashes.push({ x, y, z, s: size, t: 0, life: secs || 0.17, f });
  };
  function put(f, x, y, z, s, a, op) { const P = pool(f.k); if (P.n >= CAP || op <= 0.003 || s <= 0) return; P.at.iP.setXYZW(P.n, x, y, z, s); P.at.iR.setXYZW(P.n, f.ax, f.ay, f.az, a); P.at.iC.setXYZW(P.n, f.c[0], f.c[1], f.c[2], op); P.n++; }
  B.tick = function (dt, L, fx) {
    S.t.value = (S.t.value + dt) % 1000;
    if (L) {
      S.night.value = L.night; if (L.sun) S.sunD.value.copy(L.sun).normalize(); const k = 1 - 0.55 * L.night;
      if (L.sunC != null) S.sunC.value.setHex(L.sunC).multiplyScalar(k); S.sky.value.setRGB(0.66, 0.72, 0.82).multiplyScalar(1 - 0.35 * L.night); S.gnd.value.setRGB(0.42, 0.39, 0.37).multiplyScalar(1 - 0.35 * L.night);
      if (L.fog) { S.fogC.value.copy(L.fog.color); S.fogR.value.set(L.fog.near, L.fog.far); }
    }
    for (const P of pools.values()) P.n = 0;
    for (const f of fx || []) if (f.fly) {
      const p = f.sp.position, k = f.t / f.life, e = f.fly, big = e.puff ? 0.7 + 1.3 * Math.sqrt(k) : k < 0.12 ? 0.4 + k * 5 : k > 0.7 ? Math.max(0, 1 - (k - 0.7) / 0.3) : 1;   // smoke swells and thins; solid things pop out and shrink away
      put(e, p.x, p.y, p.z, f.s * 0.74 * big, e.a0 + e.w * f.t, e.puff ? 0.75 * (1 - k) * Math.min(1, k * 8) : 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--) { const q = flashes[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { flashes.splice(i, 1); continue; } put(q.f, q.x, q.y, q.z, q.s * (0.5 + 0.75 * (1 - Math.pow(1 - k, 3))), q.f.a0 + k * 0.5, 1 - k * k); }
    for (const P of pools.values()) { P.g.instanceCount = P.n; P.m.visible = P.n > 0; if (P.n) for (const n in P.at) P.at[n].needsUpdate = true; }
  };
  B.stats = () => { let n = 0; for (const P of pools.values()) n += P.n; return { kinds: cache.size, texts: texts.size, pools: pools.size, flying: n, flashes: flashes.length }; };
  B.models = Object.keys(MODELS);
  B.dispose = function () { for (const e of [...cache.values(), ...texts.values()]) { e.geo.dispose(); if (e.tex) e.tex.dispose(); } for (const P of pools.values()) { P.g.dispose(); P.m.material.dispose(); } white.dispose(); };
  return B;
}
window.CFTBits = { create };
})();
