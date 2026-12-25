/* City Fun Time: the air (2026-12-16, the user: "add atmospheric effects like dust and fog, those can be great for realism").
   High and Medium only (phones keep a clear sky). Four layers, each one draw call:
     motes   specks of dust floating round you; they light up towards the sun and round a street lamp at night
     banks   low fog drifting down the street: thick at dawn, at night and in rain, thin at noon, gone up close
     kicked  a pool of soft puffs that things stir up: tyres (dust on a dry road, spray on a wet one), running feet,
             landings, wrecks, and steam from the manhole covers after dark (A.puff)
     beams   the light a car's headlamps throw on the road at night (A.beam: a mesh to hang on a car)

   const A = CFTAir.create(THREE, {scene, camera, gfx, hash, medium})
     A.puff(x, y, z, {n, size, grow, life, up, spread, vx, vz, col, a})   n puffs of dust at a point
     A.beam(width, length)     the light in front of a car (shared material, brightness follows the night)
     A.haze(hour, rain, dayNo) how misty it is, 0..1 (cft-world pulls scene.fog closer by it)
     A.tick(dt, {night, rain, wet, day, sunDir, fog, ground(x, z), px, py, pz})   every frame
     A.state                   for tests: {haze, motes, banks, puffs}
   Colours are display colours like the fog's (cft-post grades the finished picture). */
