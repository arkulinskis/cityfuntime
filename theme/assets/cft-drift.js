/* City Fun Time: living nature, made by formulas (2026-12-28, the user: "procedurally generated super optimised additional
   visual artifacts"). No pictures and no models: every shape, colour and path is worked out on the graphics card from one
   random number per thing, so nothing is uploaded while you play. Five draw calls at most, and only the ones in season.
     leaves       what the wind carries, one kind a day: blossom, golden leaves or dandelion fluff
     butterflies  over lawns and yards on dry days, every wing pattern its own
     fireflies    over the same grass after dark, blinking
     flock        hundreds of starlings turning as one over the roofs: big at dawn and dusk, small by day
   const D = CFTDrift.create(THREE, {scene, camera, hash, medium, size, green(x, z), ground(x, z)})
     D.tick(dt, {on, night, rain, hour, day, wind, fog, px, py, pz})   every frame
     D.state                                                            for tests: how much of each there is, green spots found
   green(x, z) = is there grass here? Asked for two places a frame, never more. Colours are display colours like cft-air's. */
(function () {
'use strict';
function create(THREE, o) {
  const { scene, hash, medium } = o, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const state = { leaves: 0, butterflies: 0, fireflies: 0, flock: 0, spots: 0 };
  const T = { value: 0 }, LIT = { value: 1 }, FOG = { value: new THREE.Color() };
  const quad = (n, data) => {   // n copies of a unit square, 4 random numbers each
    const b = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), sd = new Float32Array(n * 4);
    g.index = b.index; g.setAttribute('position', b.attributes.position);
    for (let i = 0; i < n * 4; i++) sd[i] = hash(i * 7 + data);
    g.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = n; return g;
  };
  const add = (g, u, vs, fs, order, x) => {
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({ t: T, lit: LIT, fogC: FOG }, u), vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide }, x)));
    m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.visible = false; scene.add(m); return m;
  };
  const ROT = 'mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }\n';

  // ---- on the wind: a box that travels with you, each leaf wraps round inside it, falls, tumbles and settles into nothing
  const LN = medium ? 110 : 230, LB = 34, LH = 11;
  const leafU = { amt: { value: 0 }, kind: { value: 0 }, gy: { value: 0 }, drift: { value: new THREE.Vector2() } };
  const leaves = add(quad(LN, 3), leafU, `attribute vec4 sd; uniform float t, amt, kind, gy; uniform vec2 drift; varying vec2 vU; varying vec4 vS; varying float vN;
    ${ROT}
    void main() {
      float B = ${LB.toFixed(1)}, H = ${LH.toFixed(1)}, fall = kind > 1.5 ? 0.16 : 0.45 + 0.4 * sd.w, ph = sd.w * 40.0;
      vec3 c = vec3(sd.x * B + drift.x * (0.8 + 0.4 * sd.z), 0.0, sd.z * B + drift.y * (0.8 + 0.4 * sd.x));
      c.xz += vec2(sin(t * 0.9 + ph), cos(t * 0.7 + ph * 1.3)) * 0.7;                       // swings from side to side
      c.xz = mod(c.xz - cameraPosition.xz + B * 0.5, B) - B * 0.5 + cameraPosition.xz;
      float y = mod(sd.y * H - t * fall + sin(t * 1.8 + ph) * 0.12, H); c.y = gy + 0.05 + y;
      float d = distance(c, cameraPosition), s = (kind < 0.5 ? 0.07 : kind < 1.5 ? 0.12 : 0.075) * (0.7 + 0.6 * sd.z);
      s *= step(sd.w, amt) * smoothstep(0.0, 0.5, y) * (1.0 - smoothstep(H - 1.5, H, y)) * smoothstep(1.0, 2.2, d) * (1.0 - smoothstep(B * 0.36, B * 0.5, d));
      vec3 p = vec3(position.xy, 0.0) * s; p.z = kind < 1.5 ? (position.x * position.x + position.y * position.y) * s * 1.1 : 0.0;   // cupped
      float a = t * (1.1 + 2.0 * sd.x) + ph, b = t * (0.8 + 1.3 * sd.z) + ph * 2.0;
      if (kind > 1.5) { vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - c)); p = r * p.x + vec3(0.0, p.y, 0.0); vN = 1.0; }
      else { p.xz = rot(a) * p.xz; p.yz = rot(b) * p.yz; vec3 n = vec3(0.0, 0.0, 1.0); n.xz = rot(a) * n.xz; n.yz = rot(b) * n.yz; vN = abs(n.y); }
      vU = position.xy * 2.0; vS = sd; gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.0);
      if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, `uniform float kind, lit; varying vec2 vU; varying vec4 vS; varying float vN;
    void main() {
      vec2 p = vU; vec3 c; float a = 1.0;
      if (kind < 0.5) {                                             // a petal: round, a notch at the tip
        float w = 0.72 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.75 + 0.25 * p.y); if (abs(p.x) > w || p.y > 0.82 + abs(p.x) * 0.6) discard;
        c = mix(vec3(1.0, 0.62, 0.74), vec3(1.0, 0.9, 0.93), smoothstep(-1.0, 0.5, p.y + 0.6 * vS.y - 0.3));
      } else if (kind < 1.5) {                                      // a leaf: pointed, with ribs and a stalk
        float y = (p.y + 0.75) / 1.7, w = y < 0.0 ? 0.05 : 0.62 * pow(max(sin(3.1416 * pow(clamp(y, 0.0, 1.0), 0.75)), 0.0), 0.8) * (0.9 + 0.1 * abs(sin(y * 26.0)));
        if (abs(p.x) > w) discard;
        c = vS.y < 0.35 ? vec3(0.93, 0.66, 0.16) : vS.y < 0.65 ? vec3(0.86, 0.42, 0.13) : vS.y < 0.85 ? vec3(0.72, 0.2, 0.12) : vec3(0.6, 0.66, 0.22);
        float rib = min(abs(p.x), abs(fract((y - abs(p.x) * 0.55) * 6.0) - 0.5) * 0.28); c *= 0.78 + 0.22 * smoothstep(0.0, 0.07, rib); c *= 0.88 + 0.24 * y;
      } else {                                                      // dandelion fluff: a parasol of hairs over a seed
        float r = length(p - vec2(0.0, 0.25)), q = atan(p.y - 0.25, p.x), hair = smoothstep(0.55, 1.0, abs(cos(q * 7.0))) * step(-0.15, p.y);
        a = max(hair * (1.0 - smoothstep(0.35, 0.7, r)) * 0.6, max((1.0 - smoothstep(0.03, 0.08, abs(p.x))) * step(p.y, 0.25) * step(-0.8, p.y) * 0.7, 1.0 - smoothstep(0.05, 0.13, length(p + vec2(0.0, 0.8)))));
        if (a < 0.03) discard; c = vec3(1.0, 0.98, 0.93);
      }
      gl_FragColor = vec4(c * lit * (0.72 + 0.36 * vN), a);
    }`, 7, { transparent: true, depthWrite: false });

  // ---- green spots round you: butterflies by day, fireflies by night. Found two tries a frame, dropped when far away.
  const SN = medium ? 14 : 26, FLY = 7, R = 30, spots = [], at = new Float32Array(SN * 4), atF = new Float32Array(SN * FLY * 4);
  for (let i = 0; i < SN; i++) spots.push({ x: 0, y: 0, z: 0, k: 0, live: false });
  const atA = new THREE.InstancedBufferAttribute(at, 4).setUsage(THREE.DynamicDrawUsage), atB = new THREE.BufferAttribute(atF, 4).setUsage(THREE.DynamicDrawUsage);
  let turn = 0;
  function seek(dt, px, pz) {
    let moved = false, n = 0;
    for (const s of spots) {
      const far = Math.hypot(s.x - px, s.z - pz) > R + 6;
      if (s.live) { if (far) s.live = false; else if (s.k < 1) { s.k = Math.min(1, s.k + dt * 0.7); moved = true; } n++; }
      else if (s.k > 0) { s.k = far ? 0 : Math.max(0, s.k - dt * 2); moved = true; }
    }
    for (let i = 0; i < 2; i++) {
      const s = spots[turn = (turn + 1) % SN]; if (s.live || s.k > 0) continue;
      const a = Math.random() * 6.283, r = 3 + Math.sqrt(Math.random()) * (R - 3), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (o.green(x, z)) { s.x = x; s.z = z; s.y = o.ground(x, z); s.live = true; s.k = 0.001; moved = true; }
    }
    state.spots = n; if (!moved) return;
    spots.forEach((s, i) => { at[i * 4] = s.x; at[i * 4 + 1] = s.y; at[i * 4 + 2] = s.z; at[i * 4 + 3] = s.k; for (let j = 0; j < FLY; j++) atF.set([s.x, s.y, s.z, s.k], (i * FLY + j) * 4); });
    atA.needsUpdate = atB.needsUpdate = true;
  }

  const wingG = quad(SN, 11); wingG.setAttribute('at', atA);
  {   // two wings: the square twice, `side` says which
    const p = new Float32Array([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0, 0, -0.5, 0, -1, -0.5, 0, -1, 0.5, 0, 0, 0.5, 0]);
    wingG.setAttribute('position', new THREE.BufferAttribute(p, 3)); wingG.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  }
  const bfU = { amt: { value: 0 } };
  const wings = add(wingG, bfU, `attribute vec4 sd, at; uniform float t, amt; varying vec2 vU; varying vec4 vS; varying float vL;
    vec3 way(float q, float ph) { return vec3(sin(q * 0.41 + ph) * 1.5 + sin(q * 1.13 + ph * 2.0) * 0.45, 0.75 + 0.42 * sin(q * 0.67 + ph * 3.0) + 0.14 * sin(q * 3.1 + ph), cos(q * 0.37 + ph * 1.7) * 1.5 + cos(q * 0.97 + ph) * 0.45); }
    void main() {
      float ph = sd.x * 40.0, q = t * (0.8 + 0.5 * sd.y), s = (0.11 + 0.05 * sd.z) * at.w * step(sd.w, amt);
      vec3 a = way(q, ph), f = way(q + 0.05, ph) - a; f.y *= 0.3; f = normalize(f); vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
      float beat = sin(t * (15.0 + 6.0 * sd.y) + ph), glide = smoothstep(0.2, 0.7, sin(t * 0.9 + ph)), up = mix(0.35 + 0.95 * beat, 0.35, glide * 0.8);
      vec3 w = r * position.x * cos(up) + vec3(0.0, abs(position.x) * sin(up), 0.0) + f * position.y * 1.5;
      vU = vec2(abs(position.x), position.y * 2.0); vS = sd; vL = 0.8 + 0.25 * cos(up);
      gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + a + vec3(0.0, beat * 0.02, 0.0) + w * s, 1.0);
      if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, `uniform float lit; varying vec2 vU; varying vec4 vS; varying float vL;
    void main() {
      vec2 p = vU, a = p - vec2(0.46, 0.4), b = p - vec2(0.33, -0.42);                // fore wing: long, swept forward; hind wing: round
      float fore = length(vec2(a.x * 0.8 + a.y * 0.6, (a.y * 0.8 - a.x * 0.6) * 1.55)) / 0.56, hind = length(b * vec2(1.2, 0.95)) / 0.44, body = p.x / 0.05 + abs(p.y) * 1.2;
      float e = min(fore, hind); if (e > 1.0 && body > 1.0) discard;
      float h = vS.y; vec3 c = h < 0.25 ? vec3(1.0, 0.55, 0.1) : h < 0.45 ? vec3(0.32, 0.55, 1.0) : h < 0.65 ? vec3(1.0, 0.95, 0.75) : h < 0.85 ? vec3(1.0, 0.86, 0.2) : vec3(0.95, 0.4, 0.6);
      float vein = abs(sin(atan(p.y, p.x + 0.08) * (7.0 + 4.0 * vS.z))); c *= 0.8 + 0.2 * smoothstep(0.0, 0.25, vein); c = mix(c, c * 1.25, 1.0 - e);
      vec3 rim = vec3(0.08, 0.06, 0.08); c = mix(c, rim, smoothstep(0.76, 0.84, e)); c = mix(c, vec3(1.0), step(0.86, e) * step(0.6, sin(atan(p.y, p.x) * 17.0)) * 0.9);   // dark rim, white dots
      float eye = length(p - vec2(0.52, 0.3 + 0.12 * vS.z)); if (vS.z > 0.4) c = mix(c, eye < 0.07 ? vec3(1.0) : rim, 1.0 - smoothstep(0.12, 0.14, eye));
      if (body <= 1.0) c = rim; gl_FragColor = vec4(c * lit * vL, 1.0);
    }`, 0);

  const fg = new THREE.BufferGeometry(), fs = new Float32Array(SN * FLY * 4); for (let i = 0; i < fs.length; i++) fs[i] = hash(i * 5 + 21);
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * FLY * 3), 3)); fg.setAttribute('sd', new THREE.BufferAttribute(fs, 4)); fg.setAttribute('at', atB);
  const flyU = { t: T, amt: { value: 0 }, px: { value: 600 } };
  const flies = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: flyU,
    vertexShader: `attribute vec4 sd, at; uniform float t, amt, px; varying vec4 vC;
      void main() {
        float ph = sd.w * 50.0, q = t * (0.25 + 0.3 * sd.x);
        vec3 p = at.xyz + vec3((sd.x - 0.5) * 7.0 + sin(q + ph) * 0.9, 0.25 + sd.y * 1.5 + 0.3 * sin(q * 1.7 + ph), (sd.z - 0.5) * 7.0 + cos(q * 1.3 + ph) * 0.9);
        float beat = t * (0.35 + 0.25 * sd.y) + sd.z, f = fract(beat), on = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.2, 0.55, f));   // a quick glow, a slow fade, a dark pause
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(px * 0.2 / max(gl_Position.w, 0.4), 4.0, 54.0);
        vC = vec4(mix(vec3(0.75, 1.0, 0.25), vec3(1.0, 0.85, 0.3), sd.x), on * amt * at.w * smoothstep(0.6, 1.6, gl_Position.w));
      }`,
    fragmentShader: 'varying vec4 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float g = max(0.0, 1.0 - r); g *= g; gl_FragColor = vec4(vC.rgb, vC.a * min(1.0, 0.22 * g + 1.1 * g * g * g * g)); }' }));
  flies.frustumCulled = false; flies.raycast = () => {}; flies.renderOrder = 7; flies.visible = false; scene.add(flies);

  // ---- starlings: every bird rides the same slowly folding cloud of points, each a little behind the next
  const BN = medium ? 220 : 520, birdG = quad(BN, 31), flockU = { amt: { value: 0 }, c: { value: new THREE.Vector3() } };
  birdG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.5, -1, 0, 0.25, 0, 0, 0.3, 0, 0, -0.5, 0, 0, 0.3, 1, 0, 0.25]), 3)); birdG.setIndex([0, 1, 2, 3, 4, 5]);
  const flock = add(birdG, flockU, `attribute vec4 sd; uniform float t, amt; uniform vec3 c; varying float vA;
    vec3 way(float q) { return vec3(sin(q * 0.21) * 62.0 + sin(q * 0.47) * 20.0, sin(q * 0.33) * 9.0, cos(q * 0.17) * 62.0 + cos(q * 0.53) * 20.0); }
    vec3 bird(float T) {
      float q = T - sd.x * 1.9; vec3 a = (sd.yzw - 0.5) * 2.0; a *= 0.35 + 0.65 * sd.x; float k = q * 0.8;
      vec3 e = vec3(a.x * (15.0 + 8.0 * sin(k * 0.7)), a.y * (6.0 + 3.5 * sin(k * 0.9 + 1.0)), a.z * (15.0 + 8.0 * cos(k * 0.6)));
      float tw = 0.9 * sin(k * 0.5 + a.y * 1.6); e.xz = mat2(cos(tw), sin(tw), -sin(tw), cos(tw)) * e.xz;                      // the cloud wrings itself
      e.y += 4.5 * sin(e.x * 0.13 + k * 1.3) + 3.0 * cos(e.z * 0.16 - k); return c + way(q) + e;
    }
    void main() {
      vec3 p = bird(t), f = normalize(bird(t + 0.06) - p), r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
      float flap = sin(t * (17.0 + 5.0 * sd.y) + sd.w * 40.0) * 0.75, s = 0.62 * step(sd.z, amt);
      vec3 w = r * position.x * cos(flap) + vec3(0.0, abs(position.x) * sin(flap), 0.0) - f * position.z;
      vA = 1.0 - smoothstep(60.0, 230.0, distance(p, cameraPosition)) * 0.75;
      gl_Position = projectionMatrix * viewMatrix * vec4(p + w * s, 1.0); if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`, 'uniform vec3 fogC; varying float vA; void main() { gl_FragColor = vec4(mix(fogC, fogC * 0.16 + vec3(0.01, 0.01, 0.02), vA), 1.0); }', 0);

  let gy = null, set = false;
  function tick(dt, e) {
    dt = Math.min(dt, 0.1);
    if (!e.on) { if (set) { for (const m of [leaves, wings, flies, flock]) m.visible = false; state.leaves = state.butterflies = state.fireflies = state.flock = 0; set = false; } return; }
    set = true; T.value = (T.value + dt) % 7200;
    const dry = 1 - Math.min(1, e.rain * 2.2), day = 1 - e.night, h = e.hour;
    LIT.value = 0.3 + 0.72 * day; FOG.value.copy(e.fog);
    // which wind-blown thing it is today: the same all day
    leafU.kind.value = Math.floor(hash((e.day || 0) * 19 + 6) * 3) % 3;
    leafU.drift.value.x += dt * e.wind * 0.9; leafU.drift.value.y += dt * e.wind * 0.45;
    const g = o.ground(e.px, e.pz); gy = gy == null || Math.abs(g - gy) > 6 ? g : gy + (g - gy) * Math.min(1, dt * 1.5); leafU.gy.value = gy;
    seek(dt, e.px, e.pz);
    const green = Math.min(1, state.spots / (SN * 0.45));   // few leaves between bare walls, many by a park
    state.leaves = leafU.amt.value = dry * (0.18 + 0.82 * green); leaves.visible = state.leaves > 0.01;
    state.butterflies = bfU.amt.value = dry * sm(0.55, 0.9, day) * 0.95; wings.visible = state.butterflies > 0.01 && state.spots > 0;
    state.fireflies = flyU.amt.value = dry * sm(0.5, 0.9, e.night); flies.visible = state.fireflies > 0.01 && state.spots > 0;
    flyU.px.value = (o.size ? o.size() : 900) / (2 * Math.tan(o.camera.fov * Math.PI / 360));
    const dusk = sm(16.2, 17.6, h) * (1 - sm(19.8, 20.8, h)) + sm(5.4, 6.2, h) * (1 - sm(7.6, 9, h));
    state.flock = flockU.amt.value = dry * Math.max(dusk, 0.16 * day); flock.visible = state.flock > 0.01;
    const c = flockU.c.value; if (Math.hypot(c.x - e.px, c.z - e.pz) > 400) c.set(e.px, gy + 44, e.pz);
    const f = Math.min(1, dt * 0.05); c.x += (e.px - c.x) * f; c.y += (gy + 44 - c.y) * f; c.z += (e.pz - c.z) * f;
  }
  function dispose() { for (const m of [leaves, wings, flies, flock]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
  return { tick, state, dispose, spots, flock: flockU.c.value };
}
window.CFTDrift = { create };
})();