(function () {
'use strict';
function create(THREE, o) {
  const { scene, camera, gfx, hash, medium } = o, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const state = { haze: 0, motes: 0, banks: 0, puffs: 0 };
  const LAMPS = `uniform vec4 lamp[16]; uniform vec4 lampC[16];
    vec3 lampLight(vec3 p) { vec3 l = vec3(0.0); for (int i = 0; i < 16; i++) { vec3 q = lamp[i].xyz - p; float d2 = dot(q, q), w = clamp(1.0 - d2 / max(lampC[i].w, 0.01), 0.0, 1.0); l += lampC[i].rgb * lamp[i].w * w * w / (1.0 + d2 * 0.11); } return min(l, vec3(1.8)); }`;
  const lampU = () => ({ lamp: { value: gfx.lamp }, lampC: { value: gfx.lampC } });
  const add = (obj, order) => { obj.frustumCulled = false; obj.raycast = () => {}; obj.renderOrder = order; obj.castShadow = obj.receiveShadow = false; scene.add(obj); return obj; };

  // ---- motes: points in a box that travels with the camera, each wrapping round inside it
  const MN = medium ? 420 : 900, MB = 22;
  const mg = new THREE.BufferGeometry(), mp = new Float32Array(MN * 3), ms = new Float32Array(MN * 2);
  for (let i = 0; i < MN; i++) { mp.set([hash(i * 3 + 1) * MB, hash(i * 3 + 2) * MB, hash(i * 3 + 3) * MB], i * 3); ms.set([hash(i * 7 + 5), hash(i * 11 + 9) * 6.28], i * 2); }
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('sd', new THREE.BufferAttribute(ms, 2));
  const mm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: Object.assign({ t: { value: 0 }, amt: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunK: { value: 1 }, px: { value: 600 } }, lampU()),
    vertexShader: LAMPS + `
      attribute vec2 sd; uniform float t, amt, px, sunK; uniform vec3 sun; varying vec4 vC;
      void main() {
        float B = ${MB.toFixed(1)};
        vec3 p = position + vec3(t * 0.22, -t * 0.05, t * 0.12) + vec3(sin(t * 0.5 + sd.y), sin(t * 0.37 + sd.y * 2.0), cos(t * 0.43 + sd.y)) * 0.35;
        p = mod(p - cameraPosition + B * 0.5, B) - B * 0.5 + cameraPosition;
        vec3 v = p - cameraPosition; float d = length(v);
        float fwd = pow(max(dot(v / max(d, 0.01), sun), 0.0), 6.0);                        // dust glows when the sun is behind it
        vec3 l = vec3(1.0, 0.9, 0.72) * sunK * (0.75 + 1.8 * fwd) + lampLight(p) * 1.7;
        vC = vec4(l, amt * (0.35 + 0.65 * sd.x) * smoothstep(0.5, 1.6, d) * (1.0 - smoothstep(B * 0.3, B * 0.5, d)) * (0.75 + 0.25 * sin(t * 2.0 + sd.y * 5.0)));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(px * (0.014 + 0.022 * sd.x) / max(gl_Position.w, 0.3), 1.6, 12.0);
      }`,
    fragmentShader: 'varying vec4 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.1, 1.0, r)) * 0.8); }' });
  const motes = add(new THREE.Points(mg, mm), 7);

  // ---- fog banks: wide soft cards low over the ground, always turned to you, drifting with the wind
  const FN = medium ? 18 : 34, FB = 120;
  const fg = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
  fg.index = base.index; fg.setAttribute('position', base.attributes.position); fg.setAttribute('uv', base.attributes.uv);
  const fp = new Float32Array(FN * 4), fy = new Float32Array(FN), slots = [];
  for (let i = 0; i < FN; i++) slots.push({ x: hash(i * 5 + 2) * FB, z: hash(i * 5 + 3) * FB, r: hash(i * 5 + 4), y: 0, at: -1 });
  const fpA = new THREE.InstancedBufferAttribute(fp, 4), fyA = new THREE.InstancedBufferAttribute(fy, 1);
  fpA.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('at', fpA); fg.setAttribute('seed', fyA); fg.instanceCount = FN;
  for (let i = 0; i < FN; i++) fy[i] = hash(i * 13 + 7);
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: Object.assign({ t: { value: 0 }, amt: { value: 0 }, col: { value: new THREE.Color() } }, lampU()),
    vertexShader: LAMPS + `
      attribute vec4 at; attribute float seed; varying vec2 vU; varying float vA; varying float vS; varying vec3 vL; uniform float amt;
      void main() {
        vec3 c = at.xyz, v = c - cameraPosition; float d = length(v.xz);
        vec3 side = normalize(vec3(-v.z, 0.0, v.x));
        float w = 18.0 + 16.0 * seed, h = 4.2 + 3.2 * seed;
        vec3 p = c + side * position.x * w + vec3(0.0, (position.y + 0.5) * h - 0.4, 0.0);
        vU = uv; vS = seed; vL = lampLight(c + vec3(0.0, 1.8, 0.0));
        vA = amt * smoothstep(7.0, 24.0, d) * (1.0 - smoothstep(${(FB * 0.36).toFixed(1)}, ${(FB * 0.5).toFixed(1)}, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `varying vec2 vU; varying float vA; varying float vS; varying vec3 vL; uniform vec3 col; uniform float t;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 q = vU * vec2(5.0, 1.8) + vS * 40.0 + vec2(t * 0.05, -t * 0.015);
        float n = n2(q) * 0.55 + n2(q * 2.1 + 7.0) * 0.3 + n2(q * 4.3) * 0.15;
        float e = smoothstep(0.0, 0.34, vU.x) * (1.0 - smoothstep(0.66, 1.0, vU.x)) * smoothstep(0.0, 0.22, vU.y) * (1.0 - smoothstep(0.3, 1.0, vU.y));   // no edge shows, not at the ground either
        gl_FragColor = vec4(col + vL * 0.34, vA * e * smoothstep(0.16, 0.66, n));
      }` });
  const banks = add(new THREE.Mesh(fg, fm), 5);

  // ---- kicked up: a ring buffer of puffs, moved here, drawn as one Points
  const KN = medium ? 160 : 320, K = [];
  const kp = new Float32Array(KN * 3), kc = new Float32Array(KN * 4), kz = new Float32Array(KN * 2);
  for (let i = 0; i < KN; i++) K.push({ l: 0 });
  const kg = new THREE.BufferGeometry(), kA = [new THREE.BufferAttribute(kp, 3), new THREE.BufferAttribute(kc, 4), new THREE.BufferAttribute(kz, 2)];
  kA.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); kg.setAttribute(['position', 'tint', 'sz'][i], a); });
  const km = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Object.assign({ px: { value: 600 }, light: { value: 1 } }, lampU()),
    vertexShader: LAMPS + `
      attribute vec4 tint; attribute vec2 sz; uniform float px, light; varying vec4 vC; varying float vR;
      void main() {
        vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(px * sz.x / max(gl_Position.w, 0.3), 0.0, 340.0); vR = sz.y;
        vC = vec4(tint.rgb * light + lampLight(position) * 0.22, tint.a * smoothstep(0.6, 2.6, gl_Position.w));
      }`,
    fragmentShader: `varying vec4 vC; varying float vR;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 u = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); u = mat2(c, s, -s, c) * u; float r = length(u) * 2.0;
        float n = n2(u * 5.0 + vR * 9.0) * 0.65 + n2(u * 11.0 + vR * 3.0) * 0.35;
        gl_FragColor = vec4(vC.rgb * (0.86 + 0.28 * (n - u.y)), vC.a * (1.0 - smoothstep(0.15, 1.0, r + (n - 0.5) * 0.55))); }` });
  const kicked = add(new THREE.Points(kg, km), 8);
  let kn = 0;
  const _c = new THREE.Color();
  function puff(x, y, z, p) {
    p = p || {};
    _c.setHex(p.col == null ? 0xa79c8a : p.col);
    for (let i = 0; i < (p.n || 1); i++) {
      const k = K[kn]; kn = (kn + 1) % KN;
      const s = p.spread == null ? 0.6 : p.spread, r = Math.random;
      k.x = x + (r() - 0.5) * 0.3; k.y = y; k.z = z + (r() - 0.5) * 0.3;
      k.vx = (p.vx || 0) + (r() - 0.5) * s * 2; k.vy = (p.up == null ? 0.5 : p.up) * (0.6 + 0.8 * r()); k.vz = (p.vz || 0) + (r() - 0.5) * s * 2;
      k.s = (p.size || 0.5) * (0.7 + 0.6 * r()); k.g = p.grow == null ? 1.3 : p.grow; k.L = k.l = (p.life || 1) * (0.75 + 0.5 * r());
      k.a = p.a == null ? 0.3 : p.a; k.r = _c.r; k.gr = _c.g; k.b = _c.b; k.rot = r() * 6.28; k.spin = (r() - 0.5) * 1.2;
    }
  }

  // ---- headlamps on the road
  const beamU = { k: { value: 0 } };
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: beamU, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: 'varying vec2 vU; varying float vD; void main() { vU = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; vec4 q = projectionMatrix * vec4(m.xyz * (1.0 - 0.9 / max(length(m.xyz), 2.0)), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }',
    fragmentShader: `varying vec2 vU; varying float vD; uniform float k;
      void main() { float y = vU.y, w = 0.07 + 0.26 * y, q = (vU.x - 0.5 + 0.10 + 0.04 * y) / w, r = (vU.x - 0.5 - 0.10 - 0.04 * y) / w, l = exp(-q * q * 2.6) + exp(-r * r * 2.6);   // q * q, not pow: pow of a negative is NaN, which the bloom spreads over the screen
        float a = l * smoothstep(0.0, 0.10, y) * pow(max(1.0 - y, 0.0), 1.5) * smoothstep(0.0, 0.16, vU.x) * (1.0 - smoothstep(0.84, 1.0, vU.x)) * (1.0 - smoothstep(60.0, 120.0, vD));
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.6), a * k * 0.72); }` });
  const beamGeo = new Map();
  function beam(w, l) {
    const key = w + '|' + l;
    if (!beamGeo.has(key)) beamGeo.set(key, new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, 0, -l / 2));   // uv.y grows away from the car
    const m = new THREE.Mesh(beamGeo.get(key), bm); m.renderOrder = 3; m.castShadow = m.receiveShadow = false; m.raycast = () => {}; m.userData.beam = true;
    return m;
  }

  function haze(h, rain, day) {
    const dawn = sm(4.5, 6.2, h) * (1 - sm(7.5, 10, h)), dusk = sm(18.5, 20.5, h), night = Math.max(dusk, 1 - sm(4.5, 6, h));
    const foggy = hash(day * 13 + 4) < 0.28 ? 0.35 : 0;   // some days start in thick fog
    return Math.min(1, 0.10 + dawn * (0.45 + foggy) + night * (0.26 + foggy * 0.4) + rain * 0.35);
  }

  let time = 0;
  const _col = new THREE.Color(), WHITE = new THREE.Color(0xe9edf2);
  function tick(dt, e) {
    dt = Math.min(dt, 0.1); time += dt;
    const px = (o.size ? o.size() : 900) / (2 * Math.tan(camera.fov * Math.PI / 360));
    const dry = 1 - Math.min(1, e.rain * 1.6), day = 1 - e.night;
    mm.uniforms.t.value = time % 2000; mm.uniforms.px.value = px; mm.uniforms.sun.value.copy(e.sunDir); mm.uniforms.sunK.value = day;
    state.motes = mm.uniforms.amt.value = dry * (0.55 + 0.45 * day); motes.visible = state.mist !== false && state.motes > 0.02;
    state.haze = e.haze;
    // banks: the slots live in a wrapped square round you; a slot that wrapped asks for its ground again
    const wx = time * 0.55, wz = time * 0.3;
    slots.forEach((s, i) => {
      const x = ((s.x + wx - e.px + FB / 2) % FB + FB) % FB - FB / 2 + e.px, z = ((s.z + wz - e.pz + FB / 2) % FB + FB) % FB - FB / 2 + e.pz;
      const key = Math.floor(x / 4) * 7919 + Math.floor(z / 4);
      if (s.at !== key) { const g = e.ground(x, z); s.y = s.at === -1 || Math.abs(g - s.y) > 3 ? g : s.y + (g - s.y) * 0.5; s.at = key; }
      fp[i * 4] = x; fp[i * 4 + 1] = s.y; fp[i * 4 + 2] = z; fp[i * 4 + 3] = s.r;
    });
    fpA.needsUpdate = true;
    _col.copy(e.fog).lerp(WHITE, 0.07 + 0.38 * day);
    fm.uniforms.col.value.copy(_col); fm.uniforms.t.value = time % 2000;
    state.banks = fm.uniforms.amt.value = Math.min(0.5 + 0.3 * e.night, 0.04 + e.haze * 1.05); banks.visible = state.mist !== false && state.banks > 0.02;
    // puffs
    km.uniforms.px.value = px; km.uniforms.light.value = 0.26 + 0.74 * day;
    let live = 0;
    for (let i = 0; i < KN; i++) {
      const k = K[i];
      if (k.l <= 0) { kz[i * 2] = 0; continue; }
      k.l -= dt; live++;
      const t = 1 - Math.max(0, k.l) / k.L, drag = Math.exp(-2.2 * dt);
      k.vx = (k.vx - 0.5) * drag + 0.5; k.vz = (k.vz - 0.25) * drag + 0.25; k.vy *= Math.exp(-1.1 * dt);   // slows down into the wind
      k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.rot += k.spin * dt;
      kp[i * 3] = k.x; kp[i * 3 + 1] = k.y; kp[i * 3 + 2] = k.z;
      kc[i * 4] = k.r; kc[i * 4 + 1] = k.gr; kc[i * 4 + 2] = k.b; kc[i * 4 + 3] = k.a * Math.min(1, t * 9) * Math.pow(1 - t, 1.4);
      kz[i * 2] = k.s * (1 + k.g * Math.sqrt(t)); kz[i * 2 + 1] = k.rot;
    }
    state.puffs = live; kicked.visible = live > 0;
    if (live) for (const a of kA) a.needsUpdate = true;
    beamU.k.value = sm(0.35, 0.85, e.night);
  }
  function dispose() { for (const m of [motes, banks, kicked]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } beamGeo.forEach(g => g.dispose()); bm.dispose(); }
  return { puff, beam, haze, tick, state, dispose };
}
window.CFTAir = { create };
})();
