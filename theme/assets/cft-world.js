/* City Fun Time: the 3D world. Streams real streets (OpenStreetMap via OpenFreeMap vector tiles, decoded by
   cft-tiles.js) around the player and fills them with life: pedestrians, traffic, pigeons, day and night.
   Grown from City Coin Run's engine. It knows nothing about missions or money: the game (cft-game.js) drives it.

   const W = CFTWorld.create({canvas, quality: 'high'|'medium'|'low'})
   W.setOrigin(lat, lon)            the world's (0,0); x = east, z = south, metres
   W.frame(dt)                      pump tiles, move the player + life, render
   W.player / W.input / W.cam       the controlled character (game sets W.setRide(spec))
   W.places                         named places from the map: {id, x, z, kind, name, pin:{x,z,yaw}}
   queries: heightAt (building height, 0 = open ground), inside, streetAt, nearestWalk, randomWalkSpot, buildingsNear, wallSpot,
            housenumbersNear, waterNear; terrain: groundAt(x, z) (world y of the ground), surfaceAt (ground or bridge deck),
            elevAt (real metres above sea level, NaN while unknown), terrain()
   builders: person(look), animal(kind), vehicle(kind), label(text, opts), emojiTex(emoji, bg)
   W.drawMinimap(canvas, opts) / W.drawMap(canvas, opts) / W.snapshot(w, h) / W.destroy()

   Hills come from Mapterhorn elevation tiles (Terrarium-encoded WebP, see the terrain section). Every tile, street map or
   hills, is kept in this browser (IndexedDB) and copied to the game's server (window.CFT.tiles.archive), which hands
   it back (CFT.tiles.backup) if a map service stops answering. Without heights for the home spot the world stays flat. */
(function () {
'use strict';

const CELL = 1.5, CH = 32, BUCKET = 25;
const SHOW_R = 600, HIDE_R = 900, LOAD_R = 850, URGENT_R = 140, CALM_R = 280;
// The quality governor (2026-11-27, the user: "the app does seem heavier now and i am getting framerate issues"): see
// PERF_LEVELS near W.frame. Level 0 = full quality; each step down trades a little look for speed.
const PERF = { level: 0, k: 1, fxq: 3, shadows: true, shadowR: 105, shadowEvery: 3, detailR: 28, treeR: 44, treeN: 36, modelR: 110, modelShadowR: 45, modelLoR: 16, pedK: 0.9, carK: 1, extraR: 110, nameR: 130, signR: 235, viewR: 900, carR: 34, carN: 24 };
const GRAV = 26;
const EXAG = 1.5;  // hills are drawn 1.5x taller than real, so gentle slopes still show
const TERRAIN_URL = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp', TZ = 15, TZ_MIN = 8;
const EMOJI_FONT = "'cft-emoji','Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji','Twemoji Mozilla',sans-serif";

function hash(n) { n = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
const signedArea = p => { let a = 0; for (let i = 0, n = p.length / 2; i < n; i++) { const j = (i + 1) % n; a += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; } return a / 2; };
const reversed = p => { const q = []; for (let i = p.length / 2 - 1; i >= 0; i--) q.push(p[2 * i], p[2 * i + 1]); return q; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function create(opts) {
  const THREE = window.THREE, TM = window.TileMaker;
  const canvas = opts.canvas;
  const LOW = opts.quality === 'low', MEDIUM = opts.quality === 'medium';   // medium = the high look without mirror reflections, at 1:1 pixels
  const GS = LOW ? 8 : 5;  // terrain grid spacing in metres (the ground mesh and groundAt share it)
  const listeners = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); };

  // ---------------------------------------------------------------- renderer + scene
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW && !window.CFTPost, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1 : 1.5));   // the governor (PERF_LEVELS) lowers it when slow
  renderer.shadowMap.enabled = !LOW;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // three.js asks the driver whether every new shader linked, which makes the page wait for the compile right there; only
  // when play-testing (?debug=1) do we want those error reports (2026-12-18, stall hunting)
  renderer.debug.checkShaderErrors = /[?&]debug=1/.test(location.search);
  // high quality: post-processing (cft-post.js: ambient occlusion, bloom, filmic grade). P.level drops itself when slow.
  const POST = !LOW && !opts.nopost && !/[?&]nopost=1/.test(location.search) && window.CFTPost && renderer.capabilities.isWebGL2 ? window.CFTPost.create(renderer) : null;
  if (POST) canvas.classList.add('cft-post');
  // high quality: detailed procedural materials + sky reflections (cft-gfx.js)
  const GFX = !LOW && window.CFTGfx ? window.CFTGfx.create(THREE, renderer) : null;
  const CAR_MAX = 24;   // parked cars with the full model: the most per kind and sub-tile (how near: PERF.carR)
  let DRIFT = null;   // leaves, butterflies, fireflies, flocks (cft-drift.js)
  let AIR = null;   // the air: dust, fog banks, puffs (cft-air.js; made with the weather, below)
  const scene = new THREE.Scene();
  const skyCol = new THREE.Color(0xaecde9);
  scene.background = skyCol.clone();
  scene.fog = new THREE.Fog(0xaecde9, 120, 600);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 2000);
  const hemi = new THREE.HemisphereLight(0xe4f0ff, 0x6e685d, 0.66);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 0.66);
  sun.castShadow = !LOW;
  // sharper shadows where the GPU allows (2026-11-17 graphics pass): 4096 on big GPUs, 2048 elsewhere
  const SUN_FAR = 420;   // metres from you to where the light stands
  const SHADOW = !LOW && renderer.capabilities.maxTextureSize >= 8192 ? 4096 : 2048;
  sun.shadow.mapSize.set(SHADOW, SHADOW);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: SUN_FAR * 2 });   // the size, the bias: fitShadow
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  // Sharp shadows near you (2026-12-30): the same sun once more, black, only for its own small shadow map of the 30 m round you
  // (cft-gfx NEAR_SHADOW reads it). Drawn every frame (every second one from level 1 down), so your shadow moves as smoothly as you do.
  // It stays in the scene when it is off: another number of lights would mean new shaders for everything.
  const near = LOW || !GFX ? null : new THREE.DirectionalLight(0x000000, 1);
  if (near) {
    near.castShadow = true; near.shadow.mapSize.set(SHADOW / 2, SHADOW / 2); near.shadow.autoUpdate = sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
    Object.assign(near.shadow.camera, { near: 1, far: SUN_FAR * 2 }); scene.add(near, near.target);
  }
  // a cool fill light from the other side, so walls in shade still show their shape (no shadows: cheap)
  const fill = new THREE.DirectionalLight(0xbcd2ff, LOW ? 0 : 0.22);
  fill.position.set(0.5, 0.35, -0.6);
  scene.add(fill);
  const sunDir = new THREE.Vector3(-0.42, 0.78, 0.46).normalize();
  const sunPos = new THREE.Vector3(-0.42, 0.78, 0.46).normalize(); // where the sun is drawn (it sets; sunDir, the light, never goes flat)
  const nightLight = new THREE.PointLight(0xffd9a0, 0, GFX ? 17 : 46, 1.4);    // at night a warm glow walks with you (low quality: there are no real lamps; high: just a touch)
  scene.add(nightLight);
  // Far fallback floor, kept below the lowest loaded hill (each sub-tile has its own terrain mesh)
  const GROUND_COL = 0x96938b;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: GROUND_COL }));
  ground.receiveShadow = true;
  scene.add(ground);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // ---------------------------------------------------------------- sky: gradient dome, sun, moon, stars, drifting clouds
  const skyTop = new THREE.Color(0x4f8fe0);
  // The look round (2026-12-24): one shader draws the whole sky: scattering-like colours (haze at the horizon that glows round
  // the sun, a middle band that turns rose when the sun is low, deep blue overhead), sun and moon discs, a milky way and
  // clouds with lit edges. It replaces the cloud meshes and the sun / moon sprites (some 80 draw calls). Drawn after everything
  // solid, so only the visible sky costs anything. The horizon follows the same rule as the haze in cft-gfx (HAZE_FOG).
  const skyMid = new THREE.Color(0x8fb8ee), cloudLit = new THREE.Color(0xffffff), cloudShade = new THREE.Color(0x9fb0c8);
  const fxSun = GFX ? GFX.sun4 : new Float32Array(4), fxHzC = GFX ? GFX.hazeC : new Float32Array(4);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: skyTop }, mid: { value: skyMid }, low: { value: skyCol }, cftSun: { value: fxSun }, hzC: { value: fxHzC }, sunD: { value: new THREE.Vector3(0, 1, 0) }, moonD: { value: new THREE.Vector3(0, 1, 0) },
      sunC: { value: new THREE.Color(1, 0.9, 0.7) }, cLit: { value: cloudLit }, cShade: { value: cloudShade }, k: { value: new THREE.Vector4(1, 0, 0, 0.45) },
      show: { value: new THREE.Vector4(0, 0, 0, 0) }, mA: { value: new THREE.Vector3(0, 1, 0) }, mB: { value: new THREE.Vector3(0, 1, 0.1) } },   // k = sun on, night, time, cloud cover
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, mid, low, sunD, moonD, sunC, cLit, cShade; uniform vec4 cftSun, hzC, k, show; uniform vec3 mA, mB; varying vec3 vD;   // show = northern lights, rainbow, shooting star (0..1 each), its trail's place
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      float cl(vec2 p) { float a = n2(p) * 0.5; p = mat2(1.6, 1.2, -1.2, 1.6) * p; a += n2(p) * 0.27; p = mat2(1.6, 1.2, -1.2, 1.6) * p; a += n2(p) * 0.15; p = mat2(1.6, 1.2, -1.2, 1.6) * p; return a + n2(p) * ${LOW ? '0.0' : '0.08'}; }
      void main() {
        vec3 d = normalize(vD); float h = d.y, sd = max(dot(d, sunD), 0.0), tw = max(dot(d, cftSun.xyz), 0.0);
        vec3 hc = mix(low, hzC.rgb, hzC.w * (0.25 * tw + 0.75 * tw * tw * tw * tw));
        vec3 c = mix(hc, mid, smoothstep(0.01, 0.3, h));
        c = mix(c, top, smoothstep(0.16, 0.8, h));
        float s8 = sd * sd; s8 *= s8; s8 *= s8; float s64 = s8 * s8; s64 *= s64; s64 *= s64;
        c += sunC * (s8 * 0.16 + s64 * 0.4) * k.x;
        c += vec3(1.0, 0.95, 0.82) * smoothstep(0.99905, 0.9994, sd) * 5.0 * k.x;
        float md = dot(d, moonD);
        if (md > 0.9) {
          float disc = smoothstep(0.99915, 0.99935, md);
          vec2 mp = (d - moonD * md).xz * 46.0;
          c = mix(c, vec3(1.25, 1.27, 1.2) * (0.72 + 0.4 * n2(mp * 2.0 + 3.0)), disc * k.y);
          c += vec3(0.45, 0.55, 0.9) * (pow(max(md, 0.0), 900.0) * 0.5 + pow(max(md, 0.0), 60.0) * 0.16) * k.y;
        }
        if (h > 0.015) {
          if (k.y > 0.3) { float b = 1.0 - smoothstep(0.0, 0.34, abs(dot(d, normalize(vec3(0.5, 0.45, -0.74))))); c += vec3(0.16, 0.14, 0.3) * b * (n2(d.xz * 9.0) * 0.6 + n2(d.zy * 23.0) * 0.4) * (k.y - 0.3) * 0.8 * smoothstep(0.05, 0.4, h); }
          // the sky show (2026-12-28), behind the clouds. Northern lights: curtains folded by noise, fourteen slices up the ray, green
          // at the foot and violet at the top. A shooting star: a bright head and a trail between two directions.
          if (show.x > 0.01) {
            float side = smoothstep(0.35, -0.5, d.z / max(length(d.xz), 0.01)) * smoothstep(0.03, 0.2, h) * (1.0 - smoothstep(0.6, 0.95, h));
            if (side > 0.0) {
              vec3 au = vec3(0.0); float jt = h2(gl_FragCoord.xy) * 0.0714;
              for (int i = 0; i < 14; i++) {
                float s = float(i) * 0.0714 + jt; vec2 p = d.xz / (h + 0.2) * (1.0 + s * 0.5) * 1.15;
                float w = n2(p * 0.7 + vec2(0.0, k.z * 0.03)), f = 1.0 - abs(n2(p * vec2(0.8, 1.5) + vec2(w * 2.2, k.z * 0.022)) * 2.0 - 1.0); f *= f; f *= f; f *= mix(f, 1.0, s * 0.6);
                au += mix(vec3(0.1, 0.95, 0.5), vec3(0.6, 0.2, 0.95), smoothstep(0.1, 0.8, s)) * f * exp(-s * 2.2) * (0.55 + 0.45 * n2(vec2(p.x * 9.0, k.z * 0.25)));
              }
              c += au * 0.2 * side * show.x;
            }
          }
          if (show.z > 0.001) { vec3 ab = mB - mA; float u = clamp(dot(d - mA, ab) / dot(ab, ab), 0.0, 1.0), ds = length(d - mA - ab * u); c += vec3(0.85, 0.93, 1.0) * show.z * (u * u * (1.0 - smoothstep(0.0, 0.0008 + 0.0022 * u, ds)) + 0.3 * u * exp(-ds * 260.0)); }
          // drawn clouds (2027-01-01: photographed ones were tried and taken out again, they did not suit a drawn city). What they taught:
          // clouds come in groups with open sky between them, the side away from the sun is darker twice over, and low sun paints them from below
          vec2 uv = d.xz / (h + 0.16) * 1.25 + vec2(k.z * 0.011, k.z * 0.006);
          vec2 to = cftSun.xz / (max(cftSun.y, 0.0) + 0.35); to *= 0.17 / max(length(to), 0.6);
          float cover = k.w + (n2(uv * 0.42 + 9.0) - 0.5) * 0.16, a = cl(uv), dens = smoothstep(1.0 - cover, 1.24 - cover, a), lit = clamp(0.52 + (a - cl(uv + to)) * 2.7 + (a - n2(uv * 1.0 + to * 2.6) * 0.5 - 0.25) * 0.35, 0.0, 1.0);
          float s4 = sd * sd; s4 *= s4;
          vec3 cc = mix(cShade, cLit, lit) + sunC * (s8 * 0.5 + 0.08) * (1.0 - dens) * dens * 3.0 * k.x + sunC * s4 * (1.0 - lit) * hzC.w * 0.22 * k.x;
          c = mix(c, cc, dens * smoothstep(0.02, 0.2, h) * 0.94);
        }
        if (show.y > 0.01) {   // a rainbow after rain, where it really stands: 42 degrees round the point opposite the sun, the fainter second one at 51 with its colours turned round
          float an = degrees(acos(clamp(-dot(d, cftSun.xyz), -1.0, 1.0))), a = (an - 40.3) / 2.4, b = (53.6 - an) / 3.4;
          vec3 r1 = clamp(1.0 - abs(vec3(a) - vec3(0.86, 0.5, 0.16)) * vec3(3.2, 3.0, 3.4), 0.0, 1.0), r2 = clamp(1.0 - abs(vec3(b) - vec3(0.86, 0.5, 0.16)) * vec3(3.2, 3.0, 3.4), 0.0, 1.0);
          float up = smoothstep(-0.02, 0.05, h) * (1.0 - 0.5 * smoothstep(0.2, 0.7, h)); r1 = r1 * r1 * (3.0 - 2.0 * r1); r2 = r2 * r2 * (3.0 - 2.0 * r2);
          float w1 = max(r1.r, max(r1.g, r1.b)), w2 = max(r2.r, max(r2.g, r2.b)), k1 = show.y * up;
          c = mix(c, c * 0.35 + r1 * 0.85, w1 * k1 * 0.5); c = mix(c, c * 0.45 + r2 * 0.65, w2 * k1 * 0.2); c *= 1.0 + 0.05 * k1 * (1.0 - smoothstep(39.0, 41.0, an));   // brighter inside the bow
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1700, 24, 12), skyMat);
  skyDome.renderOrder = 4; skyDome.frustumCulled = false; skyDome.raycast = () => {};
  scene.add(skyDome);
  const starGeo = new THREE.BufferGeometry();
  {
    const sp = [];
    for (let i = 0; i < (LOW ? 220 : 520); i++) {
      const a = hash(i * 3 + 1) * Math.PI * 2, e = 0.08 + hash(i * 3 + 2) * 1.45, r = 1500;
      sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  }
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const starT = { value: 0 };   // every star its own size, warmth and twinkle, from its place in the sky (2026-12-28)
  starMat.onBeforeCompile = sh => {
    sh.uniforms.tw = starT;
    sh.vertexShader = 'uniform float tw; varying vec4 vStar;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n\tfloat sh1 = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453), sh2 = fract(sh1 * 57.3);\n\tgl_PointSize *= 0.55 + 1.35 * sh1 * sh1 * sh1;\n\tvStar = vec4(mix(vec3(1.0, 0.82, 0.64), vec3(0.76, 0.86, 1.0), sh2), 0.72 + 0.28 * sin(tw * (1.2 + 2.5 * sh2) + sh1 * 60.0));');
    sh.fragmentShader = 'varying vec4 vStar;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor *= vStar;');
  };
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);
  let skyT = 40;
  // A ring in whatever puddle is there (cft-ground gStep): the one that is nearly gone makes room. k = how hard: a step 0.35, a landing 1, a tyre 0.5
  let rippleN = 0;
  const ripple = (x, z, k) => { if (!GFX) return; const L = GU.gStep.value; L[rippleN++ % L.length].set(x, z, 0, k); };
  const wheelRings = (o, v, dt, r) => { o.ringT = (o.ringT || 0) - dt * Math.min(3, v / 4); if (o.ringT > 0 || v < 1.5) return; o.ringT = 0.34; o.ringS = -(o.ringS || 1); const y = o.ry0, c = Math.cos(y), s = Math.sin(y); ripple(o.rx0 + c * r * o.ringS + s * 1.1, o.rz0 - s * r * o.ringS + c * 1.1, Math.min(0.8, 0.3 + v * 0.03)); };
  function updateSky(dt) {
    GU.gEye.value = Math.max(1, camera.position.y - groundAt(camera.position.x, camera.position.z));
    skyDome.position.copy(camera.position); stars.position.copy(camera.position);
    skyT += dt; skyMat.uniforms.k.value.z = skyT % 4000; starT.value = skyT % 6283;
    showTick(dt);
    fxTick(dt);
  }
  // The sky show (2026-12-28): northern lights on about two clear nights in five, a shooting star every quarter minute or so on
  // any clear night, a rainbow while the streets are still wet and the sun is under 42 degrees. W.skyShow = {aurora, bow} pins them (tests).
  const met = { t: -1, wait: 6, a: new THREE.Vector3(), v: new THREE.Vector3() };
  const meteor = (yaw, h) => {   // one now, starting that way (yaw as the camera's)
    const y = yaw == null ? Math.random() * 6.283 : yaw, e = h == null ? 0.35 + Math.random() * 0.4 : h; met.t = 0;
    met.a.set(-Math.sin(y) * Math.cos(e), Math.sin(e), -Math.cos(y) * Math.cos(e)); const s = Math.random() < 0.5 ? -1 : 1; met.v.set(Math.cos(y) * s, -0.35 - Math.random() * 0.3, -Math.sin(y) * s).multiplyScalar(0.5);
  };
  function showTick(dt) {
    const u = skyMat.uniforms, S = u.show.value, P = W.skyShow || {}, on = FXO.skyshow && !LOW, wet = GFX ? rainNow : 0, clear = 1 - Math.min(1, wet * 1.8);
    const nightNo = (W.dayNo || 0) - ((W.hour || 0) < 12 ? 1 : 0), want = on ? Math.max(P.aurora || 0, hash(nightNo * 23 + 3) < 0.4 ? 1 : 0) * smooth(0.75, 1, W.night) * clear : 0;
    S.x += (want - S.x) * Math.min(1, dt * 0.5);
    const bow = on && GFX && sunPos.y > 0.03 ? Math.max(P.bow || 0, smooth(0.45, 0.75, W.wetness()) * (1 - smooth(0.25, 0.5, wet)) * (1 - W.night)) * smooth(0.03, 0.12, sunPos.y) * (1 - smooth(0.6, 0.68, sunPos.y)) : 0;
    S.y += (bow - S.y) * Math.min(1, dt * 0.4);
    if (met.t < 0) { S.z = 0; if (on && W.night > 0.9 && clear > 0.6 && (met.wait -= dt) < 0) { met.wait = 9 + Math.random() * 16; meteor(); } }
    else {
      met.t += dt / 0.9; if (met.t >= 1 || !on) { met.t = -1; S.z = 0; return; }
      u.mB.value.copy(met.a).addScaledVector(met.v, met.t).normalize(); u.mA.value.copy(met.a).addScaledVector(met.v, Math.max(-0.01, met.t - 0.42)).normalize(); S.z = Math.sin(met.t * Math.PI) * 1.4 * clear;
    }
  }
  // ---- the look round's shared values, every frame (2026-12-24). PERF.fxq = effects quality: 3 = all (also when unset), 2 = no
  // god rays and half the AO samples (cft-post), 1 = the cheap ones only (rim, haze, grade), 0 = none. All uniforms, so it can
  // change in the middle of play. W.setAura(0..1) = how strong the colour you carry is (tests: 0); CGU.cftAura is read by cgPatch.
  // Every effect with its own switch in the graphics panel (2026-12-25, the user: "every graphic setting enabled, but you can
  // disable it in the settings menu"). Saved as settings.gfx.sw['fx_' + key]; without a switch the level decides: on when
  // its fxq is at least `min` (3 Gorgeous, 2 Pretty, 1 Smooth, 0 Potato).
  const FX_LIST = [
    { k: 'near', n: 'Sharp shadows near you', min: 2 },   // 2026-12-30, the graphics round
    { k: 'bounce', n: 'Soft light in the shade', min: 0 }, { k: 'glass', n: 'Real reflections in windows', min: 1 }, { k: 'crisp', n: 'Extra sharp picture', min: 1 }, { k: 'lag', n: 'Camera with weight', min: 0 },
    { k: 'mirror', n: 'Mirror water and puddles', min: 3 }, { k: 'relief', n: 'Deep ground', min: 3 }, { k: 'fire', n: 'Living fire', min: 1 },
    { k: 'sealight', n: 'Glowing water at night', min: 1 }, { k: 'through', n: 'Light through cloth and leaves', min: 1 }, { k: 'decals', n: 'Paint, scorch marks, stickers', min: 2 },
    { k: 'caustics', n: 'Sunlight nets on water', min: 1 }, { k: 'bloom', n: 'Glow round lights', min: 1 }, { k: 'rays', n: 'Sun rays', min: 3 }, { k: 'ao', n: 'Soft shade in corners', min: 2 },
    { k: 'mist', n: 'Mist and haze', min: 1 }, { k: 'rim', n: 'Bright edges in the sun', min: 1 }, { k: 'wear', n: 'Peeling paint and moss', min: 1 }, { k: 'rooms', n: 'Rooms behind windows', min: 0 }, { k: 'grade', n: 'Colours of the hour', min: 1 },
    { k: 'gust', n: 'Gusts of wind', min: 1 }, { k: 'blur', n: 'Motion blur when you go fast', min: 2 }, { k: 'focus', n: 'Soft background in conversations', min: 2 },   // 2026-12-29
    { k: 'ivy', n: 'Ivy on the walls', min: 1 }, { k: 'shade', n: 'Cloud shadows', min: 1 }, { k: 'skyshow', n: 'Northern lights, shooting stars, rainbows', min: 1 }, { k: 'drift', n: 'Leaves, butterflies, fireflies, flocks', min: 1 },   // 2026-12-28
  ];
  const FXO = {}; FX_LIST.forEach(f => { FXO[f.k] = true; });
  let fxSeen = false;
  const fxOf = (L, sw) => { for (const f of FX_LIST) { const v = sw['fx_' + f.k]; FXO[f.k] = v ? v === 'on' : f.k === 'bloom' ? L.bloom !== false : (L.fxq == null ? 3 : L.fxq) >= f.min; } };
  // Marks on the world (cft-post DECAL_FS). W.decal = addMark({x, y, z, nx, ny, nz, size, depth, color, kind, life}): kind 0 scorch, 1 paint, 2 water,
  // 3 sticker; n = the way the surface faces. The oldest of 48 goes first. Stickers on bins, boxes and cabinets are always
  // the same ones: worked out from the spot, found again every second.
  const marks = [], stickers = [], STICK_ON = new Set(['bin', 'box', 'cabinet', 'news', 'vend', 'potty', 'booth']), STICK_COL = [0xff5c8a, 0x6b4eff, 0xffc21f, 0x20c997, 0xe8453c, 0x38bdf8];
  let stickT = 0;
  const addMark = o => {
    if (!POST || !FXO.decals) return null;
    const c = new THREE.Color(o.color == null ? 0x1a1210 : o.color), l = Math.hypot(o.nx || 0, o.ny == null ? 1 : o.ny, o.nz || 0) || 1;
    const d = { x: o.x, y: o.y, z: o.z, nx: (o.nx || 0) / l, ny: (o.ny == null ? 1 : o.ny) / l, nz: (o.nz || 0) / l, size: o.size || 1, depth: o.depth || 0.6, r: c.r, g: c.g, b: c.b, a: 1, kind: o.kind || 0, seed: Math.random(), t: 0, life: o.life || 45 };
    marks.push(d); if (marks.length > 48) marks.shift();
    return d;
  };
  function decalTick(dt) {
    const L = POST.decals, px = camera.position.x, pz = camera.position.z; L.length = 0;
    for (let i = marks.length - 1; i >= 0; i--) { const d = marks[i]; d.t += dt; if (d.t > d.life) { marks.splice(i, 1); continue; } d.a = Math.min(1, (d.life - d.t) / 6); }
    if (!FXO.decals) return;
    stickT -= dt;
    if (stickT <= 0) {
      stickT = 1; stickers.length = 0;
      for (let gx = px - 45; gx <= px + 45; gx += BUCKET) for (let gz = pz - 45; gz <= pz + 45; gz += BUCKET) for (const e of propBuckets.get(bkey(gx, gz)) || []) {
        if (stickers.length >= 40 || !STICK_ON.has(e.k) || smashed.has(e.key)) continue;
        const h = hash(e.x * 13.1 + e.z * 7.7); if (h > 0.55) continue;
        const n = h < 0.2 ? 2 : 1;
        for (let k = 0; k < n; k++) { const q = hash(e.x * 3.3 + e.z * 5.1 + k * 17.7), a = hash(e.x + e.z * 2.3 + k * 9.1) * 6.283, nx = Math.cos(a), nz = Math.sin(a); _c.setHex(STICK_COL[Math.floor(q * 6)]);
          stickers.push({ x: e.x + nx * 0.3, y: groundAt(e.x, e.z) + 0.62 + 0.35 * q, z: e.z + nz * 0.3, nx, ny: 0, nz, size: 0.13 + 0.07 * h, depth: 0.45, r: _c.r, g: _c.g, b: _c.b, a: 1, kind: 3, seed: (q * 7) % 1 }); }
      }
    }
    for (const list of [marks, stickers]) for (const d of list) if (L.length < 96 && Math.hypot(d.x - px, d.z - pz) < 68) L.push(d);
  }
  let auraK = 1, auraY = null;
  const _fc = new THREE.Color();
  function fxTick(dt) {
    const q = PERF.fxq == null ? 3 : PERF.fxq, wet = GFX ? rainNow : 0, L = W.light;
    // the colour you carry
    const br = Math.sin(skyT * 1.7), A = CGU.cftAura.value;
    A.set(player.pos.x, player.pos.z, 20 + br * 0.7, CGU.cftOff.value > 0.5 ? 0 : auraK); CGU.cftAuraT.value.set(skyT % 1000, q >= 1 ? 0.75 + 0.25 * br : 0);
    if (!GFX || !L) return;
    const lin = (c, k, o) => { o[0] = Math.pow(c.r, 2.2) * k; o[1] = Math.pow(c.g, 2.2) * k; o[2] = Math.pow(c.b, 2.2) * k; };
    const up = smooth(-0.05, 0.1, sunPos.y), low = up * (1 - smooth(0.25, 0.62, sunPos.y)), m = skyMat.uniforms.moonD.value;
    const S = GFX.sun4, day = up > 0, k = (day ? up : smooth(0.05, 0.3, -sunPos.y) * 0.4) * (1 - 0.75 * wet);
    const D = day ? sunPos : m;
    S[0] = D.x; S[1] = D.y; S[2] = D.z; S[3] = k;
    _fc.setHex(L.sun); if (!day) _fc.setHex(0x9db4ff);
    lin(_fc, 1, GFX.sunC); GFX.sunC[3] = FXO.rim ? (day ? 0.55 + 0.5 * low : 0.5) * (0.35 + 0.65 * k / (day ? 1 : 0.4)) : 0;
    if (auraY == null || Math.abs(player.pos.y - auraY) > 30) auraY = player.pos.y;
    auraY += (player.pos.y - auraY) * Math.min(1, dt * 0.8);
    GFX.haze4[2] = near && near.shadow.map && nearOn() ? 1 : 0;
    GFX.haze4[3] = FXO.bounce ? 1 - W.night : 0;
    GFX.haze4[0] = FXO.mist ? Math.min(0.7, 0.2 + 0.3 * (W.haze || 0) + 0.05 * low + 0.1 * W.night) : 0; GFX.haze4[1] = auraY;
    GFX.hazeC[3] = FXO.mist ? k * (day ? 0.5 : 0.55) : 0;
    GFX.U.uTime.value = skyT % 1000; GFX.U.uFx.value = FXO.wear ? 1 : 0; GFX.U.uRoom.value = FXO.rooms ? 1 : 0; GFX.fx4[0] = FXO.through ? 1 : 0;
    GFX.U.uGlass.value = FXO.glass ? 1 : 0; GFX.U.uSunD.value.set(sunPos.x, sunPos.y, sunPos.z, day ? up * (1 - 0.9 * wet) : 0); { const c = skyMat.uniforms.sunC.value; GFX.U.uSunCol.value.set(c.r, c.g, c.b, 0); }
    GFX.U.uIvy.value = FXO.ivy ? 1 : 0; GFX.fx4[1] = FXO.shade && day ? 0.24 * up * (1 - Math.min(1, wet * 1.5)) : 0; GFX.fx4[2] = skyT * 0.022; GFX.fx4[3] = skyT * 0.012;   // the shadows drift the way the clouds do
    GU.gDisp.value = FXO.relief ? 1 : 0; GU.gCau.value = FXO.caustics ? 1 : 0; GU.gBio.value = FXO.sealight ? 1 : 0;
    const mir = FXO.mirror ? 1 : 0; if (GU.gMir.value !== mir || !fxSeen) { fxSeen = true; GU.gMir.value = mir; TEX.forEach((t, i) => { GU.gPudK.value[i] = mir * (t.pud || 0); }); }
    for (const s of GU.gStep.value) s.z += dt;   // the rings in the puddles grow
    { const p = player.pos, F = GU.gFoot.value, v = dt > 0 ? Math.hypot(p.x - F.x, p.z - F.y) / dt : 0; F.x = p.x; F.y = p.z; F.z += ((v > 60 ? 0 : Math.min(1, 0.25 + v / 7)) - F.z) * Math.min(1, dt * 3); }
    if (AIR) AIR.state.mist = FXO.mist;
    if (POST) {
      Object.assign(POST.on, { ao: FXO.ao, rays: FXO.rays, mirror: FXO.mirror, decals: FXO.decals, grade: FXO.grade, crisp: FXO.crisp, blur: FXO.blur && !STILL, focus: FXO.focus }); POST.decalAmb = 1 - 0.68 * W.night; decalTick(dt);
      POST.fxq = q; POST.sun.dir.copy(sunPos); POST.sun.k = day ? up * (0.3 + 0.2 * low) * (1 - 0.85 * wet) : 0;
      lin(_fc, 1.5, POST.sun.col);
    }
  }

  let cssW = 1, cssH = 1;   // the canvas size on the page, kept by resize: W.project used to ask the browser every call (a layout each time)
  function resize() {
    const r = canvas.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height);
    cssW = w; cssH = h;
    renderer.setSize(w, h, false);
    if (POST) POST.setSize(canvas.width, canvas.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  on(window, 'resize', resize);

  // ---------------------------------------------------------------- materials, textures
  const cssCtx = document.createElement('canvas').getContext('2d');
  function cssColor(s) {
    if (!s) return null;
    if (/^[0-9a-f]{6}$/i.test(s)) s = '#' + s;
    cssCtx.fillStyle = '#010203'; cssCtx.fillStyle = s;
    return cssCtx.fillStyle === '#010203' ? null : cssCtx.fillStyle;
  }
  // 4x4 windows per texture so night lights can vary window by window. Drawn at 512 px (2026-11-17): recessed frames
  // with a shadow edge, glass with a sky gradient and a glint, sills, the odd plant and balcony rail.
  function windowTextures() {
    const day = document.createElement('canvas'), night = document.createElement('canvas'), S = LOW ? 256 : 512, u = S / 256;
    day.width = day.height = night.width = night.height = S;
    const g = day.getContext('2d'), n = night.getContext('2d');
    g.scale(u, u); n.scale(u, u);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    n.fillStyle = '#000000'; n.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64, y = j * 64, r = hash(i * 7 + j * 13 + 3);
      g.fillStyle = '#f6f4f0'; g.fillRect(x, y, 64, 54);                 // wall (tinted by the building colour)
      g.fillStyle = 'rgba(0,0,0,.035)'; for (let k = 0; k < 54; k += 6) g.fillRect(x, y + k, 64, 1);  // faint courses of brick / panels
      g.fillStyle = '#e4e2de'; g.fillRect(x, y + 54, 64, 10);           // floor band
      g.fillStyle = '#d2cfc8'; g.fillRect(x, y + 54, 64, 1.5);
      g.fillStyle = '#cfcac0'; g.fillRect(x + 10, y + 8, 44, 42);        // recess shadow
      g.fillStyle = '#f3f1ec'; g.fillRect(x + 11, y + 9, 42, 40);        // frame
      const gr = g.createLinearGradient(0, y + 12, 0, y + 46);
      gr.addColorStop(0, '#b9d0ea'); gr.addColorStop(0.45, '#7f97b8'); gr.addColorStop(1, '#5d7393');
      g.fillStyle = gr; g.fillRect(x + 14, y + 12, 36, 34);              // glass with the sky in it
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 16, y + 44); g.lineTo(x + 27, y + 14); g.lineTo(x + 32, y + 14); g.lineTo(x + 21, y + 44); g.fill(); // glint
      g.fillStyle = 'rgba(20,30,50,.28)'; g.fillRect(x + 14, y + 12, 36, 2.5); g.fillRect(x + 14, y + 12, 2.5, 34); // the frame's shadow on the glass
      if (r > 0.72) { g.fillStyle = ['#e9c9a8', '#c9d9e9', '#e7b4c0', '#cfe3c0'][(i + j) % 4]; g.fillRect(x + 14, y + 12, 36, 14); g.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 0; k < 14; k += 2.5) g.fillRect(x + 14, y + 12 + k, 36, 0.8); } // blinds / curtains
      g.fillStyle = '#f3f1ec'; g.fillRect(x + 31, y + 12, 2, 34); g.fillRect(x + 14, y + 28, 36, 2);
      g.fillStyle = '#d6d2ca'; g.fillRect(x + 9, y + 47, 46, 4);         // sill
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 9, y + 51, 46, 1.5);
      if (r > 0.86) { g.fillStyle = '#4f8a3a'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + 17 + k * 7.5, y + 45, 3.2, 0, 6.3); g.fill(); } g.fillStyle = '#b5523b'; g.fillRect(x + 13, y + 46, 38, 2.5); } // window box
      else if (r > 0.6 && r < 0.66) { g.fillStyle = '#3a3f4a'; g.fillRect(x + 9, y + 38, 46, 1.5); for (let k = 0; k <= 46; k += 4.6) g.fillRect(x + 9 + k, y + 38, 1, 9); } // a little railing
      if (r < 0.46) {
        n.fillStyle = r < 0.05 ? '#9fd0ff' : hash(i + j * 5) < 0.5 ? '#ffd27a' : '#ffe9b0'; // a TV, lamps
        n.fillRect(x + 14, y + 12, 36, 34);
        n.fillStyle = 'rgba(0,0,0,.35)'; n.fillRect(x + 31, y + 12, 2, 34); n.fillRect(x + 14, y + 28, 36, 2);
      }
    }
    const mk = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
    return [mk(day), mk(night)];
  }
  const [winDay, winNight] = windowTextures();
  const FLOOR_H = 3.3, WIN_W = 3.6;
  const MAT = {
    walls: GFX ? GFX.wallMaterial() : new THREE.MeshLambertMaterial({ map: winDay, emissiveMap: winNight, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true }),
    plain: GFX ? GFX.roofMaterial() : new THREE.MeshLambertMaterial({ vertexColors: true }),
    // high quality: a physical material, so the ground can be wet and shine (2026-12-15)
    terrain: GFX ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 }) : new THREE.MeshLambertMaterial({ vertexColors: true }),   // photo-textured (groundify, below)
    // parks, water, roads draped on the hills: pulled towards the camera so they never flicker into the ground
    drape: new THREE[GFX ? 'MeshStandardMaterial' : 'MeshLambertMaterial'](Object.assign({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, GFX ? { roughness: 0.9, envMapIntensity: 0.5 } : {})),
    trunk: GFX ? GFX.pbr({ bark: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }),   // bark texture (cft-gfx MAT_TEX)
    crown: GFX ? GFX.pbr({ leaf: true, cards: true }) : new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true }),   // leaf cards (leafify, below)
    crownN: GFX ? GFX.pbr({ leaf: true, cards: true }) : null, trunkN: GFX ? GFX.pbr({ bark: true }) : null,                       // the detailed trees right around you (updateNearTrees)
    bush: GFX ? GFX.pbr({ leaf: true, cards: true }) : null,
    hedge: GFX ? GFX.pbr({ leaf: true }) : null,                                                                                   // clipped leaves: the topiary duck
    vc: GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true }),
    held: GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true }),   // what is in your hands: like vc, never dotted away (seeThrough)
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    tunnel: new THREE.MeshBasicMaterial({ vertexColors: true }),     // inside a tunnel: its own lamps, painted into the colours (levelMeshes), the same by day and night
    bulb: new THREE.MeshBasicMaterial({ color: 0x9a9a8c }),          // street-lamp heads: grey by day, warm at night (setClock)
    pool: new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    signal: new THREE.MeshBasicMaterial({ color: 0xffffff }),        // traffic-light lamps, coloured per instance
    // instanced street furniture has its own materials: three r149 keeps one shader per material, so a material
    // shared by tinted and untinted instances would draw every parked car white
    prop: GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true }),
    tint: GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true }),
    car: GFX ? GFX.pbr({ car: true }) : new THREE.MeshLambertMaterial({ vertexColors: true }),   // parked cars: only the paint (class 1) takes the instance's colour
    // a soft glow around every street-lamp head at night (additive, so it reads as bloom without post-processing)
    wreck: new THREE.MeshLambertMaterial({ color: 0x2b2a2e }),
    halo: new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
  };

  // ---------------------------------------------------------------- the surface of the ground: photos, wetness, layers, road and area styles (cft-ground.js)
  const { TEX, TL, TERRAIN_COL, GU, PRIO, biasMat, DEPTH_STEP, WATER, loadGround, CAR, MAJOR, ROAD_STYLE, roadStyle, AREA } = window.CFTGround.create({
    THREE, LOW, renderer, GFX, MAT, destroyed: () => destroyed, W: () => W });

  // Merges coloured primitives into one vertex-coloured geometry (people, cars, props).
  const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  // Surface classes (2026-11-19, read by cft-gfx.js pbr materials): 0 matte, 1 car paint, 2 glass, 3 metal, 4 skin, 5 wet /
  // eyes, 6 cloth, 7 hair, 8 leaves, 9 plastic, 10 wood, 11 bark. m.as(k) sets the class for what follows (null = look it
  // up); m.kOf = {hexColour: class} (or the builder-wide KOF while W.person runs) picks it by colour. Without either,
  // PROP_K does (2026-11-27): bench slats are wood, the dark street-furniture greys metal, so they get those detail textures.
  const PROP_K = { 0x9a6a3c: 10, 0xa8774a: 10, 0xc9a26a: 10, 0x5b4030: 10, 0x33373f: 3, 0x3a3f4a: 3, 0x2a2e37: 3, 0x1f2229: 3 };
  let BEVEL = false;
  function bevelBox(w, h, d) {   // a box with chamfered edges, shaded smoothly from face to face (44 triangles)
    const H = [w / 2, h / 2, d / 2], b = Math.min(0.06, Math.min(w, h, d) * 0.16), P = [], N = [], ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    // the corner of the box at signs s, pulled in by b on every axis but k: the corner of face k
    const at = (s, k) => [0, 1, 2].map(i => s[i] * (H[i] - (i === k ? 0 : b))), nor = (s, k) => ax[k].map(v => v * s[k] + 0);
    const tri = (a, b2, c) => { // wound so it faces outwards
      const p = [a, b2, c].map(q => at(q[0], q[1])), u = p[1].map((v, i) => v - p[0][i]), v = p[2].map((q, i) => q - p[0][i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], out = n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2];
      for (const i of out < 0 ? [0, 2, 1] : [0, 1, 2]) { const q = [a, b2, c][i]; P.push(...p[i]); N.push(...nor(q[0], q[1])); }
    };
    const quad = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); }, S2 = [-1, 1];
    for (let k = 0; k < 3; k++) {
      const i = (k + 1) % 3, j = (k + 2) % 3, sg = (a, u, v) => { const s = [0, 0, 0]; s[k] = a; s[i] = u; s[j] = v; return s; };
      for (const a of S2) quad([sg(a, -1, -1), k], [sg(a, 1, -1), k], [sg(a, 1, 1), k], [sg(a, -1, 1), k]);                     // the six faces
      for (const u of S2) for (const v of S2) quad([sg(-1, u, v), i], [sg(1, u, v), i], [sg(1, u, v), j], [sg(-1, u, v), j]);   // the twelve edges along axis k
    }
    for (const x of S2) for (const y of S2) for (const z of S2) tri([[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]);             // the eight corners
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    return g;
  }
  class Merge {
    constructor() { this.p = []; this.n = []; this.c = []; this.mk = []; this.k = null; this.kOf = null; }
    as(k) { this.k = k; return this; }
    kFor(hex) { if (this.k != null) return this.k; const t = this.kOf || Merge.KOF; return t ? t[hex] || 0 : PROP_K[hex] || 0; }
    add(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      _m4.compose(_v.set(x || 0, y || 0, z || 0), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s.set(sx || 1, sy || 1, sz || 1));
      const nm = new THREE.Matrix3().getNormalMatrix(_m4);
      const P = g.attributes.position, N = g.attributes.normal;
      _c.set(color);
      const k = this.kFor(_c.getHex());
      const pv = new THREE.Vector3(), nv = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        pv.fromBufferAttribute(P, i).applyMatrix4(_m4); nv.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        this.p.push(pv.x, pv.y, pv.z); this.n.push(nv.x, nv.y, nv.z); this.c.push(_c.r, _c.g, _c.b); this.mk.push(k);
      }
      return this;
    }
    // a box; while BEVEL is on (street decor on high quality) its edges are rounded off, so it catches the light like a real thing
    box(w, h, d, color, x, y, z, rx, ry, rz) { if (BEVEL && Math.min(w, h, d) >= 0.1) return this.add(bevelBox(w, h, d), color, x, y, z, rx, ry, rz); return this.add(UNIT_BOX, color, x, y, z, rx, ry, rz, w, h, d); }
    addRaw(geo) { // a non-indexed geometry with its own vertex colours, as is
      const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
      const t = this.kOf || Merge.KOF, k = this.k != null ? this.k : (t && t.raw) || 0;
      for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(C.getX(i), C.getY(i), C.getZ(i)); this.mk.push(k); }
      return this;
    }
    addMerge(o, x, y, z, sx, sy, sz) { // another Merge, scaled (sx, sy, sz) then moved by (x, y, z)
      for (let i = 0; i < o.p.length; i += 3) {
        this.p.push(o.p[i] * sx + x, o.p[i + 1] * sy + y, o.p[i + 2] * sz + z);
        const nx = o.n[i] / sx, ny = o.n[i + 1] / sy, nz = o.n[i + 2] / sz, l = Math.hypot(nx, ny, nz) || 1;
        this.n.push(nx / l, ny / l, nz / l); this.c.push(o.c[i], o.c[i + 1], o.c[i + 2]); this.mk.push(o.mk[i / 3] || 0);
      }
      return this;
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if (GFX && this.mk.some(v => v)) g.setAttribute('mk', new THREE.Float32BufferAttribute(this.mk, 1));
      g.computeBoundingSphere();
      return g;
    }
    mesh(mat) { const m = new THREE.Mesh(this.build(), mat || MAT.vc); m.castShadow = !LOW; return m; }
  }
  const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed();
  const SPHERE = new THREE.IcosahedronGeometry(0.5, 1).toNonIndexed();
  const CONE = new THREE.ConeGeometry(0.5, 1, 10).toNonIndexed();
  const CYL8 = new THREE.CylinderGeometry(0.5, 0.5, 1, 8).toNonIndexed(), CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).toNonIndexed(); // poles and parked cars' wheels: there are thousands

  // ---------------------------------------------------------------- street furniture: shared shapes, drawn as instances per sub-tile
  // Everything faces -z (a lamp's arm, a bench's seat, a parked car's nose). SHARED geometries are never disposed with a sub-tile.
  //
  // Trees (2026-12-16, the user: "update the models to be more realistic"): grown by cft-trees.js, real branches carrying
  // leaf cards cut from leaf photos (leaf-cards.jpg). Four kinds, picked per spot by treeKind(): 0 broadleaf (maple),
  // 1 linden, 2 spruce, 3 birch; {trunk, crown} each, at three levels:
  //   TREE_HI  every twig, for the trees within PERF.treeR metres of you: one pool for the whole city (updateNearTrees)
  //   TREE     the streets near you, instanced per sub-tile (inside treeR the shader folds them away: leafify's near)
  //   TREE_LO  sub-tiles beyond LOD_R. Low quality draws only this level, a little fuller, as TREE.
  // MAT.crown tints the leaves per instance; MAT.trunk keeps the bark's own vertex colours. Bushes (BUSH: round, flowering,
  // a topiary duck) fill gaps on residential streets and in parks. leafShell = the lumpy clipped-hedge look (the duck).
  const lumpy = (x, y, z) => Math.sin(x * 2.3 + y * 1.1) * Math.sin(y * 2.9 + z * 1.7) * Math.sin(z * 2.1 + x * 2.7) + 0.45 * Math.sin(x * 5.3 - z * 4.1 + y * 3.7);
  const LEAF = [new THREE.IcosahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 1)];  // already non-indexed
  // geo's vertices put at (x, y, z) scaled (sx, sy, sz), pushed in and out by lumpy noise (amt). crown = [cx, cy, cz, R, y0, y1]:
  // the crown's centre and radius (normals point away from it) and the heights where the shading goes from dark to light.
  function leafShell(m, geo, col, x, y, z, sx, sy, sz, amt, crown, seed) {
    const P = geo.attributes.position, cx = crown[0], cy = crown[1], cz = crown[2], R = crown[3], y0 = crown[4], y1 = crown[5];
    _c.set(col); const cr = _c.r, cg = _c.g, cb = _c.b;
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
      const n = 1 + amt * lumpy(px * 1.9 + seed, py * 1.9 - seed * 0.7, pz * 1.9 + seed * 1.3);
      const wx = x + px * sx * n, wy = y + py * sy * n, wz = z + pz * sz * n;
      const nx = (wx - cx) / R + px * 0.6, ny = (wy - cy) / R * 1.3 + py * 0.6 + 0.2, nz = (wz - cz) / R + pz * 0.6, l = Math.hypot(nx, ny, nz) || 1;
      const h = Math.min(1, Math.max(0, (wy - y0) / (y1 - y0))), out = Math.min(1, Math.hypot(wx - cx, (wy - cy) * 1.2, wz - cz) / R);
      const s = Math.min(1.08, 0.42 + 0.36 * h + 0.3 * out);
      m.p.push(wx, wy, wz); m.n.push(nx / l, ny / l, nz / l); m.c.push(Math.min(1, cr * s), Math.min(1, cg * s), Math.min(1, cb * s));
    }
  }
  // A tapered piece (TAPER) or a square stick (STICK) from a to b, r wide at a: tree limbs, car pillars, antlers...
  const TAPER = new THREE.CylinderGeometry(0.62, 1, 1, 7, 1).translate(0, 0.5, 0).toNonIndexed();
  const STICK = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const _up = new THREE.Vector3(0, 1, 0), _bd = new THREE.Vector3(), _bq = new THREE.Quaternion(), _be = new THREE.Euler();
  function seg(m, geo, col, ax, ay, az, bx, by, bz, r, r2) {
    _bd.set(bx - ax, by - ay, bz - az); const len = _bd.length(); if (len < 1e-4) return;
    _bd.multiplyScalar(1 / len); _bq.setFromUnitVectors(_up, _bd); _be.setFromQuaternion(_bq);
    m.add(geo, col, ax, ay, az, _be.x, _be.y, _be.z, r, len, r2 || r);
  }
  const GROWN = window.CFTTrees.build(THREE, { low: LOW }), TREE_HI = GROWN.TREE, TREE = LOW ? GROWN.LO : GROWN.MID;
  // Level of detail (high quality): beyond LOD_R metres from you a sub-tile swaps its trees and parked cars for light stand-ins
  // (TREE_LO, PROP.carLo / vanLo) and hides its bushes (updateLod). The full models only where you can see them.
  const TREE_LO = LOW ? null : GROWN.LO;
  // Room to walk under the leaves (2026-12-29, the user: "some of the trees are too close to the ground with their canopy"): a crown that
  // starts lower than CLEAR metres goes up and the trunk grows with it. The same tree (kind, set) moves by the same amount in every level.
  const CLEAR = [3.3, 3.2, 1.7, 3.2, 3.0], crownLow = new Map();   // maple, linden, spruce, birch, crab apple
  function liftTree(k, set, trunk, crown) {
    const id = set + k, C = crown.attributes.position; let low = crownLow.get(id);
    if (low == null) { const y = []; for (let i = 0; i < C.count; i++) y.push(C.getY(i)); y.sort((a, b) => a - b); crownLow.set(id, low = Math.max(0.4, y[Math.floor(y.length * 0.03)])); }
    const up = CLEAR[k] - low; if (!(up > 0)) return;
    for (const g of [trunk, crown]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, y < low ? y * CLEAR[k] / low : y + up); } p.needsUpdate = true; g.computeBoundingSphere(); }
  }
  for (const L of new Set([TREE_HI, TREE, TREE_LO])) if (L) L.forEach((t, k) => liftTree(k, 'grown', t.trunk, t.crown));
  // The leaf cards' texture and the few shader lines every tree material shares: the cut-out (kept full in small mip levels, or
  // far crowns would thin out), brightness x tint, brown twigs, light on both sides of a card, a little wind; near = fold away
  // the instances the pool draws in detail (TREEU.uNear: x, z, radius). Nothing shows until the photo has loaded.
  const TREEU = { uNear: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: 0 }, cftGale: { value: new THREE.Vector4(0.8, 0.6, 0, 0.6) } };   // cftGale: the way the wind blows (x, z), its clock, its strength
  // gusts (2026-12-29): waves of wind that cross the city, so one tree bends after the other and the grass ripples along with them
  const GUST = `uniform vec4 cftGale;
float cftGust(vec2 p) { float a = dot(p, cftGale.xy), b = dot(p, vec2(-cftGale.y, cftGale.x)); float f = 0.5 + 0.5 * sin(a * 0.075 - cftGale.z * 0.95 + 1.3 * sin(b * 0.045 + cftGale.z * 0.11)); return f * f * f * cftGale.w; }
`;
  // a push in the world's directions, in an instance's own (turned and scaled) space
  const INST = 'vec3 cftIn(vec3 w, mat4 m) { return w * mat3(m) / max(dot(m[0].xyz, m[0].xyz), 1e-6); }\n';
  const leafTex = new THREE.TextureLoader().load((window.CFT_ASSET_BASE || '_/theme/') + 'leaf-cards.jpg?v=2', t => { leafMats.forEach(m => { m.visible = true; }); if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true; });
  leafTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const leafMats = [];
  function leafify(mat, o) {
    if (!mat) return mat;
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey();
    if (o.cards) { mat.alphaMap = leafTex; mat.alphaTest = 0.42; mat.side = THREE.DoubleSide; mat.visible = !!leafTex.image; leafMats.push(mat); }
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, TREEU);
      sh.vertexShader = 'uniform vec4 uNear; uniform float uWind;\n' + GUST + INST + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	#ifdef USE_INSTANCING
	{ vec2 tw = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
	${o.sway ? `float bend = max(0.0, position.y - 1.0) * 0.012;
	transformed.xz += bend * vec2(sin(uWind * 0.9 + tw.x * 0.31), cos(uWind * 0.7 + tw.y * 0.27));
	float gu = cftGust(tw); transformed += cftIn(vec3(cftGale.x, 0.0, cftGale.y) * bend * length(instanceMatrix[0].xyz) * gu * (2.6 + 0.7 * sin(uWind * 3.1 + tw.x)), instanceMatrix);
	${o.cards ? 'transformed += normal * (0.013 + 0.03 * gu) * sin(uWind * (2.6 + 0.0) + position.x * 5.0 + position.z * 4.0 + tw.x);' : ''}` : ''}
	${o.near ? 'if (distance(tw, uNear.xy) < uNear.z) transformed = vec3(0.0);' : ''} }
	#endif`);
      if (o.cards) sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', `{
	vec2 lpx = vUv * vec2(1536.0, 1024.0); float lm = max(0.0, 0.5 * log2(max(dot(dFdx(lpx), dFdx(lpx)), dot(dFdy(lpx), dFdy(lpx)))));
	vec3 lc = texture2D(alphaMap, vUv).rgb;
	diffuseColor.a *= min(1.0, lc.g * (1.0 + lm * 0.22));
	diffuseColor.rgb = mix(diffuseColor.rgb * (0.12 + lc.r * 1.76), vec3(0.34, 0.26, 0.2), lc.b * 0.85); }`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;');
    };
    const key = key0 + '|leaf' + (o.cards ? 'c' : '') + (o.near ? 'n' : '') + (o.sway ? 's' : '');
    mat.customProgramCacheKey = () => key;
    return o.cards && GFX && GFX.softCut ? GFX.softCut(mat, 0.42) : mat;
  }
  leafify(MAT.crown, { cards: true, near: !LOW, sway: !LOW }); leafify(MAT.crownN, { cards: true, sway: true }); leafify(MAT.bush, { cards: true });
  if (!LOW) { leafify(MAT.trunk, { near: true, sway: true }); leafify(MAT.trunkN, { sway: true }); }
  const crownLoose = col => seeThrough(leafify(new THREE.MeshLambertMaterial({ color: col, vertexColors: true }), { cards: true }), 1.1);   // one tree on its own (fallen, staged)
  // Which tree grows here: wood = mostly spruce, park = a mix, street = broadleaf and linden with the odd birch. Low: maples and spruces.
  function treeKind(x, z, where) {
    const q = hash(Math.round(x * 3.1) * 7919 + Math.round(z * 2.7) * 104729);
    if (LOW) return where !== 'street' && q < 0.35 ? 2 : 0;
    if (where === 'wood') return q < 0.42 ? 2 : q < 0.72 ? 0 : q < 0.87 ? 3 : q < 0.96 ? 1 : 4;
    if (where === 'park') return q < 0.3 ? 0 : q < 0.5 ? 1 : q < 0.66 ? 3 : q < 0.82 ? 2 : 4;
    return q < 0.42 ? 0 : q < 0.7 ? 1 : q < 0.82 ? 3 : q < 0.86 ? 2 : 4;   // 4 = a crab apple in blossom
  }
  // Bushes: 0 round, 1 flowering (FLOWERS = its blossoms, untinted), 2 a topiary duck (parks only). High quality only.
  const BUSH = LOW ? null : (() => {
    const W1 = 0xffffff;
    const duck = new Merge(), dc = [0, 0.8, 0, 1.0, 0.1, 1.5];
    leafShell(duck, LEAF[1], W1, 0, 0.6, 0.05, 0.55, 0.45, 0.8, 0.07, dc, 4);
    leafShell(duck, LEAF[1], W1, 0, 1.18, -0.45, 0.32, 0.32, 0.32, 0.06, dc, 5);
    leafShell(duck, LEAF[0], W1, 0, 1.12, -0.8, 0.14, 0.07, 0.2, 0.0, dc, 6);
    leafShell(duck, LEAF[0], W1, 0, 0.92, 0.78, 0.2, 0.26, 0.16, 0.05, dc, 7);
    duck.add(CYL8, 0x8a5a3c, 0, 0.08, 0, 0, 0, 0, 1.2, 0.16, 1.4);   // a trimmed bed
    return [GROWN.BUSH[0], GROWN.BUSH[1], duck.build()];
  })();
  const FLOWERS = LOW ? null : (() => {
    const m = new Merge(), cols = [0xffffff, 0xff8fb8, 0xffd23f, 0xb48cff, 0xff6b6b];
    for (let k = 0; k < 16; k++) {
      const a = hash(300 + k) * 6.28, e = 0.15 + hash(320 + k) * 1.1, cx = k % 3 === 1 ? 0.45 : k % 3 === 2 ? -0.42 : 0, cz = k % 3 === 1 ? 0.2 : k % 3 === 2 ? -0.25 : 0, rr = k % 3 ? 0.62 : 0.84;
      m.add(LEAF[0], cols[k % cols.length], cx + Math.cos(a) * Math.cos(e) * rr, 0.55 + Math.sin(e) * 0.6, cz + Math.sin(a) * Math.cos(e) * rr, 0, 0, 0, 0.07, 0.07, 0.07);
    }
    return m.build();
  })();
  const SHARED = new Set();
  for (const t of TREE.concat(TREE_LO || [], TREE_HI || [])) { SHARED.add(t.trunk); SHARED.add(t.crown); }
  if (BUSH) { BUSH.forEach(g => SHARED.add(g)); SHARED.add(FLOWERS); }
  const shared = g => { SHARED.add(g); return g; };
  const propGeo = fn => { const m = new Merge(); fn(m); return shared(m.build()); };
  // Cars, vans, taxis, buses: every car body is drawn at CAR_K (20% smaller since 2026-12-02, play-test). Parked-car
  // geometry is scaled once here; W.vehicle scales its group; drive radii in D.VEHICLES and traffic spacing follow it.
  const CAR_K = 0.8;
  const carGeo = fn => propGeo(fn).scale(CAR_K, CAR_K, CAR_K);

  // ---- the decor layer (2026-11-18, "more colours, objects everywhere, fill the empty spaces"): colourful junk, plastic
  // wildlife and silly monuments on pavements, in parks and plazas, floating on the water, flags strung across side
  // streets. DECOR[kind] = {a, b, glow}: a = the part tinted per instance (drawn white, MAT.tint), b = the part with its own
  // colours (MAT.decor), glow = unlit colours (MAT.dglow: crystals, a vending machine's front). Placed by layDecor, drawn
  // by decorInst in buildSub. Kinds in DECOR_HP can be smashed like street furniture (W.hitProp); small ones only show
  // within LOD_R (DECOR_HI). Everything faces -z and stands on y = 0.
  const TORUS = new THREE.TorusGeometry(1, 0.42, 8, 18).toNonIndexed();
  const TRI = new THREE.CylinderGeometry(0.5, 0.5, 1, 3).toNonIndexed();
  BEVEL = !!GFX;
  const DECOR = (() => {
    const W1 = 0xffffff, out = {}, mk = fn => { const m = new Merge(); fn(m); return m.p.length ? shared(m.build()) : null; };
    const def = (k, a, b, glow) => { out[k] = { a: a ? mk(a) : null, b: b ? mk(b) : null, glow: glow ? mk(glow) : null }; };
    const RAIN = [0xff5c8a, 0xffc21f, 0x35e06a, 0x38bdf8, 0x9b5cf6, 0xff8a3d];
    const eye = (m, x, y, z, r) => { m.add(SPHERE, 0xffffff, x, y, z, 0, 0, 0, r, r, r); m.add(SPHERE, 0x111111, x, y, z - r * 0.36, 0, 0, 0, r * 0.5, r * 0.5, r * 0.4); };  // (the monsters' one is declared later)
    def('planter', m => { m.add(CYL, W1, 0, 0.36, 0, 0, 0, 0, 1.15, 0.72, 1.15); m.add(CYL, W1, 0, 0.74, 0, 0, 0, 0, 1.25, 0.1, 1.25); },
      m => { m.add(CYL, 0x5b4030, 0, 0.78, 0, 0, 0, 0, 1.08, 0.04, 1.08);
        for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3, r = k % 2 ? 0.34 : 0.18, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.05 + hash(700 + k) * 0.35;
          m.box(0.03, h - 0.8, 0.03, 0x3f8f3a, x, (h + 0.8) / 2, z); m.add(SPHERE, 0x4f9a3a, x * 1.2, 0.9, z * 1.2, 0, 0, 0, 0.26, 0.16, 0.26); m.add(SPHERE, RAIN[k % 6], x, h, z, 0, 0, 0, 0.2, 0.14, 0.2); m.add(SPHERE, 0xfff3b0, x, h + 0.05, z, 0, 0, 0, 0.07, 0.06, 0.07); } });
    def('cafe', m => { m.add(CONE, W1, 0, 2.35, 0, 0, 0, 0, 2.7, 0.55, 2.7); },
      m => { m.add(CYL8, 0xf4f1ea, 0, 1.2, 0, 0, 0, 0, 0.05, 2.4, 0.05); m.add(CYL, 0xf4f1ea, 0, 0.75, 0, 0, 0, 0, 0.8, 0.05, 0.8); m.add(CYL8, 0x33373f, 0, 0.37, 0, 0, 0, 0, 0.06, 0.74, 0.06);
        for (const s of [-1, 1]) { m.box(0.42, 0.05, 0.42, 0x33373f, s * 0.62, 0.46, 0.1); m.box(0.42, 0.45, 0.05, 0x33373f, s * 0.62, 0.7, 0.3); for (const lx of [-0.18, 0.18]) m.box(0.03, 0.46, 0.03, 0x33373f, s * 0.62 + lx, 0.23, 0.1); }
        m.add(CYL8, 0xffffff, 0.1, 0.84, 0, 0, 0, 0, 0.12, 0.14, 0.12); m.add(SPHERE, 0xff5c8a, -0.15, 0.82, 0.1, 0, 0, 0, 0.14, 0.12, 0.14); });
    def('cones', null, m => { for (const [x, z, s] of [[0, 0, 1], [0.55, 0.3, 0.85], [-0.45, 0.35, 0.9], [0.1, 0.7, 0.75]]) { m.box(0.5 * s, 0.06, 0.5 * s, 0xff7a1a, x, 0.03, z); m.add(CONE, 0xff7a1a, x, 0.4 * s, z, 0, 0, 0, 0.42 * s, 0.75 * s, 0.42 * s); m.add(CYL, 0xffffff, x, 0.38 * s, z, 0, 0, 0, 0.28 * s, 0.1 * s, 0.28 * s); } });
    def('gnome', m => { m.add(CONE, W1, 0, 1.12, 0, -0.15, 0, 0, 0.42, 0.62, 0.42); },
      m => { m.box(0.16, 0.12, 0.26, 0x3b2a1e, -0.1, 0.06, -0.04); m.box(0.16, 0.12, 0.26, 0x3b2a1e, 0.1, 0.06, -0.04); m.add(CYL, 0x2b6cb0, 0, 0.3, 0, 0, 0, 0, 0.36, 0.36, 0.32);
        m.add(SPHERE, 0x35a05a, 0, 0.55, 0, 0, 0, 0, 0.46, 0.4, 0.4); m.add(SPHERE, 0xf1c9a5, 0, 0.8, -0.02, 0, 0, 0, 0.34, 0.3, 0.32); m.add(CONE, 0xffffff, 0, 0.62, -0.15, Math.PI, 0, 0, 0.32, 0.36, 0.2);
        m.add(SPHERE, 0xf2a7b8, 0, 0.8, -0.18, 0, 0, 0, 0.1, 0.09, 0.1); eye(m, -0.07, 0.88, -0.14, 0.05); eye(m, 0.07, 0.88, -0.14, 0.05); m.box(0.07, 0.24, 0.07, 0x9a6a3c, 0.22, 0.45, -0.1, 0.3); });
    def('flamingo', null, m => { const P = 0xff7ab8, Pd = 0xf25a9a; m.add(SPHERE, P, 0, 0.95, 0.05, 0, 0, 0, 0.42, 0.34, 0.62); m.add(SPHERE, Pd, 0, 1.0, 0.32, -0.4, 0, 0, 0.3, 0.2, 0.34);
      seg(m, TAPER, P, 0, 1.05, -0.2, 0, 1.45, -0.32, 0.06); seg(m, TAPER, P, 0, 1.45, -0.32, 0, 1.62, -0.18, 0.05); m.add(SPHERE, P, 0, 1.66, -0.2, 0, 0, 0, 0.16, 0.14, 0.18);
      m.box(0.06, 0.06, 0.16, 0x222222, 0, 1.6, -0.34, 0.5); eye(m, -0.06, 1.7, -0.27, 0.035); eye(m, 0.06, 1.7, -0.27, 0.035);
      m.box(0.025, 0.8, 0.025, 0x9a9a9a, -0.04, 0.4, 0); m.box(0.025, 0.55, 0.025, 0x9a9a9a, 0.05, 0.28, 0.02); });
    def('vend', m => { m.box(1.0, 2.0, 0.8, W1, 0, 1.0, 0); m.box(1.04, 0.14, 0.84, W1, 0, 2.04, 0); },
      m => { m.box(0.2, 0.08, 0.06, 0x222428, 0.3, 0.3, -0.41); m.box(0.6, 0.18, 0.05, 0x222428, -0.1, 0.24, -0.41); m.box(0.14, 0.3, 0.05, 0xc0c4ca, 0.36, 1.1, -0.41); },
      m => { m.box(0.64, 1.1, 0.02, 0xbfe8ff, -0.1, 1.3, -0.415); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) m.box(0.1, 0.18, 0.02, RAIN[(r * 4 + c) % 6], -0.34 + c * 0.16, 0.92 + r * 0.26, -0.43); });
    def('balloons', null, m => { m.box(0.3, 0.2, 0.3, 0x5b5f66, 0, 0.1, 0); for (let k = 0; k < 7; k++) { const a = k * 0.9, r = k ? 0.42 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 2.7 + (k % 3) * 0.32;
      seg(m, STICK, 0xf4f1ea, 0, 0.2, 0, x, y - 0.35, z, 0.012); m.add(SPHERE, RAIN[k % 6], x, y, z, 0, 0, 0, 0.62, 0.74, 0.62); m.add(CONE, RAIN[k % 6], x, y - 0.4, z, Math.PI, 0, 0, 0.1, 0.1, 0.1); } });
    def('couch', m => { m.box(2.0, 0.42, 0.9, W1, 0, 0.4, 0); m.box(2.0, 0.75, 0.25, W1, 0, 0.85, 0.34); m.box(0.25, 0.6, 0.9, W1, -1.0, 0.6, 0); m.box(0.25, 0.6, 0.9, W1, 1.0, 0.6, 0); },
      m => { for (const x of [-0.5, 0.5]) m.box(0.85, 0.12, 0.7, 0xf4f1ea, x, 0.66, -0.06); m.box(0.5, 0.05, 0.36, 0xc9a26a, 0.6, 1.2, 0.3, -0.3, 0, 0.1); m.box(0.04, 0.4, 0.04, 0x9a6a3c, 0.6, 1.0, 0.35);
        for (const [x, z] of [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]]) m.box(0.08, 0.2, 0.08, 0x3b2a1e, x, 0.1, z); });
    def('potty', m => { m.box(1.15, 2.2, 1.15, W1, 0, 1.1, 0); },
      m => { m.add(SPHERE, 0xf4f1ea, 0, 2.2, 0, 0, 0, 0, 1.25, 0.3, 1.25); m.box(0.82, 1.9, 0.04, 0xffffff, 0, 1.0, -0.6); m.box(0.12, 0.04, 0.06, 0x33373f, 0.28, 1.05, -0.64);
        m.add(CYL, 0x33373f, 0, 1.75, -0.63, Math.PI / 2, 0, 0, 0.18, 0.02, 0.18); m.add(SPHERE, 0xffd23f, 0.03, 1.75, -0.64, 0, 0, 0, 0.12, 0.12, 0.02); m.box(0.2, 0.06, 0.03, 0xe8453c, -0.22, 1.3, -0.63); });
    def('cart', null, m => { m.box(0.7, 0.5, 1.0, 0xb9c0c8, 0, 0.75, 0); m.box(0.62, 0.32, 0.88, 0xff5c8a, 0, 0.82, 0); m.box(0.7, 0.05, 0.05, 0xe8453c, 0, 1.05, 0.6);
      for (const [x, z] of [[-0.3, -0.4], [0.3, -0.4], [-0.3, 0.4], [0.3, 0.4]]) m.add(CYL8, 0x222428, x, 0.12, z, 0, 0, Math.PI / 2, 0.24, 0.08, 0.24); m.box(0.04, 0.4, 0.04, 0xb9c0c8, -0.3, 0.35, 0); m.box(0.04, 0.4, 0.04, 0xb9c0c8, 0.3, 0.35, 0);
      m.add(SPHERE, 0xffc21f, 0.1, 1.15, 0, 0, 0, 0, 0.3, 0.3, 0.3); m.box(0.3, 0.2, 0.2, 0x35e06a, -0.15, 1.08, 0.2); });
    def('mushroom', m => { m.add(SPHERE, W1, 0, 1.55, 0, 0, 0, 0, 2.2, 1.1, 2.2); },
      m => { m.add(CYL, 0xf4ecd8, 0, 0.7, 0, 0, 0, 0, 0.6, 1.4, 0.6); m.add(CYL, 0xe9dfc6, 0, 1.3, 0, 0, 0, 0, 1.5, 0.12, 1.5); eye(m, -0.13, 0.95, -0.27, 0.09); eye(m, 0.13, 0.95, -0.27, 0.09);
        for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.2, e = 0.35 + (k % 3) * 0.33; m.add(SPHERE, 0xffffff, Math.cos(a) * Math.cos(e) * 1.08, 1.55 + Math.sin(e) * 0.56, Math.sin(a) * Math.cos(e) * 1.08, 0, 0, 0, 0.32, 0.18, 0.32); } });
    def('duckbig', null, m => { const Y = 0xffd23f; m.add(SPHERE, Y, 0, 1.2, 0.3, 0, 0, 0, 3.0, 2.2, 3.9); m.add(SPHERE, Y, 0, 1.6, 1.9, -0.6, 0, 0, 1.2, 0.8, 0.9);
      m.add(SPHERE, Y, 0, 2.95, -1.0, 0, 0, 0, 1.8, 1.8, 1.8); m.add(SPHERE, 0xff8a1a, 0, 2.75, -1.95, 0, 0, 0, 0.9, 0.36, 0.9); eye(m, -0.45, 3.25, -1.7, 0.26); eye(m, 0.45, 3.25, -1.7, 0.26);
      m.add(SPHERE, 0xff8fb8, -0.7, 2.75, -1.6, 0, 0, 0, 0.3, 0.2, 0.1); m.add(SPHERE, 0xff8fb8, 0.7, 2.75, -1.6, 0, 0, 0, 0.3, 0.2, 0.1); });
    // two more on plinths (2026-12-28, "put statues everywhere there is space"): the mayor, waving, and a very proud cat
    def('statue2', null, m => { const S = 0x9d968a, B = 0x8a6a42, H = 0x9c7a4e; m.box(1.3, 1.0, 1.3, S, 0, 0.5, 0); m.box(1.5, 0.16, 1.5, 0x8c8579, 0, 1.06, 0); m.box(0.9, 0.24, 0.04, 0xd4af37, 0, 0.6, -0.66);
      for (const x of [-0.17, 0.17]) { m.add(CYL8, B, x, 1.62, 0, 0, 0, 0, 0.26, 1.0, 0.28); m.box(0.24, 0.12, 0.44, B, x, 1.2, -0.08); }
      m.add(CYL, B, 0, 2.5, 0, 0, 0, 0, 0.78, 0.95, 0.52); m.add(SPHERE, B, 0, 2.95, 0, 0, 0, 0, 0.86, 0.4, 0.52); m.add(SPHERE, H, 0, 3.32, -0.02, 0, 0, 0, 0.44, 0.52, 0.46); m.add(SPHERE, H, 0, 3.3, -0.24, 0, 0, 0, 0.12, 0.12, 0.16);
      m.add(CYL, B, 0, 3.56, 0, 0, 0, 0, 0.72, 0.05, 0.72); m.add(CYL, B, 0, 3.75, 0, 0, 0, 0, 0.46, 0.38, 0.46);
      m.add(CYL8, B, 0.62, 3.3, 0, 0, 0, -0.45, 0.18, 0.95, 0.18); m.add(SPHERE, H, 0.84, 3.8, 0, 0, 0, 0, 0.24, 0.28, 0.16); m.add(CYL8, B, -0.48, 2.45, -0.05, 0, 0, -0.12, 0.18, 0.95, 0.18); m.add(SPHERE, H, -0.54, 1.95, -0.05, 0, 0, 0, 0.2, 0.22, 0.18); });
    def('statue3', null, m => { const S = 0xc9c1b2, G = 0xdedad0; m.add(CYL, S, 0, 0.45, 0, 0, 0, 0, 1.5, 0.9, 1.5); m.add(CYL, 0xb4ab9b, 0, 0.95, 0, 0, 0, 0, 1.7, 0.14, 1.7);
      m.add(SPHERE, G, 0, 1.5, 0.12, 0, 0, 0, 1.0, 1.1, 1.05); m.add(SPHERE, G, 0, 2.05, -0.08, 0.15, 0, 0, 0.72, 1.1, 0.68); m.add(SPHERE, G, 0, 2.78, -0.2, 0, 0, 0, 0.74, 0.62, 0.66); m.add(SPHERE, G, 0, 2.68, -0.5, 0, 0, 0, 0.3, 0.2, 0.2); m.add(SPHERE, 0xd4af37, 0, 2.74, -0.6, 0, 0, 0, 0.09, 0.07, 0.07);
      for (const x of [-1, 1]) { m.add(CONE, G, x * 0.23, 3.14, -0.16, 0, 0, -x * 0.18, 0.28, 0.36, 0.2); m.add(CYL8, G, x * 0.17, 1.45, -0.42, 0, 0, 0, 0.18, 0.9, 0.18); m.box(0.2, 0.12, 0.32, G, x * 0.17, 1.07, -0.5); }
      m.add(TORUS, G, 0.42, 1.25, 0.3, Math.PI / 2, 0, 0, 0.7, 0.7, 0.9); m.add(CYL, 0xd4af37, 0, 2.46, -0.16, 0.15, 0, 0, 0.52, 0.07, 0.5); });
    def('statue', null, m => { const S = 0xb9b2a4, B = 0x6fae94; m.box(1.6, 1.2, 1.6, S, 0, 0.6, 0); m.box(1.8, 0.18, 1.8, 0xa49c8e, 0, 1.25, 0); m.box(1.3, 0.12, 0.04, 0xd4af37, 0, 0.75, -0.81);
      m.add(SPHERE, B, 0, 2.2, 0.1, 0, 0, 0, 1.2, 1.05, 1.6); m.add(SPHERE, B, 0, 3.0, -0.55, 0, 0, 0, 0.75, 0.75, 0.75); m.box(0.2, 0.14, 0.4, 0x5e9a82, 0, 2.95, -0.98); m.box(0.08, 0.6, 0.08, B, -0.2, 1.55, 0); m.box(0.08, 0.6, 0.08, B, 0.2, 1.55, 0);
      m.box(0.9, 0.12, 0.9, B, 0, 2.15, 0.85, 0.4); m.add(SPHERE, 0xd4af37, 0, 3.55, -0.5, 0, 0, 0, 0.18, 0.18, 0.18); m.box(0.18, 0.36, 0.14, 0xd4af37, 0, 3.32, -0.5); m.box(0.5, 0.06, 0.06, 0xd4af37, 0, 3.4, -0.5, 0, 0, 0.5); });
    def('donut', m => { m.add(TORUS, W1, 0, 2.0, 0, 0, 0, 0, 1.15, 1.15, 0.85); },
      m => { m.add(TORUS, 0xd9a05b, 0, 2.0, 0.1, 0, 0, 0, 1.1, 1.1, 0.8); m.box(0.5, 0.8, 0.5, 0x8a8f99, 0, 0.4, 0.05); m.box(1.2, 0.1, 1.0, 0x6b7079, 0, 0.05, 0.05);
        for (let k = 0; k < 16; k++) { const a = k * 0.39, r = 1.12 + (k % 2) * 0.18; m.box(0.2, 0.06, 0.06, RAIN[k % 6], Math.cos(a) * r, 2.0 + Math.sin(a) * r, -0.42, 0, 0, a * 2); } });
    def('crystal', null, null, m => { const C = [0xff7ad9, 0x7ae8ff, 0xb48cff, 0x9effa8]; for (let k = 0; k < 6; k++) { const a = k * 1.05, r = k ? 0.42 : 0, h = k ? 1.1 + hash(800 + k) * 0.8 : 2.2;
      m.add(CYL6, C[k % 4], Math.cos(a) * r, h * 0.35, Math.sin(a) * r, Math.cos(a) * 0.3 * (k ? 1 : 0), 0, Math.sin(a) * 0.3 * (k ? 1 : 0), 0.34, h * 0.7, 0.34); m.add(CONE, C[k % 4], Math.cos(a) * r * 1.2, h * 0.7 + h * 0.15, Math.sin(a) * r * 1.2, 0, 0, 0, 0.34, h * 0.3, 0.34); } });
    def('sunflower', null, m => { for (const [x, z, h] of [[0, 0, 2.4], [0.6, 0.3, 2.0], [-0.5, 0.25, 1.75]]) { m.box(0.07, h, 0.07, 0x3f8f3a, x, h / 2, z); m.add(SPHERE, 0x4f9a3a, x + 0.18, h * 0.45, z, 0, 0, 0.6, 0.34, 0.08, 0.2);
      for (let k = 0; k < 10; k++) { const a = k * 0.628; m.add(SPHERE, 0xffc21f, x + Math.cos(a) * 0.3, h + Math.sin(a) * 0.3, z - 0.06, 0, 0, a, 0.26, 0.1, 0.06); } m.add(CYL, 0x5b3a1e, x, h, z - 0.08, Math.PI / 2, 0, 0, 0.36, 0.08, 0.36); } });
    def('picnic', null, m => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m.box(0.5, 0.03, 0.5, (i + j) % 2 ? 0xe8453c : 0xffffff, -0.75 + i * 0.5, 0.02, -0.75 + j * 0.5);
      m.box(0.5, 0.32, 0.36, 0xc9a26a, 0.3, 0.2, 0.3); m.box(0.5, 0.04, 0.04, 0x9a6a3c, 0.3, 0.42, 0.3); m.add(SPHERE, 0x35a05a, -0.4, 0.14, -0.3, 0, 0, 0, 0.42, 0.28, 0.32); m.add(SPHERE, 0xff5c8a, -0.4, 0.2, -0.3, 0, 0, 0, 0.3, 0.12, 0.2); });
    // chalk drawings on the pavement: hopscotch, a giant smiley, and "67"
    def('chalk0', null, m => { const C = [0xffffff, 0xff8fb8, 0x8fd3ff]; const sq = (x, z, c) => { m.box(0.7, 0.012, 0.05, c, x, 0.006, z - 0.33); m.box(0.7, 0.012, 0.05, c, x, 0.006, z + 0.33); m.box(0.05, 0.012, 0.7, c, x - 0.33, 0.006, z); m.box(0.05, 0.012, 0.7, c, x + 0.33, 0.006, z); };
      sq(0, 1.4, C[0]); sq(0, 0.7, C[1]); sq(-0.35, 0, C[2]); sq(0.35, 0, C[2]); sq(0, -0.7, C[0]); sq(-0.35, -1.4, C[1]); sq(0.35, -1.4, C[1]); sq(0, -2.1, C[0]); });
    def('chalk1', null, m => { for (let k = 0; k < 24; k++) { const a = k * 0.2618; m.box(0.3, 0.012, 0.08, 0xffe066, Math.cos(a) * 1.0, 0.006, Math.sin(a) * 1.0, 0, -a + Math.PI / 2, 0); }
      m.add(CYL, 0x222222, -0.32, 0.006, -0.3, 0, 0, 0, 0.18, 0.012, 0.18); m.add(CYL, 0x222222, 0.32, 0.006, -0.3, 0, 0, 0, 0.18, 0.012, 0.18);
      for (let k = 0; k < 7; k++) { const a = Math.PI * (0.2 + k * 0.1); m.box(0.18, 0.012, 0.06, 0xff8fb8, Math.cos(a) * 0.55, 0.006, Math.sin(a) * 0.55, 0, -a + Math.PI / 2, 0); } });
    def('chalk2', null, m => { const c = 0x9effa8, d = (x, z, w, h) => m.box(w, 0.012, h, c, x, 0.006, z);
      d(-0.75, -0.55, 0.6, 0.1); d(-1.0, 0, 0.1, 1.1); d(-0.75, 0, 0.6, 0.1); d(-0.75, 0.55, 0.6, 0.1); d(-0.5, 0.28, 0.1, 0.55);   // 6
      d(0.65, -0.55, 0.65, 0.1); m.box(0.1, 0.012, 1.15, c, 0.72, 0.006, 0, 0, -0.35, 0); });                                        // 7
    { // one blade: broad at the foot, bent over at the tip, seen from both sides
      const blade = (h, w, bend) => { const P = [], N = [], at = t => [w * (1 - t * t * 0.96) / 2, h * (t - 0.12 * t * t * bend), -bend * h * 0.42 * t * t], tri = (a, b, c) => { for (const [x, y, z] of [a, b, c, a, c, b]) { P.push(x, y, z); N.push(0, 0.8, 0.6); } };
        for (let i = 0; i < 4; i++) { const [w0, y0, z0] = at(i / 4), [w1, y1, z1] = at((i + 1) / 4); tri([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1]); if (i < 3) tri([-w0, y0, z0], [w1, y1, z1], [-w1, y1, z1]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
      const G4 = [0x5f7a34, 0x748a3c, 0x4d6a30, 0x9a9150];
      def('reeds', null, m => { for (let k = 0; k < 20; k++) { const r = Math.sqrt(hash(4100 + k)) * 0.42, a = k * 2.4; m.add(blade(1.0 + hash(4200 + k) * 0.95, 0.034, 0.15 + hash(4300 + k) * 0.8), G4[Math.floor(hash(4400 + k) * 3.6)], Math.cos(a) * r, 0, Math.sin(a) * r, 0, a * 1.7, 0); }
        for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4, r = 0.24, h = 1.5 + hash(4500 + k) * 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r; m.add(CYL6, 0x8a9150, x, h / 2, z, 0, 0, 0, 0.014, h, 0.014); m.add(CYL6, 0x5a3820, x, h, z, 0, 0, 0, 0.05, 0.2, 0.05); m.add(CONE, 0x9a8050, x, h + 0.15, z, 0, 0, 0, 0.012, 0.12, 0.012); } });
      const pad = (() => { const P = [], N = [], n = 14, at = i => { const a = 0.16 + i / n * 5.96; return [Math.cos(a), 0.05, Math.sin(a)]; }; for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); for (const [x, y, z] of [[0, 0, 0], q, p]) { P.push(x, y, z); N.push(-x * 0.12, 1, -z * 0.12); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; })();
      def('lilies', null, m => { const C = [0x3a6230, 0x466f35, 0x2f552c, 0x6b6a34]; for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.24 * Math.sqrt(k) * 1.15, s = 0.15 + hash(4600 + k) * 0.13; m.add(pad, C[Math.floor(hash(4700 + k) * 3.4)], Math.cos(a) * r, 0.002 * k, Math.sin(a) * r, 0, hash(4800 + k) * 6.28, 0, s, s * 0.5, s); }
        for (let q = 0; q < 2; q++) for (let k = 0; k < 8; k++) { const a = k * 0.785 + q * 0.4, t = q ? 0.95 : 0.5, l = q ? 0.1 : 0.13; m.add(blade(l, 0.055, -0.5), q ? 0xffe3ee : 0xf4a8c6, 0.3, 0.035, 0.2, 0, 0, 0); const n = m.p.length, c = blade(l, 0.055, -0.5).attributes.position.count * 3; for (let i = n - c; i < n; i += 3) { const x = m.p[i] - 0.3, y = m.p[i + 1] - 0.035, z = m.p[i + 2] - 0.2, y2 = y * Math.sin(t) - z * Math.cos(t), z2 = -(y * Math.cos(t) + z * Math.sin(t)); m.p[i] = 0.3 + x * Math.cos(a) + z2 * Math.sin(a); m.p[i + 1] = 0.035 + Math.max(0, y2); m.p[i + 2] = 0.2 - x * Math.sin(a) + z2 * Math.cos(a); } }
        m.add(SPHERE, 0xffc83a, 0.3, 0.07, 0.2, 0, 0, 0, 0.05, 0.04, 0.05); }); }
    def('floatduck', null, m => { const Y = 0xffd23f; m.add(SPHERE, Y, 0, 0.45, 0.2, 0, 0, 0, 1.6, 1.0, 2.0); m.add(SPHERE, Y, 0, 1.25, -0.55, 0, 0, 0, 0.95, 0.95, 0.95); m.add(SPHERE, 0xff8a1a, 0, 1.15, -1.05, 0, 0, 0, 0.5, 0.2, 0.5); eye(m, -0.25, 1.4, -0.9, 0.14); eye(m, 0.25, 1.4, -0.9, 0.14); });
    def('floatring', m => { m.add(TORUS, W1, 0, 0.3, 0, Math.PI / 2, 0, 0, 1.0, 1.0, 0.8); }, m => { for (let k = 0; k < 6; k++) { const a = k * 1.047; m.add(SPHERE, 0xffffff, Math.cos(a) * 1.0, 0.55, Math.sin(a) * 1.0, 0, 0, 0, 0.42, 0.18, 0.42); } });
    def('flag', m => { m.as(6); m.add(TRI, W1, 0, -0.2, 0, Math.PI / 2, 0, 0, 0.5, 0.03, 0.62); }, m => { m.box(0.62, 0.025, 0.025, 0xf4f1ea, 0, 0, 0); });   // a pennant hanging point-down, and its bit of string
    return out;
  })();
  // the everyday street (2026-12-15, the user: "richer and denser"): modelled in Blender (tools/models_pave.py, d_* in
  // props.glb, put in by loadProps); these boxes only stand in until the file is there, and where it can't load
  if (GFX) {
    const part = (k, a, b) => { const m = f => { if (!f) return null; const g = new Merge(); f(g); return shared(g.build()); }; DECOR[k] = { a: m(a), b: m(b), glow: null }; };
    part('bags', null, m => { m.box(0.6, 0.5, 0.5, 0x1c1e22, 0, 0.25, 0); m.box(0.5, 0.4, 0.4, 0x24262b, 0.5, 0.2, -0.1); });
    part('bikes', null, m => { for (const x of [-0.43, 0.13]) m.box(0.05, 0.7, 1.5, 0x9aa0a6, x, 0.4, 0); });
    part('news', null, m => { for (const [x, c] of [[-0.52, 0xb4332a], [0, 0x23548a], [0.52, 0xd9a032]]) m.box(0.46, 0.9, 0.4, c, x, 0.6, 0); });
    part('aframe', null, m => { m.box(0.6, 0.95, 0.3, 0x24282c, 0, 0.5, 0); });
    part('meter', null, m => { m.box(0.06, 1.1, 0.06, 0x7d838a, 0, 0.55, 0); m.box(0.19, 0.3, 0.12, 0x4a5058, 0, 1.25, 0); });
    part('bollards', null, m => { for (const x of [-0.85, 0, 0.85]) m.box(0.15, 0.98, 0.15, 0x30343a, x, 0.49, 0); });
    part('barrier', null, m => { m.box(1.55, 0.24, 0.05, 0xe9e4d8, 0, 0.86, 0); m.box(1.55, 0.24, 0.05, 0xe9e4d8, 0, 0.48, 0); });
    part('boxplanter', m => { m.box(1.95, 0.64, 0.66, 0xffffff, 0, 0.32, 0); }, m => { m.box(1.8, 0.4, 0.5, 0x3f6b34, 0, 0.84, 0); });
    part('crates', null, m => { m.box(0.6, 0.3, 0.4, 0x9b6f43, -0.33, 0.15, 0); m.box(0.6, 0.3, 0.4, 0x8d6238, 0.34, 0.15, 0); });
    part('cabinet', null, m => { m.box(1.0, 1.4, 0.42, 0x7f8a80, 0, 0.7, 0); });
    // street landmarks (2026-12-24, the user: "the goal is to impress with this game"): tools/city_models.py -> city.glb, h_* the
    // piece and hg_* its glowing parts (loadCity); a small plinth stands in until then. placeHeroes puts them about.
    for (const [k, w, h, d, c] of [['truck', 5, 2.6, 2, 0xf06a4a], ['stand', 2.7, 2.3, 1.2, 0x2f5d50], ['fountain', 4, 0.5, 4, 0xb9b1a2], ['terrace', 4.6, 0.1, 3.1, 0x9a7048], ['bigcat', 2, 3.6, 1.8, 0xf2a03a], ['arcade', 2.4, 1, 0.3, 0xd0352f], ['mural', 4.5, 3, 0.2, 0xf4efe2], ['booth', 1, 2.7, 1, 0xc8281f], ['piano', 1.6, 1.3, 0.6, 0x4a6fd0]]) {
      part(k, null, m => { m.box(w, h, d, c, 0, k === 'arcade' ? 2.3 : h / 2, 0); });
      if (k !== 'bigcat') { DECOR[k].glow = shared(new THREE.CircleGeometry(0.01, 3)); DECOR[k].glow.deleteAttribute('uv'); }
    }
  }
  BEVEL = false;
  const DECOR_KINDS = Object.keys(DECOR);
  // The bed a tree on the pavement stands in (2026-12-28, the user: "a little square or round bed of grass under them ... stones
  // around it"): [square, round] = {a: the stones, tinted per bed, b: earth, grass, a few daisies}. About 1.5 m across; stands on the pavement.
  const PITS = LOW ? null : [0, 1].map(round => {
    BEVEL = !!GFX;
    const a = new Merge(), b = new Merge(), h = i => hash(5200 + round * 900 + i), R0 = 0.72;
    const at = t => { if (round) return [Math.cos(t * 6.2832) * R0, Math.sin(t * 6.2832) * R0, -t * 6.2832 + Math.PI / 2]; const q = Math.floor(t * 4) % 4, f = (t * 4 % 1) * 2 - 1, c = [[f, -1], [1, f], [-f, 1], [-1, -f]][q]; return [c[0] * R0, c[1] * R0, q % 2 ? Math.PI / 2 : 0]; };
    const n = round ? 15 : 16;
    for (let i = 0; i < n; i++) {   // rough stones, no two alike, a little out of line
      const [x, z, r] = at((i + 0.5) / n), g = 0.8 + 0.2 * h(i), c = Math.round(255 * g), len = (round ? 6.2832 * R0 : 8 * R0) / n * (0.9 + 0.08 * h(i + 40));
      a.box(len, 0.13 + 0.05 * h(i + 20), 0.15 + 0.03 * h(i + 60), c << 16 | c << 8 | c, x + (h(i + 80) - 0.5) * 0.02, 0.055, z + (h(i + 100) - 0.5) * 0.02, (h(i + 120) - 0.5) * 0.1, r + (h(i + 140) - 0.5) * 0.09, (h(i + 160) - 0.5) * 0.08);
    }
    if (!round) for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.box(0.19, 0.19, 0.19, 0xe6e6e6, x * R0, 0.06, z * R0, 0, h(x * 3 + z + 200) * 0.2, 0);
    if (round) b.add(CYL, 0x46522a, 0, 0.035, 0, 0, 0, 0, 1.36, 0.07, 1.36); else b.box(1.38, 0.07, 1.38, 0x46522a, 0, 0.035, 0);
    b.add(SPHERE, 0x553f2c, 0, 0.05, 0, 0, 0, 0, 0.62, 0.14, 0.62);   // earth heaped a little round the trunk
    const P = [], N = [], C = [], col = new THREE.Color(), blade = (x, z, y, ht, w, yaw, lean, hex) => {
      const cx = Math.cos(yaw), cz = Math.sin(yaw), tx = x - cz * lean, tz = z + cx * lean, p = [[x - cx * w, y, z - cz * w], [x + cx * w, y, z + cz * w], [tx, y + ht, tz]]; col.setHex(hex);
      for (const o of [[0, 1, 2], [1, 0, 2]]) for (const k of o) { P.push(...p[k]); N.push((x - tx) * 0.6, 1, (z - tz) * 0.6); const s = k === 2 ? 1.15 : 0.55; C.push(col.r * s, col.g * s, col.b * s); }
    };
    const GREEN = [0x4f8a34, 0x5f9c3c, 0x477a31, 0x74ab46, 0x8aa84c];
    for (let i = 0, k = 0; k < 620 && i < 1100; i++) {   // grass in tufts, thin close to the trunk and where the earth shows
      const x = (h(i * 3 + 300) - 0.5) * 1.28, z = (h(i * 3 + 301) - 0.5) * 1.28, d = Math.hypot(x, z); if (d < 0.17 || (round && d > 0.63) || Math.sin(x * 7 + round) * Math.cos(z * 6) > 0.8) continue;
      k++; const q = h(i * 3 + 302); blade(x, z, 0.05, 0.07 + q * 0.12, 0.018 + h(i + 77) * 0.016, h(i + 55) * 6.28, (h(i + 33) - 0.5) * 0.14, GREEN[Math.floor(q * 97) % 5]);
    }
    // flowers (2026-12-31): daisies, violets, poppies and buttercups with real petals on leafy stems, taller towards the trunk; clover between
    const petal = (x, y, z, r, n, hex, eye, cup, tx, tz) => {
      const put = (q, s, c) => { P.push(x + q[0], y + q[1] + q[0] * tx + q[2] * tz, z + q[2]); N.push(q[0] * 2, 1, q[2] * 2); col.setHex(c); C.push(Math.min(1, col.r * s), Math.min(1, col.g * s), Math.min(1, col.b * s)); };
      for (let k = 0; k < n; k++) { const a0 = k / n * 6.2832, w = 3.0 / n, at = (a, d, up) => [Math.cos(a) * d, up, Math.sin(a) * d], o = [0, 0, 0], l = at(a0 - w, r * 0.68, r * cup * 0.5), t = at(a0, r, r * cup), m = at(a0 + w, r * 0.68, r * cup * 0.5); for (const f of [[o, m, t], [o, t, l], [o, t, m], [o, l, t]]) for (const q of f) put(q, q === o ? 0.6 : q === t ? 1.1 : 0.95, hex); }
      for (let k = 0; k < 5; k++) { const e = r * 0.3, A = k * 1.2566, B = A + 1.2566; put([Math.cos(B) * e, r * 0.12, Math.sin(B) * e], 0.8, eye); put([Math.cos(A) * e, r * 0.12, Math.sin(A) * e], 0.8, eye); put([0, r * 0.32, 0], 1.1, eye); }
    };
    const KINDS = [[9, 0.046, 0xfbf7ec, 0xf2b134, 0.1], [5, 0.04, 0x8a68dc, 0xffd84a, 0.12], [5, 0.05, 0xe8402e, 0x2a2024, 0.55], [6, 0.034, 0xffcf2e, 0xe09a1a, 0.5], [9, 0.044, 0xf4a8c8, 0xf2b134, 0.12]];
    for (let i = 0; i < 17; i++) {
      const k = KINDS[(i * 2 + round) % 5], t = i * 2.4 + h(i + 600) * 0.9, r = 0.27 + 0.3 * h(i + 610), x = Math.cos(t) * r, z = Math.sin(t) * r, y = 0.17 + 0.12 * h(i + 620) * (1.2 - r);
      blade(x, z, 0.04, y - 0.045, 0.0045, t, 0, 0x5f9c3c); blade(x, z, 0.04, y - 0.045, 0.0045, t + 1.57, 0, 0x5f9c3c); blade(x, z, 0.05, y * 0.6, 0.017, t + 2, 0.07, 0x6fae42);
      petal(x, y, z, k[1], k[0], k[2], k[3], k[4], (h(i + 640) - 0.5) * 0.7, (h(i + 650) - 0.5) * 0.7);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.addRaw(g);
    for (let i = 0; i < 6; i++) { const t = h(i + 700) * 6.28, r = 0.25 + 0.3 * h(i + 710), s = 0.05 + 0.05 * h(i + 720); b.add(SPHERE, 0x8f8b84, Math.cos(t) * r, 0.075, Math.sin(t) * r, 0, t, 0, s * 1.4, s * 0.7, s); }
    BEVEL = false;
    return { a: shared(a.build()), b: shared(b.build()) };
  });
  const PIT_STONE = [0xb9b2a6, 0x9a958d, 0xc9b79c, 0xa9785f, 0x87898c];
  // the beds of sub-tile s, as decor lists [square, round]: only for trees that stand on a pavement, turned with the street, small enough to fit
  function treePits(s) {
    const out = [[], []];
    for (let i = 0; i < s.trees.length; i += 2) {
      const x = s.trees[i], z = s.trees[i + 1]; if (!paveAt(x, z)) continue;
      const w = nearestWalkLocal(x, z, 14, s), yaw = w && w.yaw || 0, c = Math.cos(yaw), n = Math.sin(yaw), hh = Math.round(x * 7 + z * 13);
      const fits = k => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(q => { const a = q[0] * 0.8 * k, b = q[1] * 0.8 * k, X = x + a * c + b * n, Z = z - a * n + b * c; return paveAt(X, Z) && !heightAt(X, Z); });
      const sc = [1.15, 0.95, 0.75, 0.6].find(fits); if (!sc) continue;
      const nb = hash(Math.round(x / 90) * 31 + Math.round(z / 90) * 17 + 3);   // one block, one shape and one stone
      out[nb < 0.62 ? 0 : 1].push(x, z, yaw, PIT_STONE[Math.floor(nb * 50) % 5], sc * (0.96 + 0.06 * hash(hh + 9)));
    }
    return out;
  }
  // hits to break each (x weapon); kinds not listed can't be smashed (chalk, flags, floats)
  const DECOR_HP = { truck: 5, stand: 3, fountain: 6, terrace: 3, bigcat: 3, arcade: 3, mural: 4, booth: 3, piano: 3, bags: 1, bikes: 2, news: 2, aframe: 1, meter: 2, bollards: 3, barrier: 1, boxplanter: 3, crates: 1, cabinet: 3, planter: 2, cafe: 2, cones: 1, gnome: 1, flamingo: 1, vend: 3, balloons: 1, couch: 2, potty: 3, cart: 1, mushroom: 2, duckbig: 4, statue: 5, statue2: 5, statue3: 5, donut: 3, crystal: 2, sunflower: 1, picnic: 1 };
  const DECOR_HI = new Set(['bags', 'bikes', 'news', 'aframe', 'meter', 'bollards', 'barrier', 'boxplanter', 'crates', 'cabinet', 'planter', 'cafe', 'cones', 'gnome', 'flamingo', 'cart', 'sunflower', 'picnic', 'chalk0', 'chalk1', 'chalk2', 'couch']);  // only near you
  const DECOR_TINTS = { boxplanter: [0x8f8b84, 0x5b6068, 0xa39c8e, 0x6a5a4a], planter: [0xb0aaa0, 0x8f8b84, 0xb5714f, 0x5b6068, 0xc7bfae, 0x6f7f78], cafe: [0xe8453c, 0x35a05a, 0x2b6cb0, 0xff5c8a, 0xffc21f], gnome: [0xe8453c, 0x2b6cb0, 0x9b5cf6, 0xffc21f],
    vend: [0xe8453c, 0x2b6cb0, 0x35a05a, 0x9b5cf6, 0xff8a3d], couch: [0xc9a227, 0x6b8e23, 0xd98fb0, 0x8b4513, 0x5f9ea0], potty: [0x2b6cb0, 0x35a05a, 0xff8a3d, 0x9b5cf6],
    mushroom: [0xe8453c, 0x9b5cf6, 0x38bdf8, 0xff5c8a, 0xff8a3d], donut: [0xff8fb8, 0x7a4a2a, 0xb48cff, 0x9effa8], floatring: [0xff5c8a, 0x38bdf8, 0xffc21f, 0x35e06a],
    flag: [0xff5c8a, 0xffc21f, 0x35e06a, 0x38bdf8, 0x9b5cf6, 0xff8a3d, 0xffffff] };
  // Storm drains (2026-12-31, the user: "great idea to have them on the side of the road, but they need to look better"): a real shaft
  // under a real iron grate, seen through a road that has no hole in it. Every point below the road is moved along the line of sight to
  // where that line meets the road (same place on the picture, but in front of the asphalt); of two points the higher one is the nearer
  // one, so it gets the bigger bias; and what is seen past the opening's edge is thrown away. op = the opening: centre x, z, half
  // width, half depth (negative: round). Models: tools/models_pave.py drain0..2, laid by layPavements (s.drains).
  MAT.drain = GFX ? drainMat(GFX.pbr()) : null;
  MAT.hole = GFX ? drainMat(GFX.pbr()) : null;   // manhole covers lie in the road the same way (no shaft)
  function drainMat(mat) {
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey();
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.vertexShader = 'attribute vec4 op; varying vec4 vOp; varying vec3 vOq;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	#ifdef USE_INSTANCING
	{ mat4 dw = modelMatrix * instanceMatrix; vec3 dq = transformed, dc = transpose(mat3(dw)) * (cameraPosition - dw[3].xyz);
	  float dh = (dq.y < -0.01 ? 0.0 : dq.y) + 0.022;   // and everything counts as 2 cm higher, still along the line of sight: long pieces of road lie a little over the slope
	  if (dc.y > dh + 0.03) dq = dc + (dq - dc) * ((dc.y - dh) / (dc.y - dq.y));
	  vOp = op; vOq = vec3(dq.x, transformed.y, dq.z);
	  gl_Position = projectionMatrix * (viewMatrix * (dw * vec4(dq, 1.0)));
	  gl_Position.z -= (23.0 + 20.0 * clamp(transformed.y, -0.42, 0.1)) * ${DEPTH_STEP.toExponential(3)} * gl_Position.w; }
	#endif`);
      sh.fragmentShader = 'varying vec4 vOp; varying vec3 vOq;\n' + sh.fragmentShader.replace('void main() {', `void main() {
	if (vOq.y < -0.004) { vec2 od = vOq.xz - vOp.xy; if (vOp.w < 0.0 ? length(od) > vOp.z + 0.002 : max(abs(od.x) - vOp.z, abs(od.y) - vOp.w) > 0.002) discard; }`);
    };
    mat.customProgramCacheKey = () => key0 + '|drain';
    return mat;
  }
  MAT.decor = GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true });   // decor's own colours, instanced, never tinted
  MAT.dglow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const KITON = !!(GFX && THREE.GLTFLoader && !opts.nomodels && !/[?&]nomodels=1/.test(location.search));
  MAT.kit = GFX ? GFX.pbr() : new THREE.MeshLambertMaterial({ vertexColors: true });   // the architecture kit (KIT)

  // ---------------------------------------------------------------- colour blocks (2026-11-21, the user: "separate any map into
  // squares of 2 by 2 km. Inside each block everything starts off grayscale; as you unlock grocery stores, metros and shops the
  // world becomes colourful... if all secret packages are found, the road and trees get colour"). Design: docs/colour-blocks.md.
  // Every world material gets a few lines of shader (greyify): it looks up its block in a small texture (one texel per 2 km
  // block, home in the middle of block 0,0) and mixes its colour with its own grey by that block's level for its LAYER:
  //   R = buildings (walls, roofs), G = streets (roads, pavements, plazas, street furniture, parked cars, decor),
  //   B = nature (trees, bushes, grass, parks, water, sand), A = the sky (set per frame from the block you stand in).
  // People, figments, you, cars that drive, pickups, signs and lights are never greyed. cft-color.js decides the levels
  // (W.setBlockColor) and sends colour waves when something is freed (W.colorWave). W.colorOff(true) = full colour (setting).
  const CGW = {};   // the colour-block API, copied onto W once W exists (below)
  const CG_N = 48;   // texels across: 48 blocks = 96 km around home
  // the second half of the same texture holds a villain's colours per block (cft-story.js, 2026-12-25): rgb = tint / 2, a = how much
  const cgData = new Uint8Array(CG_N * CG_N * 8);
  const cgTex = new THREE.DataTexture(cgData, CG_N, CG_N * 2, THREE.RGBAFormat);
  cgTex.magFilter = cgTex.minFilter = THREE.NearestFilter; cgTex.needsUpdate = true;
  const CGU = { cftSat: { value: cgTex }, cftGrid: { value: new THREE.Vector4(2000, CG_N, 0, 0) }, cftWave: { value: new THREE.Vector4(0, 0, 0, 0) }, cftOff: { value: 0 }, cftGloom: { value: new THREE.Vector2(0, 0) },   // a boss is on stage (cft-spot.js): how grey, how dim
   
    // the colour you carry (2026-12-24): x, z, radius, strength; T = time, how bright its edge is (fxTick)
    cftAura: { value: new THREE.Vector4(0, 0, 20, 1) }, cftAuraT: { value: new THREE.Vector2() },
    // the city dances (cft-wacky.js): lean x and z per metre of height, the height it starts at, stretch per metre. All 0 = still
    cftSway: { value: new THREE.Vector4(0, 0, 0, 0) } };
  CGW.sway = CGU.cftSway.value;
  CGW.fxq = q => { if (q !== undefined) PERF.fxq = q; return PERF.fxq == null ? 3 : PERF.fxq; };   // effects quality 0-3 (tests, the perf levels)
  CGW.setAura = k => { auraK = k; CGU.cftAura.value.w = k; };
  const CG_FRAG = `uniform sampler2D cftSat; uniform vec4 cftGrid; uniform vec4 cftWave; uniform float cftOff; uniform vec2 cftGloom; uniform vec4 cftAura; uniform vec2 cftAuraT; varying vec2 vCftW;
`;
  function cgPatch(sh, ch) {
    if (!sh.vertexShader.includes('#include <project_vertex>') || !sh.fragmentShader.includes('#include <fog_fragment>')) return;
    Object.assign(sh.uniforms, CGU);
    sh.vertexShader = 'varying vec2 vCftW; uniform vec4 cftSway;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	{ vec4 cw = vec4(transformed, 1.0);
	#ifdef USE_INSTANCING
	cw = instanceMatrix * cw;
	#endif
	vCftW = (modelMatrix * cw).xz;
	${ch === 'ground' ? '' : `if (abs(cftSway.x) + abs(cftSway.y) + abs(cftSway.w) > 0.0) { vec4 sw = modelMatrix * cw; float sh = clamp(sw.y - cftSway.z, 0.0, 60.0);
		sw.xyz += vec3(cftSway.x, cftSway.w, cftSway.y) * sh; mvPosition = viewMatrix * sw; gl_Position = projectionMatrix * mvPosition; }`} }`);
    const pick = ch === 'ground'   // roads, pavements, plazas, paths = streets; grass, woods, sand, water = nature (groundify's vGL)
      ? 'float cs = (vGL < -0.5 || (vGL > 1.5 && vGL < 3.5) || (vGL > 4.5 && vGL < 5.5)) ? lv.b : lv.g;'
      : 'float cs = lv.' + ch + ';';
    sh.fragmentShader = CG_FRAG + sh.fragmentShader.replace('#include <fog_fragment>', `{
	vec2 bi = floor((vCftW - cftGrid.zw + cftGrid.x * 0.5) / cftGrid.x) + floor(cftGrid.y * 0.5);
	bool bin = bi.x >= 0.0 && bi.y >= 0.0 && bi.x < cftGrid.y && bi.y < cftGrid.y;
	vec2 buv = vec2((bi.x + 0.5) / cftGrid.y, (bi.y + 0.5) / (cftGrid.y * 2.0));
	vec4 lv = bin ? texture2D(cftSat, buv) : vec4(0.0);
	vec4 vt = bin ? texture2D(cftSat, buv + vec2(0.0, 0.5)) : vec4(0.0);
	float mine = 0.0, held = 0.0;
	${pick}
	float wd = length(vCftW - cftWave.xy);
	cs = max(cs, cftWave.w * smoothstep(cftWave.z - 26.0, cftWave.z - 3.0, wd) * (1.0 - smoothstep(cftWave.z, cftWave.z + 3.0, wd)));
	float rim = cftWave.w * smoothstep(cftWave.z - 4.0, cftWave.z - 0.5, wd) * (1.0 - smoothstep(cftWave.z - 0.5, cftWave.z + 2.5, wd));
	// living colour: a pool of full colour moves with you; its edge is ragged and glows softly
	vec2 ad = vCftW - cftAura.xy; float ar = length(ad), aglow = 0.0;
	if (ar < 40.0 && cftAura.w > 0.0) {
		float at = cftAuraT.x, an = sin(vCftW.x * 0.61 + at * 0.5) * sin(vCftW.y * 0.53 - at * 0.37) * 1.7 + sin(vCftW.x * 1.7 - at * 0.8 + vCftW.y * 0.9) * 0.6 + sin(vCftW.y * 3.1 + at + vCftW.x * 2.3) * 0.22;
		float ae = ar + an - cftAura.z, was = clamp(cs, 0.0, 1.0);
		mine = (1.0 - smoothstep(-5.0, 0.0, ae)) * cftAura.w;
		cs = max(cs, mine);
		held = (1.0 - smoothstep(-3.0, 0.0, ae + cftAura.z * 0.62)) * cftAura.w;   // on a villain's street the pool is squeezed small
		aglow = (exp(-ae * ae * 5.0) + 0.3 * exp(-abs(ae) * 0.9)) * cftAuraT.y * cftAura.w * (1.0 - was) * (1.0 - cftOff);
	}
	cs = clamp(max(cs, cftOff), 0.0, 1.0) * (1.0 - cftGloom.x); aglow *= 1.0 - cftGloom.x; rim *= 1.0 - cftGloom.x;
	float cl = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
	// freed colour pops: a little richer than the source against the grey (not with the full-colour setting)
	// silver, not dead grey (2026-12-24): more contrast, cool shadows, bright highlights
	float cv = clamp(cl, 0.0, 1.0); cv = mix(cl, cv * cv * (3.0 - 2.0 * cv), 0.45);
	vec3 gy = cv * mix(vec3(0.968, 0.992, 1.04), vec3(1.0), cv);
	#ifdef CFT_LIN
	// lamps and lit windows glow warm in a grey block too (2026-12-15): amber light on grey things, never their own paint
	gy *= mix(vec3(1.0), vec3(1.38, 0.97, 0.5), cftKeep);
	#endif
	gl_FragColor.rgb = max(mix(gy, gl_FragColor.rgb, cs * (1.0 + 0.16 * (1.0 - cftOff))), 0.0);
	// a villain's colours lie over everything except the pool you carry with you and a passing wave of colour
	if (vt.a > 0.0) {
		float vk = vt.a * (1.0 - cftGloom.x) * (1.0 - held) * (1.0 - clamp(cftWave.w * smoothstep(cftWave.z - 26.0, cftWave.z - 3.0, wd) * (1.0 - smoothstep(cftWave.z, cftWave.z + 3.0, wd)), 0.0, 1.0));
		float vl = pow(max(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001), 0.88);
		gl_FragColor.rgb = mix(gl_FragColor.rgb, vl * vt.rgb * 2.0, vk);
	}
	gl_FragColor.rgb *= 1.0 - cftGloom.y;
	gl_FragColor.rgb += rim * 0.22 * (gl_FragColor.rgb + 0.08);
	gl_FragColor.rgb += aglow * vec3(1.0, 0.66, 0.3) * (0.1 + 0.55 * cl);
}
#include <fog_fragment>`);
  }
  function greyify(mat, ch) {
    if (!mat || mat.userData.cftGrey) return mat;
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); cgPatch(sh, ch); };
    mat.customProgramCacheKey = () => key0 + '|cftgrey:' + ch;   // three caches programs by this key: every layer keeps its own
    mat.userData.cftGrey = ch; mat.needsUpdate = true;
    return mat;
  }
  CGW.greyify = greyify;
  if (GFX) GFX.rim(MAT.held);
  if (GFX) GFX.rim(MAT.vc);   // built figures, hair, figments made of shapes, driven cars: the sun or moon draws their edge
  for (const [k, ch] of [['walls', 'r'], ['plain', 'r'], ['terrain', 'ground'], ['drape', 'ground'], ['trunk', 'b'], ['crown', 'b'], ['trunkN', 'b'], ['crownN', 'b'], ['bush', 'b'], ['hedge', 'b'], ['prop', 'g'], ['kit', 'r'], ['tint', 'g'], ['car', 'g'], ['wreck', 'g'], ['decor', 'g'], ['dglow', 'g'], ['hole', 'g'], ['drain', 'g']]) greyify(MAT[k], ch);
  greyify(ground.material, 'b'); greyify(MAT.tunnel, 'r');
  // ---------------------------------------------------------------- see-through (2026-12-25, "a tree covers him"): what stands
  // between the camera and you gets a soft hole of fine dots around your body, and nothing is drawn right in front of the lens.
  // Trees, bushes, street furniture, parked cars, house details and loose pieces of buildings; not the houses themselves.
  // SEE is shared by all of them and set once a frame (updateCamera): a = where your body is on the picture (-1..1), how far
  // away, on / off; b = 1 / the hole's half width and half height, from where to where the lens is kept clear (metres).
  const SEE = { cftSeeA: { value: new THREE.Vector4(0, 0, 0, 0) }, cftSeeB: { value: new THREE.Vector4(1, 1, 0.5, 1.3) }, cftSeeP: { value: new THREE.Vector4(0, 0, 0, 0) }, cftSeeG: { value: new THREE.Vector4(0, 0, 0, 0) } };   // P = your chest in the world, w = whole things may fade
  const SEE_WHOLE = {
    // u = from the lens to you on the ground, s = how far along that line the car stands, side = how far beside it; its box is 2.4 x 1 m (half)
    car: `varying float vWhole; uniform vec4 cftSeeP;
float cftWhole() {
	mat4 cm = modelMatrix;
	#ifdef USE_INSTANCING
	cm = modelMatrix * instanceMatrix;
	#endif
	vec3 o = cm[3].xyz, d = cftSeeP.xyz - cameraPosition; float L = length(d.xz); if (cftSeeP.w < 0.01 || L < 0.6) return 0.0;
	// how many metres of the line from the lens to you run through this car's own box (2027-01-01, Kyle: "jump on the car, and it deletes the
	// car": a car BESIDE you faded too, its box was rounded up to a diamond). h = half a car plus half of you
	vec2 u = d.xz / L, q = o.xz - cameraPosition.xz, ax = normalize(cm[2].xz + vec2(1e-5, 0.0)), bx = vec2(-ax.y, ax.x), h = vec2(1.2, 2.5);
	vec2 p = -vec2(dot(q, bx), dot(q, ax)), r = vec2(dot(u, bx), dot(u, ax)); r += (1.0 - step(vec2(1e-3), abs(r))) * 2e-3;
	vec2 t1 = (-h - p) / r, t2 = (h - p) / r, lo = min(t1, t2), hi = max(t1, t2);
	float a = max(max(lo.x, lo.y), 0.0), z = min(min(hi.x, hi.y), L - 0.45), up = max(0.0, cameraPosition.y + d.y * clamp(dot(q, u) / L, 0.0, 1.0) - o.y - 2.0);
	return smoothstep(0.05, 0.6, z - a) * (1.0 - smoothstep(0.1, 0.8, up * 1.5)) * cftSeeP.w;
}
`,
    piece: 'varying float vWhole; attribute float cs; float cftWhole() { return cs; }\n',
    // a MEGA (2026-12-26: "all I see is pink"): cftSeeG = where it stands (x, z), how near a model's own origin must be to be it, how much it fades
    mega: 'varying float vWhole; uniform vec4 cftSeeG; float cftWhole() { return cftSeeG.w < 0.01 ? 0.0 : cftSeeG.w * (1.0 - step(cftSeeG.z, length(modelMatrix[3].xz - cftSeeG.xy))); }\n',
  };
  // deep: metres further back that are cut too, for things that never belong to a figure (a tree's crown reaches round you)
  // whole (2026-12-25, toxic round 4: "a parked van blocks the fight"): the thing fades all over, not just a hole. 'car' = a parked
  // car or van whose box lies between the lens and you (worked out per car); 'piece' = as much as its own `cs` says (cft-wreck veil).
  // a car is never gone altogether: 28% of its dots stay, 15% right before you (2026-12-26: "I ran into a van I could not see")
  function seeThrough(mat, deep, whole) {
    if (!mat || mat.userData.cftSee || mat.isBits) return mat;
    const Z = 'cftSeeA.z' + (deep > 0 ? ' + ' + (+deep).toFixed(2) : '');
    const prev = mat.onBeforeCompile, key0 = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, SEE);
      const e = sh.vertexShader.lastIndexOf('}');
      sh.vertexShader = 'varying vec3 vSee;\n' + (whole ? SEE_WHOLE[whole] : '') + sh.vertexShader.slice(0, e) + '\tvSee = gl_Position.xyw;\n' + (whole ? '\tvWhole = cftWhole();\n' : '') + '}';
      sh.fragmentShader = `varying vec3 vSee; uniform vec4 cftSeeA; uniform vec4 cftSeeB;
` + (whole ? 'varying float vWhole;\n' : '') + sh.fragmentShader.replace('void main() {', `void main() {
	${whole ? 'if (vWhole > 0.01 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < vWhole * ' + (whole === 'car' ? '0.72' : '0.96') + ') discard;' : ''}
	if (cftSeeA.w > 0.01 && vSee.z < ${Z}) {
		vec2 sq = (vSee.xy / max(vSee.z, 0.01) - cftSeeA.xy) * cftSeeB.xy;
		float sk = max((1.0 - smoothstep(0.5, 1.0, length(sq))) * (1.0 - smoothstep(${Z} - 0.35, ${Z}, vSee.z)), 1.0 - smoothstep(cftSeeB.z, cftSeeB.w, vSee.z)) * cftSeeA.w;
		if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < sk * ${whole === 'car' ? '0.85' : '0.94'}) discard;
	}`);
    };
    mat.customProgramCacheKey = () => key0 + '|cftsee' + (deep || '') + (whole || '');
    mat.userData.cftSee = true; mat.needsUpdate = true;
    return mat;
  }
  // loose pieces of a knocked-down building (cft-wreck) wear their own copy of the walls and roofs: the standing houses stay solid
  MAT.wallsLoose = GFX ? greyify(GFX.wallMaterial(), 'r') : MAT.walls; MAT.plainLoose = GFX ? greyify(GFX.roofMaterial(), 'r') : MAT.plain;
  for (const k of ['trunk', 'crown', 'trunkN', 'crownN', 'bush', 'hedge', 'prop', 'kit', 'tint', 'car', 'wreck', 'decor', 'dglow', 'vc', 'wallsLoose', 'plainLoose']) if (GFX || !/Loose/.test(k)) seeThrough(MAT[k], /^(trunk|crown|bush|hedge)/.test(k) ? 1.1 : 0, k === 'car' ? 'car' : /Loose/.test(k) ? 'piece' : '');
  // the grid's centre: where the save first started (cft-color keeps it in save.color.origin), so moving house never shifts it
  let cgOx = 0, cgOz = 0;
  const cgBlock = (x, z) => [Math.floor((x - cgOx + 1000) / 2000), Math.floor((z - cgOz + 1000) / 2000)];
  CGW.setBlockOrigin = function (x, z) { cgOx = x; cgOz = z; CGU.cftGrid.value.z = x; CGU.cftGrid.value.w = z; };
  CGW.blockCentre = (bx, bz) => ({ x: cgOx + bx * 2000, z: cgOz + bz * 2000 });
  CGW.blockOf = (x, z) => { const b = cgBlock(x, z); return { bx: b[0], bz: b[1], key: b[0] + '_' + b[1] }; };
  CGW.BLOCK = 2000;
  // levels 0..1 for [buildings, streets, nature, sky] of block (bx, bz)
  CGW.setBlockColor = function (bx, bz, lv) {
    const i = bx + (CG_N >> 1), j = bz + (CG_N >> 1);
    if (i < 0 || j < 0 || i >= CG_N || j >= CG_N) return;
    const o = (j * CG_N + i) * 4;
    for (let c = 0; c < 4; c++) cgData[o + c] = Math.max(0, Math.min(255, Math.round((lv[c] || 0) * 255)));
    cgTex.needsUpdate = true;
  };
  // a villain's tint over block (bx, bz): [r, g, b, amount], r/g/b up to 2. The block's own levels stay as they are.
  CGW.setBlockTint = function (bx, bz, t) {
    const i = bx + (CG_N >> 1), j = bz + (CG_N >> 1);
    if (i < 0 || j < 0 || i >= CG_N || j >= CG_N) return;
    const o = ((j + CG_N) * CG_N + i) * 4;
    for (let c = 0; c < 4; c++) cgData[o + c] = Math.max(0, Math.min(255, Math.round((t[c] || 0) * (c < 3 ? 127.5 : 255))));
    cgTex.needsUpdate = true;
  };
  CGW.skyTint = { r: 1, g: 1, b: 1, k: 0 };   // the sky over a taken block leans towards the villain's colour
  CGW.blockColor = function (bx, bz) { const i = bx + (CG_N >> 1), j = bz + (CG_N >> 1); if (i < 0 || j < 0 || i >= CG_N || j >= CG_N) return [0, 0, 0, 0]; const o = (j * CG_N + i) * 4; return [cgData[o] / 255, cgData[o + 1] / 255, cgData[o + 2] / 255, cgData[o + 3] / 255]; };
  CGW.colorOff = function (off) { CGU.cftOff.value = off ? 1 : 0; };
  // a boss is on stage: everything the colour blocks grey goes grey and a little darker, whatever your colours say; k 0 = as before (cft-spot.js)
  CGW.setGloom = function (k, dim) { CGU.cftGloom.value.set(k, k * (dim || 0)); };
  CGW.gloom = () => CGU.cftGloom.value.x;
  const gloomy = c => { const g = CGU.cftGloom.value; if (g.x > 0) { const l = c.r * 0.299 + c.g * 0.587 + c.b * 0.114, k = 1 - g.y; c.r = (c.r + (l - c.r) * g.x) * k; c.g = (c.g + (l - c.g) * g.x) * k; c.b = (c.b + (l * 1.04 - c.b) * g.x) * k; } return c; };
  CGW.colorIsOff = () => CGU.cftOff.value > 0.5;
  // a ring of full colour running out from (x, z): something was freed here
  const cgWaves = [];
  CGW.colorWave = function (x, z, o) { o = o || {}; cgWaves.push({ x, z, t: 0, life: o.life || 2.6, max: o.max || 140 }); };
  function updateColorWaves(dt) {
    let best = null;
    for (let i = cgWaves.length - 1; i >= 0; i--) { const w = cgWaves[i]; w.t += dt; if (w.t >= w.life) { cgWaves.splice(i, 1); continue; } if (!best || w.t < best.t) best = w; }
    if (!best) { CGU.cftWave.value.w = 0; return; }
    const k = best.t / best.life;
    CGU.cftWave.value.set(best.x, best.z, 6 + best.max * (1 - Math.pow(1 - k, 2)), 1 - k * k);
  }
  CGW.skySat = 1;   // the sky's colour (the block you stand in), read by setClock


  // ---- cars (realism pass, 2026-11-17): a real side profile (bonnet, windscreen rake, roof, boot or hatch, wheel arches)
  // extruded with rounded edges, then narrowed towards the roof (tumblehome) and rounded at the corners in plan; a glass
  // greenhouse with pillars, tyres with rims and spokes, wheel wells, lights, grille, plates, mirrors and door handles.
  // Profiles in metres from the front: ws windscreen base, rf / rb roof front / back, rear = rear-window base, deck = boot
  // height, panel = where a van's glass stops (panel sides behind it), wf / wb axles, wr wheel radius.
  const CAR_SPEC = {
    hatch:  { L: 3.95, Wd: 1.74, sill: 0.3, nose: 0.8, belt: 1.0, ws: 1.2, rf: 1.95, rb: 3.5, roof: 1.5, rear: 3.88, deck: 1.0, wr: 0.31, wf: 0.78, wb: 3.2, doors: 2 },
    sedan:  { L: 4.6, Wd: 1.8, sill: 0.3, nose: 0.78, belt: 0.98, ws: 1.45, rf: 2.2, rb: 3.35, roof: 1.45, rear: 3.95, deck: 1.02, wr: 0.32, wf: 0.9, wb: 3.65, doors: 4 },
    suv:    { L: 4.6, Wd: 1.88, sill: 0.42, nose: 1.0, belt: 1.2, ws: 1.25, rf: 1.9, rb: 4.25, roof: 1.8, rear: 4.5, deck: 1.2, wr: 0.38, wf: 0.85, wb: 3.75, doors: 4 },
    sports: { L: 4.35, Wd: 1.86, sill: 0.22, nose: 0.58, belt: 0.82, ws: 1.75, rf: 2.35, rb: 3.0, roof: 1.18, rear: 3.95, deck: 0.86, wr: 0.33, wf: 1.0, wb: 3.55, doors: 2, wing: true },
    van:    { L: 4.85, Wd: 1.95, sill: 0.35, nose: 1.0, belt: 1.18, ws: 0.55, rf: 1.2, rb: 4.78, roof: 2.05, rear: 4.82, deck: 1.2, wr: 0.34, wf: 0.72, wb: 3.95, doors: 2, panel: 1.95 },
    bus:    { L: 7.6, Wd: 2.3, sill: 0.4, nose: 1.4, belt: 1.45, ws: 0.18, rf: 0.42, rb: 7.5, roof: 2.95, rear: 7.58, deck: 1.45, wr: 0.45, wf: 1.5, wb: 6.0, doors: 0, bus: true },
  };
  const CAR_GLASS = 0x27333f;
  function extrudeSide(pts, depth, bevel, arches) { // pts = [z from front, y]... in metres; arches = [[zc, yc, r, sill]] back to front; returns a geometry centred on x
    const sh = new THREE.Shape();
    pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
    for (const a of arches || []) { sh.lineTo(a[0] - a[2], a[3]); sh.absarc(a[0], a[1], a[2], Math.PI, 0, true); sh.lineTo(a[0] + a[2], a[3]); }  // back to front, over the top
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 5 });
    g.translate(0, 0, -(depth - 2 * bevel) / 2);
    g.rotateY(Math.PI / 2);   // shape x (metres from the BACK, see below) -> world -z; extrude depth -> world x
    return g;  // ExtrudeGeometry is non-indexed
  }
  // squeeze x: rounder corners in plan (ends) and a narrower glasshouse towards the roof (y0 -> y1 by k)
  function carShapeX(g, L, y0, y1, k, ends) {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), z = P.getZ(i), t = Math.min(1, Math.max(0, (Math.abs(z) - (L / 2 - 0.75)) / 0.75));
      const tu = y1 > y0 ? Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) : 0;
      P.setX(i, P.getX(i) * (1 - ends * t * t) * (1 - k * tu));
    }
    g.computeVertexNormals();
    return g;
  }
  // Adds a car of spec s to Merge m. paint = body colour (white on parked cars: the instance tint paints them).
  // Returns where its lights go: {head: [[x, y, z]...], tail: [...], roofY, cabZ, L, Wd} (W.vehicle puts glowing lights there).
  function carShape(m, s, paint, glass, fine) {
    const L = s.L, Wd = s.Wd, F = z => L / 2 - z;  // shape x = metres from the back, so after rotateY the nose faces -z
    const dark = 0x1d1f23, trim = 0x2b2e34, rim = 0xb9bfc6, aR = s.wr + 0.07;
    const kp = m.kOf; m.kOf = Object.assign({}, kp || {}, { [_c.set(paint).getHex()]: 1, [_c.set(glass).getHex()]: 2, [rim]: 3, 0x8d949c: 3, 0x8fa4b6: 2, 0xf2f2ec: 9, [trim]: 9 });
    // body: nose, bonnet up to the windscreen base, then the deck / panel sides to the tail, and along the bottom over the arches
    const body = [[F(0.06), s.sill + 0.02], [F(0), s.sill + 0.2], [F(0), s.nose - 0.12], [F(0.12), s.nose], [F(s.ws * 0.55), s.nose + (s.belt - s.nose) * 0.6], [F(s.ws), s.belt]];
    if (s.panel) body.push([F(s.panel), s.belt], [F(s.panel), s.roof], [F(L - 0.1), s.roof], [F(L), s.roof - 0.12]);
    else if (s.bus) body.push([F(s.rb), s.belt], [F(L), s.belt]);
    else { body.push([F(s.rear), s.belt]); if (s.deck > s.belt) body.push([F((s.rear + L) / 2), s.deck]); body.push([F(L - 0.05), s.deck - 0.04], [F(L), s.deck - 0.2]); }
    body.push([F(L), s.sill + 0.2], [F(L - 0.08), s.sill]);
    const arches = [[F(s.wb), s.wr, aR, s.sill], [F(s.wf), s.wr, aR, s.sill]];
    m.add(carShapeX(extrudeSide(body, Wd, 0.07, arches), L, s.belt - 0.35, s.belt, 0.04, 0.1), paint);
    // the glasshouse (bus: a window band), its roof and pillars
    const gw = Wd * (s.bus ? 0.98 : 0.86), tumble = s.bus ? 0.02 : s.panel ? 0.1 : 0.2;
    const gEnd = s.panel || (s.bus ? s.rb : s.rear);
    const gh = s.bus ? [[F(s.ws), s.belt], [F(s.rf), s.roof - 0.1], [F(s.rb), s.roof - 0.1], [F(s.rb), s.belt]]
      : s.panel ? [[F(s.ws), s.belt], [F(s.rf), s.roof - 0.02], [F(s.panel), s.roof - 0.02], [F(s.panel), s.belt]]
      : [[F(s.ws), s.belt], [F(s.rf), s.roof], [F(s.rb), s.roof], [F(s.rear), s.belt]];
    m.add(carShapeX(extrudeSide(gh, gw, 0.04), L, s.belt, s.roof, tumble, 0.1), glass);
    const topW = gw * (1 - tumble);
    if (s.bus) m.add(carShapeX(extrudeSide([[F(0.1), s.roof - 0.12], [F(0.3), s.roof], [F(L - 0.1), s.roof], [F(L), s.roof - 0.12], [F(L), s.roof - 0.16], [F(0.1), s.roof - 0.16]], Wd, 0.06), L, 0, 0, 0, 0.06), paint);
    else if (!s.panel) m.add(carShapeX(extrudeSide([[F(s.rf - 0.04), s.roof - 0.05], [F(s.rf + 0.14), s.roof + 0.025], [F(s.rb - 0.14), s.roof + 0.025], [F(s.rb + 0.04), s.roof - 0.05]], topW + 0.06, 0.03), L, 0, 0, 0, 0.1), paint);
    else m.add(carShapeX(extrudeSide([[F(s.rf - 0.02), s.roof - 0.06], [F(s.rf + 0.12), s.roof + 0.01], [F(s.panel + 0.1), s.roof + 0.01], [F(s.panel + 0.1), s.roof - 0.06]], topW + 0.05, 0.03), L, 0, 0, 0, 0.1), paint);
    const zf = z => z - L / 2, bx = gw / 2 + 0.012, tx = topW / 2 + 0.012;
    for (const sx of [-1, 1]) {
      if (s.bus) { for (let z = s.ws + 1.0; z < s.rb - 0.3; z += 1.15) m.box(0.05, s.roof - s.belt - 0.1, 0.12, paint, sx * (Wd / 2 - 0.005), (s.roof + s.belt - 0.1) / 2, zf(z)); continue; }
      seg(m, STICK, paint, sx * bx, s.belt - 0.02, zf(s.ws), sx * tx, s.roof - 0.02, zf(s.rf), 0.07, 0.07);                           // A pillars
      if (!s.panel) {
        seg(m, STICK, paint, sx * bx, s.belt - 0.02, zf(s.rear), sx * tx, s.roof - 0.02, zf(s.rb), 0.09, 0.09);                     // C pillars
        const bz = s.doors === 4 ? s.rf + (s.rb - s.rf) * 0.48 : s.rf + (s.rb - s.rf) * 0.62;
        seg(m, STICK, paint, sx * bx, s.belt - 0.02, zf(bz + 0.06), sx * tx, s.roof - 0.02, zf(bz), 0.07, 0.07);                     // B pillar
      }
      m.box(0.035, 0.03, gEnd - s.ws, trim, sx * (Wd / 2 * 0.955), s.belt + 0.005, zf((s.ws + gEnd) / 2));                           // window seal
      // mirror, door lines, handles
      m.box(0.16, 0.09, 0.1, paint, sx * (Wd / 2 + 0.07), s.belt + 0.07, zf(s.ws + 0.16)); m.box(0.12, 0.07, 0.015, 0x8fa4b6, sx * (Wd / 2 + 0.09), s.belt + 0.07, zf(s.ws + 0.22));
      const dz = [s.ws + 0.05, s.doors === 4 ? s.rf + (s.rb - s.rf) * 0.5 : s.rf + (s.rb - s.rf) * 0.66];
      if (s.doors === 4) dz.push(s.rb - 0.05);
      for (const z of dz) m.box(0.012, s.belt - s.sill - 0.12, 0.014, trim, sx * (Wd / 2 - 0.005), (s.belt + s.sill) / 2 + 0.03, zf(z));
      for (let k = 0; k + 1 < dz.length; k++) m.box(0.02, 0.025, 0.12, trim, sx * (Wd / 2 + 0.003), s.belt - 0.12, zf(dz[k + 1] - 0.18));
    }
    // wheels: well (dark, inside the arch), tyre, rim with five spokes, hub
    const tx2 = Wd / 2 - 0.13;
    for (const az of [s.wf, s.wb]) {
      m.add(CYL8, dark, 0, s.wr, zf(az), 0, 0, Math.PI / 2, aR * 1.9, Wd - 0.3, aR * 1.9);
      for (const sx of [-1, 1]) {
        m.add(WHEEL, 0x1b1c1f, sx * tx2, s.wr, zf(az), 0, 0, Math.PI / 2, s.wr * 2, 0.22, s.wr * 2);
        m.add(fine ? CYL : CYL8, rim, sx * (tx2 + 0.1), s.wr, zf(az), 0, 0, Math.PI / 2, s.wr * 1.25, 0.03, s.wr * 1.25);
        if (fine) {
          for (let k = 0; k < 5; k++) { const a = k * 1.2566; m.box(0.02, s.wr * 0.62, 0.05, 0x8d949c, sx * (tx2 + 0.12), s.wr + Math.cos(a) * s.wr * 0.31, zf(az) + Math.sin(a) * s.wr * 0.31, a, 0, 0); }
          m.add(CYL8, 0x3a3d44, sx * (tx2 + 0.125), s.wr, zf(az), 0, 0, Math.PI / 2, 0.1, 0.03, 0.1);
        }
      }
    }
    // front and back: lower bumper band, grille, number plates (lights are added by the caller: they glow on traffic)
    const fy = s.bus ? s.sill + 0.3 : s.sill + 0.12;
    m.box(Wd * 0.9, 0.14, 0.05, trim, 0, fy, zf(0) - 0.012); m.box(Wd * 0.9, 0.14, 0.05, trim, 0, fy, zf(L) + 0.012);
    if (!s.bus) m.box(Wd * 0.42, Math.max(0.1, (s.nose - s.sill) * 0.3), 0.04, dark, 0, s.sill + (s.nose - s.sill) * 0.48, zf(0) - 0.015);
    m.box(0.46, 0.11, 0.02, 0xf2f2ec, 0, fy + 0.13, zf(0) - 0.03); m.box(0.46, 0.11, 0.02, 0xf2f2ec, 0, s.bus ? fy + 0.4 : s.deck - 0.38, zf(L) + 0.03);
    if (s.wing) { m.box(Wd * 0.84, 0.04, 0.26, trim, 0, s.deck + 0.2, zf(L - 0.18)); for (const sx of [-1, 1]) m.box(0.04, 0.2, 0.08, trim, sx * Wd * 0.34, s.deck + 0.09, zf(L - 0.2)); }
    const hy = s.nose - 0.1, ty = s.bus ? s.belt - 0.5 : s.deck - 0.16;
    m.kOf = kp;
    return { head: [[-Wd * 0.34, hy, zf(0) - 0.02], [Wd * 0.34, hy, zf(0) - 0.02]], tail: [[-Wd * 0.38, ty, zf(L) + 0.02], [Wd * 0.38, ty, zf(L) + 0.02]], roofY: s.roof, cabZ: zf((s.rf + s.rb) / 2), L, Wd };
  }
  function carLights(m, at, Wd, bus) { // headlight and tail-light shapes (parked cars: plain colours; traffic: an unlit glow mesh)
    for (const p of at.head) m.box(Wd * 0.2, bus ? 0.16 : 0.1, 0.05, 0xfff6c8, p[0], p[1], p[2]);
    for (const p of at.tail) m.box(Wd * 0.17, 0.11, 0.05, 0xff2a2a, p[0], p[1], p[2]);
  }
  const WHEEL = (() => { // a tyre: a fat cylinder with rounded shoulders (Lathe)
    const pts = [[0.3, -0.5], [0.43, -0.5], [0.5, -0.22], [0.5, 0.22], [0.43, 0.5], [0.3, 0.5]].map(q => new THREE.Vector2(q[0], q[1]));
    return new THREE.LatheGeometry(pts, 11).toNonIndexed();
  })();
  const PROP = {
    lamp: propGeo(m => { m.add(CYL6, 0x3a3f4a, 0, 2.7, 0, 0, 0, 0, 0.15, 5.4, 0.15); m.add(CYL6, 0x2a2e37, 0, 0.18, 0, 0, 0, 0, 0.34, 0.36, 0.34); m.box(0.1, 0.1, 1.5, 0x3a3f4a, 0, 5.36, -0.7); m.box(0.4, 0.14, 0.66, 0x2a2e37, 0, 5.32, -1.35); }),
    bulb: shared(LOW ? new THREE.BoxGeometry(0.3, 0.08, 0.54).translate(0, 5.22, -1.35) : new THREE.SphereGeometry(0.27, 14, 8).scale(1, 0.34, 1).translate(0, 5.15, -1.35)),
    hole: shared(new THREE.CircleGeometry(0.01, 3).rotateX(-Math.PI / 2)),   // nothing until props.glb is in (loadProps)
    drain: [0, 1, 2].map(() => shared(new THREE.CircleGeometry(0.01, 3).rotateX(-Math.PI / 2))),   // slots, waves, round: the same
    pool: shared(new THREE.CircleGeometry(5.5, 18).rotateX(-Math.PI / 2).translate(0, 0.215, -1.35)),   // just over the 20 cm pavement (KERB_Y)
    halo: shared(new THREE.IcosahedronGeometry(1.5, 3).translate(0, 5.12, -1.35)),
    cone: shared(new THREE.CylinderGeometry(0.28, 2.7, 4.9, 28, 1, true).translate(0, 2.62, -1.35)),   // the light standing in the mist under a lamp
    bench: propGeo(m => {
      if (LOW) { m.box(1.7, 0.08, 0.5, 0x9a6a3c, 0, 0.48, 0); m.box(1.7, 0.5, 0.07, 0x9a6a3c, 0, 0.82, 0.24, -0.15); }
      else { for (let k = 0; k < 4; k++) m.box(1.7, 0.05, 0.1, k % 2 ? 0x9a6a3c : 0xa8774a, 0, 0.48, -0.19 + k * 0.125); for (let k = 0; k < 3; k++) m.box(1.7, 0.1, 0.04, k % 2 ? 0x9a6a3c : 0xa8774a, 0, 0.66 + k * 0.14, 0.23 + k * 0.025, -0.15); m.box(0.06, 0.06, 0.45, 0x33373f, -0.75, 0.68, 0.02); m.box(0.06, 0.06, 0.45, 0x33373f, 0.75, 0.68, 0.02); }
      m.box(0.08, 0.48, 0.5, 0x33373f, -0.75, 0.24, 0); m.box(0.08, 0.48, 0.5, 0x33373f, 0.75, 0.24, 0);
    }),
    hydrant: propGeo(m => { m.add(CYL8, 0xe23b2e, 0, 0.36, 0, 0, 0, 0, 0.3, 0.72, 0.3); m.box(0.24, 0.16, 0.24, 0xe23b2e, 0, 0.8, 0); m.add(CYL6, 0xf2b134, 0, 0.5, 0, 0, 0, Math.PI / 2, 0.16, 0.5, 0.16); m.add(CYL8, 0xc22d22, 0, 0.05, 0, 0, 0, 0, 0.4, 0.1, 0.4); }),
    bin: propGeo(m => { m.add(CYL8, 0x2f8f5b, 0, 0.5, 0, 0, 0, 0, 0.56, 1.0, 0.56); m.add(CYL8, 0x226b44, 0, 1.03, 0, 0, 0, 0, 0.62, 0.08, 0.62); m.box(0.36, 0.12, 0.04, 0x1f1a3d, 0, 0.8, -0.28); }),
    box: propGeo(m => { m.box(0.5, 0.95, 0.44, 0x2b6cb0, 0, 0.62, 0); m.add(CYL8, 0x2b6cb0, 0, 1.08, 0, 0, 0, Math.PI / 2, 0.44, 0.5, 0.44); m.box(0.07, 0.3, 0.07, 0x33373f, -0.18, 0.15, 0); m.box(0.07, 0.3, 0.07, 0x33373f, 0.18, 0.15, 0); m.box(0.3, 0.05, 0.02, 0xf4f1ea, 0, 0.95, -0.23); }),
    // parked cars are white where the paint goes: each instance tints its own (glass and tyres are dark, so they stay dark).
    // car = three body styles (hatchback, saloon, SUV: e.sp says which), van = a panel van.
    car: ['hatch', 'sedan', 'suv'].map(k => carGeo(m => carBody(m, k))),
    van: carGeo(m => carBody(m, 'van')),
    // the modelled cars (cars.glb, loadCars) stand right around you; until they are in, the coded shapes do
    carHi: ['hatch', 'sedan', 'suv'].map(() => shared(new THREE.BufferGeometry())), vanHi: shared(new THREE.BufferGeometry()),
    carLo: ['hatch', 'sedan', 'suv'].map(k => carGeo(m => carBox(m, CAR_SPEC[k], 0xffffff))),
    vanLo: carGeo(m => carBox(m, CAR_SPEC.van, 0xffffff)),
    sigPole: propGeo(m => { m.add(CYL, 0x33373f, 0, 2.0, 0, 0, 0, 0, 0.18, 4.0, 0.18); m.box(0.54, 1.56, 0.36, 0x1f2229, 0, 4.2, 0); m.box(0.7, 0.08, 0.5, 0xf2b134, 0, 5.02, 0); m.add(CYL, 0x1f2229, 0, 0.14, 0, 0, 0, 0, 0.44, 0.28, 0.44); }),
    sigLamp: shared(new THREE.SphereGeometry(0.19, 10, 8)),
    banner: propGeo(m => { m.box(0.05, 0.05, 1.0, 0x2a2e37, 0, 4.75, 0.52); m.box(0.05, 0.05, 1.0, 0x2a2e37, 0, 2.75, 0.52); m.box(0.05, 1.95, 0.88, 0xffffff, 0, 3.75, 0.6); m.box(0.055, 0.22, 0.88, 0xdddddd, 0, 2.95, 0.6); m.box(0.055, 0.22, 0.88, 0xdddddd, 0, 4.55, 0.6); }),
  };
  // Parked cars: the low-quality box car, or the realistic body (carShape) with plain-coloured lights.
  function carBody(m, kind) {
    const s = CAR_SPEC[kind], col = 0xffffff;
    if (LOW) { carBox(m, s, col); return; }
    carLights(m, carShape(m, s, col, CAR_GLASS), s.Wd);
  }
  function carBox(m, s, col) {
    {
      const L = s.L, Wd = s.Wd, H = s.belt - s.sill, base = s.sill, cabH = s.roof - s.belt, cabL = (s.panel || s.rear) - s.ws, cabZ = ((s.panel || s.rear) + s.ws) / 2 - L / 2;
      m.box(Wd, H, L, col, 0, base + H / 2, 0);
      m.box(Wd * 0.88, cabH, cabL, 0x2d3d52, 0, base + H + cabH / 2, cabZ);
      m.box(Wd * 0.9, 0.06, cabL * 0.9, col, 0, base + H + cabH + 0.03, cabZ);
      for (const [x, z] of [[-Wd / 2, s.wf - L / 2], [Wd / 2, s.wf - L / 2], [-Wd / 2, s.wb - L / 2], [Wd / 2, s.wb - L / 2]]) m.add(CYL6, 0x222428, x, s.wr, z, 0, 0, Math.PI / 2, s.wr * 2, 0.26, s.wr * 2);
    }
  }
  const CULL = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 420), cullGeos = new Map(), cullSrc = new Map();
  function cullGeo(g) {
    let c = cullGeos.get(g);
    if (!c) {
      c = new THREE.BufferGeometry();
      for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]);
      if (g.index) c.setIndex(g.index);
      c.boundingSphere = CULL;
      cullGeos.set(g, shared(c)); cullSrc.set(c, g);
    }
    return c;
  }
  // ---------------------------------------------------------------- contact shadows (2026-12-15)
  // The user: "give objects clear contact shadows and grounded wheel/base placement so nothing looks floating or clipped".
  // The sun's shadow map is sharp but sparse (it only reaches PERF.shadowR, it shrinks to nothing under things at noon,
  // and LOW has none), so everything standing on the street also gets a soft dark footprint right under it:
  //  - static: street furniture, parked cars (a car-shaped one), trees (a dark patch at the trunk + a wide soft one under
  //    the crown), bushes and decor. Two InstancedMeshes per sub-tile (round + car), built in buildSub (buildBlobs),
  //    tilted to the slope, hidden with the thing when it's smashed (s.blobAt).
  //  - moving: people, animals, figments, traffic, you. W.person / W.animal / W.monster / W.vehicle register themselves
  //    (W.blob); updateBlobs puts each footprint on the surface under it every frame, smaller and fainter as it jumps.
  // Strength per instance = the instance colour's red (blobMaterial multiplies the alpha by it). The whole layer fades a
  // little at night (W.setClock: MAT.blob.opacity).
  function blobTex(rect) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1;
      const d = rect ? Math.hypot(Math.max(0, Math.abs(u) - 0.5) / 0.5, Math.max(0, Math.abs(v) - 0.6) / 0.4) : Math.hypot(u, v);
      const a = Math.min(1, Math.pow(Math.max(0, 1 - d), 1.35) * 1.45);   // darkest in the middle, soft all the way out
      img.data[(y * S + x) * 4 + 3] = Math.round(a * 255);
    }
    g.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  function blobMaterial(rect) {
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTex(rect), transparent: true, depthWrite: false, opacity: 0.62, fog: false });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#ifdef USE_COLOR\n\tdiffuseColor.a *= vColor.r;\n#endif'); };
    m.customProgramCacheKey = () => 'cft-blob';
    return biasMat(m, PRIO.blob, rect ? 'r' : 'o');
  }
  MAT.blob = blobMaterial(false); MAT.blobRect = blobMaterial(true);
  const BLOB_GEO = shared(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.025, 0));
  // footprint diameters of the decor kinds (metres at scale 1); unknown kinds get 1 m
  const DECOR_FOOT = { truck: 5.2, stand: 3, fountain: 4.8, terrace: 5, bigcat: 3.2, arcade: 1.4, mural: 4.4, booth: 1.4, piano: 1.9, bags: 1.7, bikes: 1.9, news: 1.7, aframe: 0.9, meter: 0.35, bollards: 1.2, barrier: 1.7, boxplanter: 2.1, crates: 1.5, cabinet: 1.4, duckbig: 2.6, statue: 2.2, statue2: 2.2, statue3: 2.2, couch: 2.3, cafe: 2.1, picnic: 2.5, potty: 1.5, vend: 1.4, mushroom: 1.6, donut: 2.2, sunflower: 0.6, crystal: 1.2, cart: 1.7, planter: 1.3, gnome: 0.6, flamingo: 0.5, cones: 0.9, balloons: 0.5 };
  const _csm = new THREE.Matrix4(), _csq = new THREE.Quaternion(), _csq2 = new THREE.Quaternion(), _csv = new THREE.Vector3(), _css = new THREE.Vector3(), _csn = new THREE.Vector3(), _csc = new THREE.Color(), BLOB_UP = new THREE.Vector3(0, 1, 0);
  // a footprint's matrix: centre (x, y, z), turned to yaw, w across (x) and l along (z), tilted to the ground's slope
  function blobMatrix(x, y, z, yaw, w, l, tilt) {
    _csq.setFromAxisAngle(BLOB_UP, yaw);
    if (tilt) {
      const r = Math.max(0.5, Math.min(2, Math.max(w, l) / 2));
      _csn.set(groundAt(x - r, z) - groundAt(x + r, z), 2 * r, groundAt(x, z - r) - groundAt(x, z + r)).normalize();
      _csq2.setFromUnitVectors(BLOB_UP, _csn); _csq.premultiply(_csq2);
    }
    return _csm.compose(_csv.set(x, y, z), _csq, _css.set(w, 1, l));
  }
  // the static footprints of one sub-tile (called by buildSub once its props are laid out)
  function buildBlobs(s, ccx, ccy, ccz, culled) {
    const round = [], rect = [], pr = s.props || {};
    s.blobAt = new Map();
    const add = (list, key, x, z, yaw, w, l, k) => { if (key) s.blobAt.set(key, [list === rect, list.length]); list.push([x, z, yaw, w, l, k, key]); };
    const R = { lamp: [0.75, 0.6], bench: [2.1, 0.5], hydrant: [0.75, 0.55], bin: [0.95, 0.6], box: [0.8, 0.55] };
    for (const kind in R) {
      const L = pr[kind] || [];
      for (let i = 0; i < L.length; i += 3) add(round, propKey(kind, L[i], L[i + 1]), L[i], L[i + 1], L[i + 2], R[kind][0], kind === 'bench' ? 0.85 : R[kind][0], R[kind][1]);
    }
    for (let v = 0; v < 4; v++) {
      const L = v < 3 ? pr['car' + v] : pr.van, sp = CAR_SPEC[v < 3 ? ['hatch', 'sedan', 'suv'][v] : 'van'];
      if (L) for (let i = 0; i < L.length; i += 4) add(rect, propKey(v < 3 ? 'car' : 'van', L[i], L[i + 1]), L[i], L[i + 1], L[i + 2], sp.Wd * CAR_K * 1.5, sp.L * CAR_K * 1.22, 0.95);
    }
    const n = s.trees.length / 2;
    for (let i = 0; i < n; i++) {
      const sx = s.trees[2 * i], sz = s.trees[2 * i + 1], hh = Math.round(sx * 7 + sz * 13), size = (0.75 + hash(hh) * 0.6) * ((s.treeQ && s.treeQ.get(i)) || 1), key = propKey('tree', sx, sz);
      add(round, null, sx, sz, 0, 4.2 * size, 4.2 * size, 0.32);   // under the crown
      add(round, key, sx, sz, 0, 1.3 * size, 1.3 * size, 0.7);      // at the trunk (smashed with the tree)
    }
    const bl = s.bushes || [];
    for (let i = 0; i < bl.length; i += 4) { const x = bl[i], z = bl[i + 1], size = bl[i + 2] === 2 ? 1 : 0.75 + hash(Math.round(x * 11 + z * 5)) * 0.55; add(round, null, x, z, 0, 2.1 * size, 2.1 * size, 0.45); }
    const dc = s.decor || {};
    for (const k in dc) {
      if (k === 'flag' || k.startsWith('chalk') || k === 'floatduck' || k === 'floatring' || k === 'lilies' || k === 'reeds') continue;
      const L = dc[k];
      for (let i = 0; i < L.length; i += 5) add(round, DECOR_HP[k] ? propKey(k, L[i], L[i + 1]) : null, L[i], L[i + 1], L[i + 2], (DECOR_FOOT[k] || 1) * L[i + 4], (DECOR_FOOT[k] || 1) * L[i + 4], 0.5);
    }
    s.blobIms = [];
    for (const [list, mat] of [[round, MAT.blob], [rect, MAT.blobRect]]) {
      if (!list.length) { s.blobIms.push(null); continue; }
      const im = new THREE.InstancedMesh(cullGeo(BLOB_GEO), mat, list.length);
      list.forEach((b, j) => {
        const gone = b[6] && (smashed.get(b[6]) === true || cleared.has(b[6]));
        blobMatrix(b[0] - ccx, standAt(b[0], b[1]) - ccy, b[1] - ccz, b[2], gone ? 0 : b[3], gone ? 0 : b[4], true);
        im.setMatrixAt(j, _csm); im.setColorAt(j, _csc.setScalar(b[5]));
      });
      im.renderOrder = 1; im.castShadow = im.receiveShadow = false; im.raycast = () => {};
      if (!LOW) im.userData.lod = 'hi';
      s.blobIms.push(culled(im));
    }
  }
  function hideBlob(e) {   // a smashed thing takes its footprint with it
    const at = e.s && e.s.blobAt && e.s.blobAt.get(e.key), im = at && e.s.blobIms && e.s.blobIms[at[0] ? 1 : 0];
    if (!im) return;
    im.getMatrixAt(at[1], _sm); e.blob = { im, i: at[1], m: _sm.clone() }; _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(at[1], _sm); im.instanceMatrix.needsUpdate = true; poolT = null;
  }
  // moving things: W.blob(obj, {r, w, l, k}) (r = radius; w/l = a car's width and length: car-shaped); registered once
  const DYN_MAX = 360, DYN_RECT = 64, dynBlobs = [];
  const dynRound = new THREE.InstancedMesh(BLOB_GEO, MAT.blob, DYN_MAX), dynRect = new THREE.InstancedMesh(BLOB_GEO, MAT.blobRect, DYN_RECT);
  for (const im of [dynRound, dynRect]) { im.count = 0; im.frustumCulled = false; im.renderOrder = 1; im.raycast = () => {}; im.setColorAt(0, _csc.setScalar(0)); }
  const _csw = new THREE.Vector3();
  function updateBlobs() {
    let nr = 0, nc = 0;
    const px = player.pos.x, pz = player.pos.z;
    for (let i = dynBlobs.length - 1; i >= 0; i--) {
      const b = dynBlobs[i], o = b.o;
      if (!o.parent) { if (b.seen || ++b.wait > 300) dynBlobs.splice(i, 1); continue; }   // removed (or never placed: given up after ~5 s)
      b.seen = true;
      if (!o.visible || (o.parent !== scene && !o.parent.visible)) continue;
      if (o.parent === scene) _csw.copy(o.position); else { o.updateWorldMatrix(true, false); _csw.setFromMatrixPosition(o.matrixWorld); }
      if (Math.abs(_csw.x - px) > 90 || Math.abs(_csw.z - pz) > 90) continue;
      const rect = !!b.w, im = rect ? dynRect : dynRound;
      if (rect ? nc >= DYN_RECT : nr >= DYN_MAX) continue;
      const gy = LV && LV.any() ? surfaceAt(_csw.x, _csw.z, _csw.y + 0.6) : standAt(_csw.x, _csw.z), up = Math.max(0, _csw.y - gy - (b.lift || 0));
      if (up > 14) continue;
      const fade = 1 / (1 + up * 0.35), sc = o.parent === scene ? (o.scale.x || 1) : 1, e = o.matrixWorld.elements;
      const yaw = !rect ? 0 : o.parent === scene ? (o.rotation.y || 0) : Math.atan2(e[8], e[10]);
      if (b.tall && (b.sunT = (b.sunT || 0) - 1) <= 0) {   // in the sun the real shadow is sharp (cft-gfx NEAR_SHADOW): no soft one on top of it. Asked a few times a second: is there a house towards the sun?
        b.sunT = 8 + (i * 5) % 9; const hl = Math.hypot(sunDir.x, sunDir.z) || 1, el = sunDir.y / hl; let shade = 0;
        if (near && nearOn() && W.night < 0.5 && rainNow < 0.4) for (let s = 1.5; s < 46 && !shade; s += 2.2) if (heightAt(_csw.x + sunDir.x / hl * s, _csw.z + sunDir.z / hl * s) > s * el + (_csw.y - gy) + 0.8) shade = 1;
        b.sunTo = near && nearOn() && W.night < 0.5 && rainNow < 0.4 && !shade ? 0 : 1; if (b.sun == null) b.sun = b.sunTo;
      }
      if (b.tall) b.sun += (b.sunTo - b.sun) * 0.12;
      if (b.tall && b.sun > 0.03) {   // somebody real: a second, long one away from the sun. Most streets lie in a building's shade, where the sun's own shadow of you is swallowed (2026-12-28, "I still see no shadows"); low quality has no other
        const hl = Math.hypot(sunDir.x, sunDir.z) || 1, len = Math.min(1.7, b.tall * hl / Math.max(0.35, sunDir.y)) * sc, w = b.r * 1.7 * sc, m = len * 0.5 + 0.1 + up * 0.5, x = _csw.x - sunDir.x / hl * m, z = _csw.z - sunDir.z / hl * m;
        if (nr < DYN_MAX - 1) { blobMatrix(x, LV && LV.any() ? surfaceAt(x, z, _csw.y + 0.6) : standAt(x, z), z, Math.atan2(sunDir.x, sunDir.z), w, len + w, true); dynRound.setMatrixAt(nr, _csm); dynRound.setColorAt(nr++, _csc.setScalar(0.85 * fade * b.sun)); }
      }
      blobMatrix(_csw.x, gy, _csw.z, yaw, (rect ? b.w : b.r * 2) * sc * (0.6 + 0.4 * fade), (rect ? b.l : b.r * 2) * sc * (0.6 + 0.4 * fade), false);
      const j = rect ? nc++ : Math.min(nr++, DYN_MAX - 1);
      im.setMatrixAt(j, _csm); im.setColorAt(j, _csc.setScalar((b.k || 0.6) * fade));
    }
    dynRound.count = Math.min(nr, DYN_MAX); dynRect.count = nc;
    dynRound.instanceMatrix.needsUpdate = dynRect.instanceMatrix.needsUpdate = true;
    if (dynRound.instanceColor) dynRound.instanceColor.needsUpdate = true;
    if (dynRect.instanceColor) dynRect.instanceColor.needsUpdate = true;
  }
  function blobFor(o, opts) { if (o && !o.userData.blob) { o.userData.blob = true; dynBlobs.push(Object.assign({ o, r: 0.4, wait: 0 }, opts)); } return o; }
  const CAR_TINT = [0xe8453c, 0x2b6cb0, 0xf4f1ea, 0x3a4150, 0xf2b134, 0x3aa6b9, 0xb9c0c8, 0x2f9e6e, 0x7b52c7, 0xff8a3d, 0xef6aa5, 0x8a5a2b];
  const BIG = new Set(['tertiary', 'secondary', 'primary', 'trunk']);

  // ---- holes in the ground: convex quads (counter-clockwise like CFTStreets.minus wants them) with their boxes
  const holeOf = p => { const q = CFTStreets.area(p) >= 0 ? p : [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]]; return { p: q, x0: Math.min(p[0], p[2], p[4], p[6]), x1: Math.max(p[0], p[2], p[4], p[6]), z0: Math.min(p[1], p[3], p[5], p[7]), z1: Math.max(p[1], p[3], p[5], p[7]) }; };
  // within 1.3 m of a hole: painted lines stop there (the sliver of ground between two ramps would lift them into the air)
  function nearHole(holes, x, z) { return inHole(holes, x, z) || [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(o => inHole(holes, x + o[0], z + o[1])); }
  function inHole(holes, x, z) { for (const h of holes) { if (x < h.x0 || x > h.x1 || z < h.z0 || z > h.z1) continue; const p = h.p; let i = 0; for (; i < 8; i += 2) { const j = (i + 2) & 7; if ((p[j] - p[i]) * (z - p[i + 1]) - (p[j + 1] - p[i + 1]) * (x - p[i]) < 0) break; } if (i >= 8) return true; } return false; }
  function cutTri(ax, az, bx, bz, cx, cz, holes) {   // what is left of a triangle: convex pieces, null = no hole touches it
    const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); let list = null;
    for (const h of holes) {
      if (h.x0 >= x1 || h.x1 <= x0 || h.z0 >= z1 || h.z1 <= z0) continue;
      if (!list) { const t = [ax, az, bx, bz, cx, cz]; list = [CFTStreets.area(t) >= 0 ? t : [ax, az, cx, cz, bx, bz]]; }
      const next = []; for (const q of list) for (const m of CFTStreets.minus(q, h.p)) next.push(m); list = next;
    }
    return list;
  }

  // ---------------------------------------------------------------- flat-shaded city geometry
  class Geo {
    // ground = true: a photo-textured drape (MAT.drape). Set geo.layer (TL.*) before adding a surface; geo.fr = null lays
    // the photo in world x/z, or [ox, oz, ax, az, bx, bz, u0, v0] lays it along unit vector a (u) and across b (v).
    // withUV (walls) also carries `wa` = this.wv = [facade style, seed, street-floor band] for cft-gfx's facade shader
    constructor(withUV, ground) { this.ix = []; this.base = 0; this.p = []; this.n = []; this.c = []; this.uv = withUV ? [] : null; this.wa = withUV ? [] : null; this.wv = [2, 0, 0]; this.gl = ground ? [] : null; this.guv = ground ? [] : null; this.gp = ground ? [] : null; this.ge = ground ? [] : null; this.layer = -1; this.fr = null; this.prio = 0; this.edge = 0; }
    // Indexed (2026-12-24): a corner that one of the last few vertices already is gets reused, so a wall is 4 vertices, not
    // 6. mark() starts a building: it never shares corners with the one before (hideVerts moves a building's own range).
    vert(x, y, z, nx, ny, nz, col, u, v) {
      const p = this.p, n = this.n, c = this.c, nv = p.length / 3, wv = this.wv;
      let gu = 0, gw = 0;
      if (this.gl) { const f = this.fr; if (this.shore) { gu = this.shore(x, z); gw = this.wsize; } else if (f) { const rx = x - f[0], rz = z - f[1]; gu = f[6] + rx * f[2] + rz * f[3]; gw = f[7] + rx * f[4] + rz * f[5]; } else { gu = x; gw = z; } }
      for (let j = nv - 1, e = Math.max(this.base, nv - 6); j >= e; j--) {
        const k = j * 3;
        if (p[k] !== x || p[k + 1] !== y || p[k + 2] !== z || n[k] !== nx || n[k + 1] !== ny || n[k + 2] !== nz || c[k] !== col.r || c[k + 1] !== col.g || c[k + 2] !== col.b) continue;
        if (this.uv && (this.uv[j * 2] !== u || this.uv[j * 2 + 1] !== v || this.wa[k] !== wv[0] || this.wa[k + 1] !== wv[1] || this.wa[k + 2] !== wv[2])) continue;
        if (this.ru && this.ru[j * 4 + 2] !== (this.rf ? this.rf[4] : 0)) continue;
        if (this.gl && (this.gl[j] !== this.layer || this.ge[j] !== this.edge || this.gp[j] !== this.prio || this.guv[j * 2] !== gu || this.guv[j * 2 + 1] !== gw)) continue;
        this.ix.push(j); return;
      }
      this.ix.push(nv);
      p.push(x, y, z); n.push(nx, ny, nz); c.push(col.r, col.g, col.b); if (this.uv) { this.uv.push(u, v); this.wa.push(wv[0], wv[1], wv[2]); }
      if (this.ru) { const f = this.rf; if (f) this.ru.push((x - f[0]) * f[2] + (z - f[1]) * f[3], (z - f[1]) * f[2] - (x - f[0]) * f[3], f[4], f[5]); else this.ru.push(0, 0, 0, 0); }   // a flat roof's own ground plan (cft-gfx flatRoof)
      if (this.gl) { this.gl.push(this.layer); this.gp.push(this.prio); this.ge.push(this.edge); this.guv.push(gu, gw); }
    }
    mark() { return (this.base = this.p.length / 3); }
    flat(ax, az, bx, bz, cx, cz, y, col, down) {
      const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0;
      if (up === !!down) { let t = bx; bx = cx; cx = t; t = bz; bz = cz; cz = t; }
      const ny = down ? -1 : 1;
      this.vert(ax, y, az, 0, ny, 0, col, 0, 0); this.vert(bx, y, bz, 0, ny, 0, col, 0, 0); this.vert(cx, y, cz, 0, ny, 0, col, 0, 0);
    }
    quadFlat(x1, z1, x2, z2, x3, z3, x4, z4, y, col) { this.flat(x1, z1, x2, z2, x3, z3, y, col); this.flat(x1, z1, x3, z3, x4, z4, y, col); }
    tri(a, b, c, col, rx, ry, rz) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * rx + ny * ry + nz * rz < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
      this.vert(a[0], a[1], a[2], nx, ny, nz, col, 0, 0); this.vert(b[0], b[1], b[2], nx, ny, nz, col, 0, 0); this.vert(c[0], c[1], c[2], nx, ny, nz, col, 0, 0);
    }
    polygon(outer, holes, y, col, down) {
      const toV = p => { const a = []; for (let i = 0; i < p.length; i += 2) a.push(new THREE.Vector2(p[i], p[i + 1])); return a; };
      const contour = toV(outer);
      if (contour.length < 3) return;
      const hv = (holes || []).map(toV).filter(h => h.length >= 3);
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(contour, hv); } catch (e) { return; }
      const all = contour.concat(...hv);
      for (const t of tris) { const a = all[t[0]], b = all[t[1]], c = all[t[2]]; if (a && b && c) this.flat(a.x, a.y, b.x, b.y, c.x, c.y, y, col, down); }
    }
    // Draped on the hills: hf(x, z) gives the surface height (groundAt, or a bridge deck), lift raises the layer above it.
    // Triangles longer than maxE are split so they follow the slope.
    dvert(x, z, hf, lift, col) {
      if (hf === groundAt) { const y = groundFace(x, z) + lift; this.vert(x, y, z, _n[0], _n[1], _n[2], col, 0, 0); }
      else this.vert(x, hf(x, z) + lift, z, 0, 1, 0, col, 0, 0);
    }
    dtri(ax, az, bx, bz, cx, cz, hf, lift, col, maxE) {
      if (maxE) {
        const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz), m = Math.max(ab, bc, ca);
        // smaller pieces where the hill bends more than 4 cm away from the straight edge (2026-12-28): a lawn piece ten metres long cut
        // off the hollow a path runs through and covered it. Flat ground is laid in as few pieces as before.
        const bent = () => { const [px, pz, qx, qz] = m === ab ? [ax, az, bx, bz] : m === bc ? [bx, bz, cx, cz] : [cx, cz, ax, az]; return Math.abs(hf((px + qx) / 2, (pz + qz) / 2) - (hf(px, pz) + hf(qx, qz)) / 2) > 0.04; };
        if (m > maxE || (m > 1.6 && hf === groundAt && bent())) {
          if (m === ab) { const mx = (ax + bx) / 2, mz = (az + bz) / 2; this.dtri(ax, az, mx, mz, cx, cz, hf, lift, col, maxE); this.dtri(mx, mz, bx, bz, cx, cz, hf, lift, col, maxE); }
          else if (m === bc) { const mx = (bx + cx) / 2, mz = (bz + cz) / 2; this.dtri(ax, az, bx, bz, mx, mz, hf, lift, col, maxE); this.dtri(ax, az, mx, mz, cx, cz, hf, lift, col, maxE); }
          else { const mx = (cx + ax) / 2, mz = (cz + az) / 2; this.dtri(ax, az, bx, bz, mx, mz, hf, lift, col, maxE); this.dtri(mx, mz, bx, bz, cx, cz, hf, lift, col, maxE); }
          return;
        }
      }
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) <= 0) { let t = bx; bx = cx; cx = t; t = bz; bz = cz; cz = t; }
      if (this.holes && hf === groundAt) {   // the open ramp of a tunnel (cft-levels.js): no ground there
        if (this.prio > 11 && this.prio < 14 && (nearHole(this.holes, ax, az) || nearHole(this.holes, bx, bz) || nearHole(this.holes, cx, cz))) return;
        const left = cutTri(ax, az, bx, bz, cx, cz, this.holes);
        if (left) { for (const q of left) for (let i = 2; i + 3 < q.length; i += 2) { this.dvert(q[0], q[1], hf, lift, col); this.dvert(q[i + 2], q[i + 3], hf, lift, col); this.dvert(q[i], q[i + 1], hf, lift, col); } return; }
      }
      this.dvert(ax, az, hf, lift, col); this.dvert(bx, bz, hf, lift, col); this.dvert(cx, cz, hf, lift, col);
    }
    // a piece of water: level at y (or on the bed of a river that falls: hf), in small pieces along the shore and big ones far out.
    // Each edge decides by itself whether it is split, so neighbouring pieces always agree. colAt(metres to the shore) or null.
    waterPoly(outer, holes, hf, lift, shore, wsize, colAt, col) {
      const toV = p => { const a = []; for (let i = 0; i < p.length; i += 2) a.push(new THREE.Vector2(p[i], p[i + 1])); return a; }, contour = toV(outer); if (contour.length < 3) return;
      const hv = (holes || []).map(toV).filter(h => h.length >= 3); let tris; try { tris = THREE.ShapeUtils.triangulateShape(contour, hv); } catch (e) { return; }
      const all = contour.concat(...hv), D = new Map(), d = (x, z) => { const k = Math.round(x * 50) * 1e8 + Math.round(z * 50); let v = D.get(k); if (v === undefined) D.set(k, v = shore(x, z)); return v; };
      const over = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); return L > Math.max(LOW ? 5 : 1.8, 0.55 * Math.min(a[2], b[2])) && L > 0.9 ? L : 0; }, mid = (a, b) => { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; return [x, z, d(x, z)]; };
      const st = []; for (const t of tris) { const q = t.map(i => all[i]); if (q[0] && q[1] && q[2]) st.push(...q.map(v => [v.x, v.y, d(v.x, v.y)])); }
      this.shore = d; this.wsize = wsize;
      while (st.length) {
        const c = st.pop(), b = st.pop(), a = st.pop(), ab = over(a, b), bc = over(b, c), ca = over(c, a), m = Math.max(ab, bc, ca);
        if (m > 0) { if (m === ab) { const q = mid(a, b); st.push(a, q, c, q, b, c); } else if (m === bc) { const q = mid(b, c); st.push(a, b, q, a, q, c); } else { const q = mid(c, a); st.push(a, b, q, q, b, c); } continue; }
        const T = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0 ? [a, b, c] : [a, c, b];
        for (const v of T) this.dvert(v[0], v[1], hf, lift, colAt ? colAt(v[2]) : col);
      }
      this.shore = null;
    }
    // one draped triangle with a colour per corner (gradients: gutters, verges), wound to face up like dtri
    dtriC(ax, az, ca, bx, bz, cb, cx, cz, cc, hf, lift) {
      if (this.holes && (inHole(this.holes, ax, az) || inHole(this.holes, bx, bz) || inHole(this.holes, cx, cz))) return;
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) <= 0) { let t = bx; bx = cx; cx = t; t = bz; bz = cz; cz = t; t = cb; cb = cc; cc = t; }
      this.dvert(ax, az, hf, lift, ca); this.dvert(bx, bz, hf, lift, cb); this.dvert(cx, cz, hf, lift, cc);
    }
    // a draped quad a b c d whose corners each have their own [x, z, lift, colour, cover]: cover 0..1 = how much of it grows
    // over what lies under it (gedge: the shader tears the edge along a noise), null = solid
    strip(a, b, c, d) {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / GS);
      if (n > 1) {   // long ones in pieces, like the paths, or they cut through the hill the path follows (2026-12-28)
        const mix = (p, q, t) => p.map((v, i) => (i === 3 || v == null ? v : v + (q[i] - v) * t));
        for (let i = 0; i < n; i++) this.strip(mix(a, b, i / n), mix(a, b, (i + 1) / n), mix(d, c, (i + 1) / n), mix(d, c, i / n));
        return;
      }
      if (this.holes && (inHole(this.holes, a[0], a[1]) || inHole(this.holes, b[0], b[1]) || inHole(this.holes, c[0], c[1]) || inHole(this.holes, d[0], d[1]))) return;   // one corner over the ramp is enough: it would hang from the ground above
      for (const T of [[a, b, c], [a, c, d]]) {
        let [p, q, r] = T; if ((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) <= 0) { const t = q; q = r; r = t; }
        for (const v of [p, q, r]) { this.edge = v[4] == null ? 0 : 1 + v[4]; this.dvert(v[0], v[1], groundAt, v[2], v[3]); }
      }
      this.edge = 0;
    }
    dquad(x1, z1, x2, z2, x3, z3, x4, z4, hf, lift, col, maxE) { this.dtri(x1, z1, x2, z2, x3, z3, hf, lift, col, maxE); this.dtri(x1, z1, x3, z3, x4, z4, hf, lift, col, maxE); }
    dpolygon(outer, holes, hf, lift, col, maxE) {
      const toV = p => { const a = []; for (let i = 0; i < p.length; i += 2) a.push(new THREE.Vector2(p[i], p[i + 1])); return a; };
      const contour = toV(outer);
      if (contour.length < 3) return;
      const hv = (holes || []).map(toV).filter(h => h.length >= 3);
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(contour, hv); } catch (e) { return; }
      const all = contour.concat(...hv);
      for (const t of tris) { const a = all[t[0]], b = all[t[1]], c = all[t[2]]; if (a && b && c) this.dtri(a.x, a.y, b.x, b.y, c.x, c.y, hf, lift, col, maxE); }
    }
    get empty() { return this.p.length === 0; }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if (this.uv) { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('wa', new THREE.Float32BufferAttribute(this.wa, 3)); }
      if (this.ru) g.setAttribute('ru', new THREE.Float32BufferAttribute(this.ru, 4));
      if (this.gl) { g.setAttribute('glayer', new THREE.Float32BufferAttribute(this.gl, 1)); g.setAttribute('guv', new THREE.Float32BufferAttribute(this.guv, 2)); g.setAttribute('gprio', new THREE.Float32BufferAttribute(this.gp, 1)); g.setAttribute('gedge', new THREE.Float32BufferAttribute(this.ge, 1)); }
      g.setIndex(this.ix);
      g.computeBoundingSphere();
      return g;
    }
  }

  // ---------------------------------------------------------------- state
  const W = { THREE, scene, camera, renderer, places: [], placeIds: new Set(), onPlace: null };
  Object.assign(W, CGW);   // colour blocks (defined with the materials, above)
  let origin = null, gen = 0;
  const tiles = new Map();
  let allSubs = [], inflight = 0;
  const buckets = new Map(), upBuckets = new Map(), nameBuckets = new Map(), hchunks = new Map(), rchunks = new Map(), pchunks = new Map(), lchunks = new Map(), cchunks = new Map(), segBuckets = new Map();
  const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), vy: 0, grounded: true, face: 0, phase: 0, speed: 0, heading: 0, moved: 0, footMoved: 0, slope: 0, pitch: 0 };
  // Character size (2026-11-28, the user: "make all characters 30% smaller. that way the world will feel bigger"):
  // people (W.person), animals (W.animal), figments (cft-fun spawnMonster) and the small rides (skateboard, scooter,
  // bike, moped) are drawn at CHAR_K; the follow camera, speech bubbles, name tags and shot heights follow it.
  // 2026-12-16: 0.7 -> 0.77 (the user: "increase characters size by 10%, too small compared to real life").
  // Cars, buildings, streets and MEGA figments keep their size. Gameplay distances (speed, reach, radius) are in metres.
  const CHAR_K = 0.77, CAM_DIST = 7.5 * 0.75;
  W.CHAR_K = CHAR_K;
  W.CAR_K = CAR_K;
  W.MAT = MAT; W.seeThrough = seeThrough; W.inRings = inRings; W.FLOOR_H = FLOOR_H; W.WIN_W = WIN_W;   // for cft-wreck.js: a knocked-down building's pieces wear its own walls
  W.charH = h => h * CHAR_K;   // a height on a full-size person (1.6 m = eyes) -> the same spot on today's characters
  const cam = { yaw: 0, pitch: 0.32, dist: CAM_DIST, cur: CAM_DIST, lookT: 0, shake: 0, aimK: 0, oy: 0, op: 0, wy: 0, wp: 0, vy: 0, vp: 0, lookIn: 0, shoulder: 0, bossK: 0 };   // oy / op: how far the picture is turned / raised to keep you in view (updateCamera), wy / wp where to, vy / vp speed
  const SALTO = opts.tune && opts.tune.salto || { hold: 0.18, up: 7.9, far: 1.2, secs: 0.64 }, STATUES = opts.tune && opts.tune.statues || { step: 9, gap: 5, max: 40 };
  const CLIMB = opts.tune && opts.tune.climb || { look: 0.35, push: 0.35, straight: 0.8, hitWait: 1, fightWait: 0.4, letGo: 0.5, dropH: 2, slide: 4, webHold: 2, vault: 0.2, vaultM: 0.1 };   // D.TUNE.climb
  const input = { f: 0, b: 0, l: 0, r: 0, sprint: false, jump: false, hold: false, jx: 0, jy: 0 };  // hold = Space (or the jump button) held down: jetpacks, gliding
  let ride = { mode: 'foot', walk: 6.2, run: 12.5, jump: 8.5, radius: 0.4, kind: null };
  W.player = player; W.cam = cam; W.input = input; W.controls = { enabled: true, look: true };
  W.TOUCH = matchMedia('(pointer: coarse)').matches;

  // ---------------------------------------------------------------- tile sources (IndexedDB cache, then OpenFreeMap / Mapterhorn,
  // then the game server's backup copy). Keys: street tiles '14/x/y' (IndexedDB) = 'v/14/x/y' (server); hills 't/z/x/y'.
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(res => {
      try {
        const r = indexedDB.open('cityfuntime', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('tiles');
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function idb(mode, k, v) {
    const d = await db();
    if (!d) return null;
    return new Promise(res => {
      try {
        const st = d.transaction('tiles', mode).objectStore('tiles');
        const q = mode === 'readonly' ? st.get(k) : st.put(v, k);
        q.onsuccess = () => res(q.result || null);
        q.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  }
  let urlPromise = null;
  function tileUrl() {
    if (!urlPromise) urlPromise = (async () => {
      let cached = null;
      try { cached = JSON.parse(localStorage.getItem('cityfuntime.tileurl') || 'null'); } catch (e) { /* ignore */ }
      if (cached && Date.now() - cached.t < 86400000) return cached.u;
      try {
        const j = await (await fetch(TM.TILEJSON)).json();
        try { localStorage.setItem('cityfuntime.tileurl', JSON.stringify({ u: j.tiles[0], t: Date.now() })); } catch (e) { /* private mode */ }
        return j.tiles[0];
      } catch (e) {
        urlPromise = null;
        if (cached) return cached.u;
        throw new Error('cannot reach the map server');
      }
    })();
    return urlPromise;
  }
  function fetchT(url, ms) { // fetch that gives up after ms (a hanging map server must not freeze the loading screen)
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const tm = ctl ? setTimeout(() => ctl.abort(), ms || 10000) : null;
    return fetch(url, ctl ? { signal: ctl.signal } : {}).finally(() => clearTimeout(tm));
  }
  // Upstream first; if it can't be reached, the server's copy. Resolves to an ArrayBuffer (empty = no tile there).
  async function fetchTile(akey, url) {
    try {
      const res = await fetchT(await url());
      if (res.status === 404 || res.status === 204) return { buf: new ArrayBuffer(0), up: true };
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return { buf: await res.arrayBuffer(), up: true };
    } catch (err) {
      const b = await fromBackup(akey);
      if (b === undefined) throw err;
      return { buf: b || new ArrayBuffer(0), up: false };
    }
  }
  async function tileBuffer(x, y) {
    const k = TM.key(x, y), ak = 'v/' + k;
    const hit = await idb('readonly', k);
    if (hit) { queueArchive(ak); return hit; }
    const r = await fetchTile(ak, async () => (await tileUrl()).replace('{z}', TM.Z).replace('{x}', x).replace('{y}', y));
    idb('readwrite', k, r.buf);
    if (r.up) queueArchive(ak);
    return r.buf;
  }

  // Looks at the map of a rectangle (metres) without loading it: fn(kind, x, z, value) for streets (metres), stores and metro stations
  // (TM.peek). One tile at a time with a breath between them. false = the map server gave no answer.
  W.peekMap = async function (x0, z0, x1, z1, fn, free) {
    const M = origin.M, g = gen;
    for (let x = Math.floor(origin.gx0 + x0 / M); x <= Math.floor(origin.gx0 + x1 / M); x++) for (let y = Math.floor(origin.gy0 + z0 / M); y <= Math.floor(origin.gy0 + z1 / M); y++) {
      let buf; try { buf = await tileBuffer(x, y); } catch (e) { return false; }
      do await new Promise(r => setTimeout(r, 160)); while (free && g === gen && !free());
      if (g !== gen) return false;
      const ox = (x - origin.gx0) * M, oz = (y - origin.gy0) * M, s = M / TM.EXT;
      if (buf.byteLength) TM.peek(buf, (k, a, b, v) => fn(k, ox + a * s, oz + b * s, k === 'road' ? v * s : v));
    }
    return true;
  };
  // The server's backup copy (window.CFT.tiles, set up by the page). undefined = not there, null = "no tile here".
  const b64buf = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  async function fromBackup(key) {
    const hooks = window.CFT && window.CFT.tiles;
    if (!hooks) return undefined;
    try {
      const r = await hooks.backup(key);
      if (!r || !r.found) return undefined;
      return r.missing ? null : b64buf(r.data);
    } catch (e) { return undefined; }
  }
  // ---------------------------------------------------------------- boroughs (2026-11-17): every borough looks different
  // The names come from the place layer of zoom-11 tiles (TM.places, ~14 km across, cached in IndexedDB as '11/x/y'): a point
  // per borough / district (class suburb: Montréal's boroughs, New York's five, Paris's arrondissements) and per town.
  // A spot belongs to the nearest borough or town point within BORO_R (a fair guess at the real border); further out, the
  // nearest city. Each borough gets one of LOOKS (boroughs near each other never share one): walls tinted toward `wall`,
  // roofs from `roof`, kerbs painted in `a` stripes, centre lines in `line` colour and `dash` pattern, crowns of trees
  // (`tree` = [h, s, l], null = green), lamp-post banners in `a` / `b`. W.districtAt(x, z) -> { n, look } (HUD, missions).
  // Sub-tiles built before the names arrived (or whose borough changed) are rebuilt in place (boro.stale, in pumpTiles).
  const LOOKS = [
    { id: 'raspberry', n: 'Raspberry', a: 0xd4245e, b: 0xffe1ea, wall: 0xf0a6b8, roof: [0x8a3a4c, 0x6b2d3b], line: 0xffc21f, dash: 'dash', tree: [0.94, 0.5, 0.74] },
    { id: 'mint', n: 'Mint', a: 0x20c997, b: 0xe0fff4, wall: 0x9fdcc5, roof: [0x2f6b5a, 0x3a5f55], line: 0xffffff, dash: 'double', tree: null },
    { id: 'tangerine', n: 'Tangerine', a: 0xff8a1f, b: 0xfff0dc, wall: 0xf3bd88, roof: [0x9a4a22, 0x7a3d1e], line: 0xffffff, dash: 'long', tree: [0.07, 0.75, 0.5] },
    { id: 'grape', n: 'Grape', a: 0x6b4eff, b: 0xece6ff, wall: 0xbcb0f3, roof: [0x3d3470, 0x2f2a55], line: 0xffc21f, dash: 'dots', tree: [0.42, 0.4, 0.36] },
    { id: 'lemon', n: 'Lemon', a: 0xf2b705, b: 0xfff6cc, wall: 0xf2dc8a, roof: [0x6b5a2a, 0x5a4a22], line: 0xffffff, dash: 'dash', tree: [0.13, 0.75, 0.5] },
    { id: 'sky', n: 'Sky', a: 0x2f9bff, b: 0xe1f0ff, wall: 0xa9cdf2, roof: [0x2e4a6b, 0x3a556e], line: 0xffc21f, dash: 'double', tree: null },
    { id: 'terracotta', n: 'Terracotta', a: 0xe85d3c, b: 0xffe6dc, wall: 0xe6a68c, roof: [0xa8442a, 0x8e3a24], line: 0xffffff, dash: 'dots', tree: [0.2, 0.45, 0.4] },
    { id: 'lime', n: 'Lime', a: 0x7cc417, b: 0xf1ffd9, wall: 0xcfe39a, roof: [0x4a5a28, 0x3f4d22], line: 0xffffff, dash: 'long', tree: [0.25, 0.7, 0.48] },
    { id: 'teal', n: 'Teal', a: 0x0fa3b1, b: 0xdcf8fa, wall: 0x93d3d6, roof: [0x1f5a60, 0x24484c], line: 0xffc21f, dash: 'dash', tree: null },
    { id: 'lavender', n: 'Lavender', a: 0xa35cff, b: 0xf3e8ff, wall: 0xd4b8f0, roof: [0x5a3f7a, 0x4a3466], line: 0xffffff, dash: 'double', tree: [0.76, 0.45, 0.66] },
    { id: 'cherry', n: 'Cherry', a: 0xd62839, b: 0xffe0e3, wall: 0xdc9f9f, roof: [0x5a2a2a, 0x6e3030], line: 0xffffff, dash: 'dots', tree: [0.01, 0.6, 0.45] },
    { id: 'slate', n: 'Slate', a: 0x3f4b5e, b: 0xf4f6fa, wall: 0xc4ccd6, roof: [0x2f3640, 0x3a4048], line: 0xffc21f, dash: 'long', tree: [0.36, 0.25, 0.42] },
  ];
  for (const L of LOOKS) { L.ac = new THREE.Color(L.a); L.bc = new THREE.Color(L.b); L.wc = new THREE.Color(L.wall); L.lc = new THREE.Color(L.line); L.rc = L.roof.map(c => new THREE.Color(c)); L.pc = new THREE.Color(0x9c9890).lerp(L.wc, 0.08); L.css = '#' + L.ac.getHexString(); L.ink = (0.2126 * L.ac.r + 0.7152 * L.ac.g + 0.0722 * L.ac.b) > 0.42 ? '#1f1a3d' : '#ffffff'; L.map = '#' + new THREE.Color(0xcbc3b4).lerp(L.ac, 0.35).getHexString(); L.mapLine = '#' + new THREE.Color(0xb3a998).lerp(L.ac, 0.45).getHexString(); }
  W.LOOKS = LOOKS;
  const BORO_Z = 11, BORO_R = 6000, CITY_R = 25000, BORO_MIX = 0.5;
  const boro = { tiles: new Map(), pts: [], stale: new Set() };
  const strHash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };
  function districtAt(x, z) {
    let best = null, bd = Infinity, city = null, cd = Infinity;
    for (const p of boro.pts) {
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (p.c === 'city') { if (d < cd) { cd = d; city = p; } } else if (d < bd) { bd = d; best = p; }
    }
    if (best && bd < BORO_R * BORO_R) return best;
    if (city && cd < CITY_R * CITY_R) return city;
    return best || city;
  }
  W.districtAt = (x, z) => { const p = districtAt(x, z); return p ? { n: p.n, c: p.c, look: LOOKS[p.li] } : null; };
  W.districts = () => boro.pts.map(p => ({ n: p.n, c: p.c, x: p.x, z: p.z, look: LOOKS[p.li] }));
  const lookAt = (x, z) => { const p = districtAt(x, z); return p ? LOOKS[p.li] : null; };
  // Each borough takes its name's look unless a borough within LOOK_GAP already has it; then the look whose nearest
  // twin is furthest away. The order is by name, so the same boroughs get the same looks on every visit.
  const LOOK_GAP = 9000;
  function assignLooks() {
    const done = [];
    for (const p of boro.pts.slice().sort((a, b) => a.n < b.n ? -1 : a.n > b.n ? 1 : a.x - b.x)) {
      const gap = new Array(LOOKS.length).fill(Infinity);
      for (const q of done) gap[q.li] = Math.min(gap[q.li], Math.hypot(q.x - p.x, q.z - p.z));
      const pref = strHash(p.n) % LOOKS.length;
      p.li = pref;
      if (gap[pref] < LOOK_GAP) for (let k = 1; k < LOOKS.length; k++) { const i = (pref + k) % LOOKS.length; if (gap[i] > gap[p.li]) p.li = i; }
      done.push(p);
    }
  }
  // Which looks a sub-tile used (its corners + centre): when that changes, it is rebuilt.
  const subLooks = s => [[s.x0, s.z0], [s.x1, s.z0], [s.x0, s.z1], [s.x1, s.z1], [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2]].map(([x, z]) => { const p = districtAt(x, z); return p ? p.n + p.li : '-'; }).join('|');
  function addBoroughs(list) {
    let added = 0;
    for (const p of list) {
      const { x, z } = W.toXZ(p.lat, p.lon);
      if (boro.pts.some(q => q.n === p.n && Math.hypot(q.x - x, q.z - z) < 1500)) continue;
      boro.pts.push({ n: p.n, c: p.c, x, z, li: 0 }); added++;
    }
    if (!added) return;
    assignLooks();
    for (const s of allSubs) if (s.group && s.looks !== subLooks(s)) boro.stale.add(s);
  }
  function requestBoroTile(x, y) {
    const k = BORO_Z + '/' + x + '/' + y, g = gen;
    if (boro.tiles.has(k)) return;
    boro.tiles.set(k, 'loading');
    (async () => {
      let buf = await idb('readonly', k);
      if (!buf) {
        const res = await fetchT((await tileUrl()).replace('{z}', BORO_Z).replace('{x}', x).replace('{y}', y), 20000);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        buf = await res.arrayBuffer();
        idb('readwrite', k, buf);
      }
      if (g !== gen) return;
      boro.tiles.set(k, 'ready');
      addBoroughs(TM.places(buf, BORO_Z, x, y));
    })().catch(err => {
      if (g !== gen) return;
      console.warn('borough names', k, err);
      boro.tiles.set(k, 'error');
      setTimeout(() => { if (g === gen && boro.tiles.get(k) === 'error') boro.tiles.delete(k); }, 30000);
    });
  }
  // The zoom-11 tile under the player, plus the next one when the player is within 3 km of its edge.
  function pumpBoroughs(px, pz) {
    const sc = 1 << (TM.Z - BORO_Z), gx = (origin.gx0 + px / origin.M) / sc, gy = (origin.gy0 + pz / origin.M) / sc;
    const e = 3000 / (origin.M * sc), tx = Math.floor(gx), ty = Math.floor(gy);
    requestBoroTile(tx, ty);
    const fx = gx - tx, fy = gy - ty, dx = fx < e ? -1 : fx > 1 - e ? 1 : 0, dy = fy < e ? -1 : fy > 1 - e ? 1 : 0;
    if (dx) requestBoroTile(tx + dx, ty);
    if (dy) requestBoroTile(tx, ty + dy);
    if (dx && dy) requestBoroTile(tx + dx, ty + dy);
  }

  // Tiles this player loaded get copied to the server in small batches (it fetches them itself and keeps them).
  const ARCH_KEY = 'cityfuntime.archived', archQueue = new Set();
  let archived = null, archTimer = null, archFull = false;
  function archivedSet() {
    if (!archived) { try { archived = new Set(JSON.parse(localStorage.getItem(ARCH_KEY) || '[]')); } catch (e) { archived = new Set(); } }
    return archived;
  }
  function queueArchive(key) {
    if (archFull || !(window.CFT && window.CFT.tiles) || archivedSet().has(key)) return;
    archQueue.add(key);
    if (!archTimer) archTimer = setTimeout(flushArchive, 4000);
  }
  async function flushArchive() {
    archTimer = null;
    const hooks = window.CFT && window.CFT.tiles, keys = [...archQueue].slice(0, 8);
    keys.forEach(k => archQueue.delete(k));
    if (!hooks || !keys.length) return;
    try {
      const r = await hooks.archive(keys);
      if (r && r.full) archFull = true;
      const set = archivedSet();
      for (const k of (r && r.have) || []) set.add(k);
      try { localStorage.setItem(ARCH_KEY, JSON.stringify([...set].slice(-6000))); } catch (e) { /* private mode */ }
    } catch (e) { /* best effort: tried again next session */ }
    if (archQueue.size && !archFull && !destroyed) archTimer = setTimeout(flushArchive, 1500);
  }
  let destroyed = false;
  loadGround();

  // ---------------------------------------------------------------- terrain (Mapterhorn elevation tiles)
  // Terrarium WebP, 512 px: metres = R * 256 + G + B / 256 - 32768. Zoom 15 (about 1.7 m a pixel) where the country
  // has detailed data, else the best lower zoom (404 -> parent tile). Decoded to 256 x 256 (2 x 2 averages).
  // Ground height = (elevation - elevation at home) x EXAG, on a GS-metre grid of triangles (the same ones the
  // terrain meshes use, so things placed with groundAt sit exactly on the drawn ground).
  const terr = { h0: null, off: false, tiles: new Map(), src: new Map(), inflight: 0, minY: 0, homeKey: '', hx: 0, hy: 0 };
  const nodes = new Map();
  const to15 = (x, z) => [(origin.gx0 + x / origin.M) * 2, (origin.gy0 + z / origin.M) * 2];
  async function terrainBuffer(z, x, y) { // ArrayBuffer, or null when there is no tile at this zoom
    const k = 't/' + z + '/' + x + '/' + y;
    const hit = await idb('readonly', k);
    if (hit) { queueArchive(k); return hit.byteLength ? hit : null; }
    const r = await fetchTile(k, async () => TERRAIN_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    idb('readwrite', k, r.buf);
    if (r.up) queueArchive(k);
    return r.buf.byteLength ? r.buf : null;
  }
  async function decodeTerrain(buf, z, y) {
    const blob = new Blob([buf], { type: 'image/webp' });
    let img;
    try { img = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    catch (e) {
      const url = URL.createObjectURL(blob);
      try { img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('bad terrain image')); im.src = url; }); }
      finally { URL.revokeObjectURL(url); }
    }
    const N = img.width, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    if (img.close) img.close();
    const d = g.getImageData(0, 0, N, N).data;
    const full = cleanHeights(d, N);
    const n = N >> 1, h = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = 2 * j * N + 2 * i;
      h[j * n + i] = (full[o] + full[o + 1] + full[o + N] + full[o + N + 1]) / 4;
    }
    // Hills are drawn EXAG x taller, but only the broad shape (a DETAIL_M blur): banks, quays, trenches and railway cuts keep
    // their real height. Stored = smooth + (raw - smooth) / EXAG, so (stored - h0) x EXAG = EXAG x (smooth - h0) + detail.
    // Before 2026-11-27 a 10 m river quay became a 15 m grey wall and a sunken highway a canyon: holes, to the user's eye.
    if (z != null) {
      const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / Math.pow(2, z)))), pxM = 40075016.7 * Math.cos(lat) / Math.pow(2, z) / n;
      const R = Math.round(DETAIL_M / pxM);
      if (R >= 1) { const sm = boxBlur(h, n, R); for (let k = 0; k < n * n; k++) h[k] = sm[k] + (h[k] - sm[k]) / EXAG; }
    }
    let mn = Infinity;
    for (let k = 0; k < n * n; k++) if (h[k] < mn) mn = h[k];
    return { h, n, min: mn, fixed: full.fixed };
  }
  // Box blur of an n x n grid, radius R, rows then columns. Past the edge the grid is mirrored around the edge value
  // (2 x edge - mirror), which keeps a straight slope straight, so neighbouring tiles meet without a step.
  const DETAIL_M = 60;
  function boxBlur(src, n, R) {
    const tmp = new Float32Array(n * n), out = new Float32Array(n * n), ext = new Float32Array(n + 2 * R), w = 2 * R + 1;
    const pass = (from, to, rowStep, colStep) => {
      for (let r = 0; r < n; r++) {
        const base = r * rowStep, at = i => from[base + i * colStep];
        const e0 = at(0), e1 = at(n - 1);
        for (let i = -R; i < n + R; i++) {
          let v;
          if (i < 0) v = 2 * e0 - at(Math.min(n - 1, -i));
          else if (i >= n) v = 2 * e1 - at(Math.max(0, 2 * (n - 1) - i));
          else v = at(i);
          ext[i + R] = v;
        }
        let sum = 0;
        for (let i = 0; i < w; i++) sum += ext[i];
        for (let i = 0; i < n; i++) { to[base + i * colStep] = sum / w; sum += ext[i + w] - ext[i]; }
      }
    };
    pass(src, tmp, n, 1);
    pass(tmp, out, 1, n);
    return out;
  }
  // Holes in the ground (2026-11-27, the user: "some areas of the city have huge holes, as if map topology data is bad").
  // One wrong pixel used to become a pit: Terrarium puts 256 m in the red channel, so a browser that adds noise to canvas
  // read-back (Brave, Safari private windows, privacy add-ons) or a no-data pixel (R=G=B=0 = -32768 m) drops a 3 m square
  // hundreds of metres. Values outside -450..9000 m are dropped, a pixel more than SPIKE_M from the median of its 3 x 3
  // neighbours takes that median, and dropped pixels are filled from their neighbours. A tile that is mostly unreadable throws
  // (the caller tries a lower zoom, then keeps the area level with its neighbours). TERR_FIX counts the repairs (W.groundCheck).
  const SPIKE_M = 12, TERR_FIX = { spikes: 0, filled: 0, unreadable: 0 };
  function cleanHeights(d, N) {
    const NN = N * N, H = new Float32Array(NN);
    let bad = 0;
    for (let k = 0; k < NN; k++) {
      const o = k * 4, v = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768;
      if (v > -450 && v < 9000) H[k] = v; else { H[k] = NaN; bad++; }
    }
    if (bad > NN * 0.5) { TERR_FIX.unreadable++; throw new Error('unreadable elevation tile'); }
    const out = new Float32Array(NN), w = new Float32Array(9);
    let spikes = 0, filled = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, v = H[k];
      let m = 0;
      for (let b = -1; b <= 1; b++) { const jj = j + b; if (jj < 0 || jj >= N) continue; for (let a = -1; a <= 1; a++) { const ii = i + a; if (ii < 0 || ii >= N) continue; const q = H[jj * N + ii]; if (q === q) { let t = m++; while (t > 0 && w[t - 1] > q) { w[t] = w[t - 1]; t--; } w[t] = q; } } }
      if (!m) { out[k] = NaN; continue; }
      const med = m & 1 ? w[m >> 1] : (w[(m >> 1) - 1] + w[m >> 1]) / 2;
      if (v !== v) { out[k] = med; filled++; } else if (Math.abs(v - med) > SPIKE_M) { out[k] = med; spikes++; } else out[k] = v;
    }
    // bigger no-data patches: grow inwards from the known edge, a ring per pass
    for (let pass = 0, left = 1; left && pass < 64; pass++) {
      left = 0;
      for (let k = 0; k < NN; k++) {
        if (out[k] === out[k]) continue;
        const i = k % N; let sum = 0, c = 0;
        if (i > 0 && out[k - 1] === out[k - 1]) { sum += out[k - 1]; c++; }
        if (i < N - 1 && out[k + 1] === out[k + 1]) { sum += out[k + 1]; c++; }
        if (k >= N && out[k - N] === out[k - N]) { sum += out[k - N]; c++; }
        if (k < NN - N && out[k + N] === out[k + N]) { sum += out[k + N]; c++; }
        if (c) { out[k] = sum / c; filled++; } else left++;
      }
    }
    TERR_FIX.spikes += spikes; TERR_FIX.filled += filled;
    out.fixed = spikes + filled;
    return out;
  }
  function terrainSource(z, x, y) { // the best tile covering z/x/y: {h, n, min, z, x, y} or null (no heights at all)
    const k = z + '/' + x + '/' + y;
    let p = terr.src.get(k);
    if (!p) {
      p = (async () => {
        let buf = null, err = null;
        try { buf = await terrainBuffer(z, x, y); if (buf) return Object.assign(await decodeTerrain(buf, z, y), { z, x, y }); }
        catch (e) { err = e; }   // unreachable or unreadable: the coarser tile above still has the hill (2026-11-27)
        if (z > TZ_MIN) { try { const up = await terrainSource(z - 1, x >> 1, y >> 1); if (up || !err) return up; } catch (e2) { if (!err) throw e2; } }
        if (err) throw err;
        return null;
      })();
      p.catch(() => terr.src.delete(k));
      terr.src.set(k, p);
    }
    return p;
  }
  function requestTerrain(tx, ty) {
    const k = tx + '/' + ty, g = gen, old = terr.tiles.get(k);
    const t = { k, tx, ty, state: 'loading', src: null, tries: old ? old.tries : 0 };
    terr.tiles.set(k, t);
    terr.inflight++;
    terrainSource(TZ, tx, ty).then(src => {
      if (g !== gen) return;
      t.src = src; t.state = src ? 'ready' : 'flat';
      onTerrain(t);
    }).catch(err => {
      if (g !== gen) return;
      console.warn('terrain', k, err);
      t.tries++;
      if (t.tries >= TERR_TRIES) { t.state = 'flat'; t.flatH = neighbourHeight(tx, ty); onTerrain(t); } // give up: level with the squares around it
      else { t.state = 'error'; t.retryAt = performance.now() + 2500 * Math.pow(2, t.tries - 1); }
    }).finally(() => { if (g === gen) terr.inflight--; });
  }
  // A square whose heights never arrive is drawn level with the squares around it: the mean of their heights along the
  // shared edges (home height only when nothing around it is known). It used to sit at home height, so on a hillside it
  // became a pit or a mesa as wide as the square (~1 km): the "huge holes".
  const TERR_TRIES = 5;
  function neighbourHeight(tx, ty) {
    let sum = 0, c = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const q = terr.tiles.get((tx + dx) + '/' + (ty + dy));
      if (!q || q.state !== 'ready') continue;
      for (let f = 0.1; f < 1; f += 0.2) {   // five points along the edge the two squares share
        const gx = dx ? (dx < 0 ? tx : tx + 1) : tx + f, gy = dy ? (dy < 0 ? ty : ty + 1) : ty + f;
        sum += sampleRaw(q, gx, gy); c++;
      }
    }
    return c ? sum / c : null;
  }
  function onTerrain(t) {
    if (terr.h0 == null && !terr.off && t.k === terr.homeKey) {
      if (t.state === 'ready') { terr.h0 = sampleRaw(t, terr.hx, terr.hy); for (const q of terr.tiles.values()) lowest(q); }
      else terr.off = true; // no heights for home: the whole world stays flat
    } else lowest(t);
    if (LV) LV.wake();
  }
  function lowest(t) { if (t.state === 'ready' && terr.h0 != null) terr.minY = Math.min(terr.minY, (t.src.min - terr.h0) * EXAG); }
  function sampleRaw(t, gx, gy) { // bilinear, in metres; gx, gy are zoom-15 tile coordinates
    const s = t.src, f = Math.pow(2, TZ - s.z), n = s.n;
    let u = (gx / f - s.x) * n - 0.5, v = (gy / f - s.y) * n - 0.5;
    u = u < 0 ? 0 : u > n - 1.001 ? n - 1.001 : u; v = v < 0 ? 0 : v > n - 1.001 ? n - 1.001 : v;
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, h = s.h, o = j * n + i;
    return (h[o] * (1 - fu) + h[o + 1] * fu) * (1 - fv) + (h[o + n] * (1 - fu) + h[o + n + 1] * fu) * fv;
  }
  function elevAt(x, z) { // metres above sea level (local bumps scaled by 1/EXAG, see decodeTerrain), NaN while unknown
    if (!origin) return NaN;
    const [gx, gy] = to15(x, z), t = terr.tiles.get(Math.floor(gx) + '/' + Math.floor(gy));
    if (!t) return NaN;
    if (t.state === 'ready') return sampleRaw(t, gx, gy);
    return t.state === 'flat' && terr.h0 != null ? (t.flatH != null ? t.flatH : terr.h0) : NaN;
  }
  function node(i, j) { // ground height at grid node (i, j), cached once known
    const k = ckey(i, j), idx = (j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH);
    let a = nodes.get(k);
    if (a && a[idx] === a[idx]) return a[idx];
    const e = elevAt(i * GS, j * GS);
    if (e !== e) return 0;
    if (!a) { a = new Float32Array(CH * CH).fill(NaN); nodes.set(k, a); }
    const h = (e - terr.h0) * EXAG;
    return (a[idx] = WA && WA.any() ? WA.node(i, j, h) : h);   // a pond lies level, its bank comes down to it (cft-water.js)
  }
  let WA = null;
  const newWater = () => { WA = WATER ? WATER.create({ GS, raw: (i, j) => { const e = elevAt(i * GS, j * GS); return terr.h0 == null ? NaN : (e - terr.h0) * EXAG; } }) : null; W.waters = WA; };
  function waterTile(t) {   // a map tile has arrived with water in it: the ground there is worked out again
    if (!WA) return;
    const boxes = WA.add(t); if (!boxes.length) return;
    WA.touched((i, j) => { const a = nodes.get(ckey(i, j)); if (a) a[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] = NaN; });
    for (const s of allSubs) if (s.tile !== t && (s.group || s.job) && boxes.some(b => b[0] < s.x1 && b[2] > s.x0 && b[1] < s.z1 && b[3] > s.z0)) { if (s.group) boro.stale.add(s); else { jobs.delete(s); s.job = null; s.jobOld = null; } }
  }
  function capNode(i, j, y) {   // the ground at grid node (i, j) comes down to y (a mound the elevation data left on a road under a bridge: cft-levels.js)
    if (!(node(i, j) > y + 0.02) || !known(i * GS, j * GS)) return false;
    nodes.get(ckey(i, j))[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] = y;
    return true;
  }
  function raiseNode(i, j, y) {   // and up to y: the bank under the end of a bridge
    if (!(node(i, j) < y - 0.02) || !known(i * GS, j * GS)) return false;
    nodes.get(ckey(i, j))[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] = y;
    return true;
  }
  const known = (x, z) => terr.off || (terr.h0 != null && elevAt(x, z) === elevAt(x, z));
  function groundAt(x, z) {
    if (terr.h0 == null) return 0;
    const fx = x / GS, fz = z / GS, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = node(i, j), d = node(i + 1, j + 1);
    if (u >= v) { const b = node(i + 1, j); return a + u * (b - a) + v * (d - b); }
    const c = node(i, j + 1);
    return a + v * (c - a) + u * (d - c);
  }
  const _n = [0, 1, 0];
  // groundAt plus the slope of that triangle in _n (one lookup for draped geometry)
  function groundFace(x, z) {
    if (terr.h0 == null) { _n[0] = 0; _n[1] = 1; _n[2] = 0; return 0; }
    const fx = x / GS, fz = z / GS, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = node(i, j), d = node(i + 1, j + 1);
    let h, sx, sz;
    if (u >= v) { const b = node(i + 1, j); h = a + u * (b - a) + v * (d - b); sx = b - a; sz = d - b; }
    else { const c = node(i, j + 1); h = a + v * (c - a) + u * (d - c); sx = d - c; sz = c - a; }
    const l = Math.hypot(sx, GS, sz);
    _n[0] = -sx / l; _n[1] = GS / l; _n[2] = -sz / l;
    return h;
  }
  function normalAt(x, z) {
    if (terr.h0 == null) { _n[0] = 0; _n[1] = 1; _n[2] = 0; return _n; }
    const dx = groundAt(x - GS, z) - groundAt(x + GS, z), dz = groundAt(x, z - GS) - groundAt(x, z + GS), l = Math.hypot(dx, 2 * GS, dz);
    _n[0] = dx / l; _n[1] = 2 * GS / l; _n[2] = dz / l;
    return _n;
  }
  // ---- levels (2026-12-28): bridges and tunnels, everything that is not on the height field. The heights come from cft-levels.js
  // (LV); here: which roads go in (levelTile), when it is worked out (levelStep), and the surface under somebody's feet.
  let LV = null;
  const newLevels = () => { LV = window.CFTLevels.create({ ground: groundAt, known, cap: capNode, raise: raiseNode, GS, blocked: (x, z) => heightAt(x, z) > 0 || heightAt(x + 1, z) > 0 || heightAt(x - 1, z) > 0 }); W.levels = LV; };
  function levelTile(t) {   // a map tile has arrived: its roads go into the net of levels (the lifted ones keep their heights in lv)
    const { ox, oz, s: k } = t, M = origin.M, list = [];
    for (const s of t.subs) {
      s.lv = s.rec.r.map(rd => {
        const drive = CAR.has(rd.t) || rd.t === 'rail', p = new Array(rd.p.length); for (let i = 0; i < p.length; i += 2) { p[i] = ox + rd.p[i] * k; p[i + 1] = oz + rd.p[i + 1] * k; }
        const q = { p, w: rd.w, t: rd.t, drive, br: rd.br, tu: rd.tu, ly: rd.ly };
        list.push(q); if (rd.br) s.lifted = true;
        return rd.br ? q : null;
      });
    }
    LV.add(list, [ox, oz, ox + M, oz + M]);
  }
  let levelAt = 0;
  function levelStep(force) {
    if (!LV || !LV.dirty || (terr.h0 == null && !terr.off)) return;
    const now = performance.now(); if (!force && now < levelAt) return; levelAt = now + 400;
    const me = player.pos, stood = LV.any() ? LV.floor(me.x, me.z, me.y + 0.6, groundAt(me.x, me.z)) : null, y0 = stood && stood.y;
    const boxes = LV.solve();
    if (stood && stood.r) { const y1 = LV.y(stood.r, me.x, me.z); if (Math.abs(y1 - y0) > 0.02 && Math.abs(me.y - y0) < 1.5) me.y += y1 - y0; }   // the bridge you stand on found its other end: you go with it
    if (!boxes.length) return;
    for (const s of allSubs) {
      const near = boxes.some(b => b[0] < s.x1 + 6 && b[2] > s.x0 - 6 && b[1] < s.z1 + 6 && b[3] > s.z0 - 6); if (!near) continue;
      s.holesOf = null; if (s.roads) levelGrids(s);
      if (s.group) boro.stale.add(s); else if (s.job) { jobs.delete(s); s.job = null; s.jobOld = null; }
    }
  }
  function levelGrids(s) {   // where a lifted road is down on the street it is part of the street (footing, pavements); a tunnel's open ramp keeps things off it
    for (const rd of s.roads) {
      const r = rd.lv; if (!r || !r.st) continue; const lc = roadLiftCm(rd), hw = rd.w / 2, car = CAR.has(rd.t);
      for (const q of r.parts) {
        const { a, b } = q, ring = h => [[a.x + a.nx * h, a.z + a.nz * h, b.x + b.nx * h, b.z + b.nz * h, b.x - b.nx * h, b.z - b.nz * h, a.x - a.nx * h, a.z - a.nz * h]];
        if (rd.tu && !r.flat) { if (!q.roof) { rasterize(ring(hw + 0.8), (i, j) => gridSet(rchunks, Uint8Array, i, j, 1)); rasterize(ring(hw + 0.3), (i, j) => gridSet(cchunks, Uint8Array, i, j, 1), LCELL); } continue; }
        if (rd.tu) rasterize(ring(hw + 0.4), (i, j) => gridSet(rchunks, Uint8Array, i, j, 1));
        if (!r.flat && Math.max(a.y - a.g, b.y - b.g) > 0.3) continue;
        if (car) rasterize(ring(hw), (i, j) => gridSet(cchunks, Uint8Array, i, j, 1), LCELL);
        rasterize(ring(hw), (i, j) => gridSet(lchunks, Uint8Array, i, j, lc), LCELL);
      }
    }
  }
  function holesOf(s) { if (!s.holesOf) s.holesOf = LV ? LV.holes(s.x0 - 12, s.z0 - 12, s.x1 + 12, s.z1 + 12).map(holeOf) : []; return s.holesOf.length ? s.holesOf : null; }
  const liftOf = r => roadStyle(r.t).y + 0.036;   // the road's own thickness on a deck
  // The surface under feet at height y: the ground, a bridge deck, or a tunnel's floor. y null = seen from the sky (the top one).
  function surfaceAt(x, z, y) {
    const g = standAt(x, z);
    if (!LV || !LV.any()) return g;
    const f = LV.floor(x, z, y, g);
    if (!f) return g;
    const h = f.y + liftOf(f.r);
    // no doorstep where a deck or a ramp meets the street: eased to the street where the deck ENDS. Not to the ground under your feet:
    // that falls away beside a bridge, and you dipped 40 cm just before the end (2026-12-29)
    if (f.e < 2.5) { const t = f.e / 2.5, d = standAt(f.ex, f.ez) - f.ey - liftOf(f.r); return h + (Math.abs(d) > 1 ? 0 : Math.max(-0.5, Math.min(0.5, d))) * (1 - t * t * (3 - 2 * t)); }
    return h;
  }
  const buried = (x, z, y) => { if (y == null || !LV || !LV.any()) return false; const f = LV.floor(x, z, y + 0.6, groundAt(x, z)); return !!(f && f.roof); };   // under a tunnel's roof
  // For the game's modules (figments, dropped things, folk): the level you are on yourself when it happens near you, else the ground
  // (standAt) or the top (surfaceAt). Under a bridge things land beside you, not on the deck; in a tunnel they come in after you.
  const nearYou = (x, z) => Math.abs(x - player.pos.x) < 45 && Math.abs(z - player.pos.z) < 45;
  const standNear = (x, z) => LV && LV.any() && nearYou(x, z) ? surfaceAt(x, z, player.pos.y + 0.6) : standAt(x, z);
  const surfaceNear = (x, z, y) => surfaceAt(x, z, y == null && nearYou(x, z) ? player.pos.y + 0.6 : y);
  // Every hills tile under this sub-tile is loaded (or given up). With fetch, the missing ones are requested:
  // a sub-tile reaches further than the prefetch radius (it's built when its nearest edge is within SHOW_R).
  function terrainReady(s, fetch) {
    if (terr.off) return true;
    let ok = terr.h0 != null;
    const a = to15(s.x0 - 2 * GS, s.z0 - 2 * GS), b = to15(s.x1 + 2 * GS, s.z1 + 2 * GS), now = performance.now();
    for (let tx = Math.floor(a[0]); tx <= Math.floor(b[0]); tx++) for (let ty = Math.floor(a[1]); ty <= Math.floor(b[1]); ty++) {
      const t = terr.tiles.get(tx + '/' + ty);
      if (t && (t.state === 'ready' || t.state === 'flat')) continue;
      ok = false;
      if (fetch && terr.inflight < 6 && (!t || (t.state === 'error' && now > t.retryAt))) requestTerrain(tx, ty);
    }
    if (ok && LV && LV.dirty) levelStep(true);   // bridges and tunnels need the hills, the sub-tile needs them
    return ok;
  }
  function pumpTerrain(px, pz) {
    if (terr.off) return;
    const M15 = origin.M / 2, [gx, gy] = to15(px, pz), r = LOAD_R / M15, now = performance.now(), want = [];
    for (let x = Math.floor(gx - r); x <= Math.floor(gx + r); x++) for (let y = Math.floor(gy - r); y <= Math.floor(gy + r); y++) {
      const d = M15 * Math.hypot(Math.max(x - gx, 0, gx - x - 1), Math.max(y - gy, 0, gy - y - 1));
      if (d <= LOAD_R) want.push([d, x, y]);
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, x, y] of want) {
      if (terr.inflight >= 4) break;
      const t = terr.tiles.get(x + '/' + y);
      if (!t || (t.state === 'error' && now > t.retryAt)) requestTerrain(x, y);
    }
    // forget decoded tiles far away (their grid heights stay cached; they reload from this browser if needed)
    if (terr.tiles.size > 40) for (const t of terr.tiles.values()) {
      if (t.state !== 'ready' || t.k === terr.homeKey) continue;
      if (M15 * Math.hypot(t.tx + 0.5 - gx, t.ty + 0.5 - gy) > 3000) { terr.tiles.delete(t.k); terr.src.delete(TZ + '/' + t.tx + '/' + t.ty); }
    }
  }

  // ---------------------------------------------------------------- tile streaming
  function requestTile(x, y) {
    const k = TM.key(x, y), g = gen;
    const M = origin.M, ox = (x - origin.gx0) * M, oz = (y - origin.gy0) * M;
    const old = tiles.get(k) || {};
    const t = { k, x, y, state: 'loading', ox, oz, s: M / TM.EXT, subs: [], tries: old.tries || 0, ph: old.ph || null };
    tiles.set(k, t);
    inflight++;
    tileBuffer(x, y).then(buf => {
      if (g !== gen) return;
      const rec = TM.process(buf, x, y);
      const n = TM.SUB, w = M / n;
      t.subs = rec.subs.map((r, i) => ({ tile: t, idx: i, rec: r, x0: ox + (i % n) * w, z0: oz + Math.floor(i / n) * w,
        x1: ox + (i % n + 1) * w, z1: oz + (Math.floor(i / n) + 1) * w, reg: false, group: null }));
      allSubs.push(...t.subs);
      t.state = 'ready';
      waterTile(t); levelTile(t);
      if (t.ph) { dropSub({ group: t.ph }); t.ph = null; }   // the stand-in ground goes: the real sub-tiles take over
    }).catch(err => {
      if (g !== gen) return;
      console.warn('tile', k, err);
      t.state = 'error'; t.tries++;
      t.retryAt = performance.now() + Math.min(30000, 3000 * t.tries);
    }).finally(() => { if (g === gen) inflight--; });
  }
  const rectDist = (s, x, z) => Math.hypot(Math.max(s.x0 - x, 0, x - s.x1), Math.max(s.z0 - z, 0, z - s.z1));
  let busy = false;
  // the slice clock for the tile generators (buildSubSteps, registerSubSteps, streetPlanSteps, CFTStreets.planSteps): they
  // stop (yield) once due() says 3 ms have gone since the stepper last ran them; run(it) runs one to the end without stopping
  let sliceT = 0;
  const due = () => performance.now() - sliceT > 3;
  function run(it) { const k = sliceT; sliceT = Infinity; try { for (;;) { const r = it.next(); if (r.done) return r.value; } } finally { sliceT = k; } }
  function pumpTiles(px, pz, budget) {
    const M = origin.M, gx = origin.gx0 + px / M, gy = origin.gy0 + pz / M, rt = LOAD_R / M;
    const want = [];
    for (let x = Math.floor(gx - rt); x <= Math.floor(gx + rt); x++) for (let y = Math.floor(gy - rt); y <= Math.floor(gy + rt); y++) {
      const d = M * Math.hypot(Math.max(x - gx, 0, gx - x - 1), Math.max(y - gy, 0, gy - y - 1));
      if (d <= LOAD_R) want.push([d, x, y]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const now = performance.now();
    for (const [, x, y] of want) {
      if (inflight >= 3) break;
      const t = tiles.get(TM.key(x, y));
      if (!t || (t.state === 'error' && now > t.retryAt)) requestTile(x, y);
    }
    const mk = W.__perfMark, T = mk ? (k, f) => { const a = performance.now(); f(); mk(k, performance.now() - a); } : (k, f) => f();   // stall finder timers
    T('t_terrain', () => pumpTerrain(px, pz));
    T('t_boro', () => pumpBoroughs(px, pz));
    T('t_levels', () => levelStep(false));
    // A street tile that failed to load (retried with a back-off) gets plain ground meanwhile: without it, its 1.7 km square
    // showed the far floor, metres below the hills (2026-11-27).
    for (const t of tiles.values()) {
      if (t.state === 'ready') continue;
      const r = { x0: t.ox, z0: t.oz, x1: t.ox + M, z1: t.oz + M }, d = rectDist(r, px, pz);
      if (t.ph && d > HIDE_R) { dropSub({ group: t.ph }); t.ph = null; }
      else if (!t.ph && t.state === 'error' && d < SHOW_R && terrainReady(r, true)) {
        const g = new THREE.Group(), gm = groundMesh(r);
        if (gm) g.add(gm);
        worldGroup.add(g); t.ph = g; W.stats.standIns++;
      }
    }
    ground.position.y = terr.minY - 1.5;
    const t0 = performance.now();
    // eager: a big budget (the loading screen, travel, tests' stepSim) builds whole sub-tiles as before; slices are for
    // play (budget 6 ms). Sliced loading on a slow PC (a frame a second) ran out of the loading screen's 50 s.
    const eager = budget >= 40, end = eager ? Infinity : t0 + budget;
    for (const s of jobs) { // half-built sub-tiles carry on first, a slice a frame (stepBuild)
      if (performance.now() - t0 > budget) break;
      const b0 = performance.now(), fresh = !s.jobOld;
      if (stepBuild(s, end) && fresh) W.stats.builds++;
      if (mk) mk('t_job', performance.now() - b0);
      W.stats.buildMs += performance.now() - b0; W.stats.maxMs = Math.max(W.stats.maxMs, performance.now() - b0);
    }
    for (const s of boro.stale) { // a borough's look arrived or changed: rebuild in place (the old group stays until the new one is up)
      if (performance.now() - t0 > budget) break;
      boro.stale.delete(s);
      if (!s.group || s.job) continue;
      stepBuild(s, end, true);
    }
    const near = allSubs.map(s => [rectDist(s, px, pz), s]).sort((a, b) => a[0] - b[0]);
    // an unbuilt sub-tile within URGENT_R (you drove, flew or took the metro there): a bigger budget, so the hole closes now
    const bud = near.some(([d, s]) => d < URGENT_R && !s.group) ? Math.max(budget, 24) : budget;
    for (const [d, s] of near) {
      if (d < SHOW_R) {
        if (performance.now() - t0 > bud) continue;
        if (s.lifted && !s.reg && !terrainReady(s, true)) continue;   // its bridges need the hills before trees and props are placed
        if (!s.reg || s.regJob) {
          const r0 = performance.now(), ok = d < 40 || eager ? (registerSub(s), true) : stepReg(s, t0 + bud);
          if (mk) mk('t_reg', performance.now() - r0);
          if (!ok || (d > CALM_R && performance.now() - t0 > bud)) continue;
        }
        // further out, data, street plan and 3D each get their own frame when they are slow (2026-12-16); near you (and on
        // the loading screen, which waits for 260 m) it all happens at once
        // a slice at a time (stepBuild), so one big sub-tile never holds up a frame; in one go only when you are standing
        // in the hole (teleport, metro), where a frame's hitch beats falling through
        if (!s.group && !s.job && terrainReady(s, true)) {
          const b0 = performance.now();
          if (d < 40 || eager) { safeBuild(s); W.stats.builds++; } else if (stepBuild(s, t0 + bud)) W.stats.builds++;
          if (mk) mk(d < 40 || eager ? 't_whole' : 't_slice', performance.now() - b0);
          W.stats.buildMs += performance.now() - b0; W.stats.maxMs = Math.max(W.stats.maxMs, performance.now() - b0);
        } else if (!s.group && s.job && (d < 40 || eager)) safeBuild(s);
      } else if (d > HIDE_R) {
        if (s.job) { jobs.delete(s); s.job = null; s.jobOld = null; }   // left behind half built: forget it
        if (s.group) dropSub(s);
      }
    }
    busy = jobs.size > 0 || near.some(([d, s]) => d < SHOW_R && !s.group);
    if (!busy) for (const t of tiles.values()) {
      if (t.state === 'ready') continue;
      if (Math.hypot(Math.max(t.ox - px, 0, px - t.ox - M), Math.max(t.oz - pz, 0, pz - t.oz - M)) < SHOW_R) { busy = true; break; }
    }
    // all built: sub-tiles at the edge of the map that was loaded back then get their pavements joined to the map next door
    if (!busy && !LOW && !boro.stale.size) for (const [d, s] of near) {
      if (d >= SHOW_R) break;
      if (s.openTiles && s.group && openTiles(s) < s.openTiles) { boro.stale.add(s); break; }
    }
  }
  // A sub-tile whose map data breaks the builder (a bad polygon, NaN heights) still gets its ground, so it is never a hole
  // down to the far floor; the error is counted (W.groundCheck) and logged once per sub-tile.
  const buildErrors = [];
  function buildFailed(s, e) {
    if (!s.fallback) { console.warn('sub-tile', s.tile.k + '#' + s.idx, 'could not be built:', e && e.message); buildErrors.push({ k: s.tile.k + '#' + s.idx, err: String(e && e.message || e).slice(0, 120) }); }
    const g = new THREE.Group(), gm = groundMesh(s);
    if (gm) g.add(gm);
    worldGroup.add(g);
    s.group = g; s.fallback = true;
  }
  function safeBuild(s) {
    if (s.job) { jobs.delete(s); s.job = null; s.jobOld = null; }   // a half-done slice build: start again in one go
    try { buildSub(s); s.fallback = false; return; }
    catch (e) { buildFailed(s, e); }
  }
  // a sub-tile built a slice at a time (buildSubSteps): true when finished. A rebuild's old group stays on screen until
  // the new one is up; remap = redraw its minimap picture at the end.
  const jobs = new Set();
  function stepBuild(s, until, remap) {
    if (!s.job) { s.job = buildSubSteps(s); s.jobOld = s.group; s.jobMap = !!remap; jobs.add(s); }
    const old = s.jobOld;
    try {
      for (;;) { sliceT = performance.now(); if (s.job.next().done) break; if (performance.now() > until) return false; }
      s.fallback = false;
    } catch (e) { if (old && s.group === old) s.group = null; buildFailed(s, e); }
    jobs.delete(s); s.job = null; s.jobOld = null;
    if (old && old !== s.group) dropSub({ group: old });
    if (s.jobMap) { s.canvas = drawSubMap(s); s.jobMap = false; }
    return true;
  }
  // The ground check (2026-11-27): everything that can leave a hole near (x, z), for tests and the play-test panel.
  //   unbuilt  sub-tiles within r that have no 3D yet       fallback  sub-tiles that broke the builder (ground only)
  //   flat     hills squares that never loaded (level with their neighbours)   tileErrors  street tiles still failing
  //   spikes / filled  bad elevation pixels repaired so far    maxStep  the steepest step between two ground grid nodes
  //   (metres over GS, the drawn ground) and where it is      unreadable  elevation tiles the browser could not read
  W.groundCheck = (x, z, r) => {
    r = r || SHOW_R;
    const near = allSubs.filter(q => rectDist(q, x, z) < r);
    let maxStep = 0, at = null;
    if (terr.h0 != null) for (let j = Math.floor((z - r) / GS); j < (z + r) / GS; j++) for (let i = Math.floor((x - r) / GS); i < (x + r) / GS; i++) {
      if (Math.hypot(i * GS - x, j * GS - z) > r) continue;
      const tq = terr.tiles.get(to15(i * GS, j * GS).map(Math.floor).join('/'));
      if (!tq || (tq.state !== 'ready' && tq.state !== 'flat')) continue;
      const a = node(i, j), st = Math.max(Math.abs(node(i + 1, j) - a), Math.abs(node(i, j + 1) - a));
      if (st > maxStep) { maxStep = st; at = { x: i * GS, z: j * GS }; }
    }
    return { subs: near.length, unbuilt: near.filter(q => !q.group).length, fallback: near.filter(q => q.fallback).length,
      flat: [...terr.tiles.values()].filter(t => t.state === 'flat').length, tileErrors: [...tiles.values()].filter(t => t.state === 'error').length,
      spikes: TERR_FIX.spikes, filled: TERR_FIX.filled, unreadable: TERR_FIX.unreadable, maxStep: Math.round(maxStep * 10) / 10, maxStepAt: at,
      gs: GS, errors: buildErrors.slice(-5) };
  };
  W.cleanHeights = cleanHeights;   // tests: tools/live/holetest.js feeds it noisy pixels
  W.isBusy = () => busy;
  W.stats = { builds: 0, buildMs: 0, maxMs: 0, standIns: 0 }; // how long turning sub-tiles into 3D takes (tests, tuning)
  // Registers (physics + data, no 3D) every loaded sub-tile within r of a point. Used to look further than SHOW_R.
  W.registerAround = (x, z, r) => { for (const s of allSubs) if ((!s.reg || s.regJob) && rectDist(s, x, z) < r) registerSub(s); };
  W.loadStatus = (x, z, r) => {
    const near = allSubs.filter(s => rectDist(s, x, z) < r);
    const all = [...tiles.values()], hills = [...terr.tiles.values()];
    return { built: near.filter(s => s.group).length, total: near.length, pending: all.filter(t => t.state === 'loading').length,
      errors: all.filter(t => t.state === 'error').length, hills: hills.filter(t => t.state === 'loading' || t.state === 'error').length };
  };
  // each sub-tile near (x, z) and where it is in loading (tests; the stall finder)

  // ---------------------------------------------------------------- grids
  const ckey = (i, j) => Math.floor(i / CH) * 1e6 + Math.floor(j / CH);
  // (the chunk of the last call is kept: a filled road asks for the same one hundreds of times in a row)
  let gsMap = null, gsA = null, gsI = 0, gsJ = 0;
  function gridSet(map, Type, i, j, v) {
    const ci = Math.floor(i / CH), cj = Math.floor(j / CH); let a = gsA;
    if (map !== gsMap || ci !== gsI || cj !== gsJ || !a) {
      const k = ckey(i, j); a = map.get(k); if (!a) map.set(k, a = new Type(CH * CH));
      gsMap = map; gsA = a; gsI = ci; gsJ = cj;
    }
    const idx = (j - cj * CH) * CH + (i - ci * CH);
    if (a[idx] < v) a[idx] = v;
  }
  function gridGet(map, x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    const a = map.get(ckey(i, j));
    return a ? a[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] : 0;
  }
  const heightAt = (x, z) => gridGet(hchunks, x, z);
  const roadAt = (x, z) => gridGet(rchunks, x, z);
  // Feet on the road (2026-11-21, the user: "check why feet sometimes go through the ground"): roads are drawn ROAD_STYLE.y +
  // 0.03 above the terrain (car roads 11 cm), but people stood on the bare terrain, so on every road their shoes sank in
  // (measured: 42% of steps more than 3 cm, worst 34 cm in the middle of wide roads, which were only shaped at their edges).
  // lchunks (a 0.25 m grid) keeps the drawn lift in centimetres, pavements use the same fine grid; road quads are split so
  // the surface follows the hill across.
  const LCELL = 0.25;   // the road-surface grid (lchunks) is finer than CELL so feet don't float or sink at road edges
  const roadLift = (x, z) => { const i = Math.floor(x / LCELL), j = Math.floor(z / LCELL), a = lchunks.get(ckey(i, j)); return a ? a[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] / 100 : 0; };
  W.roadLift = (x, z) => roadLift(x, z);
  const roadLiftCm = rd => Math.max(1, Math.round((roadStyle(rd.t).y + 0.03 + (rd.br ? 0.006 : 0)) * 100));
  // pavements (the raised strips with a kerb along streets with cars, drawn KERB_Y above the ground in buildSub): people
  // standing on them stand on top, not 13 cm into them (2026-11-18, "legs in the ground")
  const fineCell = (map, x, z) => { const i = Math.floor(x / LCELL), j = Math.floor(z / LCELL), a = map.get(ckey(i, j)); return a ? a[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] : 0; };
  // cchunks = the surface of streets with cars only: it cuts the pavement, a mapped footpath doesn't (2026-12-16)
  const onStreet = (x, z) => fineCell(cchunks, x, z);
  const paveAt = (x, z) => LOW ? 0 : fineCell(pchunks, x, z) && !onStreet(x, z) ? 1 : 0;   // fine grid (LCELL) like the road surface
  // KERB_Y = how high the pavement sits above the ground (13 cm until 2026-11-24, then 20 cm: the user wanted higher
  // sidewalks with a proper kerb). Everything standing on a pavement uses standAt, so feet stay on top of it.
  const KERB_Y = 0.2;
  const stoopB = new Map();   // the steps of front doors (stoop)
  const standAt = (x, z) => { const y = groundAt(x, z) + (paveAt(x, z) ? KERB_Y : roadLift(x, z)); return stoopB.size ? Math.max(y, stoopAt(x, z)) : y; };
  W.standAt = standNear; W.paveAt = paveAt; W.onStreet = (x, z) => !!onStreet(x, z);   // onStreet: the car lanes (props keep off them)
  function rasterize(rings, fn, cell) {
    const CELL_ = cell || CELL;
    let zmin = Infinity, zmax = -Infinity;
    for (const p of rings) for (let i = 1; i < p.length; i += 2) { zmin = Math.min(zmin, p[i]); zmax = Math.max(zmax, p[i]); }
    const j0 = Math.ceil(zmin / CELL_ - 0.5), j1 = Math.floor(zmax / CELL_ - 0.5), xs = [];
    for (let j = j0; j <= j1; j++) {
      const zc = (j + 0.5) * CELL_;
      xs.length = 0;
      for (const p of rings) {
        const n = p.length / 2;
        for (let i = 0, k = n - 1; i < n; k = i++) {
          const zi = p[2 * i + 1], zk = p[2 * k + 1];
          if ((zi > zc) !== (zk > zc)) xs.push(p[2 * i] + (zc - zi) / (zk - zi) * (p[2 * k] - p[2 * i]));
        }
      }
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const i0 = Math.ceil(xs[q] / CELL_ - 0.5), i1 = Math.floor(xs[q + 1] / CELL_ - 0.5);
        for (let i = i0; i <= i1; i++) fn(i, j);
      }
    }
  }
  const bkey = (x, z) => Math.floor(x / BUCKET) * 1e6 + Math.floor(z / BUCKET);
  const downB = new Set();   // ids of buildings the house gun knocked down (W.smashBuilding)
  function addToBuckets(map, x0, z0, x1, z1, item) {
    for (let i = Math.floor(x0 / BUCKET); i <= Math.floor(x1 / BUCKET); i++)
      for (let j = Math.floor(z0 / BUCKET); j <= Math.floor(z1 / BUCKET); j++) {
        const k = i * 1e6 + j;
        let l = map.get(k);
        if (!l) map.set(k, l = []);
        l.push(item);
      }
  }
  function inRings(rings, x, z) {
    let inside = false;
    for (const p of rings) for (let i = 0, n = p.length / 2, k = n - 1; i < n; k = i++) {
      const zi = p[2 * i + 1], zk = p[2 * k + 1];
      if ((zi > z) !== (zk > z) && x < (p[2 * k] - p[2 * i]) * (z - zi) / (zk - zi) + p[2 * i]) inside = !inside;
    }
    return inside;
  }

  // ---------------------------------------------------------------- streets: roads first, then where pavements meet them
  const paveW = t => t === 'residential' ? 2.0 : 2.6;
  // The roads of one sub-tile (positions, walking segments, footing grids). Separate from registerSub because a sub-tile's
  // pavements depend on the streets next door.
  function regRoads(s) {
    if (s.roads) return;
    const { ox, oz, s: k } = s.tile, r = s.rec;
    const conv = p => { const o = new Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = ox + p[i] * k; o[i + 1] = oz + p[i + 1] * k; } return o; };
    s.roads = r.r.map((rd, i) => ({ t: rd.t, w: rd.w, k: rd.k, br: rd.br, tu: rd.tu, p: conv(rd.p), lv: rd.br && s.lv ? s.lv[i] : null }));
    s.walk = []; s.walkLen = 0;
    for (const rd of s.roads) {
      const p = rd.p, hw = rd.w / 2 + 0.4;
      if (rd.br) rd.deck = rd.lv ? (x, z) => LV.y(rd.lv, x, z) : groundAt;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 0.01) continue;
        if (rd.k) {
          s.walkLen += L;
          const sg = { x1, z1, x2, z2, L, w: rd.w, t: rd.t, car: CAR.has(rd.t) && rd.w >= 5, acc: s.walkLen, br: rd.br ? 1 : 0, lv: rd.lv };
          s.walk.push(sg);
          addToBuckets(segBuckets, x1, z1, x1, z1, sg);
          addToBuckets(segBuckets, x2, z2, x2, z2, sg);
        }
        const nx = -(z2 - z1) / L, nz = (x2 - x1) / L;
        if (rd.tu) continue;   // under the ground (levelGrids: its open ramps)
        rasterize([[x1 + nx * hw, z1 + nz * hw, x2 + nx * hw, z2 + nz * hw, x2 - nx * hw, z2 - nz * hw, x1 - nx * hw, z1 - nz * hw]],
          (i, j) => gridSet(rchunks, Uint8Array, i, j, 1));
        if (rd.br) continue;   // a deck high over the street is no part of it (levelGrids: its ends)
        if (CAR.has(rd.t)) { const dw = rd.w / 2; rasterize([[x1 + nx * dw, z1 + nz * dw, x2 + nx * dw, z2 + nz * dw, x2 - nx * dw, z2 - nz * dw, x1 - nx * dw, z1 - nz * dw]], (i, j) => gridSet(cchunks, Uint8Array, i, j, 1), LCELL); }
        { const lc = roadLiftCm(rd), dw = rd.w / 2; rasterize([[x1 + nx * dw, z1 + nz * dw, x2 + nx * dw, z2 + nz * dw, x2 - nx * dw, z2 - nz * dw, x1 - nx * dw, z1 - nz * dw]],
          (i, j) => gridSet(lchunks, Uint8Array, i, j, lc), LCELL); }   // the drawn lift in cm on a finer grid (the drawn width, not hw): standAt
        if (!LOW && CAR.has(rd.t) && rd.t !== 'service' && rd.t !== 'track') { // the same pavement bands buildSub draws
          const a = rd.w / 2, b = a + (paveW(rd.t));
          for (const sd of [1, -1]) rasterize([[x1 + nx * a * sd, z1 + nz * a * sd, x2 + nx * a * sd, z2 + nz * a * sd, x2 + nx * b * sd, z2 + nz * b * sd, x1 + nx * b * sd, z1 + nz * b * sd]],
            (i, j) => gridSet(pchunks, Uint8Array, i, j, 1), LCELL);
        }
      }
      if (!rd.br && (LOW || !CAR.has(rd.t))) { // the round joints buildSub draws at every bend and end (disk): part of the road surface too (streets: streetPlan)
        const lc = roadLiftCm(rd), dw = rd.w / 2;
        for (let i = 0; i + 1 < p.length; i += 2) { const ring = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; ring.push(p[i] + Math.cos(a) * dw, p[i + 1] + Math.sin(a) * dw); } rasterize([ring], (ii, jj) => gridSet(lchunks, Uint8Array, ii, jj, lc), LCELL); }
      }
    }
    levelGrids(s);
  }
  function boxOf(p, b) { for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } return b; }
  function roadBox(s) { // metres around every road of a sub-tile (they can reach well outside it)
    if (!s.rbox) { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const rd of s.rec.r) boxOf(rd.p, b); s.rbox = [s.tile.ox + b[0] * s.tile.s, s.tile.oz + b[1] * s.tile.s, s.tile.ox + b[2] * s.tile.s, s.tile.oz + b[3] * s.tile.s]; }
    return s.rbox;
  }
  const apart = (a, b, m) => a[0] > b[2] + m || a[2] < b[0] - m || a[1] > b[3] + m || a[3] < b[1] - m;
  // Pavements, kerbs and corners of a sub-tile (cft-streets.js), worked out with the streets around it, so it all meets at
  // the border. surfaces = true: only what feet need (raised footpaths, joints), before the hills are in.
  function* streetPlanSteps(s, surfaces) {
    const box = roadBox(s), list = [];
    if (s.rec.r.length) for (const q of [...allSubs]) {   // a copy: tiles may come and go between two slices
      if (!q.rec.r.length || apart(roadBox(q), box, 30)) continue;
      if (!q.roads) { regRoads(q); if (due()) yield; }   // up to nine blocks of streets: never all in one frame
      q.roads.forEach((rd, id) => {
        if (q !== s && apart(rd.box || (rd.box = boxOf(rd.p, [Infinity, Infinity, -Infinity, -Infinity])), box, 30)) return;
        const car = CAR.has(rd.t);
        if (!car && rd.br) return;
        list.push({ id, uid: q.tile.k + ':' + q.idx, own: q === s, p: rd.p, w: rd.w, t: rd.t, cut: car, paved: car && !rd.br && rd.t !== 'service' && rd.t !== 'track', pw: paveW(rd.t), foot: !car && roadStyle(rd.t) === ROAD_STYLE.footway, path: !car,
          gap: rd.br ? (rd.tu && rd.lv && !rd.lv.flat ? (x, z) => groundAt(x, z) - rd.deck(x, z) > 3.6 ? 99 : 0 : (x, z) => rd.deck(x, z) - groundAt(x, z)) : null });
      });
    }
    if (surfaces && !list.some(q => q.gap)) surfaces = false;   // no bridge near: the hills don't matter, so this plan is the one buildSub draws
    const pl = yield* window.CFTStreets.planSteps(list, { step: GS, surfaces, due });
    for (const q of pl.paves) { if (q.kind !== 'band') rasterize([q.poly], (i, j) => gridSet(pchunks, Uint8Array, i, j, 1), LCELL); if (due()) yield; }   // bands: regRoads
    for (const q of pl.joints.concat(pl.fillets || [])) { if (due()) yield; const lc = roadLiftCm(q.road); rasterize([q.poly], (i, j) => { gridSet(cchunks, Uint8Array, i, j, 1); gridSet(lchunks, Uint8Array, i, j, lc); }, LCELL); }
    s.openTiles = openTiles(s);
    if (!surfaces) s.plan = pl;
    return pl;
  }
  // how many map tiles next to this sub-tile are not loaded yet: when one arrives, the sub-tile is rebuilt so that streets
  // crossing the border get their pavements joined (pumpTiles)
  function openTiles(s) {
    const n = TM.SUB, i = s.idx % n, j = Math.floor(s.idx / n), dx = i === 0 ? -1 : i === n - 1 ? 1 : 0, dy = j === 0 ? -1 : j === n - 1 ? 1 : 0;
    let c = 0;
    for (const [a, b] of dx && dy ? [[dx, 0], [0, dy], [dx, dy]] : dx || dy ? [[dx, dy]] : []) { const t = tiles.get(TM.key(s.tile.x + a, s.tile.y + b)); if (!t || t.state !== 'ready') c++; }
    return c;
  }

  // ---------------------------------------------------------------- sub-tile: data
  // Registering a sub-tile (its buildings into the height grid, streets, trees, props, places) took up to 550 ms in one
  // frame (2026-12-18 stall finder), so it is a generator too: the tile pump runs it a slice a frame (stepReg) and builds
  // the 3D only when it is done (s.regJob gone). registerSub(s) finishes it now (carrying on a half-done one: starting
  // again would put every building into the grids twice).
  function registerSub(s) { const it = s.regJob || registerSubSteps(s); s.regJob = null; run(it); }
  function stepReg(s, until) {
    if (!s.regJob) s.regJob = registerSubSteps(s);
    for (;;) { sliceT = performance.now(); if (s.regJob.next().done) break; if (performance.now() > until) return false; }
    s.regJob = null;
    return true;
  }
  function* registerSubSteps(s) {
    const { ox, oz, s: k } = s.tile, r = s.rec;
    const conv = p => { const o = new Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = ox + p[i] * k; o[i + 1] = oz + p[i + 1] * k; } return o; };
    s.buildings = [];
    for (let bi = 0; bi < r.b.length; bi++) {
      const b = r.b[bi];
      if (due()) yield;
      let p = conv(b.p);
      if (signedArea(p) > 0) p = reversed(p);
      const hs = b.hs ? b.hs.map(h => { const q = conv(h); return signedArea(q) < 0 ? reversed(q) : q; }) : null;
      const rings = hs ? [p, ...hs] : [p];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, cx = 0, cz = 0;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); cx += p[i]; cz += p[i + 1]; }
      const bd = { id: s.tile.k + ':' + s.idx + ':' + bi, p, hs, rings, h: b.h, m: b.m, c: b.c, r: b.r, g: b.g, x0, x1, z0, z1,
        cx: cx / (p.length / 2), cz: cz / (p.length / 2), area: Math.abs(signedArea(p)), sub: s, si: s.buildings.length };
      bd.gone = downB.has(bd.id);   // knocked down by the house gun (cft-house.js) and not back yet
      if (b.m < 2.5) {
        addToBuckets(buckets, x0 - 1, z0 - 1, x1 + 1, z1 + 1, bd);
        const top = b.h + (b.g || 0);
        if (!bd.gone) rasterize(rings, (i, j) => gridSet(hchunks, Float32Array, i, j, top));
      } else addToBuckets(upBuckets, x0 - 1, z0 - 1, x1 + 1, z1 + 1, bd);   // a part that starts higher up (the tower on its podium): solid too, from b.m
      s.buildings.push(bd);
    }
    yield;
    regRoads(s);
    if (!LOW) yield* streetPlanSteps(s, true);   // raised footpaths and round joints go into the footing grids before props are placed
    yield;
    s.names = [];  // named car streets in this sub-tile, painted on the road by streetNames()
    for (const nm of r.nm) {
      const p = conv(nm.p);
      if (nm.c) s.names.push({ n: nm.n, p });
      for (let i = 0; i + 3 < p.length; i += 2) {
        const sg = { x1: p[i], z1: p[i + 1], x2: p[i + 2], z2: p[i + 3], name: nm.n, car: nm.c };
        addToBuckets(nameBuckets, Math.min(sg.x1, sg.x2) - 12, Math.min(sg.z1, sg.z2) - 12, Math.max(sg.x1, sg.x2) + 12, Math.max(sg.z1, sg.z2) + 12, sg);
      }
    }
    s.areas = r.a.map(a => ({ k: a.k, p: conv(a.p), hs: a.hs ? a.hs.map(conv) : null }));
    s.water = r.wa.map((a, i) => ({ k: 'water', p: conv(a.p), hs: a.hs ? a.hs.map(conv) : null, wat: s.wat && s.wat[i] }));
    s.hn = [];
    for (let i = 0; i < r.hn.length; i += 3) s.hn.push({ x: ox + r.hn[i] * k, z: oz + r.hn[i + 1] * k, t: r.hn[i + 2] });
    s.trees = plantTrees(s);
    yield;
    const tc = [0, 0, 0, 0, 0];
    for (let i = 0; i < s.trees.length; i += 2) { const k = s.treeK[i / 2], li = tc[k]++; if (heightAt(s.trees[i], s.trees[i + 1]) === 0) indexProp(s, 'tree', li, s.trees[i], s.trees[i + 1], { sp: k }); }
    s.reg = true;
    for (const sg of s.walk) if (sg.car) { sg.n1 = nodeAt(sg.x1, sg.z1, sg, 1); sg.n2 = nodeAt(sg.x2, sg.z2, sg, 2); }
    s.props = layProps(s); evictCars(s);
    yield;
    s.decor = layDecor(s);
    yield;
    // Named places: pin each to the nearest street point so people stand outside, not inside the walls
    const po = r.po || [];
    for (let i = 0; i < po.length; i += 4) {
      const id = s.tile.k + ':' + s.idx + ':' + (i / 4);
      const x = ox + po[i] * k, z = oz + po[i + 1] * k;
      if (W.placeIds.has(id)) continue;
      const pin = nearestWalkLocal(x, z, 45, s);
      if (!pin) continue;
      const pl = { id, x, z, kind: po[i + 2], name: po[i + 3], pin };
      if (W.placeFix) W.placeFix(pl);  // the game may rename a place (Tim Hortons -> Tom Hearton's)
      // a made-up shop that was put here before this tile arrived makes room for the real place
      for (let q = W.places.length - 1; q >= 0; q--) { const o = W.places[q]; if (o.made && Math.hypot(o.x - x, o.z - z) < 16) { o.gone = true; W.places.splice(q, 1); } }
      W.placeIds.add(id); W.places.push(pl);
      if (W.onPlace) W.onPlace(pl);
      for (const b of s.buildings) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inRings(b.rings, x, z)) { b.shop = true; (b.shops = b.shops || []).push([pin.x, pin.z, shopWin(pl.kind, i)]); break; }  // shop windows (cft-gfx)
    }
    // Made-up shops in real buildings, so every street has signs and somewhere to go. The game names them
    // (W.makeShop(seed) -> {kind, name}); the same building always gets the same shop.
    if (W.makeShop) {
      const made = [];
      s.buildings.forEach((b, bi) => {
        if (made.length >= 14 || b.m >= 2.5 || b.h < 3 || b.area < 70 || b.area > 2600) return;
        const seed = Math.imul(s.tile.x, 73856093) ^ Math.imul(s.tile.y, 19349663) ^ Math.imul(Math.round(r.b[bi].p[0] * 4) + 1, 83492791) ^ Math.round(r.b[bi].p[1] * 4);
        if (hash(seed) > 0.24) return;
        const id = 'm:' + s.tile.k + ':' + s.idx + ':' + bi;
        if (W.placeIds.has(id)) return;
        if (realNear(b.cx, b.cz, 16)) return;
        if (made.some(q => Math.hypot(q.x - b.cx, q.z - b.cz) < 26)) return;
        const pin = nearestWalkLocal(b.cx, b.cz, 26, s);
        if (!pin) return;
        const shop = W.makeShop(seed);
        if (!shop) return;
        const pl = { id, x: b.cx, z: b.cz, kind: shop.kind, name: shop.name, pin, virtual: true, made: true };
        made.push(pl); W.placeIds.add(id); W.places.push(pl); b.shop = true; b.shops = [[pin.x, pin.z, shopWin(pl.kind, seed)]];
        if (W.onPlace) W.onPlace(pl);
      });
    }
  }
  // What is in a shop's window: the display in cft-windows.js KINDS by kind of place; an unknown kind gets one of the ordinary
  // shops by its own number, so it is always the same one.
  const WIN_OF = { clothes: 0, grocery: 1, pet: 16, cafe: 2, bakery: 14, icecream: 15, hearton: 2, tech: 3, jewelry: 4, books: 5, library: 5, flowers: 6, salon: 7, pharmacy: 17, toys: 8, gift: 8, joke: 21, restaurant: 9, fastfood: 23, lounge: 9, hotel: 10,
    furniture: 10, laundry: 19, hardware: 18, bike: 11, garage: 11, gym: 11, stadium: 11, music: 12, bank: 13, post: 13, clinic: 17, school: 5, museum: 20, community: 20, cinema: 13, landmark: 20, metro: 13, park: 6, fortune: 22 };
  const WIN_ANY = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 14, 9, 15, 16, 18, 19, 20, 21];
  const shopWin = (kind, n) => 1 + (WIN_OF[kind] != null ? WIN_OF[kind] : WIN_ANY[Math.floor(hash((n | 0) * 13 + 5) * WIN_ANY.length)]);
  // Is a real place from the map within r of (x, z)? Looks at every loaded sub-tile, registered or not.
  function realNear(x, z, r) {
    for (const s of allSubs) {
      if (rectDist(s, x, z) > r) continue;
      const po = s.rec.po || [], t = s.tile;
      for (let i = 0; i < po.length; i += 4) if (Math.hypot(t.ox + po[i] * t.s - x, t.oz + po[i + 1] * t.s - z) < r) return true;
    }
    return false;
  }
  // Street corners: where three or more driveable segments meet, and a bigger road is one of them, there's a traffic light.
  const snodes = new Map(), sigList = [];
  function nodeAt(x, z, sg, end) {
    const ci = Math.round(x / 4), cj = Math.round(z / 4);
    let n = null;
    for (let i = -1; i <= 1 && !n; i++) for (let j = -1; j <= 1 && !n; j++) {
      const l = snodes.get((ci + i) * 1e6 + cj + j);
      if (l) for (const q of l) if (Math.hypot(q.x - x, q.z - z) < 2.5) { n = q; break; }
    }
    if (!n) { n = { x, z, ends: [], sig: null }; const key = ci * 1e6 + cj; let l = snodes.get(key); if (!l) snodes.set(key, l = []); l.push(n); }
    n.ends.push({ sg, end });
    if (n.sig) groupEnds(n); else trySignal(n);
    return n;
  }
  const endAngle = e => Math.atan2(e.sg.x2 - e.sg.x1, e.sg.z2 - e.sg.z1);
  function trySignal(n) {
    if (n.ends.length < 3 || n.ends.some(e => e.sg.br)) return;
    const big = n.ends.filter(e => BIG.has(e.sg.t));
    if (big.length < 2 || (n.ends.length < 4 && !big.some(e => MAJOR.has(e.sg.t)))) return;
    for (const q of sigList) if (Math.hypot(q.x - n.x, q.z - n.z) < 75) return;
    n.sig = { a0: endAngle(big[0]), off: hash(Math.round(n.x) * 31 + Math.round(n.z) * 17) * 18, obj: null, last: '' };
    sigList.push(n);
    groupEnds(n);
  }
  function groupEnds(n) {
    for (const e of n.ends) { e.grp = Math.abs(Math.cos(endAngle(e) - n.sig.a0)) > 0.62 ? 0 : 1; if (e.end === 1) e.sg.g1 = e.grp; else e.sg.g2 = e.grp; }
    if (n.sig.obj) n.sig.stale = true; // a neighbouring sub-tile brought another road: redraw the corner
  }
  // 0 red, 1 yellow, 2 green. Group 0 = the first big road's direction, group 1 = the crossing one. An 18-second cycle.
  function sigState(n, grp) { const ph = (life.t + n.sig.off) % 18; return grp === 0 ? (ph < 7 ? 2 : ph < 9 ? 1 : 0) : (ph < 9 ? 0 : ph < 16 ? 2 : 1); }
  W.signals = () => sigList;
  W.signalState = sigState;
  // Lamps, benches, hydrants, bins, mailboxes and parked cars for one sub-tile: flat lists [x, z, yaw, ...]
  const carBuckets = new Map();
  // Everything you can smash (2026-11-17): street furniture, trees and parked cars, indexed by place. smashed: key ->
  // true (gone) | 'wreck' (a parked car, burnt out but still there) | 'gone' (borrowed). Lives as long as this world
  // (the session): a new visit builds a new world, so the city is whole again.
  const cleared = new Set();   // trees that would stand right in front of a shop sign (clearFront): not drawn, not solid
  const propBuckets = new Map(), smashed = new Map(), WRECK_COL = 0x2b2a2e, ZERO3 = new THREE.Vector3(0, 0, 0);
  const broke = (kind, x, z) => { const k = propKey(kind, x, z), v = smashed.get(k); if (v === true && W.comesBack && W.comesBack(kind)) { smashed.delete(k); return undefined; } return v; };   // W.comesBack: below
  const propKey = (kind, x, z) => kind + ':' + x.toFixed(1) + ',' + z.toFixed(1);
  function indexProp(s, kind, i, x, z, extra) {
    const e = Object.assign({ k: kind, s, i, x, z, key: propKey(kind, x, z) }, extra || {});
    addToBuckets(propBuckets, x - 1.5, z - 1.5, x + 1.5, z + 1.5, e);
    return e;
  }
  // a car lane at or around (x, z)? (onStreet: the fine grid of car streets, this sub-tile's and its neighbours'). Things
  // standing on the pavement keep off it: at a junction the kerb of one street is the middle of the crossing one
  // (2026-12-18, the user: "objects placed in the middle of the road").
  const laneNear = (x, z, r) => !!(onStreet(x, z) || onStreet(x + r, z) || onStreet(x - r, z) || onStreet(x, z + r) || onStreet(x, z - r));
  W.laneNear = laneNear;
  // Does a box (half length hl along ux, uz; half width hw) touch a house? (2026-12-30, the user: "some times a parked car is half inside a building")
  function boxInHouse(x, z, ux, uz, hl, hw) {
    for (const i of [-1, -0.33, 0.33, 1]) for (const j of [-1, 0, 1]) if (heightAt(x + ux * hl * i - uz * hw * j, z + uz * hl * i + ux * hw * j)) return true;
    return false;
  }
  W.boxInHouse = boxInHouse;
  // Does a parked car's box touch one that already stands there? (2026-12-31, the user: "parked cars still clip through each other": every piece of
  // street laid its own row without looking at the others, so rows met in each other at corners, on both halves of a split street and on narrow ones)
  let carsLeftOut = 0;
  function carClash(x, z, ux, uz, b) {
    const me = { x, z, ux, uz, hl: b.hl + 0.3, hw: b.hw + 0.15 }, seen = new Set();
    for (const i of [-2.5, 2.5]) for (const j of [-2.5, 2.5]) for (const c of carBuckets.get(bkey(x + i, z + j)) || []) {
      if (seen.has(c)) continue; seen.add(c);
      const k = carBox2(c); if (carHit(me, carBoxAt(c.x, c.z, c.ux, c.uz, k))) return true;
    }
    return false;
  }
  W.parkedNear = (x, z, r) => { const out = new Set(); for (const l of carBuckets.values()) for (const c of l) if (!c.gone && Math.hypot(c.x - x, c.z - z) < r) out.add(c); return { list: [...out], leftOut: carsLeftOut }; };   // tests
  // a house of the next sub-tile arrives after the cars of this one: those that stand in it leave
  function evictCars(s) {
    for (const b of s.buildings) {
      if (b.m >= 2.5 || b.gone) continue;
      for (let x = b.x0 - 3; x < b.x1 + 3 + BUCKET; x += BUCKET) for (let z = b.z0 - 3; z < b.z1 + 3 + BUCKET; z += BUCKET) for (const c of carBuckets.get(bkey(x, z)) || []) {
        if (c.gone || !c.prop || c.loose || c.x < b.x0 - 3 || c.x > b.x1 + 3 || c.z < b.z0 - 3 || c.z > b.z1 + 3) continue;
        const k = carBox2(c); if (boxInHouse(c.x, c.z, c.ux, c.uz, k.hl, k.hw)) W.borrowCar(c);
      }
    }
  }
  function layProps(s) {
    const P = { hole: [], lamp: [], bench: [], hydrant: [], bin: [], box: [], car: [], car0: [], car1: [], car2: [], van: [] };
    let seed = (s.tile.x * 613 + s.tile.y * 271 + s.idx * 97) | 0;
    const rnd = () => hash(seed++);
    const free = (x, z) => !heightAt(x, z) && !heightAt(x + 0.8, z) && !heightAt(x - 0.8, z) && !heightAt(x, z + 0.8) && !heightAt(x, z - 0.8);
    const put = (kind, x, z, yaw) => { indexProp(s, kind, P[kind].length / 3, x, z); P[kind].push(x, z, yaw); };
    for (const rd of s.roads) {
      if (rd.br || !(rd.t === 'residential' || BIG.has(rd.t))) continue;
      const p = rd.p, hw = rd.w / 2;
      let acc = rnd() * 30, side = rnd() < 0.5 ? 1 : -1;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 1) continue;
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L;
        for (let d = 34 - (acc % 34); d < L; d += 34) { // a lamp every 34 m, on alternating sides, its arm over the road
          side = -side;
          const x = x1 + ux * d - uz * (hw + 0.9) * side, z = z1 + uz * d + ux * (hw + 0.9) * side;
          if (free(x, z) && !laneNear(x, z, 0.3) && !(LV && LV.under(x, z, 1))) put('lamp', x, z, Math.atan2(-uz * side, ux * side));
        }
        if (!LOW && L > 14 && hash(Math.round(x1 * 3 + z1 * 7)) < 0.7) { // a manhole cover in one lane
          const d = L * (0.3 + 0.4 * hash(Math.round(x1 * 5 + z1))), o = hw * (hash(Math.round(z1 * 9 + x1)) < 0.5 ? 0.42 : -0.42);
          P.hole.push(x1 + ux * d - uz * o, z1 + uz * d + ux * o, Math.atan2(ux, uz));
        }
        acc += L;
        for (let d = 5 + rnd() * 14; d < L - 4; d += 18 + rnd() * 26) {
          const sd = rnd() < 0.5 ? 1 : -1, q = rnd();
          const x = x1 + ux * d - uz * (hw + 1.4) * sd, z = z1 + uz * d + ux * (hw + 1.4) * sd;
          if (!free(x, z) || roadAt(x, z) || laneNear(x, z, 0.4)) continue;
          put(q < 0.3 ? 'bench' : q < 0.58 ? 'bin' : q < 0.82 ? 'hydrant' : 'box', x, z, Math.atan2(-uz * sd, ux * sd));
        }
        if (rd.w >= 9 && L > 24 && !MAJOR.has(rd.t)) for (const sd of [1, -1]) { // cars parked along the kerb, nose with the traffic
          if (rnd() < 0.3) continue;
          for (let d = 10 + rnd() * 5; d < L - 10; d += 5.7) {
            if (rnd() < (LOW ? 0.8 : 0.55)) continue;
            const x = x1 + ux * d - uz * (hw - 0.95) * sd, z = z1 + uz * d + ux * (hw - 0.95) * sd;
            const yaw = Math.atan2(-ux * sd, -uz * sd), tint = CAR_TINT[Math.floor(rnd() * CAR_TINT.length)];
            const van = rnd() < 0.18, q2 = rnd(), sp = van ? null : q2 < 0.45 ? 0 : q2 < 0.78 ? 1 : 2;  // hatchback, saloon, SUV
            if (boxInHouse(x, z, ux, uz, CAR_BOX[van ? 3 : sp].hl + 0.2, CAR_BOX[van ? 3 : sp].hw + 0.2)) continue;   // the house stands over the kerb here
            if (Math.abs(groundAt(x + ux * 2, z + uz * 2) - groundAt(x - ux * 2, z - uz * 2)) > 1.3 || Math.abs(groundAt(x - uz, z + ux) - groundAt(x + uz, z - ux)) > 0.7) continue;   // nobody parks on the side of a trench (beside a tunnel mouth)
            if (carClash(x, z, ux, uz, CAR_BOX[van ? 3 : sp])) { carsLeftOut++; continue; }
            const pc = { x, z, yaw, ux, uz, van, tint, sp };
            const list = van ? P.van : P['car' + sp];
            pc.prop = indexProp(s, van ? 'van' : 'car', list.length / 4, x, z, van ? { car: pc, tint } : { car: pc, tint, sp });
            if (smashed.get(pc.prop.key) === 'gone') pc.gone = true;   // you borrowed it before this street was laid out again: not drawn, so not solid
            list.push(x, z, yaw, tint);
            if (!van) P.car.push(x, z, yaw, tint);
            addToBuckets(carBuckets, x - 2.5, z - 2.5, x + 2.5, z + 2.5, pc);
          }
        }
      }
    }
    return P;
  }
  // The decor layer for one sub-tile (see DECOR): lists [x, z, yaw, tint, scale, ...] per kind ('flag': the 5th value is
  // the height above the ground). Same seed, same spots: a street always has the same gnomes.
  // 2026-12-15: on high quality the everyday things outnumber the silly ones, and there are about twice as many of them
  const PAVE_MIX = [...(GFX ? [['boxplanter', 20], ['bikes', 17], ['bags', 17], ['news', 9], ['aframe', 14], ['meter', 18], ['bollards', 9], ['barrier', 5], ['crates', 11], ['cabinet', 7]] : []), ['planter', 26], ['cafe', 10], ['cones', 7], ['gnome', 9], ['vend', 7], ['balloons', 9], ['couch', 4], ['potty', 3], ['cart', 5], ['flamingo', 6], ['chalk0', 5], ['chalk1', 4], ['chalk2', 3], ['statue', 5], ['statue2', 5], ['statue3', 5]];
  const AREA_DECOR = {   // [kind, weight, group]; rate = one per this many m²
    park: { rate: 380, mix: [['mushroom', 16, 'ring'], ['duckbig', 5], ['statue', 6], ['sunflower', 12], ['crystal', 8], ['picnic', 12], ['flamingo', 8, 'flock'], ['gnome', 9, 'gang'], ['balloons', 8], ['potty', 4], ['donut', 4]] },
    grass: { rate: 520, mix: [['mushroom', 14, 'ring'], ['sunflower', 16], ['flamingo', 12, 'flock'], ['gnome', 12, 'gang'], ['crystal', 6], ['picnic', 8], ['balloons', 5]] },
    plaza: { rate: 300, mix: [['statue', 12], ['donut', 10], ['duckbig', 6], ['balloons', 14], ['cafe', 16], ['planter', 18], ['vend', 8], ['potty', 3], ['chalk1', 6], ['chalk2', 4]] },
    playground: { rate: 240, mix: [['duckbig', 10], ['balloons', 14], ['mushroom', 10], ['chalk0', 12], ['gnome', 8, 'gang'], ['donut', 5]] },
    pitch: { rate: 2400, mix: [['balloons', 6], ['potty', 6], ['flamingo', 6, 'flock']] },
    wood: { rate: 1100, mix: [['mushroom', 20, 'ring'], ['crystal', 14], ['gnome', 8, 'gang']] },
    sand: { rate: 900, mix: [['duckbig', 8], ['crystal', 6], ['balloons', 4]] },
  };
  const PAVE_HEAVY = new Set(['truck', 'stand', 'fountain', 'terrace', 'arcade', 'mural', 'booth', 'piano', 'bags', 'bikes', 'news', 'aframe', 'meter', 'bollards', 'barrier', 'boxplanter', 'crates', 'cabinet', 'planter']);
  // the same bags, beds and bikes seldom stand the same way round twice (from the place, not from rnd: every spot stays what it was)
  const TURNED = (k, x, z) => { const h = hash(Math.round(x * 13 + z * 7)); return k === 'planter' ? h * 6.283 : k === 'bags' ? (h < 0.5 ? 0 : Math.PI) + (hash(Math.round(x * 5 + z * 11)) - 0.5) * 0.7 : k === 'bikes' || k === 'boxplanter' || k === 'aframe' || k === 'crates' ? (h < 0.5 ? 0 : Math.PI) : 0; };
  const PAVE_AT = { meter: 0.42, bollards: 0.4, bikes: 0.95, news: 0.6, cabinet: 0.75, boxplanter: 1.0 };   // metres behind the kerb for the things that always stand at the kerb
  // Street landmarks (2026-12-24): one kind on the pavements and two on open ground per sub-tile, at most HERO_EACH of each, so
  // they stay a surprise (and a few draw calls). Never in a lane, against a wall, on a shop's doorstep, under a tree or at home.
  const HERO_PAVE = ['stand', 'booth', 'piano', 'arcade'], HERO_OPEN = ['truck', 'fountain', 'terrace', 'mural', 'bigcat'], HERO_R = { stand: 1.6, booth: 0.8, piano: 1.1, arcade: 1.2, truck: 2.9, fountain: 2.5, terrace: 2.7, mural: 2.3, bigcat: 1.8 }, HERO_EACH = 2;
  // a bridge overhead or the open ramp of a tunnel (cft-levels.js): nothing stands there
  function crossed(s, x, z, r) { const h = LV && holesOf(s); return !!LV && (LV.under(x, z, r + 0.5) || !!h && nearHole(h, x, z)); }
  function placeHeroes(s, put) {
    const spots = [];
    let seed = (s.tile.x * 577 + s.tile.y * 263 + s.idx * 41 + 3) | 0;
    const rnd = () => hash(seed++), po = s.rec.po || [], k0 = s.tile.s, keep = [];
    for (let i = 0; i < po.length; i += 4) { const x = s.tile.ox + po[i] * k0, z = s.tile.oz + po[i + 1] * k0, pin = nearestWalkLocal(x, z, 45, s); keep.push([x, z]); if (pin) keep.push([pin.x, pin.z]); }
    const clear = (x, z, R, gap, soft) => {
      if (Math.hypot(x, z) < R + 7 || laneNear(x, z, 0.5) || crossed(s, x, z, R)) return false;
      for (let a = 0; a < 8; a++) for (const q of [0.55, 1]) { const u = x + Math.cos(a * 0.785) * R * q, v = z + Math.sin(a * 0.785) * R * q; if (heightAt(u, v) || onStreet(u, v)) return false; }
      for (const [u, v] of keep) if (Math.hypot(u - x, v - z) < R + 2.5) return false;
      for (const [u, v, r] of spots) if (Math.hypot(u - x, v - z) < R + r + (gap || 14)) return false;
      for (let i = 0; i < s.trees.length; i += 2) if (Math.hypot(s.trees[i] - x, s.trees[i + 1] - z) < R + (R > 1.7 ? 2.4 : 0.8)) return false;
      for (const k of ['lamp', 'bench', 'hydrant', 'bin', 'box']) { const L = (s.props && s.props[k]) || []; for (let i = 0; i < L.length; i += 3) if (Math.hypot(L[i] - x, L[i + 1] - z) < R + 0.5) return false; }
      return Math.abs(groundAt(x + R, z) - groundAt(x - R, z)) + Math.abs(groundAt(x, z + R) - groundAt(x, z - R)) < R * (soft || 0.24) && !carAt(x, z, R);
    };
    const pick = (L, i) => L[(Math.floor(hash(s.tile.x * 31 + s.tile.y * 17 + s.idx * 7) * 97) + i) % L.length];
    spots.clear = clear;   // layDecor's statues use the same rules
    if (!GFX) return spots;
    const roads = s.roads.filter(r => !r.br && (r.t === 'residential' || BIG.has(r.t)));
    for (let w = 0; w < 1 && roads.length; w++) { // on the pavement, back to the houses
      const k = pick(HERO_PAVE, w), R = HERO_R[k];
      for (let t = 0, got = 0; t < 70 && got < HERO_EACH; t++) {
        const rd = roads[Math.floor(rnd() * roads.length)], i = 2 * Math.floor(rnd() * (rd.p.length / 2 - 1)), x1 = rd.p[i], z1 = rd.p[i + 1], dx = rd.p[i + 2] - x1, dz = rd.p[i + 3] - z1, L = Math.hypot(dx, dz);
        if (!(L > 8)) continue;
        const sd = rnd() < 0.5 ? 1 : -1, d = 3 + rnd() * (L - 6), off = rd.w / 2 + 0.55 + R * 0.75, x = x1 + dx / L * d - dz / L * off * sd, z = z1 + dz / L * d + dx / L * off * sd;
        if (!clear(x, z, R)) continue;
        put(k, x, z, k === 'arcade' ? Math.atan2(dx, dz) : Math.atan2(-dz * sd, dx * sd), 1); spots.push([x, z, R]); got++;
      }
    }
    for (let w = 0; w < 2; w++) { // squares, parks, lawns and yards, looking at the nearest street
      const k = pick(HERO_OPEN, w * 2), R = HERO_R[k];
      for (let t = 0, got = 0; t < 160 && got < HERO_EACH; t++) {
        const x = s.x0 + rnd() * (s.x1 - s.x0), z = s.z0 + rnd() * (s.z1 - s.z0);
        if (heightAt(x, z) || onStreet(x, z) || !clear(x, z, R) || detKindAt(s, x, z) === 'water' || detKindAt(s, x, z) === 'pitch') continue;
        let yaw = null;
        for (let r = R; r < 22 && yaw == null; r += 2) for (let a = 0; a < 16; a++) if (onStreet(x + Math.cos(a * 0.393) * r, z + Math.sin(a * 0.393) * r)) { yaw = Math.atan2(-Math.cos(a * 0.393), -Math.sin(a * 0.393)); break; }
        if (yaw == null && t < 80) continue;   // where somebody walks past, if there is such a place
        put(k, x, z, yaw == null ? rnd() * 6.283 : yaw, 1); spots.push([x, z, R]); got++;
      }
    }
    return spots;
  }
  // the ones near a point (tests, screenshots)
  W.heroesNear = (x, z, r) => { const out = []; for (const s of allSubs) if (s.decor) for (const k of HERO_PAVE.concat(HERO_OPEN)) { const L = s.decor[k] || []; for (let i = 0; i < L.length; i += 5) { const d = Math.hypot(L[i] - x, L[i + 1] - z); if (d < r) out.push({ k, x: L[i], z: L[i + 1], yaw: L[i + 2], d }); } } return out.sort((a, b) => a.d - b.d); };
  W.drainsNear = (x, z, r) => { const out = []; for (const s of allSubs) (s.drains || []).forEach((L, k) => { for (const m of L) { const e = m.elements, d = Math.hypot(e[12] - x, e[14] - z); if (d < r) out.push({ k, x: e[12], y: e[13], z: e[14], rx: e[8], rz: e[10], d }); } }); return out.sort((a, b) => a.d - b.d); };   // rx, rz: towards the road
  W.statuesNear = (x, z, r) => { const out = []; for (const s of allSubs) if (s.decor) for (const k of ['statue', 'statue2', 'statue3']) { const L = s.decor[k] || []; for (let i = 0; i < L.length; i += 5) if (Math.hypot(L[i] - x, L[i + 1] - z) < r) out.push({ k, x: L[i], z: L[i + 1] }); } return out; };
  function layDecor(s) {
    const P = {};
    let heroAt = [];
    for (const k of DECOR_KINDS) P[k] = [];
    let seed = (s.tile.x * 389 + s.tile.y * 733 + s.idx * 59 + 7) | 0;
    const rnd = () => hash(seed++);
    const dens = LOW ? 0.45 : 1;
    const free = (x, z, r) => !heightAt(x, z) && !heightAt(x + r, z) && !heightAt(x - r, z) && !heightAt(x, z + r) && !heightAt(x, z - r) && !roadAt(x, z) && !roadAt(x + r * 0.7, z) && !roadAt(x - r * 0.7, z) && !roadAt(x, z + r * 0.7) && !roadAt(x, z - r * 0.7);
    const pickW = mix => { let t = 0; for (const e of mix) t += e[1]; let r = rnd() * t; for (const e of mix) { if (r < e[1]) return e; r -= e[1]; } return mix[0]; };
    const tintOf = k => { const l = DECOR_TINTS[k]; return l ? l[Math.floor(rnd() * l.length)] : 0xffffff; };
    let total = 0;
    const put = (k, x, z, yaw, sc) => {
      if (total++ > 900 || crossed(s, x, z, 1)) return;
      if (WA && !k.startsWith('float') && s.tile && s.tile.subs.some(q => q.wat && q.wat.length && x > q.x0 - 2 && x < q.x1 + 2 && z > q.z0 - 2 && z < q.z1 + 2 && (WA.at(q, x, z) || WA.at(q, x + 1.5, z) || WA.at(q, x - 1.5, z) || WA.at(q, x, z + 1.5) || WA.at(q, x, z - 1.5)))) return;   // gnomes can't swim
      for (const h of heroAt) if (Math.hypot(h[0] - x, h[1] - z) < h[2] + 0.8) return;   // room for the landmarks
      if (DECOR_HP[k]) indexProp(s, k, P[k].length / 5, x, z);
      P[k].push(x, z, yaw, tintOf(k), sc || 1);
    };
    heroAt = placeHeroes(s, put);
    // 1. pavements: along residential and bigger streets, a little further from the kerb than the benches; flags across side streets
    for (const rd of s.roads) {
      if (rd.br || !(rd.t === 'residential' || BIG.has(rd.t))) continue;
      const p = rd.p, hw = rd.w / 2;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 6) continue;
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L;
        for (let d = 3 + rnd() * 7; d < L - 3; d += (GFX ? 4 + rnd() * 7.5 : (8 + rnd() * 13) / dens)) {
          const sd = rnd() < 0.5 ? 1 : -1, e = pickW(PAVE_MIX), k = e[0], chalk = k.startsWith('chalk'), off = hw + (chalk ? 1.25 : PAVE_AT[k] != null ? PAVE_AT[k] : 1.85 + rnd() * 0.7);
          const x = x1 + ux * d - uz * off * sd, z = z1 + uz * d + ux * off * sd;
          // buildings only: OSM sidewalks are footways, so the road grid covers most pavements (and the spot is already clear of this street's lanes)
          const r0 = chalk ? 1 : k === 'couch' || k === 'potty' || k === 'cafe' || k === 'boxplanter' || k === 'bikes' ? 1.0 : 0.55, stat = k.startsWith('statue');
          if (heightAt(x, z) || heightAt(x + r0, z) || heightAt(x - r0, z) || heightAt(x, z + r0) || heightAt(x, z - r0)) continue;
          if (!chalk && laneNear(x, z, Math.min(r0, Math.max(0.2, off - hw - 0.15)))) continue;   // a crossing street's lanes
          put(k, x, z, Math.atan2(-uz * sd, ux * sd) + (k === 'gnome' || k === 'flamingo' ? (rnd() - 0.5) * 1.5 : TURNED(k, x, z)), k === 'gnome' ? 0.9 + rnd() * 0.5 : stat ? 0.5 : 1);   // small ones on the pavement, so you can pass
        }
        if (rd.t === 'residential' && rd.w >= 6 && L > 18 && rnd() < 0.45 * dens) { // bunting: a line of little flags from kerb to kerb, sagging in the middle
          const d = L * (0.3 + rnd() * 0.4), cx = x1 + ux * d, cz = z1 + uz * d, nx = -uz, nz = ux, half = hw + 1.2, n = Math.max(6, Math.round(half * 2 / 0.6));
          const yaw = Math.atan2(-ux, -uz), base = 5.4 + rnd() * 0.8;
          for (let j = 0; j < n; j++) { const t = j / (n - 1), fx = cx + nx * (t * 2 - 1) * half, fz = cz + nz * (t * 2 - 1) * half; P.flag.push(fx, fz, yaw, DECOR_TINTS.flag[(j + i) % 7], base - 1.1 * 4 * t * (1 - t)); }
        }
      }
    }
    // 2. parks, lawns, plazas, playgrounds, woods: scattered, some in groups (a fairy ring of mushrooms, a gnome gang, a flock of flamingos)
    for (const a of s.areas) {
      const cfg = AREA_DECOR[a.k];
      if (!cfg) continue;
      const p = a.p, rings = [p].concat(a.hs || []);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      const n = Math.min(45, Math.abs(signedArea(p)) / cfg.rate * dens);
      let placed = 0;
      for (let t = 0; t < n * 3 && placed < n; t++) {
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
        if (!inRings(rings, x, z) || !free(x, z, 1.4)) continue;
        const e = pickW(cfg.mix), k = e[0], yaw = rnd() * 6.283;
        placed++;
        if (e[2] === 'ring') { const cnt = 5 + Math.floor(rnd() * 3), R = 2.6 + rnd(); for (let j = 0; j < cnt; j++) { const q = j / cnt * 6.283, mx = x + Math.cos(q) * R, mz = z + Math.sin(q) * R; if (free(mx, mz, 0.6)) put(k, mx, mz, rnd() * 6.283, 0.45 + rnd() * 0.5); } put(k, x, z, yaw, 1.1 + rnd() * 0.5); }
        else if (e[2] === 'gang' || e[2] === 'flock') { const cnt = 3 + Math.floor(rnd() * 4); for (let j = 0; j < cnt; j++) { const mx = x + (rnd() - 0.5) * 5, mz = z + (rnd() - 0.5) * 5; if (free(mx, mz, 0.5) && inRings(rings, mx, mz)) put(k, mx, mz, yaw + (rnd() - 0.5) * 0.8, e[2] === 'gang' ? 0.9 + rnd() * 0.7 : 1); } }
        else put(k, x, z, yaw, k === 'duckbig' || k === 'statue' ? 0.85 + rnd() * 0.4 : 0.85 + rnd() * 0.35);
      }
    }
    // 2b. statues wherever there is room (2026-12-28, the user: "Put statues everywhere there is space"): one try per D.TUNE.statues.step
    // metres of open ground, never in a lane, on a doorstep or a mission spot, under a tree, on a pitch, in water or on other decor.
    const ST = STATUES, near = [];
    for (const k of DECOR_KINDS) if (DECOR_HP[k]) for (let i = 0; i < P[k].length; i += 5) near.push(P[k][i], P[k][i + 1]);
    for (let gx = Math.ceil(s.x0 / ST.step) * ST.step, n = 0; gx < s.x1; gx += ST.step) for (let gz = Math.ceil(s.z0 / ST.step) * ST.step; gz < s.z1; gz += ST.step) {
      const x = gx + (rnd() - 0.5) * ST.step * 0.7, z = gz + (rnd() - 0.5) * ST.step * 0.7, sc = 0.7 + rnd() * 0.65, R = sc, yaw = rnd() * 6.283, k = ['statue', 'statue2', 'statue3'][Math.floor(rnd() * 3)];
      if (n >= ST.max * dens || x <= s.x0 || x >= s.x1 || z <= s.z0 || z >= s.z1 || !heroAt.clear(x, z, R, ST.gap, 0.6)) continue;
      const g = detKindAt(s, x, z); if (g === 'water' || g === 'pitch') continue;
      let ok = true; for (let i = 0; ok && i < near.length; i += 2) ok = Math.hypot(near[i] - x, near[i + 1] - z) > R + 1.3;
      if (!ok) continue;
      let face = yaw; for (let r = 3, hit = false; r < 16 && !hit; r += 2) for (let a = 0; a < 12; a++) if (onStreet(x + Math.cos(a * 0.524) * r, z + Math.sin(a * 0.524) * r)) { face = Math.atan2(-Math.cos(a * 0.524), -Math.sin(a * 0.524)); hit = true; break; }   // looking at the street
      put(k, x, z, face, sc); near.push(x, z); n++;
    }
    // the shore: beds of reeds and bulrushes standing in the shallows, water lilies a little further out, in patches (2026-12-28)
    if (!LOW && s.wat) { let nr = 0, nl = 0; const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, h = (a, b) => hash(a * 7919 + b * 104729), a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
      for (const q of s.wat) if (q.body.area > 200) WA.shoreLine(q, (x1, z1, x2, z2, nx, nz, L) => {
        for (let d = rnd() * 0.8; d < L; d += 0.8) { const x = x1 + (x2 - x1) * d / L, z = z1 + (z2 - z1) * d / L, m = vn(x / 13, z / 13), e = vn(x / 17 + 40, z / 17);
          if (m > 0.56 && nr < 420) for (let t = 0; t < 2; t++) { const o = 0.5 + rnd() * Math.min(2.6, (m - 0.5) * 9), a = x + nx * o + rnd() * 0.5, b = z + nz * o + rnd() * 0.5; if (rnd() < 0.8 && WA.at(s, a, b) && !roadAt(a, b)) { nr++; P.reeds.push(a, b, rnd() * 6.283, 0xffffff, 0.65 + rnd() * 0.5); } }
          if (e > 0.55 && rnd() < 0.3 && nl < 160) { const o = 2.2 + rnd() * 5, a = x + nx * o, b = z + nz * o; if (WA.at(s, a, b) && WA.shore(q, a, b) > 1.6 && !roadAt(a, b)) { nl++; P.lilies.push(a, b, rnd() * 6.283, 0xffffff, 0.8 + rnd() * 0.7); } } } }); }
    // 3. the water: giant rubber ducks and pool rings bobbing about
    for (const a of s.water) {
      const p = a.p, rings = [p].concat(a.hs || []), area = Math.abs(signedArea(p));
      if (area < 400) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      const n = Math.min(18, area / 1600 * dens);
      for (let t = 0, got = 0; t < n * 3 && got < n; t++) {
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
        if (!inRings(rings, x, z) || heightAt(x, z)) continue;
        got++; put(rnd() < 0.5 ? 'floatduck' : 'floatring', x, z, rnd() * 6.283, rnd() < 0.15 ? 2.6 : 0.9 + rnd() * 0.6);
      }
    }
    return P;
  }
  // A parked car at (x, z)? (within its footprint, with a margin R)
  // The box is the drawn car (CAR_SPEC x CAR_K). 2026-12-28, the user: "i can't fit between parked cars where i should": the cars
  // were drawn 20% smaller since 2026-12-02 and the boxes were not, 0.4 to 0.5 m too long at each end.
  const CAR_BOX = ['hatch', 'sedan', 'suv', 'van'].map(k => ({ hl: CAR_SPEC[k].L * CAR_K / 2, hw: CAR_SPEC[k].Wd * CAR_K / 2 })), carBox2 = c => CAR_BOX[c.van ? 3 : c.sp || 0];
  // y (your feet): a car on the street under your bridge, or over your tunnel, is not in your way (2026-12-29: one stopped you dead on the Van Horne viaduct)
  function carAt(x, z, R, y) {
    const list = carBuckets.get(bkey(x, z));
    if (!list) return null;
    for (const c of list) {
      if (c.gone) continue;  // borrowed (or a loose car that drove off)
      const dx = x - c.x, dz = z - c.z, along = dx * c.ux + dz * c.uz, across = -dx * c.uz + dz * c.ux, b = carBox2(c);
      if (Math.abs(along) < b.hl + R && Math.abs(across) < b.hw + R && !(y != null && Math.abs(y - groundAt(c.x, c.z)) > 2.6)) return c;
    }
    return null;
  }
  W.carAt = carAt; W.traffic = () => life.cars;
  // Cars have a real outline (2026-12-31, the user: "the cars in traffic are all overlapping and clipping into each other"): a box that turns with
  // them, {x, z, ux, uz, hl, hw}. carHit(a, b): how far a has to move (nx, nz, d) to be out of b, or null. Tests: tools/live/traffictest.js.
  const carBoxAt = (x, z, ux, uz, b) => ({ x, z, ux, uz, hl: b.hl, hw: b.hw });
  const trafficBoxOf = c => { const o = c.obj.position, y = c.obj.rotation.y; return carBoxAt(o.x, o.z, -Math.sin(y), -Math.cos(y), c.box); };
  function carHit(a, b) {
    const dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz > (a.hl + a.hw + b.hl + b.hw) ** 2) return null;
    let d = Infinity, nx = 0, nz = 0;
    for (let i = 0; i < 4; i++) {
      const q = i < 2 ? a : b, x = i % 2 ? -q.uz : q.ux, z = i % 2 ? q.ux : q.uz, m = dx * x + dz * z;
      const g = a.hl * Math.abs(a.ux * x + a.uz * z) + a.hw * Math.abs(a.ux * z - a.uz * x) + b.hl * Math.abs(b.ux * x + b.uz * z) + b.hw * Math.abs(b.ux * z - b.uz * x) - Math.abs(m);
      if (g <= 0) return null;
      if (g < d) { d = g; const s = m < 0 ? -1 : 1; nx = x * s; nz = z * s; }
    }
    return { d, nx, nz };
  }
  // the box of the car you drive (null: on foot, on a moped or a board: those stay a circle)
  const RIDE_BOX = { car: 'hatch', suv: 'suv', sports: 'sports' };
  function rideBox() {
    const s = ride.mode === 'drive' && CAR_SPEC[RIDE_BOX[ride.kind]]; if (!s) return null;
    return { x: player.pos.x, z: player.pos.z, ux: -Math.sin(player.heading), uz: -Math.cos(player.heading), hl: s.L * CAR_K / 2, hw: s.Wd * CAR_K / 2 };
  }
  // your car against the walls: its middle, its nose and its tail
  function rideWalls() {
    const b = rideBox(); if (!b) return collide(player.pos, ride.radius, player.pos.y);
    let hit = false; const q = { x: 0, y: player.pos.y, z: 0 }, r = b.hl - b.hw;
    for (const i of [0, r, -r]) { const x = q.x = player.pos.x + b.ux * i, z = q.z = player.pos.z + b.uz * i; if (collide(q, b.hw, player.pos.y)) { player.pos.x += q.x - x; player.pos.z += q.z - z; hit = true; } }
    return hit;
  }
  // the parked car (not a flattened one) your car stands in: {pc, d, nx, nz}, the deepest
  function parkedHit(b, y) {
    let r = null; const seen = new Set();
    for (const i of [0, 1, -1]) for (const c of carBuckets.get(bkey(b.x + b.ux * b.hl * i, b.z + b.uz * b.hl * i)) || []) {
      if (c.gone || seen.has(c)) continue; seen.add(c);
      const h = carHit(b, carBoxAt(c.x, c.z, c.ux, c.uz, carBox2(c)));
      if (h && (!r || h.d > r.d) && !(y != null && Math.abs(y - groundAt(c.x, c.z)) > 2.6)) { h.pc = c; r = h; }
    }
    return r;
  }
  // A car driving in traffic at (x, z)? {c, along, across, hl, hw, top (world y of the bonnet or roof under that point), ux, uz}.
  // They are solid and springy (2026-12-24, the user: "give the cars that are driven on the road physics too so i can bounce
  // on them"): you bounce off the roof, they rock, dip and get shoved, then drive on. Never smashed, exploded or borrowed.
  W.trafficAt = function (x, z, R, y) {   // y: your feet; one on a bridge over you (or a road under you) doesn't count
    for (const c of life.cars) {
      const o = c.obj.position, dx = x - o.x, dz = z - o.z;
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || (y != null && y < o.y - 1.5)) continue;
      const ry = c.obj.rotation.y, ux = -Math.sin(ry), uz = -Math.cos(ry), along = dx * ux + dz * uz, across = -dx * uz + dz * ux, b = c.box;
      if (Math.abs(along) > b.hl + R || Math.abs(across) > b.hw + R) continue;
      const tall = c.kind === 'bus' || c.kind === 'van' || c.kind === 'truck';
      return { c, along, across, hl: b.hl, hw: b.hw, ux, uz, top: o.y + b.h * (!tall && along > b.hl * 0.42 ? 0.66 : 1) };
    }
    return null;
  };
  // Something lands on it or bumps it: down = how hard on the springs, vx / vz = a shove (m/s), spin = a twist (rad/s)
  W.rockTraffic = function (c, o) {
    const k = c.kind === 'bus' || c.kind === 'truck' ? 0.45 : 1, u = c.obj.userData.car;
    c.hv = Math.max(-3, (c.hv || 0) - (o.down || 0) * k);
    c.vx = (c.vx || 0) + (o.vx || 0) * k; c.vz = (c.vz || 0) + (o.vz || 0) * k; c.vr = (c.vr || 0) + (o.spin || 0) * k;
    if (u) { u.pv += (o.pitch || 0) * k; u.rv += (o.roll || 0) * k; }
  };
  // the nearest way out of its box: moves pos there, returns 'front' | 'back' | 'side'
  function outOfTraffic(t, pos, R) {
    const ea = t.hl + R - Math.abs(t.along), ec = t.hw + R - Math.abs(t.across), sa = t.along >= 0 ? 1 : -1, sc = t.across >= 0 ? 1 : -1;
    if (ea < ec) { pos.x += t.ux * ea * sa; pos.z += t.uz * ea * sa; return sa > 0 ? 'front' : 'back'; }
    pos.x += -t.uz * ec * sc; pos.z += t.ux * ec * sc; return 'side';
  }

  // ---------------------------------------------------------------- smashing things (session only) + borrowed cars
  const PROP_HP = Object.assign({}, DECOR_HP, (opts.tune && opts.tune.smash && opts.tune.smash.hp) || { bin: 1, box: 1, hydrant: 2, bench: 2, lamp: 3, tree: 3, car: 4, van: 5 });  // D.TUNE.smash.hp (+ the decor layer's)
  const DEBRIS_COL = { truck: [0xf06a4a, 0xf7efe0, 0xf0b93a], stand: [0x2f5d50, 0xf4f1ea, 0xe8453c], fountain: [0xb9b1a2, 0x6f9a86, 0xbfe9f7], terrace: [0x9a7048, 0xe8674a, 0x3f9a8c], bigcat: [0xf2a03a, 0xfbe3bd, 0x7a4fd0], arcade: [0xd0352f, 0x7af0ff, 0x9bff6a], mural: [0xc79a3a, 0xf4efe2, 0xe0607a], booth: [0xc8281f, 0x4fb8d8, 0xff8a2a], piano: [0x4a6fd0, 0xf7f5ee, 0x17191c],
    bags: [0x1c1e22, 0x9a7448, 0xf4f1ea], bikes: [0x2f7f8f, 0xb4332a, 0xb9c0c8], news: [0xb4332a, 0x23548a, 0xf4f1ea], aframe: [0x24282c, 0x8d6238], meter: [0x4a5058, 0xb9c0c8], bollards: [0x30343a],
    barrier: [0xe9e4d8, 0xd8662a], boxplanter: [0x8f8b84, 0x3f6b34, 0x5b4030], crates: [0x9b6f43, 0xd9802c, 0xb4332a], cabinet: [0x7f8a80, 0x5a635c], bin: [0x2f8f5b, 0x226b44, 0xf4f1ea], box: [0x2b6cb0, 0xf4f1ea], hydrant: [0xe23b2e, 0xf2b134], bench: [0x9a6a3c, 0xa8774a, 0x33373f],
    lamp: [0x3a3f4a, 0x2a2e37, 0xfff0b8], tree: [0x6b4f37, 0x4f8a3a, 0x6c9a4e], car: [0x2b2a2e, 0x9fc3dd, 0x3a3d44], van: [0x2b2a2e, 0x9fc3dd, 0x3a3d44],
    planter: [0xe8453c, 0x5b4030, 0xff5c8a], cafe: [0xf4f1ea, 0x33373f, 0x35a05a], cones: [0xff7a1a, 0xffffff], gnome: [0xe8453c, 0x2b6cb0, 0xffffff], flamingo: [0xff7ab8, 0xf25a9a], vend: [0xe8453c, 0xbfe8ff, 0xffc21f],
    balloons: [0xff5c8a, 0xffc21f, 0x38bdf8], couch: [0xc9a227, 0xf4f1ea], potty: [0x2b6cb0, 0x6b4f37, 0xf4f1ea], cart: [0xb9c0c8, 0xff5c8a], mushroom: [0xe8453c, 0xffffff, 0xf4ecd8], duckbig: [0xffd23f, 0xff8a1a],
    statue: [0xb9b2a4, 0x6fae94, 0xd4af37], statue2: [0xb9b2a4, 0x6fae94, 0xd4af37], statue3: [0xb9b2a4, 0x6fae94, 0xd4af37], donut: [0xd9a05b, 0xff8fb8, 0x35e06a], crystal: [0xff7ad9, 0x7ae8ff, 0xb48cff], sunflower: [0xffc21f, 0x3f8f3a], picnic: [0xe8453c, 0xffffff, 0xc9a26a] };
  const SMASH_FX = { truck: ['🍟', '🧀', '💥'], stand: ['📰', '🦝'], fountain: ['💦', '🪙', '👑'], terrace: ['☕', '🥐', '💡'], bigcat: ['🎈', '🐱', '💨'], arcade: ['👾', '⚡'], mural: ['🎨', '🏄'], booth: ['🐟', '🐠', '💦'], piano: ['🎵', '🎹', '🐈'], bags: ['🗑️', '🍌'], bikes: ['🚲', '🔔'], news: ['📰', '🪙'], aframe: ['📋'], meter: ['🪙', '🪙'], bollards: ['⛓️'], barrier: ['🚧'], boxplanter: ['🌿', '🌸'], crates: ['🍊', '🍎'], cabinet: ['⚡', '✨'], bin: ['🗑️', '📰', '🍌'], box: ['✉️', '📨'], hydrant: ['💦', '💧'], bench: ['🪵'], lamp: ['⚡', '✨'], tree: ['🍃', '🍂'], car: ['💥', '🔥'], van: ['💥', '🔥'],
    planter: ['🌸', '🌼'], cafe: ['☕', '🥐'], cones: ['🚧'], gnome: ['🍄', '✨'], flamingo: ['🦩', '🪶'], vend: ['🥤', '🪙'], balloons: ['🎈', '🎉'], couch: ['🛋️', '🪙'], potty: ['💩', '🧻'],
    cart: ['🛒', '🥫'], mushroom: ['🍄', '✨'], duckbig: ['🦆', '💦'], statue: ['🪨', '🐦'], statue2: ['🪨', '🐦'], statue3: ['🪨', '🐦'], donut: ['🍩', '✨'], crystal: ['💎', '✨'], sunflower: ['🌻', '🌱'], picnic: ['🍉', '🥪'] };
  const SMASH_Y = { truck: 2, fountain: 2, bigcat: 2.4, arcade: 2.4, mural: 1.8, booth: 1.5, lamp: 2.6, tree: 2.2, balloons: 2.8, duckbig: 2.2, statue: 2.4, statue2: 2.4, statue3: 2.4, donut: 2.0, mushroom: 1.4, potty: 1.4, vend: 1.2, sunflower: 1.8, crystal: 1.0 };
  const propHp = new Map();
  // the nearest thing you can smash within r of (x, z): {k, x, z, key, ...} or null. opts.cars: include parked cars
  W.propNear = function (x, z, r, opts) {
    const list = propBuckets.get(bkey(x, z));
    if (!list) return null;
    let best = null, bd = r;
    for (const e of list) {
      const st = smashed.get(e.key);
      if (st === true || st === 'gone' || (st === 'wreck') || cleared.has(e.key)) continue;
      if (e.car && !(opts && opts.cars)) continue;
      if (opts && opts.kind && e.k !== opts.kind) continue;
      const d = Math.hypot(e.x - x, e.z - z) - (e.car ? 1.2 : e.k === 'tree' ? 0.3 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };
  // is there a bush within r? (a big scene looks for a place without one: cft-show.js)
  W.bushNear = (x, z, r) => allSubs.some(s => { const b = s.bushes; if (b) for (let i = 0; i < b.length; i += 4) if (Math.abs(b[i] - x) < r && Math.abs(b[i + 1] - z) < r) return true; return false; });
  // the nearest thing to smash / parked car to borrow within R (the mission arrow; 2026-12-16)
  // the nearest open water within R, a point a little inside it (tests, pictures)
  W.nearestWater = (x, z, R) => { let b = null, bd = R; for (const s of allSubs) for (const w of s.water || []) { const q = w.p; let cx = 0, cz = 0; for (let i = 0; i < q.length; i += 2) { cx += q[i]; cz += q[i + 1]; } cx /= q.length / 2; cz /= q.length / 2; for (let i = 0; i < q.length; i += 2) { const d = Math.hypot(q[i] - x, q[i + 1] - z); if (d < bd) { bd = d; b = { x: q[i] + (cx - q[i]) * 0.3, z: q[i + 1] + (cz - q[i + 1]) * 0.3 }; } } } return b; };
  const nearestIn = (B, x, z, R, ok) => { let b = null, bd = R; for (let gx = x - R; gx <= x + R; gx += BUCKET) for (let gz = z - R; gz <= z + R; gz += BUCKET) for (const e of B.get(bkey(gx, gz)) || []) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd && ok(e)) { bd = d; b = e; } } return b; };
  W.nearestSmash = (x, z, R) => nearestIn(propBuckets, x, z, R, e => !e.car && !smashed.has(e.key));
  W.nearestBroken = (x, z, R, k) => nearestIn(propBuckets, x, z, R, e => e.k === k && smashed.get(e.key) === true);   // where one stood (cft-grudge.js: the hydrants)
  W.tuckProp = function (e, away) {   // not broken, only gone for a while: a statue that stepped down (cft-grudge.js)
    if (away) { smashed.set(e.key, 'away'); setInstance(e, im => { im.getMatrixAt(e.i, _sm); e.back = _sm.clone(); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(e.i, _sm); }); }
    else { smashed.delete(e.key); if (e.back) setInstance(e, im => im.setMatrixAt(e.i, e.back)); e.back = null; }
  };
  // Once its boss is beaten a thing comes back like rubber (cft-rest.js says which and when): W.broken = what lies in pieces, W.regrow(e), W.comesBack(kind)
  const growing = []; W.lifeT = () => life.t; W.buildingNear = (b, x, z) => { if (inRings(b.rings, x, z)) return 0; let m = 1e9; for (const p of b.rings) for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const ax = p[2 * j], az = p[2 * j + 1], ux = p[2 * i] - ax, uz = p[2 * i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); m = Math.min(m, Math.hypot(ax + ux * t - x, az + uz * t - z)); } return m; };   /* metres to its walls */ W.broken = new Set(); W.comesBack = null; W.growing = () => growing.length;
  W.regrow = function (e, secs) { if (smashed.get(e.key) !== true) { W.broken.delete(e); return false; } smashed.delete(e.key); W.broken.delete(e); if (e.back && e.s && e.s.inst && secs) growing.push({ e, t: 0, secs }); else if (e.back) whole(e); return true; };
  function whole(e) { if (e.back) setInstance(e, im => im.setMatrixAt(e.i, e.back)); e.back = null; const at = e.blob, im = at && at.im; if (im) { im.setMatrixAt(at.i, at.m); im.instanceMatrix.needsUpdate = true; poolT = null; e.blob = null; } }
  function growTick(dt) {
    for (let i = growing.length - 1; i >= 0; i--) {
      const g = growing[i], e = g.e; g.t += dt; const k = g.t / g.secs; if (k >= 1 || !e.back) { growing.splice(i, 1); whole(e); if (e.k === 'tree') lodT = 0; continue; }
      const d = Math.exp(-4.6 * k), up = Math.max(0.02, 1 - d * Math.cos(k * 19)), out = Math.max(0.02, 1 - d * Math.cos(k * 19 - 1.1));   // up first, then out: a stretch, a squash, a smaller stretch
      g.up = up; g.out = out; if (e.k === 'tree') lodT = 0;   // the trees round you are drawn from a pool of their own
      setInstance(e, im => { _sm.copy(e.back).decompose(_sp, _sq, _ss); _ss.x *= out; _ss.z *= out; _ss.y *= up; _sm.compose(_sp, _sq, _ss); im.setMatrixAt(e.i, _sm); });
    }
  }
  W.nearestKind = (x, z, R, k) => nearestIn(propBuckets, x, z, R, e => e.k === k && !smashed.has(e.key));
  W.nearestCar = (x, z, R) => nearestIn(carBuckets, x, z, R, c => !c.gone && !(c.prop && smashed.get(c.prop.key) === 'wreck'));
  W.isSmashed = key => smashed.has(key);
  W.smashCount = () => smashed.size;
  function setInstance(e, fn) {
    if (!e.s || !e.s.inst) return;
    for (const im of e.s.inst[e.k] || []) {
      if (im.userData.sp != null && im.userData.sp !== e.sp) continue;
      if (e.i >= im.count) continue;
      if (im.userData.hi) { carsBack(im); lodT = 0; }   // a parked car: its real matrix goes back first
      fn(im);
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      poolT = null;
    }
  }
  const _sm = new THREE.Matrix4(), _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3();
  // W.hitProp(e, dmg, dir {x, z}) -> 'hit' | 'smashed' | 'wreck'. dmg 99 smashes anything (a car driving into it).
  W.hitProp = function (e, dmg, dir) {
    if (!e || smashed.has(e.key)) return null;
    const left = (propHp.has(e.key) ? propHp.get(e.key) : PROP_HP[e.k] || 1) - Math.max(0.5, dmg);
    const y = groundAt(e.x, e.z);
    if (left > 0) { // a dent: it wobbles and sheds a chip or two
      propHp.set(e.key, left);
      debris(e.x, y + (SMASH_Y[e.k] ? SMASH_Y[e.k] * 0.8 : 0.6), e.z, e.k, 3, dir);
      return 'hit';
    }
    propHp.delete(e.key);
    const car = e.k === 'car' || e.k === 'van';
    if (car && W.toughCars) { debris(e.x, y + 1.2, e.z, e.k, 4, dir); if (W.onTough) W.onTough(e); return 'hit'; }   // reinforced (cft-payback.js): it bounces, dents and stands
    smashed.set(e.key, car ? 'wreck' : true);
    if (!car) { const g = growing.findIndex(q => q.e === e); if (g >= 0) { growing.splice(g, 1); whole(e); } e.brokeAt = life.t; W.broken.add(e); }
    if (car) {
      if (e.loose) { e.loose.traverse(o => { if (o.isMesh && o.material && o.material.vertexColors) { o.material = MAT.wreck; } }); e.loose.rotation.z = 0.12; e.loose.position.y -= 0.18; }
      else setInstance(e, im => { im.getMatrixAt(e.i, _sm); _sm.decompose(_sp, _sq, _ss); _sq.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12))); _sp.y -= 0.18; _sm.compose(_sp, _sq, _ss); im.setMatrixAt(e.i, _sm); im.setColorAt(e.i, _c.setHex(WRECK_COL)); });
      fires.push({ x: e.x, z: e.z, t: 0, life: 9 });
      if (W.onWreckFire) W.onWreckFire(e.x, e.z);  // the campaign's real fire (it spreads; put it out)
      debris(e.x, y + 1.2, e.z, e.k, 14, dir);
    } else {
      setInstance(e, im => { im.getMatrixAt(e.i, _sm); e.back = _sm.clone(); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(e.i, _sm); });
      debris(e.x, y + (SMASH_Y[e.k] || 0.6), e.z, e.k, e.k === 'tree' || e.k === 'duckbig' || /^statue/.test(e.k) ? 14 : e.k === 'lamp' ? 10 : 8, dir);
      if (e.k === 'hydrant') geysers.push({ x: e.x, z: e.z, t: 0, life: 7 });
      if (e.k === 'tree') fallTree(e, dir);
    }
    const fxl = SMASH_FX[e.k] || ['💥'];
    W.burst(e.x, y + 1.2, e.z, fxl[0], 5, { spread: 3, up: 5 });
    if (fxl[1]) W.burst(e.x, y + 1.2, e.z, fxl[1], 4, { spread: 2.5, up: 4, size: 0.45 });
    if (!car) hideBlob(e);
    if (W.onSmash) W.onSmash(e);
    return car ? 'wreck' : 'smashed';
  };
  // The street as it was (waking up from the dream, cft-camp.js): everything smashed or wrecked is whole again, marks and loose
  // bits go. The blocks it happened in are built anew, so call it before a loading screen (G.travel).
  W.restoreStreet = function () {
    const hurt = new Set(); for (const list of propBuckets.values()) for (const e of list) if (smashed.has(e.key)) hurt.add(e);
    for (const s of allSubs) if (s.group && !s.job && [...hurt].some(e => rectDist(s, e.x, e.z) < 1)) dropSub(s);
    const n = smashed.size;
    for (const e of hurt) if (e.car && e.car.gone && !e.loose) e.car.gone = false;   // a borrowed car is back at its kerb
    smashed.clear(); propHp.clear(); W.broken.clear(); growing.length = 0;
    for (const pc of looseCars) { if (!pc.gone) removeObj(pc.loose); pc.gone = true; smashed.set(pc.prop.key, 'gone'); } looseCars.length = 0;   // cars you left somewhere
    marks.length = fires.length = geysers.length = 0;
    for (const d of debrisList) scene.remove(d.m); debrisList.length = 0;
    for (const f of fallen) scene.remove(f.g); fallen.length = 0;
    return n;
  };
  // chunks that fly, tumble, bounce and shrink away
  const debrisList = [], debrisGeo = shared(new THREE.BoxGeometry(1, 1, 1)), debrisMats = new Map();
  const debrisMat = col => { let m = debrisMats.get(col); if (!m) { m = seeThrough(new THREE.MeshLambertMaterial({ color: col })); debrisMats.set(col, m); } return m; };
  function debris(x, y, z, kind, n, dir) {
    const cols = DEBRIS_COL[kind] || [0x888888];
    n = LOW ? Math.ceil(n / 2) : n;
    for (let i = 0; i < n && debrisList.length < 90; i++) {
      const m = new THREE.Mesh(debrisGeo, debrisMat(cols[i % cols.length])), sz = 0.1 + Math.random() * (kind === 'car' || kind === 'van' ? 0.4 : 0.25);
      m.scale.set(sz, sz * (0.4 + Math.random()), sz * (0.6 + Math.random()));
      m.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      m.castShadow = !LOW;
      scene.add(m);
      const a = Math.random() * 6.283, sp = 2 + Math.random() * 5, dx = dir ? dir.x * 4 : 0, dz = dir ? dir.z * 4 : 0;
      debrisList.push({ m, vx: Math.cos(a) * sp + dx, vz: Math.sin(a) * sp + dz, vy: 3 + Math.random() * 6, rx: (Math.random() - 0.5) * 14, rz: (Math.random() - 0.5) * 14, t: 0, life: 2.2 + Math.random(), s0: m.scale.clone() });
    }
  }
  const geysers = [], fires = [], fallen = [];
  function fallTree(e, dir) { // a stand-in tree that tips over and sinks away
    const T = (TREE_HI || TREE)[e.sp || 0], g = new THREE.Group(), t = new THREE.Mesh(T.trunk, MAT.trunk), c = new THREE.Mesh(T.crown, crownLoose(0x5e8f43));
    lodT = 0;   // the pool lets go of it
    g.add(t, c); g.position.set(e.x, groundAt(e.x, e.z) - 0.1, e.z);
    g.rotation.y = dir ? Math.atan2(dir.x, dir.z) : Math.random() * 6.28;
    scene.add(g);
    fallen.push({ g, t: 0 });
  }
  function updateSmash(dt) {
    if (growing.length) growTick(dt);
    for (let i = debrisList.length - 1; i >= 0; i--) {
      const d = debrisList[i];
      d.t += dt;
      if (d.t >= d.life) { scene.remove(d.m); debrisList.splice(i, 1); continue; }
      d.vy -= GRAV * dt;
      d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt;
      const gy = groundAt(d.m.position.x, d.m.position.z) + 0.05;
      if (d.m.position.y < gy) { d.m.position.y = gy; d.vy = Math.abs(d.vy) * 0.35; d.vx *= 0.6; d.vz *= 0.6; d.rx *= 0.5; d.rz *= 0.5; }
      d.m.rotation.x += d.rx * dt; d.m.rotation.z += d.rz * dt;
      const k = d.t / d.life; if (k > 0.7) d.m.scale.copy(d.s0).multiplyScalar(1 - (k - 0.7) / 0.3);
    }
    for (let i = geysers.length - 1; i >= 0; i--) { // a broken hydrant: a fountain for a few seconds
      const g = geysers[i];
      g.t += dt;
      if (g.t > g.life) { geysers.splice(i, 1); continue; }
      if (Math.random() < dt * 14 && fx.length < 150) W.burst(g.x, groundAt(g.x, g.z) + 0.8, g.z, Math.random() < 0.7 ? '💧' : '💦', 1, { spread: 1.4, up: 11, size: 0.5, life: 1.4, grav: 14 });
    }
    for (let i = fires.length - 1; i >= 0; i--) { // a wreck smokes and burns for a while
      const f = fires[i];
      f.t += dt;
      if (f.t > f.life) { fires.splice(i, 1); continue; }
      if (Math.random() < dt * 5 && fx.length < 150) W.burst(f.x + (Math.random() - 0.5), groundAt(f.x, f.z) + 1.4, f.z + (Math.random() - 0.5), f.t < f.life * 0.6 && Math.random() < 0.5 ? '🔥' : '💨', 1, { spread: 0.6, up: 2.2, size: 0.8, life: 1.6, grav: -0.5 });
    }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i];
      f.t += dt;
      f.g.rotation.x = Math.min(Math.PI / 2, f.t * f.t * 2.4);
      if (f.t > 1.4) f.g.position.y -= dt * 1.5;
      if (f.t > 3) { scene.remove(f.g); fallen.splice(i, 1); }
    }
  }
  // Borrowing a parked car: it disappears from the kerb (you're driving it). Parking it again leaves a loose car that can
  // be borrowed again, smashed, or wrecked. Returns the tint.
  const looseCars = [];
  W.borrowCar = function (pc) {
    if (!pc || pc.gone) return null;
    pc.gone = true;
    if (pc.loose) { removeObj(pc.loose); const i = looseCars.indexOf(pc); if (i >= 0) looseCars.splice(i, 1); }
    else if (pc.prop) { smashed.set(pc.prop.key, 'gone'); setInstance(pc.prop, im => { im.getMatrixAt(pc.prop.i, _sm); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(pc.prop.i, _sm); }); }
    return pc.tint || 0xe8453c;
  };
  W.parkCar = function (x, z, yaw, tint) {
    const mesh = W.vehicle('car', tint, { still: true });
    mesh.position.set(x, groundAt(x, z), z); mesh.rotation.y = yaw;
    scene.add(mesh);
    const fx2 = -Math.sin(yaw), fz2 = -Math.cos(yaw);
    const pc = { x, z, yaw, ux: fx2, uz: fz2, van: false, tint, loose: mesh, sp: 0 };
    pc.prop = { k: 'car', x, z, key: 'loose:' + looseCars.length + ':' + Math.round(x) + ',' + Math.round(z), car: pc, loose: mesh, tint };
    addToBuckets(carBuckets, x - 2.5, z - 2.5, x + 2.5, z + 2.5, pc);
    addToBuckets(propBuckets, x - 1.5, z - 1.5, x + 1.5, z + 1.5, pc.prop);
    looseCars.push(pc);
    return pc;
  };
  // A parked car close to (x, z) that can be borrowed (not wrecked, not gone)
  W.borrowable = function (x, z, r) {
    const list = carBuckets.get(bkey(x, z));
    if (!list) return null;
    let best = null, bd = r;
    for (const c of list) { if (c.gone || (c.prop && smashed.get(c.prop.key) === 'wreck')) continue; const d = Math.hypot(c.x - x, c.z - z) - 1.4; if (d < bd) { bd = d; best = c; } }
    return best;
  };
  // Nearest walk point using the sub-tile and its registered neighbours.
  function nearestWalkLocal(x, z, maxD, s0) {
    let best = null, bd = maxD;
    for (const s of allSubs) {
      if (!s.reg || (s !== s0 && rectDist(s, x, z) > maxD)) continue;
      for (const sg of s.walk) {
        const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, L = dx * dx + dz * dz;
        let t = L > 0 ? ((x - sg.x1) * dx + (z - sg.z1) * dz) / L : 0;
        t = Math.max(0, Math.min(1, t));
        const px = sg.x1 + t * dx, pz = sg.z1 + t * dz, d = Math.hypot(px - x, pz - z) + (sg.car ? 0 : 4);
        if (d < bd) { bd = d; best = { x: px, z: pz, yaw: Math.atan2(x - px, z - pz), seg: sg }; }
      }
    }
    if (best) { // stand at the kerb on the building's side
      const d = Math.hypot(x - best.x, z - best.z), off = Math.min(best.seg.w / 2 + 0.6, d * 0.6);
      if (d > 0.5) { const nx = best.x + (x - best.x) / d * off, nz = best.z + (z - best.z) / d * off; if (!heightAt(nx, nz)) { best.x = nx; best.z = nz; } }
      best.yaw = Math.atan2(-(x - best.x), -(z - best.z));
      delete best.seg;
    }
    return best;
  }

  function plantTrees(s) {
    const out = [], kinds = [], bush = [];
    s.treeK = kinds; s.bushes = bush;
    const slim = s.treeQ = new Map();   // tree number -> size factor, for the narrow pavements (2026-12-24: most streets had no trees at all)
    const okB = (x, z) => !LOW && bush.length < 6000 && !wet(x, z) && !(LV && LV.under(x, z, 0.8)) && heightAt(x, z) === 0 && heightAt(x + 1, z) === 0 && heightAt(x - 1, z) === 0 && heightAt(x, z + 1) === 0 && heightAt(x, z - 1) === 0 && !roadAt(x, z) && !roadAt(x + 0.9, z) && !roadAt(x - 0.9, z) && !roadAt(x, z + 0.9) && !roadAt(x, z - 0.9);
    const wet = (x, z) => s.wat && s.wat.length > 0 && (WA.at(s, x, z) || WA.at(s, x + 1.2, z) || WA.at(s, x - 1.2, z) || WA.at(s, x, z + 1.2) || WA.at(s, x, z - 1.2));   // no trees standing in the pond
    const ok = (x, z) => !(LV && LV.under(x, z, 3)) && !wet(x, z) && heightAt(x, z) === 0 && heightAt(x + 2, z) === 0 && heightAt(x - 2, z) === 0 && heightAt(x, z + 2) === 0 && heightAt(x, z - 2) === 0 &&
      !roadAt(x, z) && !roadAt(x + 1, z) && !roadAt(x - 1, z) && !roadAt(x, z + 1) && !roadAt(x, z - 1);
    // each neighbourhood (1.2 km) keeps to three kinds along its streets and yards (a draw call per kind): maples, one more leafy one, one special
    const nbh = Math.round(s.x0 / 1200) * 7 + Math.round(s.z0 / 1200) * 31, trio = [0, hash(nbh) < 0.5 ? 1 : 3, hash(nbh + 5) < 0.7 ? 4 : 2], kindAt = (x, z) => { const q = hash(Math.round(x * 3.1) * 7919 + Math.round(z * 2.7) * 104729); return LOW ? treeKind(x, z, 'street') : trio[q < 0.45 ? 0 : q < 0.82 ? 1 : 2]; };
    let seed = (s.tile.x * 131 + s.tile.y * 977 + Math.round(s.x0)) | 0;
    const rnd = () => hash(seed++);
    for (const rd of s.roads) {
      if (!(rd.t === 'residential' || rd.t === 'tertiary' || rd.t === 'secondary' || rd.t === 'primary')) continue;
      const p = rd.p, off = rd.w / 2 + 2.2;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3], L = Math.hypot(x2 - x1, z2 - z1);
        if (L < 8) continue;
        const ux = (x2 - x1) / L, uz = (z2 - z1) / L;
        for (let d = 6 + rnd() * 6; d < L - 6; d += 11 + rnd() * 6) for (const side of [-1, 1]) {
          if (rnd() < 0.3) continue;
          const x = x1 + ux * d - uz * off * side, z = z1 + uz * d + ux * off * side;
          if (ok(x, z)) { out.push(x, z); kinds.push(kindAt(x, z)); }
          else if (!LOW) { // a narrow pavement: a young tree at the kerb
            const o2 = rd.w / 2 + 0.95, a = x1 + ux * d - uz * o2 * side, b = z1 + uz * d + ux * o2 * side;
            if (!heightAt(a, b) && !heightAt(a + 1.5, b) && !heightAt(a - 1.5, b) && !heightAt(a, b + 1.5) && !heightAt(a, b - 1.5) && !laneNear(a, b, 0.45) && !(LV && LV.under(a, b, 2.5))) { slim.set(out.length / 2, 0.68); out.push(a, b); { const k = kindAt(a, b); kinds.push(k === 2 ? 0 : k); } }
          }
          if (rd.t === 'residential' && rnd() < 0.4) { // a bush between the trees, a little further from the kerb
            const bd = d + (rnd() < 0.5 ? -1 : 1) * (2.6 + rnd() * 1.4), bo = off + 0.6 + rnd() * 1.2, bx = x1 + ux * bd - uz * bo * side, bz = z1 + uz * bd + ux * bo * side;
            if (okB(bx, bz)) bush.push(bx, bz, rnd() < 0.3 ? 1 : 0, rnd() * 6.28);
          }
        }
      }
    }
    if (!LOW) for (let t = 0, got = 0; t < 260 && got < 45; t++) { // yards and lanes: a tree wherever there is room for one
      const x = s.x0 + rnd() * (s.x1 - s.x0), z = s.z0 + rnd() * (s.z1 - s.z0);
      if (heightAt(x, z) || !ok(x, z) || heightAt(x + 3, z) || heightAt(x - 3, z) || heightAt(x, z + 3) || heightAt(x, z - 3) || laneNear(x, z, 1.2) || Math.hypot(x, z) < 6 || detKindAt(s, x, z) !== 'yard') continue;
      out.push(x, z); kinds.push(kindAt(x, z)); got++;
      if (rnd() < 0.6 && okB(x + 2.2, z + 1.1)) bush.push(x + 2.2, z + 1.1, rnd() < 0.4 ? 1 : 0, rnd() * 6.28);
    }
    for (const a of s.areas) {
      const dens = a.k === 'wood' ? 1 / 90 : a.k === 'park' || a.k === 'cemetery' ? 1 / 350 : 0;
      if (!dens) continue;
      const p = a.p;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
      const n = Math.min(LOW ? 200 : 600, Math.abs(signedArea(p)) * dens);
      for (let t = 0; t < n * 1.6 && out.length < 3000; t++) {
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
        if (inRings([p].concat(a.hs || []), x, z) && ok(x, z)) { out.push(x, z); kinds.push(treeKind(x, z, a.k === 'wood' ? 'wood' : 'park')); }
      }
      if (!LOW) { // undergrowth in woods; round, flowering and the odd topiary duck in parks
        const nb = Math.min(500, Math.abs(signedArea(p)) * (a.k === 'wood' ? 1 / 140 : 1 / 180));
        for (let t = 0; t < nb * 1.6; t++) {
          const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), q = rnd();
          if (inRings([p].concat(a.hs || []), x, z) && okB(x, z)) bush.push(x, z, a.k === 'wood' ? 0 : q < 0.05 ? 2 : q < 0.4 ? 1 : 0, rnd() * 6.28);
        }
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- sub-tile: 3D + minimap
  // The ground under one sub-tile: a grid of GS-metre cells. A cell belongs to the sub-tile holding its corner,
  // so neighbouring meshes share edges exactly. Triangles (i,j)-(i+1,j)-(i+1,j+1) and (i,j)-(i+1,j+1)-(i,j+1), as in groundAt.
  function groundMesh(s) {
    const i0 = Math.ceil(s.x0 / GS), i1 = Math.ceil(s.x1 / GS), j0 = Math.ceil(s.z0 / GS), j1 = Math.ceil(s.z1 / GS);
    const ni = i1 - i0, nj = j1 - j0;
    if (ni <= 0 || nj <= 0) return null;
    const W1 = ni + 1, nv = W1 * (nj + 1), pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3);
    const col = new Float32Array(nv * 3), lay = new Float32Array(nv).fill(TL.ground), guv = new Float32Array(nv * 2);
    let p = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = node(i - 1, j) - node(i + 1, j), dz = node(i, j - 1) - node(i, j + 1), l = Math.hypot(dx, 2 * GS, dz);
      pos[p] = i * GS; pos[p + 1] = node(i, j); pos[p + 2] = j * GS;
      nrm[p] = dx / l; nrm[p + 1] = 2 * GS / l; nrm[p + 2] = dz / l;
      col[p] = TERRAIN_COL.r; col[p + 1] = TERRAIN_COL.g; col[p + 2] = TERRAIN_COL.b;
      guv[p / 3 * 2] = i * GS; guv[p / 3 * 2 + 1] = j * GS;
      p += 3;
    }
    const idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni * nj * 6);
    let q = 0;
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
      const a = j * W1 + i, b = a + 1, c = a + W1 + 1, d = a + W1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = a; idx[q++] = d; idx[q++] = c;
    }
    let P = pos, N = nrm, C = col, U = guv, I = idx, nn = nv;
    const holes = s.tile ? holesOf(s) : null;
    if (holes) {   // the open ramps of tunnels are cut out exactly: the triangles they touch are replaced by what is left of them
      const keep = [], xp = [], xn = [], xc = [], xu = [];
      for (let t = 0; t < idx.length; t += 3) {
        const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], left = cutTri(pos[a], pos[a + 2], pos[b], pos[b + 2], pos[c], pos[c + 2], holes);
        if (!left) { keep.push(idx[t], idx[t + 1], idx[t + 2]); continue; }
        for (const r of left) { const v0 = nn; for (let i = 0; i < r.length; i += 2) { const n3 = normalAt(r[i], r[i + 1]); xp.push(r[i], groundAt(r[i], r[i + 1]), r[i + 1]); xn.push(n3[0], n3[1], n3[2]); xc.push(TERRAIN_COL.r, TERRAIN_COL.g, TERRAIN_COL.b); xu.push(r[i], r[i + 1]); nn++; } for (let i = 2; i < nn - v0; i++) keep.push(v0, v0 + i, v0 + i - 1); }
      }
      const join = (A, B) => { const o = new Float32Array(A.length + B.length); o.set(A); o.set(B, A.length); return o; };
      P = join(pos, xp); N = join(nrm, xn); C = join(col, xc); U = join(guv, xu); I = new (nn > 65535 ? Uint32Array : Uint16Array)(keep);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('glayer', new THREE.BufferAttribute(nn === nv ? lay : new Float32Array(nn).fill(TL.ground), 1));
    g.setAttribute('guv', new THREE.BufferAttribute(U, 2));
    g.setAttribute('gprio', new THREE.BufferAttribute(new Float32Array(nn), 1));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, MAT.terrain);
    m.receiveShadow = true;
    return m;
  }
  // Graffiti (2026-11-24, the user: "put graffiti on 10% of buildings"). One painted atlas (graffitiAtlas: 16 pieces in a
  // 4 x 4 grid, drawn once on a canvas: bubble-letter words with a 3D drop, outlines, shine and drips over a spray cloud,
  // and four characters), one piece on the longest wall of about one building in ten (GRAFFITI_SHARE; the same buildings
  // every visit: picked by a hash of the building's centre), all of a sub-tile's pieces in one mesh. Friendly words only.
  // Never greyed: in a grey colour block (cft-color.js) the graffiti is the only colour on the street, the city's own paint
  // holding out against the Static.
  const GRAFFITI_SHARE = 0.1;
  let GRAF = null;
  function graffitiAtlas() {
    if (GRAF) return GRAF;
    const CW = 512, CH = 256, cv = document.createElement('canvas');
    cv.width = CW * 4; cv.height = CH * 4;
    const g = cv.getContext('2d');
    const PAL = [['#ff5c8a', '#ffc21f'], ['#20c997', '#3fa7ff'], ['#6b4eff', '#ff5ce1'], ['#ff8a3d', '#ffe14d'], ['#3fe0c5', '#b6ff5a'], ['#ff4d4d', '#ff9f1c'], ['#7b8cff', '#4dfff3'], ['#ffd23f', '#ff6fa8']];
    const WORDS = ['BONK', 'WOW!', 'YO!', 'FUN', 'ZAP', 'LOVE', 'HI MOM', 'POP!', 'COOL', 'SMILE', 'RAD', 'YAY'];
    const FONT = "900 {s}px Fredoka, 'Arial Black', Impact, sans-serif";
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    function spray(cx, cy, rx, ry, col, n) { // a soft cloud of paint behind a piece
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()), x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d, r = 14 + rnd() * 34;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.globalAlpha = 0.22; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    function drips(x0, x1, y, col, n) {
      g.strokeStyle = col; g.fillStyle = col; g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = x0 + rnd() * (x1 - x0), len = 12 + rnd() * 34, w = 4 + rnd() * 5;
        g.lineWidth = w; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + len); g.stroke();
        g.beginPath(); g.arc(x, y + len + w * 0.3, w * 0.75, 0, Math.PI * 2); g.fill();
      }
    }
    function star(x, y, r) {
      g.fillStyle = '#ffffff'; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.3 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    }
    function word(cx, cy, text, pal) {
      let size = 150;
      g.font = FONT.replace('{s}', size);
      while (g.measureText(text).width > CW - 90 && size > 60) { size -= 8; g.font = FONT.replace('{s}', size); }
      const w = g.measureText(text).width;
      g.save(); g.translate(cx, cy); g.rotate((rnd() - 0.5) * 0.16); g.transform(1, 0, (rnd() - 0.5) * 0.3, 1, 0, 0);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (let k = 12; k > 0; k -= 2) { g.lineWidth = 22; g.strokeStyle = '#1f1a3d'; g.strokeText(text, k, k); g.fillStyle = '#1f1a3d'; g.fillText(text, k, k); }   // the 3D drop
      g.lineWidth = 24; g.strokeStyle = '#1f1a3d'; g.strokeText(text, 0, 0);
      g.lineWidth = 10; g.strokeStyle = '#ffffff'; g.strokeText(text, 0, 0);
      const gr = g.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
      gr.addColorStop(0, pal[1]); gr.addColorStop(1, pal[0]);
      g.fillStyle = gr; g.fillText(text, 0, 0);
      g.save(); g.beginPath(); g.rect(-w, -size, w * 2, size * 0.42); g.clip(); g.globalAlpha = 0.35; g.fillStyle = '#ffffff'; g.fillText(text, 0, 0); g.restore();   // a shine across the top
      drips(-w * 0.45, w * 0.45, size * 0.38, pal[0], 4 + Math.floor(rnd() * 3));
      for (let i = 0; i < 3; i++) star(-w * 0.55 + rnd() * w * 1.1, -size * 0.55 + rnd() * size * 0.15, 8 + rnd() * 8);
      g.restore();
    }
    function blob(cx, cy, r, fill) { g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = r * (0.9 + rnd() * 0.18); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.lineWidth = 12; g.strokeStyle = '#1f1a3d'; g.stroke(); g.fillStyle = fill; g.fill(); }
    function character(cx, cy, kind, pal) {
      g.save(); g.translate(cx, cy); g.lineJoin = 'round'; g.lineCap = 'round';
      if (kind === 0) { // a big grin
        blob(0, 0, 100, pal[1]);
        g.fillStyle = '#1f1a3d'; g.beginPath(); g.ellipse(-34, -24, 13, 20, 0, 0, Math.PI * 2); g.ellipse(34, -24, 13, 20, 0, 0, Math.PI * 2); g.fill();
        g.lineWidth = 12; g.strokeStyle = '#1f1a3d'; g.beginPath(); g.arc(0, 8, 56, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-28, -32, 5, 0, Math.PI * 2); g.arc(40, -32, 5, 0, Math.PI * 2); g.fill();
        drips(-60, 60, 92, pal[1], 4);
      } else if (kind === 1) { // a heart with a crown
        g.beginPath(); g.moveTo(0, 90); g.bezierCurveTo(-150, -10, -70, -110, 0, -45); g.bezierCurveTo(70, -110, 150, -10, 0, 90); g.closePath();
        g.lineWidth = 14; g.strokeStyle = '#1f1a3d'; g.stroke(); g.fillStyle = pal[0]; g.fill();
        g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(-50, -70); g.lineTo(-50, -112); g.lineTo(-25, -88); g.lineTo(0, -122); g.lineTo(25, -88); g.lineTo(50, -112); g.lineTo(50, -70); g.closePath(); g.lineWidth = 8; g.stroke(); g.fill();
        drips(-40, 40, 70, pal[0], 3);
      } else if (kind === 2) { // a googly figment (the city's friendly monsters)
        blob(0, 10, 92, pal[0]);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-32, -10, 30, 0, Math.PI * 2); g.arc(34, -14, 24, 0, Math.PI * 2); g.fill(); g.lineWidth = 7; g.strokeStyle = '#1f1a3d'; g.stroke();
        g.fillStyle = '#1f1a3d'; g.beginPath(); g.arc(-26, -4, 12, 0, Math.PI * 2); g.arc(40, -10, 10, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(0, 46, 26, 16, 0, 0, Math.PI); g.fill();
        drips(-50, 50, 96, pal[0], 4);
      } else { // a rainbow over clouds
        ['#ff4d4d', '#ff9f1c', '#ffe14d', '#3fe07a', '#3fa7ff', '#8a5cff'].forEach((c, i) => { g.lineWidth = 16; g.strokeStyle = c; g.beginPath(); g.arc(0, 60, 150 - i * 16, Math.PI, 0); g.stroke(); });
        g.fillStyle = '#ffffff'; g.lineWidth = 10; g.strokeStyle = '#1f1a3d';
        for (const [x, y, r] of [[-120, 60, 40], [-80, 50, 48], [120, 60, 40], [80, 50, 48]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.fill(); }
      }
      g.restore();
    }
    let wi = 0;
    for (let i = 0; i < 16; i++) {
      const x0 = (i % 4) * CW, y0 = Math.floor(i / 4) * CH, cx = x0 + CW / 2, cy = y0 + CH / 2, pal = PAL[i % PAL.length];
      g.save(); g.beginPath(); g.rect(x0, y0, CW, CH); g.clip();
      spray(cx, cy, CW * 0.36, CH * 0.3, pal[i % 2], 26);
      if (i % 4 === 3) character(cx, cy - 4, Math.floor(i / 4), pal);
      else word(cx, cy - 10, WORDS[wi++ % WORDS.length], pal);
      g.restore();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, alphaTest: 0.03, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    GRAF = { tex, mat, canvas: cv };
    return GRAF;
  }
  W.graffitiAtlas = () => graffitiAtlas().canvas;
  W.graffitiNear = (x, z, r) => { const out = []; for (const s of allSubs) if (s.group) for (const b of s.buildings) if (b.graffiti && Math.hypot(b.graffiti.x - x, b.graffiti.z - z) < r) out.push(b.graffiti); return out.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); };
  W.graffitiStats = () => { let n = 0, t = 0; for (const s of allSubs) if (s.group) for (const b of s.buildings) { n++; if (b.graffiti != null) t++; } return { buildings: n, tagged: t }; };
  // the wall piece for building b, or null: {x, z, nx, nz, ux, uz, w, h, y, cell}
  function graffitiSpot(b) {
    if (b.m > 0.5 || b.h < 3.2 || b.area < 25) return null;
    const hh = (Math.round(b.cx * 4) * 73856093) ^ (Math.round(b.cz * 4) * 19349663);
    if (hash(hh) >= GRAFFITI_SHARE) return null;
    const p = b.p, n = p.length / 2;
    let best = null, bl = 4.5;
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1], L = Math.hypot(x2 - x1, z2 - z1);
      if (L > bl) { bl = L; best = [x1, z1, x2, z2, L]; }
    }
    if (!best) return null;
    const [x1, z1, x2, z2, L] = best, dx = (x2 - x1) / L, dz = (z2 - z1) / L;
    let nx = dz, nz = -dx;
    const t = 0.5 + (hash(hh + 1) - 0.5) * 0.3, mx = x1 + (x2 - x1) * t, mz = z1 + (z2 - z1) * t;
    if (inRings(b.rings, mx + nx * 0.7, mz + nz * 0.7)) { nx = -nx; nz = -nz; }
    const w = Math.min(L * 0.72, 7.5, 2 * (b.h - 0.9)), h = w / 2;
    if (w < 2.4) return null;
    const ux = nz, uz = -nx;   // to the right of someone facing the wall
    const gy = Math.max(groundAt(mx + nx * 0.5, mz + nz * 0.5), groundAt(mx - ux * w / 2 + nx * 0.5, mz - uz * w / 2 + nz * 0.5), groundAt(mx + ux * w / 2 + nx * 0.5, mz + uz * w / 2 + nz * 0.5));
    const y = gy + 0.3 + hash(hh + 2) * Math.max(0, Math.min(1.2, b.base + b.h - gy - h - 0.8));
    if (y + h > b.base + b.h - 0.3) return null;
    return { x: mx + nx * 0.06, z: mz + nz * 0.06, nx, nz, ux, uz, w, h, y, cell: Math.floor(hash(hh + 3) * 16) % 16 };
  }
  function graffitiMesh(s) {
    const pos = [], nrm = [], uv = [];
    for (const b of s.buildings) {
      const q = graffitiSpot(b);
      if (!q) continue;
      const hw = q.w / 2, u0 = (q.cell % 4) / 4, v1 = 1 - Math.floor(q.cell / 4) / 4, u1 = u0 + 0.25, v0 = v1 - 0.25;
      const BL = [q.x - q.ux * hw, q.y, q.z - q.uz * hw], BR = [q.x + q.ux * hw, q.y, q.z + q.uz * hw], TR = [BR[0], q.y + q.h, BR[2]], TL = [BL[0], q.y + q.h, BL[2]];
      for (const [v, a, c] of [[BL, u0, v0], [BR, u1, v0], [TR, u1, v1], [BL, u0, v0], [TR, u1, v1], [TL, u0, v1]]) { pos.push(v[0], v[1], v[2]); nrm.push(q.nx, 0, q.nz); uv.push(a, c); }
      b.graffiti = q;
    }
    if (!pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, graffitiAtlas().mat);
    m.receiveShadow = !LOW; m.renderOrder = 1; m.userData.graffiti = pos.length / 18;
    return m;
  }
  // Where a building stands: its walls start at the lowest ground under it (so no gap on a slope) and its floors count from the
  // STREET in front of it (2026-12-30, the user: "a lot of buildings are sagging into the ground. the doors must be at street
  // level": it was half way between the lowest and the highest corner, so on a slope the street side sank, up to 2 m). The highest
  // pavement along its street walls counts, but no more than SAG_UP over the lowest; what is lower gets a taller stone base, and
  // shopfronts follow the street bay by bay (bayY). No street near: the highest ground round it, with the same limit.
  // A part that starts higher up counts from the building it stands on, not from its own patch of hill.
  function buildingBase(b) {
    if (b.m >= 2.5) { let f = null; for (const o of buckets.get(bkey(b.cx, b.cz)) || []) if ((!f || o.area > f.area) && inRings(o.rings, b.cx, b.cz)) f = o; if (f) { const q = groundOf(f); b.lo = q.lo; b.base = q.base; return b; } }
    const q = groundOf(b); b.lo = q.lo; b.base = q.base; return b;
  }
  function groundOf(b) {
    let lo = Infinity, hi = -Infinity;
    const p = b.p;
    for (let i = 0; i < p.length; i += 2) { const g = groundAt(p[i], p[i + 1]); if (g < lo) lo = g; if (g > hi) hi = g; }
    const c = groundAt(b.cx, b.cz); if (c < lo) lo = c; if (c > hi) hi = c;
    if (lo === Infinity) lo = hi = 0;
    let sl = Infinity, sh = -Infinity;
    for (const q of frontPts(b)) { const y = curbY(q[0], q[1]); if (y < sl) sl = y; if (y > sh) sh = y; }
    return { lo, base: sh > -Infinity ? Math.min(sh, sl + SAG_UP) : Math.min(hi, lo + SAG_UP) };
  }
  const SAG_UP = 3.5, BAY_DOWN = 2.6, curbY = (x, z) => groundAt(x, z) + (paveAt(x, z) ? KERB_Y : 0);
  // points just outside the walls that look at a street, kept with the building (its parts and rebuilds stand on the same ones)
  function frontPts(b) {
    if (b.fp) return b.fp;
    const p = b.p, n = p.length / 2, out = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], dx = p[2 * j] - x1, dz = p[2 * j + 1] - z1, L = Math.hypot(dx, dz); if (L < 3) continue;
      const nx = -dz / L, nz = dx / L, mx = x1 + dx / 2, mz = z1 + dz / 2;
      if (![3, 6, 9].some(k => roadAt(mx + nx * k, mz + nz * k)) || builtAt(mx + nx * 1.5, mz + nz * 1.5, b)) continue;
      for (const t of L > 12 ? [0.06, 0.28, 0.5, 0.72, 0.94] : [0.1, 0.5, 0.9]) out.push([x1 + dx * t + nx * 0.6, z1 + dz * t + nz * 0.6]);
    }
    return (b.fp = out);
  }
  // the street in front of one bay of a shopfront: its floor there, never above the building's own
  const bayY = (base, x, z) => Math.max(base - BAY_DOWN, Math.min(base, curbY(x, z)));
  // Draws a street plan: road joints and rounded corners, the paving, a stone kerb along every edge that meets a road, and
  // the low back wall with its verge where the paving meets the yards.
  const _gutC = Array.from({ length: 24 }, () => new THREE.Color()), _gutX = new THREE.Vector3(), _gutY = new THREE.Vector3(), _gutZ = new THREE.Vector3();
  function layPavements(flat, s, plan) {
    s.drains = [[], [], []];
    const fan = (p, hf, lift, col, maxE) => { for (let i = 2; i + 3 < p.length; i += 2) flat.dtri(p[0], p[1], p[i], p[i + 1], p[i + 2], p[i + 3], hf, lift, col, maxE); };
    const roadOf = q => q.road.own ? s.roads[q.road.id] : null;
    flat.fr = null;
    for (const q of plan.joints.concat(plan.fillets)) {
      const st = roadStyle(q.road.t), r = roadOf(q);
      flat.layer = st.l; flat.prio = (st === ROAD_STYLE.car ? PRIO.car : PRIO.service) + (r ? r.rk : 0);
      fan(q.poly, groundAt, st.y + 0.028, st.col, GS);
    }
    flat.layer = TL.sidewalk;
    for (const q of plan.tops) {
      const r = roadOf(q), ref = q.ref, g = ref ? ref.s : q.s, sd = ref ? ref.sd : q.sd, ex = -g.uz * sd, ez = g.ux * sd, foot = q.road.foot;
      flat.fr = [g.x, g.z, g.ux, g.uz, ex, ez, g.run, ref ? -ref.road.w / 2 : foot ? q.road.w / 2 : -q.road.w / 2];   // ref: a raised footpath carries on the slabs of the street beside it   // slabs laid along the street, the first row starting at the kerb
      flat.prio = PRIO.pave + r.rk - (foot ? 0.8 : 0);
      fan(q.poly, groundAt, KERB_Y, r.lk ? r.lk.pc : paveCol, 0);
    }
    for (const k of plan.kerbs) {
      const st = roadStyle(k.road.t), r = roadOf(k), rk = r ? r.rk : 0, lift = st.y + 0.03, [ax, az, bx, bz] = [k.ax, k.az, k.bx, k.bz], [nax, naz] = k.na, [nbx, nbz] = k.nb, nx = nax + nbx, nz = naz + nbz;
      if (flat.holes && (nearHole(flat.holes, ax, az) || nearHole(flat.holes, bx, bz))) continue;
      // a strip along the kerb, o1..o2 metres behind its edge (negative = on the road)
      const strip = (o1, o2, up, col) => flat.dquad(ax + nax * o1, az + naz * o1, bx + nbx * o1, bz + nbz * o1, bx + nbx * o2, bz + nbz * o2, ax + nax * o2, az + naz * o2, groundAt, up, col);
      // the gutter (2026-12-15): the asphalt darkens into the kerb (grime, damp and the kerb's own shade), drawn as a
      // strip whose inner edge is the road's colour, so it melts into the road and the kerb looks set into it
      flat.layer = st.l; flat.fr = null; flat.prio = PRIO.gutter + rk * 0.5;
      const gx = ax - nax * 0.5, gz = az - naz * 0.5, hx = bx - nbx * 0.5, hz = bz - nbz * 0.5;
      flat.dtriC(gx, gz, st.col, hx, hz, st.col, bx, bz, gutterCol, groundAt, lift + 0.004);
      flat.dtriC(gx, gz, st.col, bx, bz, gutterCol, ax, az, gutterCol, groundAt, lift + 0.004);
      if (k.line && r && k.road.paved) {
        const hw = k.road.w / 2, g = k.s;
        if (MAJOR.has(r.t) || r.t === 'tertiary') if (hw > 3.2) { flat.prio = PRIO.marking; strip(-0.45, -0.6, lift + 0.02, edgeCol); }   // solid white edge lines: they stop where the kerb turns into a side street
        // a storm drain in the gutter about every 31 m (each side its own rhythm): near you a model with a real shaft (MAT.drain,
        // one draw call per kind; one kind per 260 m, so rarely more than one); these bars are what stays far away and on low quality
        const off = g.run + (k.sd > 0 ? 0 : 15.5), n1 = Math.floor((off + k.t1) / 31), t = n1 * 31 - off;
        if (n1 > Math.floor((off + k.t0) / 31) && t > k.t0 + 0.5 && t < k.t1 - 0.5) {
          const cx = ax + g.ux * (t - k.t0), cz = az + g.uz * (t - k.t0);
          const bar = (a, b, o1, o2, up, col) => flat.dquad(cx + g.ux * a - nax * o1, cz + g.uz * a - naz * o1, cx + g.ux * b - nax * o1, cz + g.uz * b - naz * o1, cx + g.ux * b - nax * o2, cz + g.uz * b - naz * o2, cx + g.ux * a - nax * o2, cz + g.uz * a - naz * o2, groundAt, up, col);
          const kind = LOW ? 0 : Math.floor(hash(Math.round(cx / 260) * 31 + Math.round(cz / 260) * 17 + 5) * 3) % 3;
          // the gutter runs wet and dark towards the grate, along the kerb (the road's own colours, so it melts into them)
          flat.layer = st.l; flat.fr = null; flat.prio = PRIO.gutter + rk * 0.5 + 0.2;
          const X = [-1.5, -0.95, -0.42, 0.42, 0.95, 2.6], Z = [0, 0.26, 0.6, 0.86], wet = (i, j) => { const k = [0, 0.45, 1, 1, 0.45, 0][i] * [1, 0.95, 0.5, 0][j], o = Math.min(1, Z[j] / 0.5); return _gutC[i * 4 + j].copy(gutterCol).lerp(st.col, o).multiplyScalar(1 - 0.5 * k); };
          for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) wet(i, j);
          if (t - 1.5 > k.t0 && t + 2.6 < k.t1) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
            const q = (a, o) => [cx + g.ux * a - nax * o, cz + g.uz * a - naz * o], A = q(X[i], Z[j]), B = q(X[i + 1], Z[j]), C = q(X[i + 1], Z[j + 1]), D = q(X[i], Z[j + 1]), m = i * 4 + j;
            flat.dtriC(A[0], A[1], _gutC[m], B[0], B[1], _gutC[m + 4], C[0], C[1], _gutC[m + 5], groundAt, lift + 0.01); flat.dtriC(A[0], A[1], _gutC[m], C[0], C[1], _gutC[m + 5], D[0], D[1], _gutC[m + 1], groundAt, lift + 0.01);
          }
          flat.layer = -1; flat.prio = PRIO.marking;
          const bw = kind === 2 ? 0.2 : 0.33, bn = kind === 2 ? 1 : 2;   // under the round one it stays inside the ring
          bar(-bw, bw, 0.12, 0.45, lift + 0.014, drainCol);
          for (let i = -bn; i <= bn; i++) bar(i * 0.12 - 0.02, i * 0.12 + 0.02, 0.12, 0.45, lift + 0.016, drainBar);
          if (!LOW) {   // the model lies on the plane of the ground there: y up from the slope, z out to the road, x along the kerb
            // the gutter is one long straight piece from corner to corner of the kerb: where it lies over the hill, it counts
            const len = k.t1 - k.t0, f = (t - k.t0) / len, over = o => { const y1 = groundFace(ax - nax * o, az - naz * o), y2 = groundFace(bx - nbx * o, bz - nbz * o), y = y1 + (y2 - y1) * f, q = groundFace(cx - nax * o, cz - naz * o); return [Math.max(y, q), y > q ? (y2 - y1) / len : (groundFace(cx + g.ux * 0.35, cz + g.uz * 0.35) - groundFace(cx - g.ux * 0.35, cz - g.uz * 0.35)) / 0.7]; };
            const [h0, sl] = over(0), h1 = over(0.5)[0], e = 0.35, kx = sl * 2 * e, kz = (h1 - h0) * 1.2, hy = h0 + kz * 0.5;
            _gutZ.set(-nax * 0.6, kz, -naz * 0.6).normalize(); _gutX.set(g.ux * e * 2, kx, g.uz * e * 2).normalize(); _gutY.crossVectors(_gutZ, _gutX); if (_gutY.y < 0) { _gutY.negate(); _gutX.negate(); }
            _gutX.crossVectors(_gutY.normalize(), _gutZ).normalize();
            const m = new THREE.Matrix4().makeBasis(_gutX, _gutY, _gutZ).setPosition(cx, hy - kz * 0.5 + lift + 0.006, cz); s.drains[kind].push(m);
          }
        }
      }
      // the kerb: a smooth stone strip (plain concrete texture), plain grey everywhere (2026-12-15); the borough shows in
      // its walls, roofs, lines and banners
      flat.layer = TL.path; flat.prio = PRIO.kerb + rk;
      strip(0.045, 0.22, KERB_Y + 0.004, kerbCol);
      // its stone face down to the road (2026-11-24); the top edge is bevelled (2026-12-15: a 4.5 cm chamfer that catches the light)
      flat.layer = -1;
      const gA = groundFace(ax, az), gB = groundFace(bx, bz), px = ax + nax * 0.045, pz = az + naz * 0.045, qx = bx + nbx * 0.045, qz = bz + nbz * 0.045, kt = KERB_Y - 0.04;
      const cA = groundFace(px, pz) + KERB_Y + 0.004, cB = groundFace(qx, qz) + KERB_Y + 0.004, lo = lift - 0.01;
      flat.tri([ax, gA + lo, az], [bx, gB + lo, bz], [bx, gB + kt, bz], kerbSide, -nx, 0, -nz);
      flat.tri([ax, gA + lo, az], [bx, gB + kt, bz], [ax, gA + kt, az], kerbSide, -nx, 0, -nz);
      flat.tri([ax, gA + kt, az], [bx, gB + kt, bz], [qx, cB, qz], kerbBevel, -nx, 1, -nz);
      flat.tri([ax, gA + kt, az], [qx, cB, qz], [px, cA, pz], kerbBevel, -nx, 1, -nz);
    }
    // ---- where the paving and the paths meet the ground (2026-12-27, the user: "paths that seem to be floating on top of
    // other paths, like stone on top of grass"). Behind the pavement the ground now comes up to it: a low bank of whatever
    // lies there (lawn, earth), or a ramp of the path that arrives there; grass and earth grow over every edge in tufts.
    flat.fr = null;
    const gcol = {}, groundOf = k => gcol[k] || (gcol[k] = k === 'yard' ? { l: TL.ground, c: TERRAIN_COL, y: 0.004 } : { l: AREA[k][3], c: new THREE.Color(AREA[k][0]), y: AREA[k][1] + 0.03 });
    const nk = (x, z) => Math.round(x * 50) + '/' + Math.round(z * 50), ends = new Map();   // two banks that share a corner lean the same way there
    for (const e of plan.backs) for (const k of [nk(e.ax, e.az), nk(e.bx, e.bz)]) { const l = ends.get(k); if (l) { l[0] += e.nx; l[1] += e.nz; l[2]++; } else ends.set(k, [e.nx, e.nz, 1]); }
    const dirAt = (x, z, e) => { const l = ends.get(nk(x, z)); if (!l || l[2] < 2) return [e.nx, e.nz]; const L = Math.hypot(l[0], l[1]), c = L ? (l[0] * e.nx + l[1] * e.nz) / L : 0; return c < 0.5 ? [e.nx, e.nz] : [l[0] / L / c, l[1] / L / c]; };
    const blocked = (x, z) => onStreet(x, z) || paveAt(x, z) || heightAt(x, z) > 0;
    for (const e of plan.backs) {
      const r = roadOf(e), { ax, az, bx, bz, nx, nz } = e, hA = groundFace(ax, az), hB = groundFace(bx, bz), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      flat.layer = -1; flat.prio = PRIO.pave - 1 + r.rk;   // the cut edge itself: seen only where something stands right behind it
      flat.tri([ax, hA - 0.03, az], [bx, hB - 0.03, bz], [bx, hB + KERB_Y, bz], kerbSide, nx, 0, nz);
      flat.tri([ax, hA - 0.03, az], [bx, hB + KERB_Y, bz], [ax, hA + KERB_Y, az], kerbSide, nx, 0, nz);
      const w = [e.path ? 0.95 : 0.8, 0.45, 0.22].find(d => ![[ax, az], [mx, mz], [bx, bz]].some(p => blocked(p[0] + nx * d, p[1] + nz * d)));
      if (!w) continue;
      const kind = detKindAt(s, mx + nx * (w + 0.15), mz + nz * (w + 0.15)); if (kind === 'water') continue;
      const st = e.path && roadStyle(e.path.t), g = st ? { l: st.l, c: st.col, y: st.y + 0.03 } : groundOf(kind), dA = dirAt(ax, az, e), dB = dirAt(bx, bz, e);
      const P = (d, y, cover) => [[ax + dA[0] * d, az + dA[1] * d, y, g.c, cover], [bx + dB[0] * d, bz + dB[1] * d, y, g.c, cover]];
      const prof = st ? [[0, KERB_Y - 0.004], [w, g.y + 0.004]] : [[0, KERB_Y - 0.004], [w * 0.4, KERB_Y * 0.58], [w, g.y + 0.003]];
      flat.layer = g.l; flat.prio = 12.9;
      for (let i = 0; i + 1 < prof.length; i++) { const [a, b] = P(prof[i][0], prof[i][1]), [d, c] = P(prof[i + 1][0], prof[i + 1][1]); flat.strip(a, b, c, d); }
      if (!st && kind !== 'plaza') {   // and it creeps over the last hand of the slabs
        flat.prio = PRIO.pave + 0.95; const [a, b] = P(-0.2, KERB_Y + 0.004, 0), [d, c] = P(0.05, KERB_Y + 0.006, 0.95); flat.strip(a, b, c, d);
      }
      // feet stand on the bank too
      const put = (d0, d1, cm) => rasterize([[ax + nx * d0, az + nz * d0, bx + nx * d0, bz + nz * d0, bx + nx * d1, bz + nz * d1, ax + nx * d1, az + nz * d1]], (i, j) => { const x = (i + 0.5) * LCELL, z = (j + 0.5) * LCELL; if (!paveAt(x, z) && !onStreet(x, z) && fineCell(lchunks, x, z) < cm) gridSet(lchunks, Uint8Array, i, j, cm); }, LCELL);
      put(0, w * 0.5, 14); put(w * 0.5, w, 7);
    }
    for (const e of plan.edges) {   // the outline of all paths and alleys
      const mx = (e.ax + e.bx) / 2 + e.nx * 0.3, mz = (e.az + e.bz) / 2 + e.nz * 0.3; if (heightAt(mx, mz)) continue;
      const kind = detKindAt(s, mx, mz); if (kind === 'water' || kind === 'plaza') continue;
      const st = roadStyle(e.road.t), g = groundOf(kind), up = st.y + 0.036, wide = Math.min(0.34, e.road.w * 0.2), alley = st === ROAD_STYLE.service;
      const P = (d, y, cover) => [[e.ax + e.nx * d, e.az + e.nz * d, y, g.c, cover], [e.bx + e.nx * d, e.bz + e.nz * d, y, g.c, cover]];
      flat.layer = g.l; flat.prio = alley ? 9.9 : PRIO.creep;
      const [a, b] = P(-wide, up, 0), [d, c] = P(0.03, up, 0.92), [f, h] = P(0.16, g.y + 0.004, 1); flat.strip(a, b, c, d); flat.strip(d, c, h, f);
    }
    flat.fr = null;
  }
  // ---- bridges and tunnels: what holds them up and closes them in (heights and cross-sections: cft-levels.js)
  const CONC = new THREE.Color(0xb3afa6), CONC_D = new THREE.Color(0x8b8880), CONC_U = new THREE.Color(0x6f6d69), CONC_L = new THREE.Color(0xc9c5bb), STEEL = new THREE.Color(0x3f6f72), railCol = new THREE.Color(0xb9bcc0), sleeperCol = new THREE.Color(0x5b4a3a);
  function railsOn(flat, x, z, ux, uz, L, hf, lift) {
    const l0 = flat.layer, bar = (a, b, o1, o2, up, col) => flat.dquad(x + ux * a - uz * o1, z + uz * a + ux * o1, x + ux * b - uz * o1, z + uz * b + ux * o1, x + ux * b - uz * o2, z + uz * b + ux * o2, x + ux * a - uz * o2, z + uz * a + ux * o2, hf, up, col);
    flat.layer = -1;
    for (let d = 0.6; d < L; d += 1.4) bar(d, Math.min(L, d + 0.32), -1.25, 1.25, lift + 0.02, sleeperCol);
    for (let d = 0; d < L; d += GS) for (const o of [-0.76, 0.68]) bar(d, Math.min(L, d + GS), o, o + 0.09, lift + 0.05, railCol);
    flat.layer = l0;
  }
  // the open ramp down to a tunnel: road like any other, on the ramp's own height
  function tunnelRamp(flat, r, st, lift, prio) {
    const hw = r.w / 2, ln = CAR.has(r.t);
    for (const q of r.lv.parts) {
      if (q.roof) continue;
      const { a, b } = q, ya = a.y + lift, yb = b.y + lift, P = (c, y, o) => [c.x + c.nx * o, y, c.z + c.nz * o];
      const quad = (o1, o2, up, col) => { flat.tri(P(a, ya + up, o1), P(b, yb + up, o1), P(b, yb + up, o2), col, 0, 1, 0); flat.tri(P(a, ya + up, o1), P(b, yb + up, o2), P(a, ya + up, o2), col, 0, 1, 0); };
      flat.layer = st.l; flat.prio = prio; quad(hw, -hw, 0, st.col);
      if (ln) { flat.prio = PRIO.marking; quad(hw - 0.45, hw - 0.6, 0.02, edgeCol); quad(-hw + 0.6, -hw + 0.45, 0.02, edgeCol); if (q.i % 2) quad(0.07, -0.07, 0.02, dashCol); }
    }
    flat.layer = st.l; flat.prio = prio;
  }
  function levelMeshes(s, group) {
    const g = new Geo(false), dark = new Geo(false), { SLAB } = window.CFTLevels, col = new THREE.Color();
    const quad = (G, a, b, c, d, cl, nx, ny, nz) => { G.tri(a, b, c, cl, nx, ny, nz); G.tri(a, c, d, cl, nx, ny, nz); };
    const E = (c, o, y) => [c.x + c.nx * o, y, c.z + c.nz * o];
    const box = (cx, cz, ux, uz, hl, hw, y0, y1, cl) => { const p = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [cx + ux * hl * i - uz * hw * j, cz + uz * hl * i + ux * hw * j]); for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; quad(g, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], cl, (a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz); } };
    for (const rd of s.roads) {
      const r = rd.lv; if (!r || r.flat || !r.st) continue;
      const hw = r.w / 2, foot = !CAR.has(r.t) && r.t !== 'rail', n = r.parts.length;
      if (!r.tu) {
        const h = hw + 0.12, out = hw + 0.34;
        r.parts.forEach((q, i) => {
          const { a, b, side } = q, up = Math.max(a.y - Math.min(a.gl, a.gr), b.y - Math.min(b.gl, b.gr)), full = up < SLAB + 2;
          if (up > SLAB + 0.1) quad(g, E(a, h, a.y - SLAB), E(b, h, b.y - SLAB), E(b, -h, b.y - SLAB), E(a, -h, a.y - SLAB), CONC_U, 0, -1, 0);
          for (const k of [0, 1]) {
            if (!side[k]) continue;
            const d = k ? -1 : 1, nx = a.nx * d, nz = a.nz * d, ga = (k ? a.gr : a.gl) - 0.4, gb = (k ? b.gr : b.gl) - 0.4, la = full ? Math.min(ga, a.y) : a.y - SLAB, lb = full ? Math.min(gb, b.y) : b.y - SLAB;
            quad(g, E(a, out * d, la), E(b, out * d, lb), E(b, out * d, b.y + 0.12), E(a, out * d, a.y + 0.12), full ? CONC_D : CONC, nx, 0, nz);
            quad(g, E(a, hw * d, a.y + 0.12), E(b, hw * d, b.y + 0.12), E(b, out * d, b.y + 0.12), E(a, out * d, a.y + 0.12), CONC_L, 0, 1, 0);
            if (!full) quad(g, E(a, hw * d, a.y - SLAB), E(b, hw * d, b.y - SLAB), E(b, out * d, b.y - SLAB), E(a, out * d, a.y - SLAB), CONC_U, 0, -1, 0);
            if (side[k] !== 1) continue;
            if (foot || r.t === 'rail') {   // a railing: a post every section, two rails
              const o = (hw + 0.2) * d; box(a.x + a.nx * o, a.z + a.nz * o, -a.nz, a.nx, 0.05, 0.05, a.y, a.y + 1.05, STEEL);
              for (const [y0, y1] of [[0.95, 1.05], [0.5, 0.56]]) for (const e of [0.05, -0.05]) quad(g, E(a, o + e, a.y + y0), E(b, o + e, b.y + y0), E(b, o + e, b.y + y1), E(a, o + e, a.y + y1), STEEL, a.nx * e, 0, a.nz * e);
              quad(g, E(a, o - 0.05, a.y + 1.05), E(b, o - 0.05, b.y + 1.05), E(b, o + 0.05, b.y + 1.05), E(a, o + 0.05, a.y + 1.05), STEEL, 0, 1, 0);
            } else {   // a concrete barrier
              const o1 = (hw + 0.02) * d, o2 = out * d, t = 0.88;
              quad(g, E(a, o1, a.y + 0.1), E(b, o1, b.y + 0.1), E(b, o1 + 0.1 * d, b.y + t), E(a, o1 + 0.1 * d, a.y + t), CONC_L, -nx, 0.1, -nz);
              quad(g, E(a, o2, a.y + 0.1), E(b, o2, b.y + 0.1), E(b, o2, b.y + t), E(a, o2, a.y + t), CONC, nx, 0, nz);
              quad(g, E(a, o1 + 0.1 * d, a.y + t), E(b, o1 + 0.1 * d, b.y + t), E(b, o2, b.y + t), E(a, o2, a.y + t), CONC_L, 0, 1, 0);
            }
          }
          const nx = r.parts[i + 1]; q.full = full;
          const cross = (c, dir) => { const gm = Math.min(c.g, c.gl, c.gr) - 0.4; quad(g, E(c, out, gm), E(c, -out, gm), E(c, -out, c.y - SLAB + 0.05), E(c, out, c.y - SLAB + 0.05), CONC_D, (b.x - a.x) * dir, 0, (b.z - a.z) * dir); };
          if (nx) { const u2 = Math.max(nx.b.y - Math.min(nx.b.gl, nx.b.gr), nx.a.y - Math.min(nx.a.gl, nx.a.gr)) < SLAB + 2; if (u2 !== full) cross(b, full ? 1 : -1); }
          if (!full && i === 0 && r.at[0][1].fix) cross(a, 1);
          if (!full && i === n - 1 && r.at[r.at.length - 1][1].fix) cross(b, -1);
        });
        for (const p of r.piers) { for (const c of p.cols) box(c[0], c[1], p.ux, p.uz, p.R, p.R, c[2] - 0.6, p.y - 0.5, CONC); box(p.x, p.z, p.ux, p.uz, p.R + 0.15, p.w * (p.cols.length > 1 ? 0.44 : 0.3), p.y - 0.75, p.y + 0.02, CONC_D); const hl = p.R + 0.15, hh = p.w * (p.cols.length > 1 ? 0.44 : 0.3), Q = (i, j) => [p.x + p.ux * hl * i - p.uz * hh * j, p.y - 0.75, p.z + p.uz * hl * i + p.ux * hh * j]; quad(g, Q(1, 1), Q(1, -1), Q(-1, -1), Q(-1, 1), CONC_U, 0, -1, 0); }
        continue;
      }
      // a tunnel. Inside: road, tiled walls, ceiling and a row of lamps, with the lamps' light painted in
      const lampAt = d => { const m = ((d % 9) + 9) % 9 - 4.5; return Math.exp(-m * m / 6); }, lift = liftOf(r);
      const doorS = []; r.parts.forEach((q, i) => { const nx = r.parts[i + 1]; if (nx && nx.roof !== q.roof) doorS.push(q.b.s); });
      const lit = c => { let m = 0; for (const d of doorS) m = Math.max(m, Math.exp(-Math.abs(c.s - d) / 7)); return 0.36 + 0.4 * lampAt(c.s) + 0.4 * m; };
      const vq = (G, a, b, c, d, ca, cb, hex, nx, ny, nz) => { const q = (A, B, C) => { const cols = new Map([[a, ca], [d, ca], [b, cb], [c, cb]]), ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; const fl = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0; for (const p of fl ? [A, C, B] : [A, B, C]) G.vert(p[0], p[1], p[2], nx, ny, nz, col.setHex(hex).multiplyScalar(cols.get(p)), 0, 0); }; q(a, b, c); q(a, c, d); };
      r.parts.forEach((q, i) => {
        const { a, b, side } = q;
        if (q.roof) {
          const la = lit(a), lb = lit(b), ya = a.y + lift, yb = b.y + lift, h = hw + 0.02;
          vq(dark, E(a, h, ya), E(b, h, yb), E(b, -h, yb), E(a, -h, ya), la * 0.95, lb * 0.95, 0x5b5d64, 0, 1, 0);
          vq(dark, E(a, h, a.top), E(b, h, b.top), E(b, -h, b.top), E(a, -h, a.top), la * 0.6, lb * 0.6, 0x8f8b84, 0, -1, 0);
          for (const o of [hw - 0.5, -hw + 0.5]) vq(dark, E(a, o + 0.07, ya + 0.015), E(b, o + 0.07, yb + 0.015), E(b, o - 0.07, yb + 0.015), E(a, o - 0.07, ya + 0.015), la, lb, 0xe8e6de, 0, 1, 0);
          if (i % 2) vq(dark, E(a, 0.07, ya + 0.015), E(b, 0.07, yb + 0.015), E(b, -0.07, yb + 0.015), E(a, -0.07, ya + 0.015), la, lb, 0xf0d27a, 0, 1, 0);
          for (const k of [0, 1]) {
            if (!side[k]) continue; const d = k ? -1 : 1, x = h * d, bands = [[0, 0.35, 0x4a4a4e], [0.35, 2.1, 0xd9d2c0], [2.1, 2.35, 0x2f7f86], [2.35, 9, 0xb5ae9f]];
            for (const [y0, y1, hex] of bands) { const p = (c, y) => E(c, x, Math.min(c.top, c.y + y)); vq(dark, p(a, y0), p(b, y0), p(b, y1), p(a, y1), la * (hex === 0xd9d2c0 ? 1.05 : 0.9), lb * (hex === 0xd9d2c0 ? 1.05 : 0.9), hex, -a.nx * d, 0, -a.nz * d); }
          }
          if (Math.floor((a.s + 4.5) / 9) !== Math.floor((b.s + 4.5) / 9)) vq(dark, E(a, 0.3, a.top - 0.06), E(b, 0.3, b.top - 0.06), E(b, -0.3, b.top - 0.06), E(a, -0.3, a.top - 0.06), 1.5, 1.5, 0xfff1cf, 0, -1, 0);
        } else for (const k of [0, 1]) {   // the walls of the open ramp, with a kerb on top
          if (!side[k]) continue; const d = k ? -1 : 1, o1 = hw * d, o2 = (hw + 0.35) * d, ta = Math.max(k ? a.gr : a.gl, a.y) + 0.45, tb = Math.max(k ? b.gr : b.gl, b.y) + 0.45, nx = a.nx * d, nz = a.nz * d;
          quad(g, E(a, o1, a.y - 0.2), E(b, o1, b.y - 0.2), E(b, o1, tb), E(a, o1, ta), CONC, -nx, 0, -nz);
          quad(g, E(a, o1, ta), E(b, o1, tb), E(b, o2, tb), E(a, o2, ta), CONC_L, 0, 1, 0);
          quad(g, E(a, o2, ta - 1.1), E(b, o2, tb - 1.1), E(b, o2, tb), E(a, o2, ta), CONC, nx, 0, nz);
        }
        const nxt = r.parts[i + 1];
        if (nxt && nxt.roof !== q.roof) {   // the portal: a wall over the mouth, a stone band round it
          const c = b, dir = q.roof ? 1 : -1, ux = (b.x - a.x) * dir, uz = (b.z - a.z) * dir, l = Math.hypot(ux, uz) || 1, w = hw + 0.75, top = Math.max(c.g, c.gl, c.gr) + 0.8, P = (o, y, e) => [c.x + c.nx * o + ux / l * e, y, c.z + c.nz * o + uz / l * e];
          const lo = c.top; quad(g, P(w, lo, 0.3), P(-w, lo, 0.3), P(-w, top, 0.3), P(w, top, 0.3), CONC, ux, 0, uz); quad(g, P(w, lo, -0.2), P(-w, lo, -0.2), P(-w, top, -0.2), P(w, top, -0.2), CONC, -ux, 0, -uz);
          quad(g, P(w, top, 0.36), P(-w, top, 0.36), P(-w, top, -0.2), P(w, top, -0.2), CONC_L, 0, 1, 0); quad(g, P(w, lo, 0.3), P(-w, lo, 0.3), P(-w, lo, -0.2), P(w, lo, -0.2), CONC_U, 0, -1, 0);
          quad(g, P(w, lo, 0.36), P(-w, lo, 0.36), P(-w, lo + 0.35, 0.36), P(w, lo + 0.35, 0.36), CONC_L, ux, 0, uz);
          for (const d of [1, -1]) quad(g, P(d * hw, c.y - 0.2, 0.36), P(d * w, c.y - 0.2, 0.36), P(d * w, lo + 0.35, 0.36), P(d * hw, lo + 0.35, 0.36), CONC_L, ux, 0, uz);
        }
      });
    }
    for (const [G, mat] of [[g, MAT.plain], [dark, MAT.tunnel]]) { if (G.empty) continue; const m = new THREE.Mesh(G.build(), mat); m.castShadow = !LOW; m.receiveShadow = !LOW && G === g; group.add(m); }
  }
  // Building a sub-tile takes 50-900 ms (2026-12-18 stall finder: one build in one frame was the hitch you feel while
  // running). So it is a generator: it stops (yield) after the streets, every few buildings and between layers, and the
  // tile pump runs it a slice a frame (stepBuild) until done. Nothing goes on screen until the end, when the finished
  // group replaces the old one. buildSub(s) runs it in one go (loading screen, tests, a hole right next to you).
  function buildSub(s) { run(buildSubSteps(s)); }
  function* buildSubSteps(s) {
    s.looks = subLooks(s);
    const group = new THREE.Group();
    const gm = groundMesh(s);
    if (gm) group.add(gm);
    const flat = new Geo(false, true), col = new THREE.Color(); flat.holes = holesOf(s);
    for (const a of s.areas.concat(s.water)) {
      const st = AREA[a.k] || AREA.grass;
      col.setHex(st[0]);
      flat.layer = st[3]; flat.prio = PRIO[a.k] || PRIO.grass;
      if (a.wat) {
        const q = a.wat, L = WA.level(q.body), c2 = new THREE.Color(), lv = L === L && !q.body.falls;
        flat.waterPoly(a.p, a.hs, lv ? () => L : groundAt, st[1] + 0.03, (x, z) => WA.shore(q, x, z), q.body.size, LOW ? d => { const t = 1 - Math.exp(-d * 0.3); return c2.setRGB(0.42 - 0.3 * t, 0.42 - 0.17 * t, 0.32 - 0.04 * t + 0.08 * q.body.size * t); } : null, col);
        if (!LOW) { // the lawn hangs over the edge of the mud in tufts
          flat.prio = PRIO.water + 0.5;
          WA.shoreLine(q, (x1, z1, x2, z2, nx, nz, Ln) => {
            const kd = detKindAt(s, (x1 + x2) / 2 - nx * 0.5, (z1 + z2) / 2 - nz * 0.5), g = AREA[kd]; if (kd && kd !== 'yard' && (!g || g[3] !== TL.grass && g[3] !== TL.forest)) return;
            if (g) { flat.layer = g[3]; c2.setHex(g[0]); } else { flat.layer = TL.ground; c2.copy(TERRAIN_COL); }
            const m = Math.ceil(Ln / GS), y = st[1] + 0.03, o = 0.3;   // it starts a little way back on the lawn, or a line of mud shows between the two
            for (let i = 0; i < m; i++) { const u = i / m, v = (i + 1) / m, ax = x1 + (x2 - x1) * u, az = z1 + (z2 - z1) * u, bx = x1 + (x2 - x1) * v, bz = z1 + (z2 - z1) * v; flat.strip([ax - nx * o, az - nz * o, y, c2, 1], [bx - nx * o, bz - nz * o, y, c2, 1], [bx, bz, y, c2, 1], [ax, az, y, c2, 1]); flat.strip([ax, az, y, c2, 1], [bx, bz, y, c2, 1], [bx + nx * 0.55, bz + nz * 0.55, y, c2, 0], [ax + nx * 0.55, az + nz * 0.55, y, c2, 0]); }
          });
        }
        if (due()) yield;
        continue;
      }
      flat.dpolygon(a.p, a.hs, groundAt, st[1] + 0.03, col, 2 * GS);
      if (LOW || a.k === 'water' || a.k === 'plaza') continue;
      flat.prio += 0.4;   // its edge: tufts reaching half a metre out over the bare ground (not where the map tile cuts the area)
      for (const p of [a.p].concat(a.hs || [])) {
        const out = (signedArea(p) > 0 ? 1 : -1) * (p === a.p ? 1 : -1), bd = (u, v, lo, hi) => (Math.abs(u - lo) < 0.3 && Math.abs(v - lo) < 0.3) || (Math.abs(u - hi) < 0.3 && Math.abs(v - hi) < 0.3);
        for (let i = 0, n = p.length; i < n; i += 2) {
          const x1 = p[i], z1 = p[i + 1], x2 = p[(i + 2) % n], z2 = p[(i + 3) % n], L = Math.hypot(x2 - x1, z2 - z1);
          if (L < 0.3 || bd(x1, x2, s.x0, s.x1) || bd(z1, z2, s.z0, s.z1)) continue;
          const nx = (z2 - z1) / L * out, nz = -(x2 - x1) / L * out, m = Math.max(1, Math.ceil(L / GS)), y = st[1] + 0.03;
          for (let q = 0; q < m; q++) {
            const u = q / m, v = (q + 1) / m, ax = x1 + (x2 - x1) * u, az = z1 + (z2 - z1) * u, bx = x1 + (x2 - x1) * v, bz = z1 + (z2 - z1) * v, kx = (ax + bx) / 2 + nx * 0.4, kz = (az + bz) / 2 + nz * 0.4;
            if (detKindAt(s, kx, kz) !== 'yard') continue;
            flat.strip([ax, az, y, col, 1], [bx, bz, y, col, 1], [bx + nx * 0.6, bz + nz * 0.6, 0.03, col, 0], [ax + nx * 0.6, az + nz * 0.6, 0.03, col, 0]);
          }
        }
      }
    }
    let ri = 0;
    const plan = LOW ? null : s.plan && s.openTiles === openTiles(s) ? s.plan : yield* streetPlanSteps(s); s.plan = null;   // pavements, kerbs, corners (cft-streets.js)
    for (const r of s.roads) {
      if (due()) yield;
      const id = ri;
      const st = roadStyle(r.t), hw = r.w / 2, p = r.p, n = p.length / 2;
      // draw priority: by kind, and a little per road so two crossing streets (or their pavements) never tie
      const rk = (ri++ % 4) * 0.2, rp = (st === ROAD_STYLE.car ? PRIO.car : st === ROAD_STYLE.service || st === ROAD_STYLE.dirt ? PRIO.service : PRIO[r.t] || PRIO.footway) + rk;
      flat.prio = rp; r.rk = rk;
      const lift = st.y + 0.03 + (r.br ? 0.006 : 0), hf = r.deck || groundAt;
      const marking = MAJOR.has(r.t) || r.t === 'tertiary';
      const lk = r.lk = n > 1 ? lookAt((p[0] + p[2 * n - 2]) / 2, (p[1] + p[2 * n - 1]) / 2) : null;  // the borough's look
      const bline = !marking && lk && r.t === 'residential' && hw >= 4;  // side streets get the borough's centre line too
      flat.layer = st.l; flat.fr = null;
      if (r.tu && r.lv && !r.lv.flat) { tunnelRamp(flat, r, st, lift, rp); continue; }   // the covered part: levelMeshes
      let run = 0;  // metres along the street so far: pavement slabs carry on from one segment to the next
      for (let i = 0; i < n - 1; i++) {
        const x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * i + 2], z2 = p[2 * i + 3];
        const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
        if (L < 0.01) continue;
        const run0 = run; run += L;
        const nx = -dz / L * hw, nz = dx / L * hw, k = Math.max(1, Math.ceil(L / GS));
        for (let q = 0; q < k; q++) { // short pieces so the road follows the slope
          if (plan && plan.raised.size && plan.raised.has(id + ':' + i + ':' + q)) continue;   // a footpath beside a street: drawn with the pavement
          const ax = x1 + dx * q / k, az = z1 + dz * q / k, bx = x1 + dx * (q + 1) / k, bz = z1 + dz * (q + 1) / k;
          if (st.l === TL.sidewalk) flat.fr = [x1, z1, dx / L, dz / L, -dz / L, dx / L, run0, hw];   // slabs follow the path, one slab across
          flat.dquad(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz, hf, lift, st.col, hw > GS * 0.6 ? GS : GS * 1.6);   // wide roads: split across too
        }
        flat.prio = PRIO.marking;
        if (r.t === 'rail') railsOn(flat, x1, z1, dx / L, dz / L, L, hf, lift);
        if (marking || bline) dashes(flat, x1, z1, dx / L, dz / L, L, hf, lift + 0.02, lk, hw);
        flat.prio = rp;
      }
      if (plan && !r.br && CAR.has(r.t)) continue;   // streets: round joints and ends come from the plan, fitted to what they join
      for (let i = 0; i < n; i++) {
        if (i > 0 && i < n - 1) {
          const ax = p[2 * i] - p[2 * i - 2], az = p[2 * i + 1] - p[2 * i - 1], bx = p[2 * i + 2] - p[2 * i], bz = p[2 * i + 3] - p[2 * i + 1];
          if ((ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) + 1e-9) > 0.985) continue;
        }
        if (st.l === TL.sidewalk) { const k = Math.max(1, i), ux = p[2 * k] - p[2 * k - 2], uz = p[2 * k + 1] - p[2 * k - 1], l = Math.hypot(ux, uz) || 1; flat.fr = [p[2 * i], p[2 * i + 1], ux / l, uz / l, -uz / l, ux / l, 0.75, hw]; }
        disk(flat, p[2 * i], p[2 * i + 1], hw, hf, lift - 0.002, st.col);
      }
    }
    yield;
    if (plan) layPavements(flat, s, plan);
    if (!LOW) { yield; yield* wallFeet(flat, s); }
    if (!flat.empty) { const m = new THREE.Mesh(flat.build(), MAT.drape); m.receiveShadow = true; group.add(m); }
    yield;
    if (s.lifted) { levelMeshes(s, group); yield; }
    streetNames(s, group);
    houseNumbers(s, group);
    yield;
    const walls = new Geo(true), roofs = new Geo(false), chunks = new Map(); if (GFX) roofs.ru = [];   // chunks: balconies, fire escapes, shopfront mouldings, per 64 m cell, drawn near you only (PERF.extraR)
    const wc = new THREE.Color(), rc = new THREE.Color(), gray = new THREE.Color(0x8c8b88), hsl = {}, gfc = new THREE.Color(), shopfront = new THREE.Color(0x3b3344), ccol = new THREE.Color(), white = new THREE.Color(0xffffff);
    const kit = [];
    const bRange = [];   // each building's vertices in the merged walls / roofs (the house gun hides one: W.smashBuilding)
    for (let idx = 0; idx < s.buildings.length; idx++) {
      const b = s.buildings[idx];
      if (due()) yield;
      const w0 = walls.mark(), r0 = roofs.mark();
      buildingBase(b);
      const y0 = b.m > 0.5 ? b.base + b.m : b.lo - 0.4, top = b.base + b.h;
      wc.set(cssColor(b.c) || '#b0a490');
      wc.getHSL(hsl);
      if (hsl.l < 0.3 || hsl.l > 0.85) wc.setHSL(hsl.h, hsl.s, Math.min(0.85, Math.max(0.3, hsl.l)));
      wc.getHSL(hsl);
      wc.setHSL(hsl.h, Math.min(0.9, hsl.s * 1.25 + 0.04), hsl.l); // a little more colour than the map's: sticker-book streets
      const lk = lookAt(b.cx, b.cz);
      if (lk) wc.lerp(lk.wc, BORO_MIX * (0.75 + hash(idx + 11) * 0.5));  // the borough's colour runs through its streets
      wc.multiplyScalar(0.82 + hash(idx + Math.round(b.x0)) * 0.18);
      // the street floor is a darker band (shopfronts), when the building is tall enough to have one
      const gf = b.m <= 0.5 && b.h > 6.2 ? gfc.copy(wc).lerp(shopfront, 0.38) : null;
      const fst = facadeStyle(b, idx, wc);
      // street floor: shop windows where a shop is (or about one building in four on a shopping street), else plain windows
      walls.wv = [fst, Math.floor(hash(idx * 31 + Math.round(b.cx * 3 + b.cz * 7)) * 997), gf && (b.shop || hash(idx * 7 + 3) < 0.25) ? (b.shops ? b.shops[0][2] : shopWin(null, idx * 7 + Math.round(b.cx * 3 + b.cz * 5))) : 0];
      b.fac = { wa: walls.wv, wc: wc.getHex(), rc: 0 };   // what its walls look like (cft-wreck.js)
      const homely = !LOW && b.m <= 0.5 && fst !== 6 && b.area > 40 && b.h > 2.6, doors = homely && KITON && !walls.wv[2] ? homeDoors(b, idx, s) : null;
      const plH = walls.wv[2] > 0 ? 0.34 : homely ? 0.66 : 0.45 + hash(idx * 5 + 17) * 0.25, cased = !LOW && b.area > 40 && b.m <= 0.5 && fst !== 6;   // a stone course covers the wall's foot (baseCourse): the wall itself starts behind it, see footLine
      for (const ring of b.rings) addWalls(walls, ring, cased && ring === b.p ? b.base + plH - 0.08 : y0, top, wc, b.base, gf, b.shops && b.shops.length > 1 ? b.shops : null, ring === b.p ? doors : null);
      const kitHere = KITON && b.m <= 0.5, ornate = kitHere && (fst <= 1 || fst === 5) && !b.g && b.h >= 5 && b.h < 30 && hash(idx * 19 + 5) < 0.55;
      let xg = null, x0 = 0;
      if (kitHere) facadeKit(kit, b, idx, fst, top, walls.wv[2], wc, ornate, doors);   // modelled pieces (KIT): no merged chunks
      if (doors) for (const d of doors) stoop(kit, b, d, idx, fst);
      if (!kitHere && GFX && b.m <= 0.5) {
        const ck = Math.floor((b.cx - s.x0) / 64) + ',' + Math.floor((b.cz - s.z0) / 64);
        xg = chunks.get(ck); if (!xg) chunks.set(ck, xg = new Geo(false));
        x0 = xg.mark(); facadeExtras(xg, b, idx, fst, top, walls.wv[2]);
      }
      const rcs = cssColor(b.r);
      if (rcs) { rc.set(rcs); if (lk) rc.lerp(lk.rc[(idx & 1)], 0.6); } else { rc.copy(wc).lerp(gray, 0.55).multiplyScalar(0.85); if (lk) rc.lerp(lk.rc[(idx & 1)], 0.45); }
      roofs.rf = null; let rf = null;
      if (GFX && b.m <= 0.5 && !b.g && b.area > 30) {   // tar, gravel, white membrane, the odd green roof... (cft-gfx flatRoof), square to the longest wall, some with a sign painted on
        const k = FLAT_MIX[Math.floor(hash(idx * 29 + Math.round(b.cx)) * FLAT_MIX.length)], q = hash(idx * 37 + 11); rc.lerp(FLAT_ROOFS[k], 0.88);
        let L = 0, a = 0; for (let i = 0, p = b.p, n = p.length; i < n; i += 2) { const dx = p[(i + 2) % n] - p[i], dz = p[(i + 3) % n] - p[i + 1], d = Math.hypot(dx, dz); if (d > L) { L = d; a = Math.atan2(dz, dx); } }
        rf = [b.cx, b.cz, Math.cos(a), Math.sin(a), k + 1 + (b.area > 90 && k !== 3 && q < 0.22 ? (1 + Math.floor(q / 0.22 * 5)) / 10 : 0), a];
      }
      if (!LOW && b.area > 40) { // ledges: a cornice under the roof line, a band above the shopfronts
        const lc = ccol.copy(wc).lerp(white, 0.42), hv = hash(idx * 5 + 17);
        // 2026-12-15 (the user: "roof trim or ledges... enough variation across adjacent structures"): each building its own
        // cornice depth and height, so a row of neighbours doesn't share one roof line
        if (ornate) cornice(roofs, b.p, top + 0.05, lc, 0.3, 0.16); else if (!b.g && b.h >= 5) cornice(roofs, b.p, top + 0.12, lc, (b.h > 20 ? 0.42 : 0.24) + hv * 0.22, (b.h > 20 ? 0.7 : 0.38) + hv * 0.3);
        if (gf) cornice(roofs, b.p, b.base + FLOOR_H + 0.12, lc, 0.2, 0.24);
        // the plinth: a darker stone base course where the wall meets the street (it runs a little below the ground, so the
        // building sits in the pavement instead of standing on it), and string courses between the floors on some
        // brick, stucco and stone buildings: real ledges that catch the light and throw a line of shadow
        // 2026-12-27 (the user: "the bottom of the houses is too plain"): it is real masonry now, waist-high on homes, with cellar
        // windows, a moulded cap, dirt and moss (cft-gfx footing), and homes have front doors up a few steps (homeDoors)
        const pc = plinthC.copy(wc).lerp(stoneGrey, 0.45).multiplyScalar(0.92);
        if (b.m <= 0.5 && fst !== 6) { baseCourse(walls, roofs, b, plH, fst, pc, doors, walls.wv[2] > 0); wallFoot(roofs, b, plH, pc, doors, walls.wv[2] > 0, kitHere ? kit : null, idx); }
        const floors = Math.floor((b.h + 0.4) / FLOOR_H), sc = hash(idx * 3 + 29);
        if (b.m <= 0.5 && (fst <= 2 || fst === 5) && floors >= 2 && floors <= 7 && sc < 0.62) {
          for (let f = gf ? 2 : 1; f < floors; f++) if (sc < 0.25 || f === (gf ? 2 : 1)) cornice(roofs, b.p, b.base + f * FLOOR_H + 0.06, lc, 0.06, 0.13);
        }
      }
      b.fac.rc = rc.getHex();
      if (b.g) { gable(walls, roofs, b, top, rc, wc, idx, kitHere ? kit : null); if (kitHere) gableKit(kit, b, top, idx, wc); }
      else {
        roofs.rf = rf; roofs.polygon(b.p, b.hs, top, rc); roofs.rf = null;
        if (kitHere) roofKit(kit, b, top, idx, wc); else roofClutter(roofs, b, top, idx);
      }
      if (b.m > 0.5) roofs.polygon(b.p, b.hs, y0, rc, true);
      bRange[idx] = [[walls, w0, walls.p.length / 3], [roofs, r0, roofs.p.length / 3]]; if (xg && xg.p.length / 3 > x0) bRange[idx].push([xg, x0, xg.p.length / 3]);
    }
    yield;
    const bm = { mesh: new Map(), range: bRange }, extras = [];
    for (const [geo, mat] of [[walls, MAT.walls], [roofs, MAT.plain], ...[...chunks.values()].map(g => [g, MAT.plain])]) {
      if (geo.empty) continue;
      if (due()) yield;
      const m = new THREE.Mesh(geo.build(), mat);
      m.castShadow = m.receiveShadow = !LOW;
      group.add(m); bm.mesh.set(geo, m);
      if (geo !== walls && geo !== roofs) { m.visible = false; extras.push(m); }
    }
    for (const L of bRange) if (L) for (const q of L) q[0] = bm.mesh.get(q[0]);   // from here on: [mesh, first vertex, last]
    group.userData.bm = bm;
    for (let i = 0; i < s.buildings.length; i++) if (s.buildings[i].gone) hideVerts(bm, i, true, false);
    yield;
    const gm2 = graffitiMesh(s);   // graffiti on about one building in ten
    if (gm2) group.add(gm2);
    // Trees, street furniture and parked cars are instanced per sub-tile. three r149 never culls an InstancedMesh, so
    // each one sits at the sub-tile's centre with a bounding sphere the size of the sub-tile (cullGeo): out of view, not drawn.
    const ccx = (s.x0 + s.x1) / 2, ccz = (s.z0 + s.z1) / 2, ccy = groundAt(ccx, ccz);
    const sPool = [], culled = im => { im.position.set(ccx, ccy, ccz); sPool.push(im); return im; };   // never drawn itself: updatePools deals its instances out by distance
    // s.inst[kind] = the InstancedMeshes drawing that kind (instance i = item i of the kind's list), so smashing can hide
    // one (W.smash). Smashed things stay smashed while this world lives (the session), even when the sub-tile is rebuilt.
    const sInst = {}; let sCars = null;   // given to s at the end: the old group (still on screen) keeps using its own
    const keep = (kind, im) => { (sInst[kind] || (sInst[kind] = [])).push(im); return im; };
    const n = s.trees.length / 2;
    if (n) {
      const cnt = TREE.map(() => 0), fill = TREE.map(() => 0);
      for (let i = 0; i < n; i++) cnt[s.treeK[i] || 0]++;
      const pairOf = (T, k) => cnt[k] ? [new THREE.InstancedMesh(cullGeo(T.trunk), MAT.trunk, cnt[k]), new THREE.InstancedMesh(cullGeo(T.crown), MAT.crown, cnt[k])] : null;
      const ims = TREE.map(pairOf), los = TREE_LO ? TREE_LO.map(pairOf) : null;
      for (let i = 0; i < n; i++) {
        const k = s.treeK[i] || 0, j = fill[k]++, m = treeMatrix(s, i, ccx, ccy, ccz, true), c = treeTint(s, i);
        ims[k][0].setMatrixAt(j, m); ims[k][1].setMatrixAt(j, m);
        if (los) { los[k][0].setMatrixAt(j, m); los[k][1].setMatrixAt(j, m); }
        ims[k][1].setColorAt(j, c); if (los) los[k][1].setColorAt(j, c);
      }
      ims.forEach((pair, k) => { if (pair) for (const im of pair) { im.castShadow = !LOW; im.userData.sp = k; if (los) im.userData.lod = 'hi'; keep('tree', culled(im)); } });
      if (los) los.forEach((pair, k) => { if (pair) for (const im of pair) { im.castShadow = true; im.userData.sp = k; im.userData.lod = 'lo'; keep('tree', culled(im)); } });
    }
    yield;
    const bl = s.bushes || [];
    if (BUSH && bl.length) { // bushes: not smashable, so not kept per kind
      const byK = [[], [], []];
      for (let i = 0; i < bl.length; i += 4) byK[bl[i + 2]].push(i);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
      byK.forEach((list, k) => {
        if (!list.length) return;
        const im = new THREE.InstancedMesh(cullGeo(BUSH[k]), k === 2 ? MAT.hedge : MAT.bush, list.length), fl = k === 1 ? new THREE.InstancedMesh(cullGeo(FLOWERS), MAT.prop, list.length) : null;
        list.forEach((i, j) => {
          const x = bl[i], z = bl[i + 1], hh = Math.round(x * 11 + z * 5), size = k === 2 ? 1 : 0.75 + hash(hh) * 0.55;
          e.set(0, bl[i + 3], 0); q.setFromEuler(e); sc.set(size, size * (0.85 + hash(hh + 1) * 0.3), size);
          v.set(x - ccx, groundAt(x, z) - 0.05 - ccy, z - ccz); m.compose(v, q, sc);
          im.setMatrixAt(j, m); if (fl) fl.setMatrixAt(j, m);
          if (k === 2) c.setHSL(0.3, 0.45, 0.36); else c.setHSL(0.22 + hash(hh + 2) * 0.1, 0.4 + hash(hh + 3) * 0.2, 0.4 + hash(hh + 4) * 0.1);
          im.setColorAt(j, c);
        });
        im.castShadow = true; im.userData.lod = 'hi'; culled(im);
        if (fl) { fl.userData.lod = 'hi'; culled(fl); }
      });
    }
    yield;
    const pr = s.props || {};
    const inst = (kind, geo, mat, list, stride, shadow) => {
      const cnt = list.length / stride;
      if (!cnt) return null;
      const im = new THREE.InstancedMesh(cullGeo(geo), mat, cnt), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
      for (let i = 0; i < cnt; i++) {
        const x = list[i * stride], z = list[i * stride + 1], yaw = list[i * stride + 2], st = broke(kind, x, z);
        let pitch = 0, roll = 0, sink = 0;
        if (stride === 4) { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); pitch = Math.atan((groundAt(x + fx * 1.6, z + fz * 1.6) - groundAt(x - fx * 1.6, z - fz * 1.6)) / 3.2); c.setHex(st === 'wreck' ? WRECK_COL : list[i * stride + 3]); im.setColorAt(i, c); }
        if (st === 'wreck') { roll = 0.12; sink = -0.18; }
        e.set(pitch, yaw, roll); q.setFromEuler(e); v.set(x - ccx, standAt(x, z) - ccy + sink, z - ccz); m.compose(v, q, st && st !== 'wreck' ? ZERO3 : one);
        im.setMatrixAt(i, m);
      }
      im.castShadow = !!shadow && !LOW; im.receiveShadow = false;
      return keep(kind, culled(im));
    };
    // parked cars next to you are drawn with the Blender model: a second, short instance list per kind that carsNear fills
    const nearCars = (im, geo) => {
      const hi = new THREE.InstancedMesh(cullGeo(geo), MAT.car, Math.min(im.count, CAR_MAX));
      hi.setColorAt(0, white); hi.count = 0; hi.castShadow = true; hi.receiveShadow = false; hi.userData.near = true; hi.userData.box = im.userData.box = spread(im); hi.raycast = () => {};
      culled(hi); im.userData.hi = hi; im.userData.on = []; (sCars = sCars || []).push(im);
    };
    // small street furniture only near you (LOD_R; performance pass 2026-11-27): lamps stay, you see them from far at night
    for (const kind of ['lamp', 'bench', 'hydrant', 'bin', 'box']) if (pr[kind]) { const im = inst(kind, PROP[kind], MAT.prop, pr[kind], 3, true); if (im && !LOW) im.userData.lod = kind === 'lamp' ? undefined : 'hi'; }
    if (pr.hole && !LOW) { // manhole covers lie as the road does (a flat one stuck out of a slope)
      const im = inst('hole', PROP.hole, MAT.hole, pr.hole, 3, false), m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), e = 0.4;
      if (im) { im.userData.lod = 'hi'; im.receiveShadow = true; for (let i = 0, L = pr.hole; i * 3 < L.length; i++) { const x = L[i * 3], z = L[i * 3 + 1]; n.set(groundFace(x - e, z) - groundFace(x + e, z), 2 * e, groundFace(x, z - e) - groundFace(x, z + e)).normalize(); im.getMatrixAt(i, m); v.setFromMatrixPosition(m); q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, L[i * 3 + 2])); im.setMatrixAt(i, m.compose(v, q, one)); } }
    }
    if (s.drains && !LOW) s.drains.forEach((L, k) => {
      if (!L.length) return;
      const im = new THREE.InstancedMesh(cullGeo(PROP.drain[k]), MAT.drain, L.length), m = new THREE.Matrix4();
      L.forEach((q, i) => { m.copy(q); m.elements[12] -= ccx; m.elements[13] -= ccy; m.elements[14] -= ccz; im.setMatrixAt(i, m); });
      im.receiveShadow = true; im.castShadow = false; im.userData.lod = 'hi'; culled(im);
    });
    if (pr.lamp) {
      inst('lamp', PROP.bulb, MAT.bulb, pr.lamp, 3, false);
      const pool = inst('lamp', PROP.pool, MAT.pool, pr.lamp, 3, false); if (pool) pool.renderOrder = 2;
      if (!LOW) { const halo = inst('lamp', PROP.halo, MAT.halo, pr.lamp, 3, false); if (halo) halo.renderOrder = 3; }
      if (MAT.cone) { const cone = inst('lamp', PROP.cone, MAT.cone, pr.lamp, 3, false); if (cone) { cone.renderOrder = 4; cone.userData.lod = 'hi'; } }
      // borough banners: one per lamp (instance i = lamp i, so smashing a lamp hides its banner), in the borough's two colours
      const ban = inst('lamp', PROP.banner, MAT.tint, pr.lamp, 3, false);
      if (ban) {
        const c = new THREE.Color(), BRAND = new THREE.Color(0x6b4eff);
        for (let i = 0; i < pr.lamp.length / 3; i++) {
          const lk = lookAt(pr.lamp[i * 3], pr.lamp[i * 3 + 1]);
          c.copy(lk ? (i & 1 ? lk.bc : lk.ac) : (i & 1 ? white : BRAND)); ban.setColorAt(i, c);
        }
      }
    }
    for (let v = 0; v < 3; v++) if (pr['car' + v]) {
      const im = inst('car', PROP.car[v], MAT.car, pr['car' + v], 4, true); if (im) { im.userData.sp = v; if (!LOW) { im.userData.lod = 'hi'; nearCars(im, PROP.carHi[v]); } }
      const lo = !LOW && inst('car', PROP.carLo[v], MAT.tint, pr['car' + v], 4, true); if (lo) { lo.userData.sp = v; lo.userData.lod = 'lo'; }
    }
    if (pr.van) { const im = inst('van', PROP.van, MAT.car, pr.van, 4, true); if (im && !LOW) { im.userData.lod = 'hi'; nearCars(im, PROP.vanHi); const lo = inst('van', PROP.vanLo, MAT.tint, pr.van, 4, true); if (lo) lo.userData.lod = 'lo'; } }
    // the decor layer (layDecor): x, z, yaw, tint, scale per instance; smashed ones are drawn at scale 0
    yield;
    const dc = s.decor || {}, dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), de = new THREE.Euler(), dv = new THREE.Vector3(), ds = new THREE.Vector3(), dcol = new THREE.Color();
    const decorInst = (kind, geo, mat, list, tinted) => {
      const cnt = list.length / 5;
      const im = new THREE.InstancedMesh(cullGeo(geo), mat, cnt), flag = kind === 'flag', water = kind === 'floatduck' || kind === 'floatring' || kind === 'lilies' || kind === 'reeds';
      for (let i = 0; i < cnt; i++) {
        const x = list[i * 5], z = list[i * 5 + 1], sc = list[i * 5 + 4], st = DECOR_HP[kind] && broke(kind, x, z);
        de.set(0, list[i * 5 + 2], 0); dq.setFromEuler(de);
        dv.set(x - ccx, (flag || water ? groundAt(x, z) : standAt(x, z)) - ccy + (flag ? sc : kind === 'reeds' ? -0.05 : water ? 0.1 : 0), z - ccz);
        if (st) ds.set(0, 0, 0); else if (flag) ds.set(1, 1, 1); else ds.set(sc, sc, sc);
        dm.compose(dv, dq, ds); im.setMatrixAt(i, dm);
        if (tinted) im.setColorAt(i, dcol.setHex(list[i * 5 + 3]));
      }
      im.castShadow = !LOW && !flag && kind !== 'lilies' && kind !== 'reeds' && !kind.startsWith('chalk') && kind !== 'crates' && !(kind === 'boxplanter' && !tinted); im.receiveShadow = false;
      if (!LOW && (DECOR_HI.has(kind) || !flag)) im.userData.lod = PAVE_HEAVY.has(kind) ? 'close' : 'hi';   // every decor piece is a near-only detail (2026-11-27), bunting stays
      if (HERO_R[kind]) im.userData.hero = mat === MAT.dglow ? 'glow' : 'lit';
      culled(im);
      if (DECOR_HP[kind]) keep(kind, im);
      return im;
    };
    if (PITS) treePits(s).forEach((list, r) => { if (list.length) { decorInst('treepit', PITS[r].a, MAT.tint, list, true).receiveShadow = true; const g = decorInst('treepit', PITS[r].b, MAT.decor, list, false); g.receiveShadow = true; g.castShadow = false; } });
    for (const k of DECOR_KINDS) {
      const list = dc[k];
      if (!list || !list.length) continue;
      const d = DECOR[k];
      if (d.a) decorInst(k, d.a, MAT.tint, list, true);
      if (d.b) decorInst(k, d.b, MAT.decor, list, false);
      if (d.glow) decorInst(k, d.glow, MAT.dglow, list, false);
    }
    yield;
    buildBlobs(s, ccx, ccy, ccz, culled);   // contact shadows under all of the above
    s.near = null;
    worldGroup.add(group);
    still(group);
    s.inst = sInst; s.cars = sCars; s.pool = sPool; s.extras = extras; s.xOn = null;
    s.group = group; s.kit = kit; poolT = null; for (const q of signs.values()) clearFront(q, s);
    lodSub(s);
    if (!s.canvas) s.canvas = drawSubMap(s);
  }
  // Nothing in a built sub-tile moves (instances have their own matrices): its 200 objects are placed once, not every frame
  // (2026-12-16: recalculating thousands of unmoving objects was 2-4 ms a frame). A child added later places itself again.
  function still(g) {
    g.updateMatrixWorld(true);
    let n = g.children.length;
    g.updateMatrixWorld = function (f) { if (this.children.length !== n) { n = this.children.length; THREE.Object3D.prototype.updateMatrixWorld.call(this, true); } };
  }
  // Tree i of sub-tile s: where it stands (relative to ox, oy, oz; scale 0 once smashed) and the colour of its leaves
  const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _tv = new THREE.Vector3(), _ts = new THREE.Vector3(), _tc = new THREE.Color();
  function treeMatrix(s, i, ox, oy, oz, laid) {   // laid: the street is laid out, not the trees round you drawn again
    const sx = s.trees[2 * i], sz = s.trees[2 * i + 1], hh = Math.round(sx * 7 + sz * 13), size = (0.75 + hash(hh) * 0.6) * ((s.treeQ && s.treeQ.get(i)) || 1);
    _tq.setFromAxisAngle(_up, hash(hh + 1) * 6.28); _ts.set(size, size * (0.9 + hash(hh + 2) * 0.3), size);
    const tk = propKey('tree', sx, sz); if ((laid ? broke('tree', sx, sz) : smashed.has(tk)) || cleared.has(tk)) _ts.set(0, 0, 0); else if (growing.length) { const g = growing.find(q => q.e.key === tk); if (g && g.up) { _ts.x *= g.out; _ts.z *= g.out; _ts.y *= g.up; } }
    return _tm.compose(_tv.set(sx - ox, groundAt(sx, sz) - 0.1 - oy, sz - oz), _tq, _ts);
  }
  function treeTint(s, i) {
    const k = s.treeK[i] || 0, sx = s.trees[2 * i], sz = s.trees[2 * i + 1], hh = Math.round(sx * 7 + sz * 13), c = _tc, h3 = hash(hh + 3), h4 = hash(hh + 4), h5 = hash(hh + 5);
    if (k === 0 && hash(hh + 6) < 0.07) c.setHSL(0.03 + h3 * 0.06, 0.66, 0.42 + h5 * 0.06);    // the odd maple already turning red
    else if (k === 0) c.setHSL(0.235 + h3 * 0.06, 0.4 + h4 * 0.14, 0.32 + h5 * 0.07);
    else if (k === 1) c.setHSL(0.225 + h3 * 0.05, 0.42 + h4 * 0.12, 0.34 + h5 * 0.07);
    else if (k === 2) c.setHSL(0.29 + h3 * 0.08, 0.16 + h4 * 0.09, 0.33 + h5 * 0.06);
    else if (k === 4) { if (h3 < 0.25) c.setHSL(0.97, 0.25, 0.82 + h5 * 0.06); else c.setHSL(0.93 + h3 * 0.04, 0.55 + h4 * 0.2, 0.66 + h5 * 0.1); return c; }   // blossom: white or pinks, in every borough
    else c.setHSL(0.19 + h3 * 0.05, 0.44 + h4 * 0.12, 0.41 + h5 * 0.08);
    const tc = k !== 2 && (lookAt(sx, sz) || {}).tree;  // boroughs: 7 in 10 leafy trees wear the borough's colour (spruces stay green)
    if (tc && hash(hh + 7) < 0.7) c.setHSL((tc[0] + (h3 - 0.5) * 0.05 + 1) % 1, tc[1] * (0.85 + h4 * 0.3), tc[2] * (0.88 + h5 * 0.24));
    return c;
  }
  // The trees within PERF.treeR of you, drawn with every branch and leaf (TREE_HI): the nearest NEAR_MAX of them, refilled by
  // updateLod. Their sub-tile instances fold away in the shader (leafify near) but still cast the shadows.
  const NEAR_MAX = 80;
  let nearPool = null;
  // for screenshots and tests: the parks / lawns near a point, and an open bit of yard next to a building
  W.areasNear = (x, z, r) => { const out = []; for (const s of allSubs) if (s.reg && rectDist(s, x, z) < r) for (const a of s.areas) { let cx = 0, cz = 0; const n = a.p.length / 2; for (let i = 0; i < n; i++) { cx += a.p[2 * i] / n; cz += a.p[2 * i + 1] / n; } out.push({ k: a.k, x: cx, z: cz, area: Math.abs(signedArea(a.p)) }); } return out; };
  W.yardSpot = (x, z) => { for (let r = 4; r < 160; r += 3) for (let a = 0; a < 6.28; a += 0.5) { const q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; let ok = true; for (let d = 0; d < 8 && ok; d += 1) { const u = q.x + d * 0.86, v = q.z + d * 0.51; ok = !heightAt(u, v) && !roadAt(u, v) && !paveAt(u, v); } if (ok) return q; } return null; };
  function updateNearTrees() {
    if (!TREE_HI) return;
    const px = player.pos.x, pz = player.pos.z, list = [];
    let R = PERF.treeR || 0;
    if (R && !nearPool) nearPool = TREE_HI.map(T => [[T.trunk, MAT.trunkN], [T.crown, MAT.crownN]].map(([g, mat]) => {
      const im = new THREE.InstancedMesh(g, mat, NEAR_MAX); im.frustumCulled = false; im.castShadow = im.receiveShadow = false; im.count = 0; im.raycast = () => {};
      if (mat === MAT.crownN) im.setColorAt(0, _tc.set(1, 1, 1));
      scene.add(im); return im;
    }));
    if (!nearPool) return;
    if (R) for (const s of allSubs) {
      if (!s.group || rectDist(s, px, pz) > R + 200) continue;   // roads, and the trees along them, reach past their sub-tile
      for (let i = 0; i < s.trees.length; i += 2) { const d = Math.hypot(s.trees[i] - px, s.trees[i + 1] - pz); if (d < R) list.push([d, s, i / 2]); }
    }
    list.sort((a, b) => a[0] - b[0]);
    if (list.length > PERF.treeN) { R = list[PERF.treeN][0]; list.length = PERF.treeN; }
    const fill = TREE_HI.map(() => 0), oy = player.pos.y;
    for (const [, s, i] of list) { const k = s.treeK[i] || 0, j = fill[k]++, [t, c] = nearPool[k], m = treeMatrix(s, i, px, oy, pz); t.setMatrixAt(j, m); c.setMatrixAt(j, m); c.setColorAt(j, treeTint(s, i)); }
    nearPool.forEach((pair, k) => pair.forEach(im => { im.count = fill[k]; im.visible = fill[k] > 0; im.position.set(px, oy, pz); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }));
    TREEU.uNear.value.set(px, pz, R, 0);
  }
  // ---------------------------------------------------------------- the architecture kit (2026-12-24)
  // The user: "use Blender... the goal is to impress". Balconies, fire escapes, outdoor stairs, bay windows, shopfronts, cornices
  // and everything on the roofs are modelled pieces (tools/city_models.py). buildSub only notes where they go (s.kit, by
  // facadeKit / roofKit); one pool per piece for the whole city draws the nearest ones (like updateNearTrees), so a street
  // costs a draw call per kind however many buildings it has.
  // [piece, ring: 0 street level, 1 roofs and silhouettes (further), most at once, casts a shadow, drawn within so many metres]
  const KIT = [['balcony', 0, 120, 1], ['escape', 0, 70, 1], ['stair', 0, 24], ['ac', 0, 50], ['pipe', 0, 50], ['front', 0, 110], ['cornice', 0, 140], ['winbox', 0, 45], ['baywin', 0, 70, 1],
    ['dormer', 1, 60], ['tank', 1, 26, 1], ['sky', 1, 50], ['plant', 1, 45], ['chimney', 1, 70], ['parapet', 1, 900], ['terrace', 1, 20], ['tooth', 0, 6]];
  const STEPS = 7;   // front steps (stepGeos): the most a door can be above the street
  for (const M of 'SBW') for (let n = 1; n <= STEPS; n++) for (const L of 'FLR') KIT.push(['step' + M + L + n, 0, 8]);   // stone, brick or wood: within STEP_LO metres; further off a light one in the same colours
  for (let n = 1; n <= STEPS; n++) for (const L of 'FLR') KIT.push(['far' + L + n, 0, 20]);
  const STEP_LO = 20, FAR_TINT = { S: 0xffffff, B: 0xe08a74, W: 0xfff2dc };
  KIT.push(['doorway', 0, 60], ['porch', 0, 60]);
  KIT.push(['gwRound', 1, 16, 0, 48], ['gwArch', 1, 16, 0, 48], ['gwSash', 1, 16, 0, 48], ['gwTwin', 1, 16, 0, 48], ['gwLun', 1, 16, 0, 48], ['gwVent', 1, 16, 0, 40], ['finial', 1, 30, 0, 70], ['gtruss', 1, 24, 0, 60]);   // the triangles under slanted roofs (gableGeos)
  KIT.push(['weeds', 0, 50, 0, 26], ['shoe', 0, 24, 0, 30], ['well', 0, 20, 0, 36], ['stairx', 0, 10, 0, 32], ['stairpad', 0, 12, 0, 40]);   // where a house meets the ground (footGeos)
  const KIT_I = {}; KIT.forEach((k, i) => { KIT_I[k[0]] = i; });
  let kitPool = null;
  W.kitName = i => KIT[i][0];   // (cft-roofs.js: what else stands on a roof)
  W.kitNear = (name, x, z) => { let best = null, bd = 1e9; const i = KIT_I[name]; for (const s of allSubs) for (const e of (s.kit || [])) if (e[0] === i) { const d = Math.hypot(e[1] - x, e[3] - z); if (d < bd) { bd = d; best = { x: e[1], y: e[2], z: e[3], yaw: e[4], d }; } } return best; };
  // Called by updatePools whenever it refills (you moved or turned): only pieces in the picture, or near enough to throw a shadow
  // into it. Distances follow PERF.extraR; Smooth and Potato draw no kit at all.
  function updateKit(seen) {
    if (!kitPool) return;
    const px = camera.position.x, pz = camera.position.z, E = PERF.extraR >= 60 ? PERF.extraR : 0, RR = [E * 0.72, E * 1.15], lists = KIT.map(() => []);
    if (E) for (const s of allSubs) {
      if (!s.group || !s.group.visible || !s.kit || rectDist(s, px, pz) > RR[1]) continue;
      for (const e of s.kit) { if (e.off) continue; const K = KIT[e[0]], d = Math.hypot(e[1] - px, e[3] - pz); if (d < RR[K[1]] && (!K[4] || d < K[4]) && !s.buildings[e[9]].gone && (d < (K[3] && PERF.shadows ? 30 : 7) || seen(e[1], e[2], e[3], K[0] === 'parapet' ? e[5] / 2 + 1 : 4))) { const far = e[10] != null && d > STEP_LO; lists[far ? e[10] : e[0]].push([d, e, far ? e[11] : e[8]]); } }
    }
    const oy = player.pos.y;
    lists.forEach((L, k) => {
      const im = kitPool[k], cap = KIT[k][2];
      if (L.length > cap) { L.sort((a, b) => a[0] - b[0]); L.length = cap; }
      im.count = L.length; im.visible = L.length > 0; im.castShadow = !!KIT[k][3] && PERF.shadows !== false;
      if (!L.length) return;
      L.forEach(([, e, tint], j) => { _tq.setFromAxisAngle(_up, e[4]); im.setMatrixAt(j, _tm.compose(_tv.set(e[1] - px, e[2] - oy, e[3] - pz), _tq, _ts.set(e[5], e[6], e[7]))); im.setColorAt(j, _tc.setHex(tint)); });
      im.position.set(px, oy, pz); im.updateMatrixWorld(); im.instanceMatrix.updateRange.count = L.length * 16; im.instanceColor.updateRange.count = L.length * 3; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    });
  }
  // Per sub-tile: hidden when it is past the view distance, shadows only within PERF.shadowR, painted street names and house
  // numbers near you, facade detail (balconies, fire escapes, shopfront mouldings: s.extras) per 64 m cell within PERF.extraR.
  // Trees, furniture, cars and decor are not here: updatePools picks their level of detail one by one.
  function lodSub(s) {
    if (!s.group) return;
    const px = player.pos.x, pz = player.pos.z, d = rectDist(s, px, pz), far = PERF.viewR || 1e9;
    s.far = s.far ? d > far - 15 : d > far;
    if (s.group.visible === s.far) { s.group.visible = !s.far; poolT = null; }
    if (LOW) return;
    const cast = PERF.shadows !== false && (s.cast ? d < PERF.shadowR + 20 : d < PERF.shadowR);
    if (cast !== s.cast || s.castGroup !== s.group) {
      if (s.castGroup !== s.group) { s.casters = []; s.group.traverse(o => { if (o.isMesh && o.castShadow && !(s.extras || []).includes(o)) s.casters.push(o); }); s.castGroup = s.group; }
      s.cast = cast;
      for (const o of s.casters) o.castShadow = cast;
    }
    for (const m of s.extras || []) {
      const b = m.geometry.boundingSphere, q = Math.max(0, Math.hypot(b.center.x - px, b.center.z - pz) - b.radius * 0.7);
      m.visible = q < PERF.extraR + (m.visible ? 8 : 0); m.castShadow = cast && q < PERF.extraR * 0.4;
    }
    const named = s.named ? d < PERF.nameR + 20 : d < PERF.nameR;   // painted street names: gone before they are too small to read
    if (named !== s.named || s.namedG !== s.group) { s.named = named; s.namedG = s.group; for (const o of s.group.children) if (o.userData.lod) o.visible = named; }
    if (s.cars) carsNear(s);
  }
  // ---------------------------------------------------------------- the pools (2026-12-24)
  // The frame was limited by triangles (6-9 million, drawn at every quality level): a sub-tile is 400 m wide and switched its
  // 600 lamps, trees and cars between models all at once. Now every shape has ONE instanced mesh for the whole city per
  // level of detail (pool), refilled with the instances that are near enough and inside (or just outside) the picture
  // whenever the camera has moved 2.5 m or turned a few degrees. The sub-tiles keep their own lists (s.pool, never drawn), so
  // smashing still changes "instance i". Bands (poolBands): full model + shadow, a welded light version (loGeo) made here from
  // any model, no shadow further out, gone past the last. PERF.k scales every distance.
  const POOLS = new Map(), loGeos = new Map();
  let poolT = null, poolInfo = { pools: 0, inst: 0, fills: 0 };
  // A light stand-in for any vertex-coloured model: corners in the same small cube become one. Creases keep their normals
  // and paint its colour. The cube shrinks until the shape keeps its surface (thin posts and rails would vanish otherwise).
  function loGeo(g) {
    const P = g.attributes.position, had = loGeos.get(g);
    if (had && had.at === P) return had.lo;
    const N = g.attributes.normal, C = g.attributes.color, M = g.attributes.mk, I = g.index, n = I ? I.count : P.count;
    let lo = g;
    if (n >= 3 * 150 && C && N && !g.attributes.uv && !g.attributes.puv) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      const v = (a, i, k) => k === 0 ? a.getX(i) : k === 1 ? a.getY(i) : a.getZ(i);
      const tri = (x, a, b, c) => { const ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], vx = x[c] - x[a], vy = x[c + 1] - x[a + 1], vz = x[c + 2] - x[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); };
      const all = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) all[i * 3 + k] = v(P, i, k);
      let area = 0; for (let t = 0; t < n; t += 3) { const q = [0, 1, 2].map(k => (I ? I.getX(t + k) : t + k) * 3); area += tri(all, q[0], q[1], q[2]); }
      for (let cell = g.boundingSphere.radius / 5, tryN = 0; tryN < 7; tryN++, cell *= 0.68) {
        const cells = new Map(), verts = new Map(), at = new Uint32Array(P.count), sum = [], out = { p: [], n: [], c: [], m: [], ce: [] };
        for (let i = 0; i < P.count; i++) {
          const x = all[i * 3], y = all[i * 3 + 1], z = all[i * 3 + 2], ck = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
          let ci = cells.get(ck); if (ci == null) { cells.set(ck, ci = sum.length / 4); sum.push(0, 0, 0, 0); }
          sum[ci * 4] += x; sum[ci * 4 + 1] += y; sum[ci * 4 + 2] += z; sum[ci * 4 + 3]++;
          const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), f = ax > ay && ax > az ? (nx > 0 ? 0 : 1) : ay > az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, m = M ? M.getX(i) : 0;
          const vk = ci + '|' + f + '|' + m + '|' + Math.round(C.getX(i) * 5) + Math.round(C.getY(i) * 5) + Math.round(C.getZ(i) * 5);
          let vi = verts.get(vk); if (vi == null) { verts.set(vk, vi = out.m.length); out.n.push(0, 0, 0); out.c.push(0, 0, 0); out.m.push(m); out.ce.push(ci, 0); }
          out.n[vi * 3] += nx; out.n[vi * 3 + 1] += ny; out.n[vi * 3 + 2] += nz; out.c[vi * 3] += C.getX(i); out.c[vi * 3 + 1] += C.getY(i); out.c[vi * 3 + 2] += C.getZ(i); out.ce[vi * 2 + 1]++;
          at[i] = vi;
        }
        for (let i = 0; i < out.m.length; i++) {
          const ci = out.ce[i * 2] * 4, q = out.ce[i * 2 + 1], l = Math.hypot(out.n[i * 3], out.n[i * 3 + 1], out.n[i * 3 + 2]) || 1;
          for (let k = 0; k < 3; k++) { out.p.push(sum[ci + k] / sum[ci + 3]); out.n[i * 3 + k] /= l; out.c[i * 3 + k] /= q; }
        }
        const ix = [], seen = new Set(); let area2 = 0;
        for (let t = 0; t < n; t += 3) {
          const a = at[I ? I.getX(t) : t], b = at[I ? I.getX(t + 1) : t + 1], c = at[I ? I.getX(t + 2) : t + 2], A = out.ce[a * 2], B = out.ce[b * 2], D = out.ce[c * 2];
          if (A === B || B === D || A === D) continue;
          const key = (A < B && A < D ? A + ',' + B + ',' + D : B < D ? B + ',' + D + ',' + A : D + ',' + A + ',' + B);
          if (seen.has(key)) continue; seen.add(key);
          area2 += tri(out.p, a * 3, b * 3, c * 3); ix.push(a, b, c);
        }
        if (ix.length > n * 0.55) break;      // no real saving left: the model stays
        if (area2 < area * 0.7) continue;
        lo = new THREE.BufferGeometry();
        lo.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3)); lo.setAttribute('normal', new THREE.Float32BufferAttribute(out.n, 3)); lo.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
        if (M) lo.setAttribute('mk', new THREE.Float32BufferAttribute(out.m, 1));
        lo.setIndex(ix); lo.boundingSphere = g.boundingSphere.clone(); shared(lo);
        break;
      }
    }
    loGeos.set(g, { at: P, lo });
    return lo;
  }
  // Beyond 115 m a tree is a leafy ball or a spruce: two shapes for all kinds (each kind costs two draw calls)
  const farTree = (k, m) => TREE_LO[k === 2 ? 2 : 0][m === MAT.trunk ? 'trunk' : 'crown'];
  // [geometry, from, to, shadow] for one list, in metres at full quality
  const clampR = (v, a, b) => Math.max(a, Math.min(b, v));
  function poolBands(im) {
    const g = cullSrc.get(im.geometry) || im.geometry, u = im.userData, m = im.material, sh = im.castShadow;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const b = g.boundingSphere.radius, low = (PERF.k || 1) < 0.6;   // Smooth and Potato: fewer kinds, so fewer draw calls
    if (u.hero) return low ? [[u.hero === 'glow' || LOW ? g : loGeo(g), 0, u.hero === 'glow' ? 45 : 130, false]] : [[g, 0, 45, sh], [LOW ? g : loGeo(g), 45, 120, false]];
    if (u.near) return [[g, 0, 90, sh]];                                                       // the Blender cars right by you (carsNear picks them)
    if (m === MAT.trunk || m === MAT.crown) return LOW ? [[g, 0, 420, false]] : u.lod === 'lo' ? [[low ? farTree(u.sp, m) : g, 62, 115, sh], [farTree(u.sp, m), 115, 460, false]] : [[low ? TREE[u.sp === 2 ? 2 : 0][m === MAT.trunk ? 'trunk' : 'crown'] : g, 0, 62, sh]];
    if (m === MAT.bush || m === MAT.hedge) return [[g, 0, 45, sh], [g, 45, 105, false]];
    if (u.sp != null || u.hi) return u.lod === 'lo' ? [[g, 72, 105, sh], [g, 105, 420, false]] : u.lod ? [[g, 0, 72, sh]] : [[g, 0, 420, sh]];      // parked cars
    if (u.lod === 'lo') return [[g, 72, 105, sh], [g, 105, 420, false]];                        // vans
    if (m === MAT.blob || m === MAT.blobRect) return [[g, 0, m === MAT.blob ? 75 : 110, false]];
    if (m === MAT.pool || m === MAT.bulb || m === MAT.halo) return [[g, 0, 420, false]];
    if (m === MAT.hole) return [[g, 0, 60, false]];
    if (m === MAT.drain) return [[g, 0, 50, false]];
    if (m.transparent) return [[g, 0, 130, false]];
    const lamp = b > 1.8 && m === MAT.prop, full = clampR(b * 20, 13, 45), cast = clampR(b * 34, 26, 70), far = lamp ? 420 : u.lod ? clampR(b * 75, 45, 140) : 260, lo = LOW ? g : loGeo(g);
    return [[g, 0, full, sh], [lo, full, Math.max(full, cast), sh], [lo, Math.max(full, cast), far, false]];
  }
  function poolOf(g, im, sh, need) {
    const m = im.material, key = g.id + '|' + m.id + '|' + (sh ? 1 : 0) + (im.receiveShadow ? 1 : 0) + (im.instanceColor ? 1 : 0) + im.renderOrder;
    let p = POOLS.get(key);
    if (!p || p.cap < need) {
      const cap = Math.max(32, need * 1.5 | 0, p ? p.cap * 2 : 0), n = new THREE.InstancedMesh(g, m, cap), old = p;
      if (im.instanceColor) { n.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); n.instanceColor.setUsage(THREE.DynamicDrawUsage); }
      n.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      n.frustumCulled = false; n.raycast = () => {}; n.renderOrder = im.renderOrder; n.receiveShadow = im.receiveShadow; n.castShadow = sh; n.userData.pool = key;
      n.matrixAutoUpdate = false;
      if (old) { n.instanceMatrix.array.set(old.im.instanceMatrix.array); if (n.instanceColor) n.instanceColor.array.set(old.im.instanceColor.array); worldGroup.remove(old.im); old.im.dispose(); }
      p = { im: n, cap, n: old ? old.n : 0 };
      POOLS.set(key, p); worldGroup.add(n);
    }
    return p;
  }
  // Where a list's things really stand. A long road belongs to one sub-tile and runs far out of it, with its parked cars, lamps and
  // trees: measured to the sub-tile they were "too far" and not drawn right in front of you (2026-12-29, the user: "invisible cars").
  function spread(im) {
    const A = im.instanceMatrix.array, X = im.position.x, Z = im.position.z, b = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    for (let i = 0, a = 0; i < im.count; i++, a += 16) { const x = A[a + 12] + X, z = A[a + 14] + Z; if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; }
    return b;
  }
  // metres to a sub-tile's street furniture, wherever its roads go
  function propDist(s, x, z) {
    if (!s.propBox || s.propBox.of !== s.props) { const b = s.propBox = { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, of: s.props }; for (const k of ['lamp', 'hole']) { const L = (s.props && s.props[k]) || []; for (let i = 0; i < L.length; i += 3) { b.x0 = Math.min(b.x0, L[i]); b.x1 = Math.max(b.x1, L[i]); b.z0 = Math.min(b.z0, L[i + 1]); b.z1 = Math.max(b.z1, L[i + 1]); } } }
    return rectDist(s.propBox, x, z);
  }
  const _pf = new THREE.Vector3(), _pr = new THREE.Vector3();
  function updatePools() {
    const cp = camera.position, k = PERF.k || 1;
    camera.updateMatrixWorld();
    _pf.set(0, 0, -1).transformDirection(camera.matrixWorld); _pr.set(1, 0, 0).transformDirection(camera.matrixWorld);
    if (poolT && poolT.k === k && Math.hypot(cp.x - poolT.x, cp.y - poolT.y, cp.z - poolT.z) < 2.5 && _pf.dot(poolT.f) > 0.994) return;   // 6 degrees
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.2, wide = half > 1.35, cA = Math.cos(half), sA = Math.sin(half);
    poolT = { x: cp.x, y: cp.y, z: cp.z, f: _pf.clone(), k };
    const ox = Math.round(cp.x / 16) * 16, oy = Math.round(cp.y / 16) * 16, oz = Math.round(cp.z / 16) * 16;
    for (const p of POOLS.values()) p.n = 0;
    for (const s of allSubs) {
      if (!s.pool || !s.group || !s.group.visible) continue;
      for (const im of s.pool) {
        const u = im.userData, g0 = (cullSrc.get(im.geometry) || im.geometry).attributes.position;
        if (!u.bands || u.bandsAt !== g0 || u.bandsLow !== k < 0.6) { u.bands = poolBands(im); u.bandsAt = g0; u.bandsLow = k < 0.6; }
        const B = u.bands, last = B[B.length - 1][2] * k;
        if (!im.count || rectDist(u.box || (u.box = spread(im)), cp.x, cp.z) > last) continue;
        const A = im.instanceMatrix.array, C = im.instanceColor && im.instanceColor.array, X = im.position.x, Y = im.position.y, Z = im.position.z, br = Math.min(9, B[0][0].boundingSphere.radius * 1.3);
        for (let i = 0, a = 0; i < im.count; i++, a += 16) {
          const x = A[a + 12] + X, z = A[a + 14] + Z, dx = x - cp.x, dz = z - cp.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d >= last || (A[a + 5] === 0 && A[a] === 0 && A[a + 2] === 0)) continue;   // too far, or smashed
          let q = 0; while (q < B.length && d >= B[q][2] * k) q++;
          const bd = B[q];
          if (!bd || d < bd[1] * k) continue;
          const y = A[a + 13] + Y, dy = y - cp.y, sh = bd[3] && PERF.shadows !== false;
          if (!wide && d > (sh ? 45 : 7)) {   // outside the picture (its shadow may still fall in when it is close)
            const f = dx * _pf.x + dy * _pf.y + dz * _pf.z, r = Math.abs(dx * _pr.x + dy * _pr.y + dz * _pr.z);
            if (r * cA - f * sA > br) continue;
          }
          const p = poolOf(bd[0], im, sh, 1), n = p.n < p.cap ? p : poolOf(bd[0], im, sh, p.n + 1), T = n.im.instanceMatrix.array, t = n.n * 16;
          for (let e = 0; e < 12; e++) T[t + e] = A[a + e];
          T[t + 12] = x - ox; T[t + 13] = y - oy; T[t + 14] = z - oz; T[t + 15] = 1;
          if (C) { const c = n.im.instanceColor.array, w = n.n * 3; c[w] = C[i * 3]; c[w + 1] = C[i * 3 + 1]; c[w + 2] = C[i * 3 + 2]; }
          n.n++;
        }
      }
    }
    let inst = 0, live = 0;
    for (const p of POOLS.values()) {
      const im = p.im; im.count = p.n; im.visible = p.n > 0; if (!p.n) continue;
      live++; inst += p.n;
      im.matrix.makeTranslation(ox, oy, oz); im.matrixWorld.copy(im.matrix);
      im.instanceMatrix.updateRange.count = p.n * 16; im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) { im.instanceColor.updateRange.count = p.n * 3; im.instanceColor.needsUpdate = true; }
    }
    poolInfo = { pools: live, inst, fills: poolInfo.fills + 1 };
    updateKit((x, y, z, br) => { if (wide) return true; const dx = x - cp.x, dy = y - cp.y, dz = z - cp.z; return Math.abs(dx * _pr.x + dy * _pr.y + dz * _pr.z) * cA - (dx * _pf.x + dy * _pf.y + dz * _pf.z) * sA <= br; });
  }
  W.pools = () => Object.assign({ all: POOLS.size, list: POOLS }, poolInfo);
  // Parked cars: the Blender model (12,000 triangles) for those within CAR_NEAR metres, the coded body beyond. Per car, not per
  // sub-tile (a sub-tile holds up to 100 cars). A car drawn by the near list is scaled to 0 in the full list; its matrix is kept in `sv`.
  const _cz = new THREE.Matrix4().makeScale(0, 0, 0), _cm = new THREE.Matrix4(), _cc = new THREE.Color();
  function carsBack(im) { // every car back in the full list (before a car is smashed or the near list changes)
    const u = im.userData;
    if (!u.on.length) return;
    u.on.forEach((i, j) => im.setMatrixAt(i, u.sv[j]));
    u.on = []; u.hi.count = 0; im.instanceMatrix.needsUpdate = true; poolT = null;
  }
  function carsNear(s) {
    for (const im of s.cars) {
      const u = im.userData, A = im.instanceMatrix.array, hi = u.hi, on = [], d = rectDist(u.box, player.pos.x, player.pos.z), px = player.pos.x - im.position.x, pz = player.pos.z - im.position.z;
      if (CARS.ready && d < PERF.carR + 4) for (let i = 0; i < im.count; i++) {
        const j = u.on.indexOf(i), x = j >= 0 ? u.sv[j].elements[12] : A[i * 16 + 12], z = j >= 0 ? u.sv[j].elements[14] : A[i * 16 + 14], q = Math.hypot(x - px, z - pz);
        if (q < (j >= 0 ? PERF.carR + 4 : PERF.carR) && (j >= 0 || A[i * 16 + 5] !== 0)) on.push([q, i]);   // [5] = 0: smashed, not there
      }
      on.sort((a, b) => a[0] - b[0]); on.length = Math.min(on.length, CAR_MAX, PERF.carN);
      const ids = on.map(a => a[1]).sort((a, b) => a - b);
      if (ids.length === u.on.length && ids.every((i, j) => i === u.on[j])) continue;
      carsBack(im);
      u.on = ids; u.sv = ids.map(i => { im.getMatrixAt(i, _cm); return _cm.clone(); });
      ids.forEach((i, j) => { hi.setMatrixAt(j, u.sv[j]); im.getColorAt(i, _cc); hi.setColorAt(j, _cc); im.setMatrixAt(i, _cz); });
      poolT = null; hi.count = ids.length; hi.instanceMatrix.needsUpdate = hi.instanceColor.needsUpdate = im.instanceMatrix.needsUpdate = true;
    }
  }
  // What tyres, feet and manholes stir up. Dust on a dry street, spray on a wet one.
  const _dustWet = () => W.wetness() > 0.55;
  function wheelDust(x, y, z, yaw, v, dt, car, k) {
    const av = Math.abs(v);
    if (av < 4 || Math.hypot(x - player.pos.x, z - player.pos.z) > 45 || Math.random() > dt * Math.min(34, av * 1.5) * k) return;
    const wet = _dustWet(), fx = -Math.sin(yaw), fz = -Math.cos(yaw), b = car ? car.wb : 0.6, w = (car ? car.Wd : 0.2) * 0.42 * (Math.random() < 0.5 ? -1 : 1);
    AIR.puff(x - fx * b - fz * w, y + 0.14, z - fz * b + fx * w, { size: wet ? 0.45 : 0.6, grow: wet ? 2 : 2.8, life: wet ? 0.55 : 1.3, up: wet ? 1.3 : 0.55, spread: 0.5, vx: fx * v * 0.22, vz: fz * v * 0.22,
      col: k > 1.5 ? 0xd9d9dc : wet ? 0xb9c6d4 : 0xb3a68f, a: (k > 1.5 ? 0.34 : wet ? 0.26 : 0.17) * Math.min(1, av / 14) });
  }
  let stepT = 0, steamT = 0, wasAir = false, airVy = 0;
  function updateAir(dt) {
    if (DRIFT) DRIFT.tick(dt, { on: FXO.drift, night: W.night, rain: rainNow, hour: W.hour || 0, day: W.dayNo || 0, wind: 1, fog: scene.fog.color, px: player.pos.x, py: player.pos.y, pz: player.pos.z });
    if (!AIR) return;
    const p = player.pos, sp = Math.hypot(player.vel.x, player.vel.z), wet = _dustWet();
    if (ride.mode !== 'drive' && !W.cine) {
      if (player.grounded && sp > 8 && (stepT -= dt * sp / 9) <= 0) { // running feet
        stepT = 0.24;
        AIR.puff(p.x, p.y + 0.06, p.z, { size: 0.22, grow: 2.2, life: 0.6, up: wet ? 0.8 : 0.35, spread: 0.35, col: wet ? 0xb9c6d4 : 0xb3a68f, a: 0.2 });
      }
      if (player.grounded && wasAir && airVy < -7) AIR.puff(p.x, p.y + 0.08, p.z, { n: 9, size: 0.34, grow: 2.4, life: 0.8, up: 0.4, spread: 1.7, col: wet ? 0xb9c6d4 : 0xb3a68f, a: 0.24 });   // a landing: a ring of dust
      if (!player.grounded) airVy = player.vy;
      wasAir = !player.grounded;
    }
    if ((steamT -= dt) <= 0) { // steam from the manhole covers: after dark, at dawn and in the rain
      steamT = 0.16;
      const amt = Math.max(W.night, rainNow, (W.haze || 0) * 1.2);
      if (amt > 0.3) for (const s of allSubs) {
        const L = s.props && s.props.hole;
        if (!L || propDist(s, p.x, p.z) > 45) continue;
        for (let i = 0; i < L.length; i += 3) if (Math.hypot(L[i] - p.x, L[i + 1] - p.z) < 48 && hash(Math.round(L[i] * 3 + L[i + 1])) < 0.6 && Math.random() < 0.55) {
          AIR.puff(L[i], standAt(L[i], L[i + 1]) + 0.1, L[i + 1], { size: 0.5, grow: 3.2, life: 2.8, up: 1.0, spread: 0.16, col: 0xd6dce4, a: 0.15 * amt });
        }
      }
    }
    AIR.tick(dt, { night: W.night, rain: rainNow, haze: W.haze || 0, sunDir, fog: scene.fog.color, ground: groundAt, px: p.x, py: p.y, pz: p.z });
  }
  let lodT = 0;
  function updateLod(dt) { lodT -= dt; if (lodT > 0) return; lodT = 0.4; for (const s of allSubs) lodSub(s); updateNearTrees(); if (!recvOn) setReceive(false); }
  function dropSub(s) {
    worldGroup.remove(s.group);
    s.group.traverse(o => { if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    if (s.hnMat) { s.hnMat.map.dispose(); s.hnMat.dispose(); s.hnMat = null; }   // house-number plates
    if (s.pool) { for (const im of s.pool) im.dispose(); s.pool = null; poolT = null; }
    s.group = s.cars = s.extras = s.kit = null;
  }
  // base = the height floors count from (window rows line up with it); gcol = the street floor's colour (or none)
  function addWalls(geo, p, y0, y1, col, base, gcol, shops, doors) {   // doors (homeDoors): on wall i, in bay q   // shops = several shops in one building: [x, z, window] each, every bay shows its nearest one's
    base = base || 0;
    const n = p.length / 2, ys = gcol ? base + FLOOR_H : y0;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1];
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
      if (L < 0.01) continue;
      let u0, u1;
      if (L < 2.5) { u0 = u; u1 = u + L / WIN_W; u = u1; } else { u0 = (i % 4); u1 = u0 + Math.max(1, Math.round(L / WIN_W)); u = 0; }
      u0 /= 4; u1 /= 4;
      const nx = -dz / L, nz = dx / L, v0 = (y0 - base) / FLOOR_H / 4, vs = (ys - base) / FLOOR_H / 4, v1 = (y1 - base) / FLOOR_H / 4;
      if (gcol && LOW) {
        geo.vert(x1, y0, z1, nx, 0, nz, gcol, u0, v0); geo.vert(x2, y0, z2, nx, 0, nz, gcol, u1, v0); geo.vert(x2, ys, z2, nx, 0, nz, gcol, u1, vs);
        geo.vert(x1, y0, z1, nx, 0, nz, gcol, u0, v0); geo.vert(x2, ys, z2, nx, 0, nz, gcol, u1, vs); geo.vert(x1, ys, z1, nx, 0, nz, gcol, u0, vs);
      }
      if (LOW) {
        geo.vert(x1, ys, z1, nx, 0, nz, col, u0, vs); geo.vert(x2, ys, z2, nx, 0, nz, col, u1, vs); geo.vert(x2, y1, z2, nx, 0, nz, col, u1, v1);
        geo.vert(x1, ys, z1, nx, 0, nz, col, u0, vs); geo.vert(x2, y1, z2, nx, 0, nz, col, u1, v1); geo.vert(x1, y1, z1, nx, 0, nz, col, u0, v1);
        continue;
      }
      // high quality: the wall darkens towards the street (soft contact shadow, like ambient occlusion), in two bands so a
      // tall wall keeps the gradient near the ground. The shopfront band gets it too.
      const ym = Math.min(y1, ys + 7), vm = (ym - base) / FLOOR_H / 4, cLo = aoA.copy(col).multiplyScalar(gcol ? 0.86 : 0.7);
      const door = doors && doors.find(d => d.i === i), wv0 = geo.wv; if (door) geo.wv = [wv0[0], wv0[1], -(i % 4 + door.q + 1)];
      if (gcol) {
        aoC.copy(gcol).multiplyScalar(0.72);
        const wv = geo.wv, follow = wv[2] > 0 && L >= 2.5, bays = (shops || follow) && L >= 2.5 ? Math.max(1, Math.round((u1 - u0) * 4)) : 1;
        const yOf = k => { const t = (k + 0.5) / bays, y = follow ? bayY(base, x1 + dx * t + nx * 0.6, z1 + dz * t + nz * 0.6) : base; return base - y < 0.06 ? base : y; };
        for (let q = 0; q < bays;) {
          let e = bays, yl = yOf(q);
          if (shops) {
            const near = k => { const t = (k + 0.5) / bays; let bd = 1e9, w = 0; for (const s of shops) { const d = Math.hypot(s[0] - x1 - dx * t, s[1] - z1 - dz * t); if (d < bd) { bd = d; w = s[2]; } } return w; }, w = near(q);
            for (e = q + 1; e < bays && near(e) === w;) e++;
            geo.wv = [wv[0], wv[1], w];
          }
          if (follow) { let k = q + 1; while (k < e && Math.abs(yOf(k) - yl) < 0.02) k++; e = k; }
          const a = q / bays, c = e / bays, ax = x1 + dx * a, az = z1 + dz * a, cx = e === bays ? x2 : x1 + dx * c, cz = e === bays ? z2 : z1 + dz * c, ua = u0 + (u1 - u0) * a, uc = e === bays ? u1 : u0 + (u1 - u0) * c;
          if (yl < base) {   // down the slope: this bay's door and windows start at the street, a little taller (under it: behind the stone course)
            const vb = (y0 - yl) / FLOOR_H / 4; if (y0 < yl)
            geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, vb), geo.vert(cx, y0, cz, nx, 0, nz, aoC, uc, vb), geo.vert(cx, yl, cz, nx, 0, nz, aoC, uc, 0),
            geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, vb), geo.vert(cx, yl, cz, nx, 0, nz, aoC, uc, 0), geo.vert(ax, yl, az, nx, 0, nz, aoC, ua, 0);
            geo.vert(ax, yl, az, nx, 0, nz, aoC, ua, 0); geo.vert(cx, yl, cz, nx, 0, nz, aoC, uc, 0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs);
            geo.vert(ax, yl, az, nx, 0, nz, aoC, ua, 0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs); geo.vert(ax, ys, az, nx, 0, nz, gcol, ua, vs);
          } else {
          geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, v0); geo.vert(cx, y0, cz, nx, 0, nz, aoC, uc, v0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs);
          geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, v0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs); geo.vert(ax, ys, az, nx, 0, nz, gcol, ua, vs);
          }
          q = e;
        }
        geo.wv = wv;
      }
      geo.vert(x1, ys, z1, nx, 0, nz, cLo, u0, vs); geo.vert(x2, ys, z2, nx, 0, nz, cLo, u1, vs); geo.vert(x2, ym, z2, nx, 0, nz, col, u1, vm);
      geo.vert(x1, ys, z1, nx, 0, nz, cLo, u0, vs); geo.vert(x2, ym, z2, nx, 0, nz, col, u1, vm); geo.vert(x1, ym, z1, nx, 0, nz, col, u0, vm);
      if (ym < y1 - 0.01) {
        geo.vert(x1, ym, z1, nx, 0, nz, col, u0, vm); geo.vert(x2, ym, z2, nx, 0, nz, col, u1, vm); geo.vert(x2, y1, z2, nx, 0, nz, col, u1, v1);
        geo.vert(x1, ym, z1, nx, 0, nz, col, u0, vm); geo.vert(x2, y1, z2, nx, 0, nz, col, u1, v1); geo.vert(x1, y1, z1, nx, 0, nz, col, u0, v1);
      }
      geo.wv = wv0;
    }
  }
  // The masonry a house stands on: a course DB in front of the wall, from under the ground up to h over the floor line. It
  // carries the walls' own bay grid (so cellar windows sit under windows) and style 7 + fst, which cft-gfx draws (footing).
  const DB = 0.08, DOOR_Y = 0.66;
  // The foot of a wall has to END on the ground (2026-12-31). The bare ground and the lawns count as up to 32 cm deeper than they are
  // drawn (cft-ground gEye, against flicker), so whatever stood buried in them shone through: every house looked as if it hung a
  // foot too low, its wall running on over the grass. On the paving (no such trick) it may go in a little.
  // into how many pieces a stretch of wall has to be cut to follow the ground to 2 cm (flat streets: long ones)
  function footCuts(x1, z1, x2, z2) {
    const L = Math.hypot(x2 - x1, z2 - z1), most = Math.max(1, Math.ceil(L / 1.4)), g = t => groundAt(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t);
    for (let m = Math.max(1, Math.ceil(L / 7)); m < most; m = Math.max(m + 1, Math.ceil(m * 1.6))) { let ok = true; for (let q = 0; q < m && ok; q++) { const a = g(q / m), b = g((q + 1) / m); for (const k of [0.25, 0.5, 0.75]) if (Math.abs(g((q + k) / m) - a - (b - a) * k) > 0.02) { ok = false; break; } } if (ok) return m; }
    return most;
  }
  const footLine = (x, z) => groundAt(x, z) + (paveAt(x, z) ? KERB_Y - 0.12 : -0.025);
  function baseCourse(geo, roofs, b, h, fst, col, doors, follow) {   // follow: a shopfront, bay by bay down the street
    const p = b.p, n = p.length / 2, v1 = h / FLOOR_H / 4, wv = geo.wv, lo = bcA.copy(col).multiplyScalar(0.78), cap = bcB.copy(col).lerp(WHITE1, 0.25);
    geo.wv = [7 + fst, wv[1], h];
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1], dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
      if (L < 0.05) continue;
      let u0, u1; if (L < 2.5) { u0 = u; u1 = u + L / WIN_W; u = u1; } else { u0 = i % 4; u1 = u0 + Math.max(1, Math.round(L / WIN_W)); u = 0; }
      const nx = -dz / L, nz = dx / L, ux = dx / L, uz = dz / L, door = doors && doors.find(d => d.i === i), per = (u1 - u0) / L;
      // left of the door, right of it: the course stops at the steps' landing
      let runs = door ? [[-DB, door.a - 0.56], [door.a + 0.56, L + DB], [door.a - 0.58, door.a + 0.58, null, 0]]   /* the last: plain wall behind the steps, which are drawn near you only */ : [[-DB, L + DB]];
      if (follow && L >= 2.5) { const nb = Math.max(1, Math.round(L / WIN_W)), cw = L / nb; runs = []; for (let q = 0; q < nb; q++) { let y = bayY(b.base, x1 + ux * (q + 0.5) * cw + nx * 0.6, z1 + uz * (q + 0.5) * cw + nz * 0.6); if (b.base - y < 0.06) y = b.base; const l = runs[runs.length - 1], e = q === nb - 1 ? L + DB : (q + 1) * cw; if (l && Math.abs(l[2] - y) < 0.02) l[1] = e; else runs.push([l ? l[1] : -DB, e, y]); } }
      for (const [a, c, yb0, flush] of runs) {
        const DP = flush == null ? DB : flush, y1 = (yb0 == null ? b.base : yb0) + h;
        const ax = x1 + ux * a + nx * DP, az = z1 + uz * a + nz * DP, bx = x1 + ux * c + nx * DP, bz = z1 + uz * c + nz * DP, ua = (u0 + a * per) / 4, uc = (u0 + c * per) / 4;
        const m = footCuts(ax, az, bx, bz), yf = y1 - h, foot = t => { const o = Math.max(0.02, Math.min(L - 0.02, a + (c - a) * t)); return Math.min(y1 - 0.02, footLine(x1 + ux * o + nx * 0.14, z1 + uz * o + nz * 0.14)); };
        for (let q = 0, ya = foot(0); q < m; q++) {   // in pieces, its lower edge on the ground
          const t0 = q / m, t1 = (q + 1) / m, yb2 = foot(t1), px = ax + (bx - ax) * t0, pz = az + (bz - az) * t0, qx = q === m - 1 ? bx : ax + (bx - ax) * t1, qz = q === m - 1 ? bz : az + (bz - az) * t1, up = ua + (uc - ua) * t0, uq = ua + (uc - ua) * t1, va = (ya - yf) / FLOOR_H / 4, vb = (yb2 - yf) / FLOOR_H / 4;
          geo.vert(px, ya, pz, nx, 0, nz, lo, up, va); geo.vert(qx, yb2, qz, nx, 0, nz, lo, uq, vb); geo.vert(qx, y1, qz, nx, 0, nz, col, uq, v1);
          geo.vert(px, ya, pz, nx, 0, nz, lo, up, va); geo.vert(qx, y1, qz, nx, 0, nz, col, uq, v1); geo.vert(px, y1, pz, nx, 0, nz, col, up, v1); ya = yb2;
        }
        if (flush != null) continue;
        // its cap: a stone lip that throws a line of shadow
        const e = 0.03, cx = ax + nx * e - ux * e, cz = az + nz * e - uz * e, ex = bx + nx * e + ux * e, ez = bz + nz * e + uz * e, yt = y1 + 0.012, yb = y1 - 0.06;
        roofs.vert(cx, yb, cz, nx, 0, nz, cap, 0, 0); roofs.vert(ex, yb, ez, nx, 0, nz, cap, 0, 0); roofs.vert(ex, yt, ez, nx, 0, nz, cap, 0, 0);
        roofs.vert(cx, yb, cz, nx, 0, nz, cap, 0, 0); roofs.vert(ex, yt, ez, nx, 0, nz, cap, 0, 0); roofs.vert(cx, yt, cz, nx, 0, nz, cap, 0, 0);
        roofs.quadFlat(ax - nx * DB, az - nz * DB, bx - nx * DB, bz - nz * DB, ex, ez, cx, cz, yt, cap);
      }
    }
    geo.wv = wv;
  }
  const bcA = new THREE.Color(), bcB = new THREE.Color();
  // Front doors of a home: on up to two walls that look at a street, in a bay that has room for steps. Straight down when there
  // is a front yard, else a flight along the wall, so nothing juts far onto the pavement. [{i, q, a (m along), rise, side, steps}]
  function homeDoors(b, idx, s) {
    const p = b.p, n = p.length / 2, out = [], hh = idx * 37 + Math.round(b.cx * 3 + b.cz);
    if (Math.floor((b.h + 0.4) / FLOOR_H) > 9 || b.h < 2.9) return null;
    for (let i = 0; i < n && out.length < 2; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], dx = p[2 * j] - x1, dz = p[2 * j + 1] - z1, L = Math.hypot(dx, dz);
      if (L < 4) continue;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, mx = x1 + dx / 2, mz = z1 + dz / 2, bays = Math.max(1, Math.round(L / WIN_W)), cw = L / bays;
      if (builtAt(mx + nx * 1.5, mz + nz * 1.5, b) || ![3, 6, 9, 12].some(k => roadAt(mx + nx * k, mz + nz * k))) continue;
      const pt = (a, d) => [x1 + ux * a + nx * d, z1 + uz * a + nz * d];
      const first = Math.floor(hash(hh + i) * bays);
      for (let t = 0; t < bays; t++) {
        const q = (first + t) % bays, a = (q + 0.5) * cw, g = Math.min(groundAt(...pt(a - 0.5, 0.9)), groundAt(...pt(a + 0.5, 0.9))); let rise = b.base + DOOR_Y - g - (paveAt(...pt(a, 0.6)) ? KERB_Y : 0);
        if (rise < 0.12 || rise > STEPS * 0.2) continue;
        // counted down to the ground at the FOOT of the flight, or on a slope the lowest step came out knee-high (2026-12-31)
        const land = 0.75, count = () => Math.max(1, Math.min(STEPS, Math.round(rise / 0.185))); let steps = count();
        for (let r = 0; r < 2; r++) { const e = land + (steps - 1) * 0.27 + 0.2, y = Math.min(curbY(...pt(a - 0.5, e)), curbY(...pt(a + 0.5, e))), d = b.base + DOOR_Y - y; if (d > rise && d < STEPS * 0.215) { rise = d; steps = count(); } }
        const run = steps * 0.27;
        const bad = (a0, a1, d1, most) => { for (let u = a0; u <= a1 + 0.01; u += 0.4) for (let d = 0.35; d <= d1 + 0.01; d += 0.3) { const [x, z] = pt(u, d); if (heightAt(x, z) || onStreet(x, z) || roadAt(x, z) && !paveAt(x, z) || (d > most && paveAt(x, z))) return true; } return W.propNear(...pt((a0 + a1) / 2, d1 / 2), 0.9 + (a1 - a0) / 2) != null; };
        const base = { i, q, a, rise, steps, x: x1 + ux * a, z: z1 + uz * a, ux, uz, nx, nz, land };
        if (!bad(a - 0.6, a + 0.6, land + run, 0.8)) { out.push(Object.assign(base, { side: 0 })); break; }
        const sd = [1, -1].find(k => { const e = a + k * (0.62 + run); return e > 0.1 && e < L - 0.1 && !bad(Math.min(a - k * 0.6, e), Math.max(a - k * 0.6, e), land, 0.85); });
        if (sd) { out.push(Object.assign(base, { side: sd })); break; }
      }
    }
    return out.length ? out : null;
  }
  // The steps up to a front door: shared pieces of the architecture kit (one per number of steps and direction, stepGeos), drawn
  // near you only; b.stoops = the doors, stoopAt = where feet stand on them.
  const STOOPC = [0xffffff, 0xf4e6d2, 0xd8c4b4, 0xe8d0bc];
  // ---- where a house meets the street (2026-12-31, the user: "the edge between the house and the street feels unnatural"). It was a
  // knife cut: the wall ran straight into slabs and grass. Now, from the wall outwards: a low footing with a bevelled top that
  // follows the ground (wallFoot), then a border on the ground (wallFeet): setts or a stone strip that the pavement is cut
  // against, or in a yard a bed of earth and gravel that the grass grows into; dark and mossy right at the wall. Weeds in the
  // joint, a shoe and a splash stone under the downpipe, a grated light well here and there (footGeos).
  // each wall in pieces short enough to follow the hill; fn(a, a2, middle x, z) in metres along it
  function footRuns(b, fn) {
    const p = b.p, n = p.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], dx = p[2 * j] - x1, dz = p[2 * j + 1] - z1, L = Math.hypot(dx, dz); if (L < 0.5) continue;
      const w = { i, L, x1, z1, ux: dx / L, uz: dz / L, nx: -dz / L, nz: dx / L }, m = footCuts(x1, z1, x1 + dx, z1 + dz);
      const key = t => { const x = x1 + w.ux * t + w.nx * 0.3, z = z1 + w.uz * t + w.nz * 0.3; return builtAt(x, z, b) ? 0 : paveAt(x, z) ? 1 : roadAt(x, z) ? 2 : 3; };
      for (let q = 0; q < m; q++) {   // cut again where the paving ends or a neighbour begins
        const a = L * q / m, c = L * (q + 1) / m, k = Math.ceil((c - a) / 1.2), st = (c - a) / k; let s0 = 0, was = key(a + st / 2);
        for (let o = 1; o <= k; o++) { const now = o < k ? key(a + st * (o + 0.5)) : -1; if (now === was) continue; const A = a + st * s0, C = a + st * o; if (was) fn(w, A, C, x1 + w.ux * (A + C) / 2, z1 + w.uz * (A + C) / 2, A < 0.01, C > L - 0.01); s0 = o; was = now; }
      }
    }
  }
  const ftA = new THREE.Color(), ftB = new THREE.Color(), ftC = new THREE.Color(), FT_STONE = [0x8e8a82, 0x7f7a72, 0x9a8f80, 0x86796c].map(h => new THREE.Color(h)), FT_DARK = new THREE.Color(0x2c2a26), FT_EARTH = [new THREE.Color(0x6b5a45), new THREE.Color(0x8a8072)], FT_MOSS = new THREE.Color(0x5f7a3a);
  function* wallFeet(flat, s) {   // in slices, like the rest of buildSubSteps
    const l0 = flat.layer, p0 = flat.prio, f0 = flat.fr;
    for (let idx = 0; idx < s.buildings.length; idx++) {
      const b = s.buildings[idx]; if (b.m > 0.5 || b.h < 2.4 || b.area < 12) continue;
      if (due()) yield;
      const h = hash(idx * 67 + Math.round(b.cx)), setts = h < 0.45, stone = FT_STONE[Math.floor(h * 37) % 4], earth = FT_EARTH[h * 13 % 1 < 0.6 ? 0 : 1];
      footRuns(b, (w, a, c, x, z, first, last) => {
        const { x1, z1, ux, uz, nx, nz } = w, mx = x + nx * 0.3, mz = z + nz * 0.3, pv = paveAt(mx, mz), kind = pv ? null : detKindAt(s, mx, mz);
        if (kind === 'water' || !pv && (onStreet(mx, mz) || roadAt(mx, mz))) return;
        const hard = pv || kind === 'plaza', y = pv ? KERB_Y : kind === 'yard' ? 0.004 : AREA[kind][1] + 0.03, ext = hard ? 0.5 : 0.3, a0 = first ? a - ext : a, c0 = last ? c + ext : c;
        const P = (t, d, up, col, cv) => [x1 + ux * t + nx * d, z1 + uz * t + nz * d, up, col, cv], strip = (d1, d2, up, col, cv1, cv2) => flat.strip(P(a0, d1, up, col, cv1), P(c0, d1, up, col, cv1), P(c0, d2, up, col, cv2), P(a0, d2, up, col, cv2));
        const fade = (d1, col1, d2, col2, up) => { const q = [P(a0, d1), P(c0, d1), P(c0, d2), P(a0, d2)]; flat.dtriC(q[0][0], q[0][1], col1, q[1][0], q[1][1], col1, q[2][0], q[2][1], col2, groundAt, up); flat.dtriC(q[0][0], q[0][1], col1, q[2][0], q[2][1], col2, q[3][0], q[3][1], col2, groundAt, up); };
        const r = hash(Math.round(x * 3) + Math.round(z * 7) * 31);
        if (hard) {
          flat.fr = [x1, z1, ux, uz, nx, nz, 0, 0]; const base = pv ? PRIO.pave + 1.05 : PRIO.plaza + 0.3, W1 = 0.5, dark = ftA.copy(stone).multiplyScalar(0.5);
          flat.layer = setts ? TL.bricks : TL.path; flat.prio = base; strip(0.26, W1, y + 0.003, stone); fade(0, dark, 0.26, stone, y + 0.003);
          flat.layer = -1; flat.prio = base + 0.1; strip(W1, W1 + 0.018, y + 0.004, FT_DARK);                          // the joint the slabs are cut to
          if (!setts) for (let t = Math.ceil(a / 1.6) * 1.6; t < c; t += 1.6) flat.dquad(...P(t - 0.006, 0.1).slice(0, 2), ...P(t + 0.006, 0.1).slice(0, 2), ...P(t + 0.006, W1).slice(0, 2), ...P(t - 0.006, W1).slice(0, 2), groundAt, y + 0.004, FT_DARK);
          if (r < 0.4) { flat.layer = TL.grass; flat.prio = base + 0.15; flat.fr = null; strip(0.05, 0.3, y + 0.006, FT_MOSS, 0.62, 0.05); }   // moss creeping out of the corner
        } else {
          flat.fr = null; flat.layer = TL.sand; flat.prio = PRIO.creep; const dark = ftA.copy(earth).multiplyScalar(0.45);
          fade(0, dark, 0.3, earth, y + 0.008); const e0 = first ? a - 0.62 : a, e1 = last ? c + 0.62 : c;   // mitred, so two beds meet round a corner
          flat.strip(P(a0, 0.3, y + 0.008, earth, 1), P(c0, 0.3, y + 0.008, earth, 1), P(e1, 0.62, y + 0.008, earth, 0), P(e0, 0.62, y + 0.008, earth, 0));
        }
      });
    }
    flat.layer = l0; flat.prio = p0; flat.fr = f0;
  }
  // the footing: a low step of stone in front of the base course, its top edge bevelled, on the slope of the ground
  function wallFoot(geo, b, plH, col, doors, shop, K, idx) {
    const hi = shop ? 0.035 : 0.13, bv = shop ? 0.02 : 0.055, face = ftA.copy(col).lerp(FT_STONE[0], 0.45), low = ftB.copy(face).multiplyScalar(0.42), top = ftC.copy(face).lerp(WHITE1, 0.22), hh = idx * 71 + Math.round(b.cz);
    const put = (a, c, d, colr, n) => { geo.vert(a[0], a[1], a[2], n[0], n[1], n[2], colr, 0, 0); };
    let well = hash(hh + 1) < 0.4 && !shop;
    footRuns(b, (w, a, c, x, z, first, last) => {
      const { x1, z1, ux, uz, nx, nz, L, i } = w, door = doors && doors.find(d => d.i === i), D = DB + 0.085, D2 = DB + 0.028;
      const runs = [], d0 = door ? door.a - 0.78 : 0, d1 = door ? door.a + 0.78 : 0, aa = first ? -D : a, cc = last ? L + D : c;
      if (!door || cc <= d0 || aa >= d1) runs.push([aa, cc]); else { if (d0 - aa > 0.05) runs.push([aa, d0]); if (cc - d1 > 0.05) runs.push([d1, cc]); }
      const gy = (t, d) => curbY(x1 + ux * t + nx * d, z1 + uz * t + nz * d), pt = (t, d, y) => [x1 + ux * t + nx * d, y, z1 + uz * t + nz * d];
      for (const [t0, t1] of runs) {
        const y0 = gy(Math.max(0.05, Math.min(L - 0.05, t0)), D + 0.05), y1 = gy(Math.max(0.05, Math.min(L - 0.05, t1)), D + 0.05), bury = paveAt(x + nx * 0.25, z + nz * 0.25) ? 0.1 : 0.02, cap = b.base + plH - 0.1; if (y0 + hi > cap && y1 + hi > cap) continue;
        const A = [pt(t0, D, y0 - bury), pt(t1, D, y1 - bury), pt(t1, D, Math.min(cap, y1 + hi)), pt(t0, D, Math.min(cap, y0 + hi))], B = [pt(t1, D2, Math.min(cap, y1 + hi) + bv), pt(t0, D2, Math.min(cap, y0 + hi) + bv)], N = [nx, 0, nz], M = [nx * 0.7, 0.7, nz * 0.7];
        // wound like the walls: dark at the ground, pale on the bevel
        put(A[0], 0, 0, low, N); put(A[1], 0, 0, low, N); put(A[2], 0, 0, face, N); put(A[0], 0, 0, low, N); put(A[2], 0, 0, face, N); put(A[3], 0, 0, face, N);
        put(A[3], 0, 0, top, M); put(A[2], 0, 0, top, M); put(B[0], 0, 0, face, M); put(A[3], 0, 0, top, M); put(B[0], 0, 0, face, M); put(B[1], 0, 0, face, M);
      }
      if (!K) return;
      for (let k = 0, kn = Math.max(1, Math.round((c - a) / 2.4)); k < kn; k++) plant(w, door, a + (c - a) * k / kn, a + (c - a) * (k + 1) / kn, gy);
    });
    function plant(w, door, a, c, gy) {   // what stands along the foot: a light well, weeds
      const { x1, z1, ux, uz, nx, nz, i } = w, D = DB + 0.085, mid = (a + c) / 2, x = x1 + ux * mid, z = z1 + uz * mid, near = door && Math.abs(mid - door.a) < 2.6, r = hash(hh + Math.round(x * 5) + Math.round(z * 3)), ox = x + nx * (D + 0.02), oz = z + nz * (D + 0.02), yaw = Math.atan2(-nx, -nz); if (near) return;
      const slope = Math.abs(gy(mid - 0.5, 0.5) - gy(mid + 0.5, 0.5));
      if (well && slope < 0.05 && paveAt(x + nx * 0.5, z + nz * 0.5) && c - a > 1.4 && r < 0.6) { well = false; kitPut(K, idx, 'well', ox, gy(mid, 0.45), oz, yaw, 1, 1, 1); }
      else if (r < (shop ? 0.12 : 0.42)) { const t = a + (c - a) * hash(hh + i * 7 + Math.round(x)); if (!door || Math.abs(t - door.a) > 1.1) kitPut(K, idx, 'weeds', x1 + ux * t + nx * (D + 0.03), gy(t, D + 0.03) - 0.01, z1 + uz * t + nz * (D + 0.03), yaw + (r > 0.2 ? 0.2 : -0.15), 0.8 + r * 1.3, 0.75 + r, 1); }
    }
  }
  function footGeos(out) {
    const put = (n, fn) => { const m = new Merge(); fn(m); out[n] = shared(m.build()); };
    // what the Montreal staircase (tools/city_models.py stair, the same path) gets on top: a steel nosing and a bracket under every
    // tread, a middle rail with diamonds, newels with a ball at the foot, ties to the wall; and the stone it lands on
    const path = t => [-t * 4.1, 3.3 * (1 - t), -(0.55 + 0.75 * Math.max(0, t - 0.45) ** 1.6)];
    const edge = (t, s, dy) => { const a = path(Math.max(0, t - 0.02)), b = path(Math.min(1, t + 0.02)), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), p = path(t); return [p[0] + dz / L * s, p[1] + (dy || 0), p[2] - dx / L * s, dx / L, dz / L]; };
    put('stairx', m => {
      const W1 = 0xffffff, go = (a, b, r, r2) => seg(m, STICK, W1, a[0], a[1], a[2], b[0], b[1], b[2], r, r2); m.as(3);
      for (let i = 0; i < 15; i++) {
        const t = (i + 0.7) / 15, y = 3.3 - (i + 1) * 3.3 / 16, a = edge(t, -0.46), b = edge(t, 0.46), sh = (p, o, yy) => [p[0] + p[3] * o, yy, p[2] + p[4] * o];
        go(sh(a, 0.15, y - 0.004), sh(b, 0.15, y - 0.004), 0.034, 0.052); go(sh(a, -0.13, y - 0.012), sh(b, -0.13, y - 0.012), 0.02, 0.03);
        for (const p of [a, b]) go(sh(p, -0.1, y - 0.13), sh(p, 0.12, y - 0.02), 0.016, 0.03);
      }
      for (const s of [-0.46, 0.46]) {
        for (let i = 0; i < 8; i++) { go(edge(i / 8, s, 0.47), edge((i + 1) / 8, s, 0.47), 0.02, 0.014); go(edge(i / 8, s, 0.03), edge((i + 1) / 8, s, 0.03), 0.02, 0.014); }
        for (let i = 0; i < 11; i++) { const t = (i + 1) / 12, d = 0.028, T = edge(t, s, 0.86), B = edge(t, s, 0.54), l = edge(t - d, s, 0.7 - d * 3.3), r = edge(t + d, s, 0.7 + d * 3.3); if (i % 2) for (const [p, q] of [[T, l], [l, B], [B, r], [r, T]]) go(p, q, 0.012); else { go(edge(t, s, 0.04), edge(t, s, 0.92), 0.014); m.add(SPHERE, W1, B[0], B[1] + 0.16, B[2], 0, 0, 0, 0.045, 0.08, 0.045); } }
        const f = edge(1, s, 0); m.box(0.06, 1.04, 0.06, W1, f[0], 0.52, f[2]); m.box(0.1, 0.06, 0.1, W1, f[0], 0.03, f[2]); m.box(0.085, 0.03, 0.085, W1, f[0], 1.05, f[2]); m.add(SPHERE, W1, f[0], 1.12, f[2], 0, 0, 0, 0.12, 0.12, 0.12);
      }
      for (const t of [0.16, 0.42]) { const p = edge(t, 0.46, -0.1), q = edge(t, -0.46, -0.1), w = Math.abs(p[2]) < Math.abs(q[2]) ? p : q; go(w, [w[0], w[1], 0], 0.035); m.box(0.12, 0.12, 0.02, W1, w[0], w[1], -0.01); }
    });
    put('stairpad', m => { const p = path(1); m.box(0.62, 0.09, 1.26, 0xaaa396, p[0] - 0.05, 0.012, p[2]); m.box(0.56, 0.012, 1.2, 0xbdb6a9, p[0] - 0.05, 0.06, p[2]); m.box(0.012, 0.003, 1.2, 0x6b665e, p[0] - 0.05, 0.0675, p[2]); });
    put('weeds', m => {   // a dandelion, grass and clover out of the joint
      m.as(8); const leaf = (x, z, a, len, up, w, col) => { let px = x, py = 0, pz = z; for (let i = 0; i < 3; i++) { const e = up * (1 - i * 0.42), l = len / 3, qx = px + Math.sin(a) * Math.cos(e) * l, qy = py + Math.sin(e) * l, qz = pz - Math.abs(Math.cos(a)) * Math.cos(e) * l; seg(m, STICK, col, px, py, pz, qx, qy, qz, w * (1 - i * 0.28), 0.006); px = qx; py = qy; pz = qz; } return [px, py, pz]; };
      for (let i = 0; i < 9; i++) leaf((i - 4) * 0.045, -0.01 - (i % 3) * 0.012, (i - 4) * 0.35, 0.16 + (i * 7 % 5) * 0.03, 1.25, 0.013, [0x7fa24a, 0x6b9140, 0x94b057][i % 3]);
      for (let i = 0; i < 6; i++) leaf(-0.3, -0.03, (i - 2.5) * 0.75, 0.15, 0.5, 0.035, 0x55823a);
      leaf(-0.3, -0.03, 0.2, 0.2, 1.45, 0.009, 0x86a558); m.as(null); m.add(SPHERE, 0xffcf2e, -0.29, 0.2, -0.06, 0, 0, 0, 0.055, 0.035, 0.055);
      m.as(8); for (let i = 0; i < 8; i++) m.add(SPHERE, i % 2 ? 0x5d8f3f : 0x76a54e, 0.3 + (i % 4 - 1.5) * 0.05, 0.03 + (i % 3) * 0.012, -0.03 - (i >> 2) * 0.05, 0, i, 0, 0.06, 0.016, 0.06); m.as(null);
    });
    put('shoe', m => {   // the elbow under a downpipe, its stone and the little grated gully
      m.as(3); seg(m, STICK, 0x3a3d42, 0, 0.34, -0.17, 0, 0.16, -0.17, 0.1); seg(m, STICK, 0x3a3d42, 0, 0.19, -0.16, 0, 0.09, -0.3, 0.1); m.box(0.13, 0.03, 0.13, 0x4a4e55, 0, 0.35, -0.17); m.as(null);
      m.box(0.36, 0.05, 0.42, 0xa09a8e, 0, 0.012, -0.4); m.box(0.22, 0.012, 0.3, 0x6e6a62, 0, 0.034, -0.42); m.as(3); for (let i = 0; i < 5; i++) m.box(0.022, 0.014, 0.24, 0x50545c, -0.08 + i * 0.04, 0.041, -0.43); m.as(null);
    });
    put('well', m => {   // a cellar's light well in the pavement: a stone frame, dark below, an iron grate over it
      m.box(1.24, 0.04, 0.62, 0xa8a297, 0, 0.004, -0.31); m.box(1.06, 0.042, 0.44, 0x15161a, 0, 0.0055, -0.31); m.as(3); for (let i = 0; i < 17; i++) m.box(0.02, 0.018, 0.44, 0x3c4048, -0.51 + i * 0.064, 0.026, -0.31); for (const z of [-0.18, -0.44]) m.box(1.06, 0.014, 0.025, 0x4a4e57, 0, 0.026, z); m.as(null);
    });
  }
  function stoop(K, b, d, idx, st) {   // st = the wall's style: boards get wooden steps, brick brick ones, the rest cut stone
    const h = hash(idx * 53 + d.i), hm = hash(idx * 59 + 4); d.mat = st === 4 ? hm < 0.75 ? 'W' : 'S' : st <= 1 ? hm < 0.5 ? 'B' : 'S' : 'S';
    const yaw = Math.atan2(-d.nx, -d.nz), top = b.base + DOOR_Y;
    kitPut(K, idx, 'step' + (d.mat || 'S') + (d.side ? d.side > 0 ? 'L' : 'R' : 'F') + d.steps, d.x, top, d.z, yaw, 1, d.rise / (d.steps * 0.185), 1, STOOPC[Math.floor(h * 4)]);
    K[K.length - 1].push(KIT_I['far' + (d.side ? d.side > 0 ? 'L' : 'R' : 'F') + d.steps], FAR_TINT[d.mat]);
    kitPut(K, idx, h > 0.45 && b.h > 3.4 + DOOR_Y ? 'porch' : 'doorway', d.x, top, d.z, yaw, 1, 1, 1, TRIM[Math.floor(hash(idx * 13 + 7) * TRIM.length)]);
    d.top = top;
    b.stoops = (b.stoops || []).filter(q => q.i !== d.i); b.stoops.push(d);
    if (!b.stoopIx) { b.stoopIx = true; addToBuckets(stoopB, b.x0 - 4, b.z0 - 4, b.x1 + 4, b.z1 + 4, b); }
  }
  // the pieces: origin = the door's sill at the wall, looking along -z (so out of the wall = -z, along it = -x)
  // 2026-12-31 (the user: "upgrade the model of the stairs into buildings, more detail from all sides"): S cut stone, B brick with
  // stone treads, W wood. Treads with a round nosing over set-back risers, cheek walls of laid blocks (or wooden stringers and
  // lattice), a coping, newels with a ball or a flower urn, railings with bars a hand apart, a handrail that curls at the foot,
  // a boot scraper, a drain. s = metres along the flight (0 = the wall, or the middle of the door), t = across it.
  const BALL = new THREE.IcosahedronGeometry(0.5, 0).toNonIndexed();   // small knobs: 20 faces, not 80
  function stepGeos(out) {
    const dy = 0.185, land = 0.75, IR = 0x24262b, put = (n, fn) => { const m = new Merge(); fn(m); out[n] = shared(m.build()); };
    const PAL = { S: { body: 0x7d776d, blk: [0xa29b8e, 0x989184, 0xaca597, 0x918a7d], lip: 0xb9b3a6, ris: 0x86807a, cw: 0.4, ch: 0.2 }, B: { body: 0x9d958a, blk: [0x9a4f3b, 0x8a4331, 0xa85b44, 0x7c3d30], lip: 0xb9b3a6, ris: 0x8e4a38, cw: 0.24, ch: 0.095 }, W: { lip: 0xb08d63, lip2: 0xa58259, ris: 0xece6d8, wh: 0xf4efe3, dark: 0x3a332b } };
    for (const M of 'SBW') for (let n = 1; n <= STEPS; n++) for (const [L, side] of [['F', 0], ['L', 1], ['R', -1]]) put('step' + M + L + n, m => {
      const C = PAL[M], S0 = side ? -0.62 : 0, S1 = side ? 0.62 : land, E = S1 + (n - 1) * 0.27, yb = -dy * (n - 1), bot = -n * dy - 0.07,   // they end just in the ground (footLine says why)
        T0 = side ? 0 : -0.62, T1 = side ? land : 0.62;
      const at = (s, t, y) => side ? [-side * s, y, -t] : [-t, y, -s];
      const box = (s0, s1, y0, y1, t0, t1, col) => { const c = at((s0 + s1) / 2, (t0 + t1) / 2, (y0 + y1) / 2), a = s1 - s0, b = t1 - t0; m.add(UNIT_BOX, col, c[0], c[1], c[2], 0, 0, 0, side ? a : b, y1 - y0, side ? b : a); };
      const bar = (s, t, y, s2, t2, y2, col, r, r2) => { const a = at(s, t, y), b = at(s2, t2, y2); seg(m, STICK, col, a[0], a[1], a[2], b[0], b[1], b[2], r, r2); };
      const prism = (pts, t0, t1, col) => {   // a plate cut to the outline pts [[s, y]...], from t0 to t1 across
        const sh = new THREE.Shape(); pts.forEach(([s, y], i) => sh[i ? 'lineTo' : 'moveTo'](side ? -side * s : s, y));
        m.add(new THREE.ExtrudeGeometry(sh, { depth: t1 - t0, bevelEnabled: false }), col, side ? 0 : -t1, 0, side ? -t1 : 0, 0, side ? 0 : Math.PI / 2, 0);
      };
      const nose = (s, y, t0, t1, col) => { const c = at(s, (t0 + t1) / 2, y); m.add(CYL8, col, c[0], c[1], c[2], side ? Math.PI / 2 : 0, 0, side ? 0 : Math.PI / 2, 0.05, t1 - t0, 0.05); };
      const lineY = s => s <= S1 ? 0 : -dy * (s - S1) / 0.27, wood = M === 'W', iron = () => m.as(3), plain = () => m.as(null);
      // which edges have a side wall: both of a straight flight; the outer one and the far end of a flight along the wall
      const cheeks = side ? [[T1, T1 + 0.14, 1]] : [[T0 - 0.14, T0, -1], [T1, T1 + 0.14, 1]];
      // --- the steps
      if (wood) {
        m.as(10);
        for (let k = 0; k < n; k++) {
          m.as(10); const a = k ? S1 + (k - 1) * 0.27 : S0, c = k ? a + 0.27 : S1, y = -dy * k, w = (c - a + (k ? 0.03 : 0)) / (k ? 2 : 5);
          for (let i = 0; i < (k ? 2 : 5); i++) box(a + i * w + (i ? 0.004 : 0), a + (i + 1) * w - 0.004 + (i === (k ? 1 : 4) ? 0.034 : 0), y - 0.036, y, T0 - 0.02, T1 + 0.02, i % 2 ? C.lip : C.lip2);
          nose(c + 0.03, y - 0.018, T0 - 0.02, T1 + 0.02, C.lip); plain();
          box(c - 0.03, c - 0.008, y - dy - (k === n - 1 ? 0.07 : 0), y - 0.036, T0, T1, C.ris);
        }
        box(S0 + 0.02, S1 - 0.06, bot, -0.06, T0 + 0.08, T1 - 0.08, C.dark);   // the dark under the boards
      } else {
        for (let k = 0; k < n; k++) {
          const a = k ? S1 + (k - 1) * 0.27 : S0, c = k ? a + 0.27 : S1, y = -dy * k;
          box(a - 0.02, c - 0.02, bot, y - 0.055, T0, T1, C.ris);                                            // the riser, set back
          box(a, c + 0.012, y - 0.055, y, T0 - 0.004, T1 + 0.004, C.lip); nose(c + 0.012, y - 0.0275, T0, T1, C.lip);
          box(c - 0.021, c - 0.017, y - 0.078, y - 0.055, T0, T1, 0x4e4a44);                                     // the shadow under the lip
          const tm = (T0 + T1) / 2; if (k) box(a + 0.03, c - 0.01, y, y + 0.003, tm - 0.24, tm + 0.2, 0xbeb8ab);         // worn pale where everybody treads
          if (M === 'S' && k && k % 2) box(a + 0.02, c + 0.036, y - 0.053, y + 0.002, tm + 0.31 - 0.004, tm + 0.31 + 0.004, 0x6b665e);   // the joint between two stones
        }
        const sm = (S0 + S1) / 2, tm = (T0 + T1) / 2; box(S0 + 0.02, S1, 0, 0.002, tm - 0.004, tm + 0.004, 0x6b665e); box(sm - 0.004, sm + 0.004, 0, 0.002, T0, T1, 0x6b665e);
      }
      // --- the cheeks: a dark core with laid blocks standing out of it, a sloping coping on top
      const face = (t0, t1, d) => {   // blocks on the outer face of one cheek
        const tf = d > 0 ? t1 : t0, rows = Math.ceil((0.06 - bot) / C.ch);
        for (let r = 0; r < rows; r++) {
          const y0 = bot + r * C.ch, y1 = y0 + C.ch - 0.012; 
          for (let q = -1, SA = S0 - (side ? 0.14 : 0), s = SA - (r % 2) * C.cw / 2; s < E; s += C.cw, q++) {
            const a = Math.max(SA, s), c = Math.min(E, s + C.cw - 0.012), hi = Math.max(lineY(a), lineY(c)), low = Math.min(lineY(a), lineY(c)); if (c - a < 0.05 || y0 + 0.03 > low + 0.05) continue;
            box(a, c, y0, Math.min(y1, low + 0.05), d > 0 ? tf - 0.01 : tf - 0.013, d > 0 ? tf + 0.013 : tf + 0.01, C.blk[(r * 7 + q * 3 + 21) % 4]); if (hi === low && y1 > hi) break;
          }
        }
      };
      const pier = (s, t, y) => {   // the newel at the foot: a block with a cap, and a ball or an urn of flowers on it
        const h = 0.5; box(s - 0.11, s + 0.11, bot, y + h, t - 0.11, t + 0.11, M === 'B' ? C.blk[0] : C.blk[2]); box(s - 0.135, s + 0.135, bot, y - dy + 0.1, t - 0.135, t + 0.135, C.lip);
        box(s - 0.145, s + 0.145, y + h, y + h + 0.05, t - 0.145, t + 0.145, C.lip); box(s - 0.11, s + 0.11, y + h + 0.05, y + h + 0.08, t - 0.11, t + 0.11, C.blk[1]);
        if (M === 'B') for (let r = 1; r < 5; r++) box(s - 0.112, s + 0.112, y + h - r * 0.1, y + h - r * 0.1 + 0.01, t - 0.112, t + 0.112, C.body);
        const [x, , z] = at(s, t, 0), Y = y + h + 0.08;
        if (n % 2) { m.add(CYL, C.blk[1], x, Y + 0.02, z, 0, 0, 0, 0.12, 0.04, 0.12); m.add(SPHERE, C.lip, x, Y + 0.12, z, 0, 0, 0, 0.2, 0.2, 0.2); }
        else { m.add(CYL, C.lip, x, Y + 0.025, z, 0, 0, 0, 0.13, 0.05, 0.13); m.add(CONE, C.lip, x, Y + 0.1, z, Math.PI, 0, 0, 0.28, 0.22, 0.28); m.add(CYL, C.lip, x, Y + 0.17, z, 0, 0, 0, 0.27, 0.035, 0.27);
          m.as(8); for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.075 : 0; m.add(SPHERE, i % 2 ? 0x4f8a3c : 0x67a048, x + Math.cos(a) * r, Y + 0.23 + (i % 3) * 0.02, z + Math.sin(a) * r, 0, a, 0, 0.13, 0.11, 0.13); } plain();
          for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4, r = 0.04 + 0.06 * (i % 2); m.add(BALL, [0xe8485a, 0xffd24a, 0xf58ab0][i % 3], x + Math.cos(a) * r, Y + 0.3 + (i % 3) * 0.015, z + Math.sin(a) * r, 0, 0, 0, 0.05, 0.045, 0.05); } }
      };
      const H = 0.86, CP = wood ? 0 : 0.1;   // CP: how far the coping stands above the treads' line
      const rail = (t, far) => {   // a railing from the wall (or the far end) down to the foot
        const a = far == null ? S0 + (side ? 0 : 0.05) : far, col = wood ? C.wh : IR, r = wood ? 0.075 : 0.05, e = E - (wood ? 0.02 : 0.04); if (!wood) iron();
        bar(a, t, H, S1, t, H, col, r, 0.03); bar(a, t, CP + 0.07, S1, t, CP + 0.07, col, wood ? 0.05 : 0.022);
        if (n > 1) { bar(S1, t, H, e, t, lineY(e) + H, col, r, 0.03); bar(S1, t, CP + 0.07, e, t, lineY(e) + CP + 0.07, col, wood ? 0.05 : 0.022); }
        const cnt = Math.max(2, Math.round((e - a) / (wood ? 0.13 : 0.12)));
        for (let q = 0; q < cnt; q++) { const s = a + (e - a) * (q + 0.5) / cnt, y = lineY(s); box(s - (wood ? 0.017 : 0.008), s + (wood ? 0.017 : 0.008), y + CP + 0.05, y + H - 0.01, t - (wood ? 0.017 : 0.008), t + (wood ? 0.017 : 0.008), col); if (!wood && q % 3 === 1) { const p = at(s, t, y + 0.52); m.add(BALL, col, p[0], p[1], p[2], 0, 0, 0, 0.045, 0.075, 0.045); } }
        for (const s of side && far == null ? [S0, S1] : [S1]) { const w = wood ? 0.045 : 0.018; box(s - w, s + w, wood ? bot : 0, H + 0.03, t - w, t + w, col); const p = at(s, t, H + 0.06); m.add(BALL, col, p[0], p[1], p[2], 0, 0, 0, wood ? 0.1 : 0.06, wood ? 0.1 : 0.06, wood ? 0.1 : 0.06); }
        const ye = lineY(e); if (wood) { box(e - 0.05, e + 0.05, bot, ye + H + 0.08, t - 0.05, t + 0.05, col); box(e - 0.068, e + 0.068, ye + H + 0.08, ye + H + 0.105, t - 0.068, t + 0.068, col); const p = at(e, t, ye + H + 0.15); m.add(BALL, col, p[0], p[1], p[2], 0, 0, 0, 0.11, 0.11, 0.11); box(e - 0.062, e + 0.062, ye - dy - 0.02, ye - dy + 0.12, t - 0.062, t + 0.062, col); }
        else { let s = e, y = ye + H; for (const [a1, l] of [[0, 0.09], [-0.7, 0.05], [-1.6, 0.05], [-2.6, 0.05], [-3.6, 0.04]]) { const s2 = s + Math.cos(a1) * l, y2 = y + Math.sin(a1) * l; bar(s, t, y, s2, t, y2, col, r * 0.8, 0.026); s = s2; y = y2; } }   // it curls under itself
        plain();
      };
      for (const [t0, t1, d] of cheeks) {
        const tm = (t0 + t1) / 2, out = [[S0, bot], [E, bot], [E, yb + 0.06], [S1, 0.06], [S0, 0.06]];
        if (n === 1) out.splice(2, 1);
        if (wood) {
          if (n > 1) prism([[S1 - 0.02, -0.04], [S1 - 0.02, -0.34], [E, yb - 0.3 - 0.04], [E + 0.01, yb - 0.04]], d > 0 ? T1 - 0.01 : T0 - 0.03, d > 0 ? T1 + 0.03 : T0 + 0.01, C.wh);   // the stringer
          const tf = d > 0 ? T1 : T0; box(S0, S1 + 0.02, -0.2, -0.036, tf - 0.02, tf + 0.02, C.wh);
          // lattice under the landing
          const lo = bot, hi = -0.2; if (n > 1) for (const k of [1, -1]) for (let s = S0 - (hi - lo); s < S1 + (hi - lo); s += 0.13) { let a = s, c = s + (hi - lo), ya = k > 0 ? lo : hi, yc = k > 0 ? hi : lo; const g = (yc - ya) / (c - a); if (a < S0) { ya += (S0 - a) * g; a = S0; } if (c > S1) { yc -= (c - S1) * g; c = S1; } if (c - a > 0.04) bar(a, tf + 0.004 * k * d, ya, c, tf + 0.004 * k * d, yc, C.wh, 0.026, 0.01); }
          plain();
        } else {
          prism(out, t0, t1, C.body); face(t0, t1, d);
          box(S0, S1, 0.06, CP, t0 - 0.02, t1 + 0.02, C.lip);
          if (n > 1) prism([[S1, 0.06], [E, yb + 0.06], [E, yb + CP], [S1, CP]], t0 - 0.02, t1 + 0.02, C.lip);
          pier(E + 0.04, tm, yb);
        }
        if (n > 1 || side) rail(wood ? (d > 0 ? T1 - 0.03 : T0 + 0.03) : tm);
        if (!wood && n > 2) { const [x, , z] = at((S0 + S1) / 2 + 0.1, d > 0 ? t1 + 0.012 : t0 - 0.012, 0), rx = side ? Math.PI / 2 : 0, rz = side ? 0 : Math.PI / 2; m.add(CYL8, C.lip, x, -dy * n + 0.14, z, rx, 0, rz, 0.13, 0.03, 0.13); m.add(CYL8, 0x17181a, x, -dy * n + 0.14, z, rx, 0, rz, 0.085, 0.036, 0.085); }   // where the rain runs out
      }
      if (side) {   // the far end of a landing along the wall
        const t1 = T1 + 0.14; if (!wood) { box(S0 - 0.14, S0, bot, 0.06, 0, t1, C.body); box(S0 - 0.16, S0, 0.06, CP, 0, t1 + 0.02, C.lip); for (let r = 0; r < Math.ceil((0.05 - bot) / C.ch); r++) for (let t = -(r % 2) * C.cw / 2, q = 0; t < t1; t += C.cw, q++) { const a = Math.max(0, t), c = Math.min(t1, t + C.cw - 0.012), y = bot + r * C.ch; if (c - a > 0.05) box(S0 - 0.153, S0 - 0.13, y, Math.min(0.05, y + C.ch - 0.012), a, c, C.blk[(r * 5 + q * 3) % 4]); } }
        const s = wood ? S0 + 0.03 : S0 - 0.07, col = wood ? C.wh : IR, r = wood ? 0.017 : 0.008; if (wood) { box(S0 - 0.02, S0 + 0.02, -0.2, -0.036, 0, T1, C.wh); box(S0, S0 + 0.03, bot, -0.2, 0, T1, C.ris); } else iron();
        const te = wood ? T1 - 0.03 : T1 + 0.07; bar(s, 0.03, H, s, te, H, col, wood ? 0.075 : 0.05, 0.03); bar(s, 0.03, CP + 0.07, s, te, CP + 0.07, col, wood ? 0.05 : 0.022);
        for (let q = 0; q < 6; q++) { const t = 0.05 + (te - 0.05) * (q + 0.5) / 6; box(s - r, s + r, CP + 0.05, H - 0.01, t - r, t + r, col); } plain();
      }
      // a boot scraper on the landing beside the door
      { const s = side ? S0 + 0.12 : 0.3, t = side ? T1 - 0.16 : T1 - 0.1; iron(); for (const o of [-0.07, 0.07]) { box(s + (side ? o : 0) - 0.008, s + (side ? o : 0) + 0.008, 0, 0.13, t + (side ? 0 : o * 0.4) - 0.008, t + (side ? 0 : o * 0.4) + 0.008, IR); } if (side) box(s - 0.075, s + 0.075, 0.07, 0.085, t - 0.012, t + 0.012, IR); else box(s - 0.012, s + 0.012, 0.07, 0.085, t - 0.03, t + 0.03, IR); plain(); }
    });
    // the same flights seen from across the street: the same outline, few triangles
    for (let n = 1; n <= STEPS; n++) for (const [L, side] of [['F', 0], ['L', 1], ['R', -1]]) put('far' + L + n, m => {
      const S0 = side ? -0.62 : 0, S1 = side ? 0.62 : land, E = S1 + (n - 1) * 0.27, bot = -n * dy - 0.07, T0 = side ? 0 : -0.62, T1 = side ? land : 0.62;
      const at = (s, t, y) => side ? [-side * s, y, -t] : [-t, y, -s], box = (s0, s1, y0, y1, t0, t1, col) => { const c = at((s0 + s1) / 2, (t0 + t1) / 2, (y0 + y1) / 2); m.add(UNIT_BOX, col, c[0], c[1], c[2], 0, 0, 0, side ? s1 - s0 : t1 - t0, y1 - y0, side ? t1 - t0 : s1 - s0); };
      for (let k = 0; k < n; k++) { const a = k ? S1 + (k - 1) * 0.27 : S0, c = k ? a + 0.27 : S1, y = -dy * k; box(a, c, bot, y - 0.05, T0, T1, 0x8f887c); box(a, c + 0.03, y - 0.05, y, T0, T1, 0xb9b3a6);
        for (const t of side ? [T1 + 0.07] : [T0 - 0.07, T1 + 0.07]) { box(a, c, bot, y + 0.07, t - 0.07, t + 0.07, 0xa29b8e); for (const s of k ? [(a + c) / 2] : [a + 0.1, (a + c) / 2, c - 0.1]) box(s - 0.012, s + 0.012, y, y + 0.86, t - 0.012, t + 0.012, 0x24262b); } }
      for (const t of side ? [T1 + 0.07] : [T0 - 0.07, T1 + 0.07]) { const p = at(S0, t, 0.86), q = at(S1, t, 0.86), r = at(E, t, 0.86 - dy * (n - 1)); seg(m, STICK, 0x24262b, p[0], p[1], p[2], q[0], q[1], q[2], 0.045); if (n > 1) seg(m, STICK, 0x24262b, q[0], q[1], q[2], r[0], r[1], r[2], 0.045); box(E - 0.07, E + 0.15, bot, -dy * (n - 1) + 0.55, t - 0.11, t + 0.11, 0xa29b8e); box(E - 0.04, E + 0.12, -dy * (n - 1) + 0.55, -dy * (n - 1) + 0.75, t - 0.08, t + 0.08, 0xb9b3a6); }
      if (side) box(S0 - 0.14, S0, bot, 0.1, 0, T1 + 0.14, 0xa29b8e);
    });
    for (const porch of [0, 1]) put(porch ? 'porch' : 'doorway', m => {   // a frame round the wall's own painted door, a mat, a lamp, on some houses a little roof
      const WH = 0xffffff, SH = 0xd9d3c6;
      for (const x of [-0.6, 0.6]) { m.box(0.14, 2.06, 0.08, WH, x, 1.05, -0.04); m.box(0.08, 1.7, 0.1, SH, x, 1.13, -0.05); m.box(0.18, 0.2, 0.13, WH, x, 0.1, -0.065); m.box(0.18, 0.09, 0.13, WH, x, 2.03, -0.065); }
      m.box(1.46, 0.17, 0.12, WH, 0, 2.16, -0.06); m.box(1.56, 0.045, 0.19, WH, 0, 2.265, -0.095); m.box(1.2, 0.05, 0.14, 0xb9b3a6, 0, 0.0, -0.06);
      m.as(6); m.box(0.8, 0.02, 0.46, 0x5d4a38, 0, 0.012, -0.38); m.box(0.7, 0.022, 0.36, 0x8a7050, 0, 0.0135, -0.38); for (const z of [-0.27, -0.49]) m.box(0.66, 0.024, 0.02, 0xb9473a, 0, 0.0145, z); m.as(null);
      m.as(3); m.box(0.07, 0.16, 0.02, 0x2b2d31, 0.84, 1.78, -0.012); m.box(0.02, 0.02, 0.14, 0x2b2d31, 0.84, 1.84, -0.08); m.add(CONE, 0x2b2d31, 0.84, 1.83, -0.15, 0, 0, 0, 0.17, 0.09, 0.17); m.box(0.1, 0.02, 0.1, 0x2b2d31, 0.84, 1.6, -0.15); for (const x of [-0.045, 0.045]) for (const z of [-0.045, 0.045]) m.box(0.01, 0.18, 0.01, 0x2b2d31, 0.84 + x, 1.7, -0.15 + z); m.as(9); m.box(0.075, 0.16, 0.075, 0xffe2a0, 0.84, 1.7, -0.15); m.as(null);
      if (porch) {
        m.box(1.76, 0.07, 0.74, WH, 0, 2.4, -0.37); m.box(1.86, 0.05, 0.8, SH, 0, 2.455, -0.4); m.box(1.94, 0.03, 0.85, 0x55504a, 0, 2.495, -0.425);
        for (const x of [-0.72, 0.72]) { m.box(0.08, 0.5, 0.05, WH, x, 2.13, -0.025); for (let i = 0; i < 5; i++) { const a = i / 5 * 1.5, c = (i + 1) / 5 * 1.5; seg(m, STICK, WH, x, 1.93 + 0.42 * Math.sin(a), -0.04 - 0.5 * (1 - Math.cos(a)), x, 1.93 + 0.42 * Math.sin(c), -0.04 - 0.5 * (1 - Math.cos(c)), 0.055); } m.add(SPHERE, SH, x, 1.88, -0.05, 0, 0, 0, 0.09, 0.12, 0.09); }
        for (let i = 0; i < 9; i++) m.box(0.07, 0.05, 0.05, WH, -0.76 + i * 0.19, 2.345, -0.7);
      }
    });
  }
  // how high the steps are at (x, z) over the world's zero, or -Infinity
  function stoopAt(x, z) {
    const l = stoopB.get(bkey(x, z)); let y = -Infinity;
    if (l) for (const b of l) if (!b.gone && x > b.x0 - 4 && x < b.x1 + 4 && z > b.z0 - 4 && z < b.z1 + 4) for (const d of b.stoops) {
      const dx = x - d.x, dz = z - d.z, a = dx * d.ux + dz * d.uz, e = dx * d.nx + dz * d.nz; if (e < -0.05) continue;
      const out = d.side ? (e <= d.land ? a * d.side : 99) : Math.abs(a) <= 0.62 ? e - d.land : 99;   // metres past the landing
      const k = d.side ? out < -0.62 ? 99 : out <= 0.62 ? 0 : Math.ceil((out - 0.62) / 0.27) : out <= 0 ? 0 : Math.ceil(out / 0.27);
      if (k < d.steps) y = Math.max(y, d.top - d.rise / d.steps * k);
    }
    return y;
  }
  W.stoops = () => { const o = new Set(); for (const l of stoopB.values()) for (const b of l) for (const q of b.stoops) o.add(q); return [...o]; };   // front doors with steps: {x, z, nx, nz, side, rise} (tests, pictures)
  const aoA = new THREE.Color(), aoC = new THREE.Color(), corA = new THREE.Color(), plinthC = new THREE.Color(), stoneGrey = new THREE.Color(0x77736c);
  // Facade style for cft-gfx (high quality): 0 red brick, 1 buff brick, 2 stucco, 3 concrete panels, 4 lap siding,
  // 5 greystone, 6 glass curtain wall. Towers get glass or concrete, houses siding or brick, the rest follows the colour.
  const fsHSL = {};
  function facadeStyle(b, idx, wc) {
    const r = hash(idx * 13 + Math.round(b.cx + b.cz * 3));
    wc.getHSL(fsHSL);
    if (b.h > 28) return r < 0.55 ? 6 : 3;
    if (b.h > 16 && r < 0.25) return r < 0.12 ? 6 : 3;
    if (b.g) return r < 0.45 ? 4 : fsHSL.h < 0.07 || fsHSL.h > 0.94 ? 0 : 1;
    const warm = fsHSL.h < 0.08 || fsHSL.h > 0.93;
    if (fsHSL.s < 0.14) return r < 0.5 ? 5 : r < 0.75 ? 3 : 2;
    if (warm && fsHSL.s > 0.25) return r < 0.8 ? 0 : 5;
    if (fsHSL.h < 0.17) return r < 0.5 ? 1 : r < 0.7 ? 0 : 2;
    return r < 0.55 ? 2 : r < 0.8 ? 1 : 4;
  }
  // A ledge around a building at height y (a roof cornice, or the line above the shopfronts): sticks out o metres, h tall.
  // Goes in the roofs geometry (plain colours, no window texture). High quality only.
  function cornice(geo, p, y, col, o, h) {
    const n = p.length / 2, yb = y - h;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1];
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
      if (L < 0.6) continue;
      const nx = -dz / L, nz = dx / L, ox = nx * o, oz = nz * o, ex = dx / L * o, ez = dz / L * o;  // stretched along the edge so the corners close
      const ax = x1 + ox - ex, az = z1 + oz - ez, bx = x2 + ox + ex, bz = z2 + oz + ez;
      geo.vert(ax, yb, az, nx, 0, nz, col); geo.vert(bx, yb, bz, nx, 0, nz, col); geo.vert(bx, y, bz, nx, 0, nz, col);
      geo.vert(ax, yb, az, nx, 0, nz, col); geo.vert(bx, y, bz, nx, 0, nz, col); geo.vert(ax, y, az, nx, 0, nz, col);
      geo.quadFlat(x1, z1, x2, z2, bx, bz, ax, az, y, col);
      corA.copy(col).multiplyScalar(0.6);
      geo.flat(x1, z1, x2, z2, bx, bz, yb, corA, true); geo.flat(x1, z1, bx, bz, ax, az, yb, corA, true);
    }
  }
  // A box turned to a wall: centre (cx, cz), u = unit vector along the wall, n = out of it; hl / hd half length / depth.
  function obox(geo, cx, cz, y0, y1, ux, uz, hl, hd, col) {
    const nx = -uz, nz = ux;
    const c = [[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd]].map(q => [cx + ux * q[0] + nx * q[1], cz + uz * q[0] + nz * q[1]]);
    const nrm = [[-nx, -nz], [ux, uz], [nx, nz], [-ux, -uz]];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], [fx, fz] = nrm[i];
      geo.vert(a[0], y0, a[1], fx, 0, fz, col, 0, 0); geo.vert(b[0], y1, b[1], fx, 0, fz, col, 0, 0); geo.vert(b[0], y0, b[1], fx, 0, fz, col, 0, 0);
      geo.vert(a[0], y0, a[1], fx, 0, fz, col, 0, 0); geo.vert(a[0], y1, a[1], fx, 0, fz, col, 0, 0); geo.vert(b[0], y1, b[1], fx, 0, fz, col, 0, 0);
    }
    geo.quadFlat(c[0][0], c[0][1], c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1], y1, col);
    geo.flat(c[0][0], c[0][1], c[1][0], c[1][1], c[2][0], c[2][1], y0, col, true); geo.flat(c[0][0], c[0][1], c[2][0], c[2][1], c[3][0], c[3][1], y0, col, true);
  }
  // Is some other building's footprint at (x, z)? (party walls: no balconies into the neighbours)
  function builtAt(x, z, not) {
    const list = buckets.get(bkey(x, z));
    if (list) for (const b of list) if (b !== not && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inRings(b.rings, x, z)) return true;
    return false;
  }
  // Facade extras (high quality, 2026-11-19): balconies with iron railings and, on some, a Montreal-style outdoor staircase
  // down to the street; window air conditioners; chimneys on pitched roofs. Only on walls that face a street and have no
  // neighbour against them. Drawn in the roofs geometry (cft-gfx roof material: weathered paint on the sides).
  const WHITE1 = new THREE.Color(0xffffff), BAL_SLAB = new THREE.Color(0x9c978d), BAL_IRON = [new THREE.Color(0x24262b), new THREE.Color(0xe9e6df), new THREE.Color(0x2f5d4a)], AC_COL = new THREE.Color(0xd9d8d2), AC_DARK = new THREE.Color(0x5d6066), CHIM = new THREE.Color(0x8a4a38);
  // Real relief at street level (2026-12-15, the user: "build actual city architecture: windows, storefronts"): shopfronts get
  // timber or iron posts between the bays, a moulding under the fascia, a deep cornice over it and swan-neck lamps; most
  // buildings a rainwater pipe down one edge; brick and stone walk-ups without balconies a zigzag iron fire escape.
  const FRONT_COLS = [0x1f3d30, 0x4a1a1c, 0x1c2742, 0x191a1c, 0xb9ae96, 0x5a4632].map(h => new THREE.Color(h)), PIPE_COL = new THREE.Color(0x3a3d42);
  function streetFront(geo, b, idx, st, top, shopBand, r0, floors) {
    const ring = b.rings[0], n = ring.length / 2, fc = FRONT_COLS[Math.floor(hash(idx * 23 + 4) * FRONT_COLS.length)], iron = BAL_IRON[0];
    let pipe = st !== 6 && b.h < 26 && hash(idx * 41 + 2) < 0.75, escape = (st <= 1 || st === 5) && r0 >= 0.42 && r0 < 0.72 && floors >= 3 && floors <= 8 && !b.g;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = ring[2 * i], z1 = ring[2 * i + 1], dx = ring[2 * j] - x1, dz = ring[2 * j + 1] - z1, L = Math.hypot(dx, dz);
      if (L < 4.5) continue;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, mx = x1 + dx / 2, mz = z1 + dz / 2;
      if (builtAt(mx + nx * 1.5, mz + nz * 1.5, b)) continue;
      let street = false;
      for (const k of [3, 6, 9]) if (roadAt(mx + nx * k, mz + nz * k)) { street = true; break; }
      if (!street) continue;
      const bays = Math.max(1, Math.round(L / WIN_W)), cw = L / bays, y0 = b.base;
      // a box on this wall: from a to a2 metres along, y to y2 up, sticking out from d0 to d1
      const on = (a, a2, y, y2, d0, d1, col) => { const c = (a + a2) / 2, d = (d0 + d1) / 2; obox(geo, x1 + ux * c + nx * d, z1 + uz * c + nz * d, y, y2, ux, uz, (a2 - a) / 2, (d1 - d0) / 2, col); };
      if (shopBand && st !== 6) {
        on(0.02, L - 0.02, y0 + 2.78, y0 + 2.86, 0, 0.1, fc);
        on(0, L, y0 + 3.2, y0 + 3.27, 0, 0.26, fc); on(0, L, y0 + 3.27, y0 + 3.33, 0, 0.34, fc);
        for (let q = 0; q <= bays; q++) {
          const a = Math.min(L - 0.14, Math.max(0.14, q * cw));
          on(a - 0.13, a + 0.13, y0 - 0.05, y0 + 0.5, 0, 0.14, fc); on(a - 0.1, a + 0.1, y0 + 0.5, y0 + 2.6, 0, 0.1, fc); on(a - 0.13, a + 0.13, y0 + 2.6, y0 + 2.78, 0, 0.14, fc);
          on(a - 0.09, a + 0.09, y0 + 2.86, y0 + 3.2, 0, 0.2, fc);   // the bracket under the cornice
        }
        for (let q = 0; q < bays; q++) {   // a swan-neck lamp over every bay
          const a = (q + 0.5) * cw;
          on(a - 0.012, a + 0.012, y0 + 3.5, y0 + 3.53, 0, 0.42, iron); on(a - 0.012, a + 0.012, y0 + 3.4, y0 + 3.5, 0.4, 0.424, iron);
          on(a - 0.05, a + 0.05, y0 + 3.36, y0 + 3.41, 0.36, 0.46, iron); on(a - 0.11, a + 0.11, y0 + 3.32, y0 + 3.36, 0.3, 0.52, iron);
        }
      }
      if (pipe) {
        pipe = false;
        const a = hash(idx * 43) < 0.5 ? 0.28 : L - 0.28;
        on(a - 0.045, a + 0.045, y0 + 0.12, top - 0.35, 0.05, 0.14, PIPE_COL); on(a - 0.11, a + 0.11, top - 0.5, top - 0.22, 0.02, 0.2, PIPE_COL);
        on(a - 0.045, a + 0.045, y0 + 0.02, y0 + 0.14, 0.05, 0.3, PIPE_COL);
        for (let y = 1.6; y < b.h - 1; y += 2.4) on(a - 0.07, a + 0.07, y0 + y, y0 + y + 0.05, 0, 0.16, PIPE_COL);
      }
      if (escape && L > 8) {
        escape = false; if ((W.escapes = W.escapes || []).push([mx, mz, nx, nz]) > 60) W.escapes.shift();   // where they hang (tests, debug)
        const q = Math.floor(bays / 2), hl = Math.min(cw * 0.95, 2.7), c = (q + 0.5) * cw, D = 1.15, a0 = Math.max(0.2, c - hl), a1 = Math.min(L - 0.2, c + hl);
        for (let f = shopBand ? 2 : 1; f < floors; f++) {
          const y = y0 + f * FLOOR_H + 0.1, run = a1 - a0;
          for (let k = 0; k < 5; k++) on(a0, a1, y - 0.04, y, 0.06 + k * (D / 5), 0.06 + k * (D / 5) + 0.13, iron);      // the grating: five flat bars you can see through
          for (const h of [0.5, 0.95]) { on(a0, a1, y + h, y + h + 0.035, D - 0.035, D, iron); for (const a of [a0, a1 - 0.035]) on(a, a + 0.035, y + h, y + h + 0.035, 0, D, iron); }
          for (let k = 0; k <= 6; k++) { const a = a0 + (run - 0.03) * k / 6; on(a, a + 0.03, y, y + 0.96, D - 0.03, D, iron); }
          for (const a of [a0 + 0.1, a1 - 0.14]) on(a, a + 0.04, y - 0.5, y - 0.04, 0, 0.06, iron);                      // wall brackets
          if (f < floors - 1) {   // the flight up to the next landing, turning round at every floor
            const steps = 11, w = run - 1.3, dir = f % 2 ? 1 : -1;
            for (let k = 0; k < steps; k++) { const t = (k + 0.5) / steps, a = dir > 0 ? a0 + 0.65 + w * t : a1 - 0.65 - w * t, h = y + (k + 1) * FLOOR_H / (steps + 1); on(a - w / steps / 2, a + w / steps / 2, h - 0.03, h, 0.3, 0.86, iron); on(a - 0.012, a + 0.012, h, h + 0.8, 0.84, 0.86, iron); }
          }
        }
        for (const o of [0, 0.36]) on(a0 + 0.35 + o, a0 + 0.38 + o, y0 + 2.5, y0 + FLOOR_H + 0.1, D - 0.2, D - 0.17, iron);    // the drop ladder
        for (let y = 2.6; y < FLOOR_H; y += 0.28) on(a0 + 0.35, a0 + 0.74, y0 + y, y0 + y + 0.025, D - 0.2, D - 0.17, iron);
      }
    }
  }
  function facadeExtras(geo, b, idx, st, top, shopBand) {
    const r0 = hash(idx * 17 + Math.round(b.cx * 5 + b.cz)), floors = Math.floor((b.h + 0.4) / FLOOR_H);
    if (b.g && b.area > 30) {   // a chimney near the ridge
      const cx = b.cx + (hash(idx + 5) - 0.5) * (b.x1 - b.x0) * 0.3, cz = b.cz + (hash(idx + 6) - 0.5) * (b.z1 - b.z0) * 0.3;
      if (inRings(b.rings, cx, cz)) { gbox(geo, cx, cz, top, top + b.g + 0.9, 0.32, 0.32, CHIM); gbox(geo, cx, cz, top + b.g + 0.9, top + b.g + 1.05, 0.38, 0.38, AC_DARK); }
    }
    streetFront(geo, b, idx, st, top, shopBand, r0, floors);
    if (st === 3 || st === 6 || floors < 2 || b.h > 24) return;
    const balconies = r0 < 0.42, stairs = balconies && r0 < 0.2 && floors <= 4 && !shopBand, ac = !balconies && r0 > 0.7;
    if (!balconies && !ac) return;
    const iron = BAL_IRON[Math.floor(hash(idx + 9) * 3)];
    const ring = b.rings[0], n = ring.length / 2;
    let stairsDone = false;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = ring[2 * i], z1 = ring[2 * i + 1], x2 = ring[2 * j], z2 = ring[2 * j + 1];
      const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
      if (L < 4.5) continue;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (builtAt(mx + nx * 1.5, mz + nz * 1.5, b)) continue;
      let street = false;
      for (const k of [3, 6, 9]) if (roadAt(mx + nx * k, mz + nz * k)) { street = true; break; }
      if (!street) continue;
      const bays = Math.max(1, Math.round(L / WIN_W)), cw = L / bays;
      for (let q = 0; q < bays; q++) {
        const along = (q + 0.5) * cw, bx = x1 + ux * along, bz = z1 + uz * along;
        for (let f = shopBand ? 2 : 1; f < floors; f++) {   // the first floor of a shop stays free for its sign
          const y = b.base + f * FLOOR_H;
          if (balconies) {
            if ((q + (r0 * 10 | 0)) % 2 && bays > 2) continue;   // every other bay on wide walls
            const hl = cw * 0.42, d = 1.05, cx = bx + nx * d / 2, cz = bz + nz * d / 2;
            obox(geo, cx, cz, y - 0.12, y, ux, uz, hl, d / 2, BAL_SLAB);                                         // slab
            obox(geo, cx + nx * (d / 2 - 0.03), cz + nz * (d / 2 - 0.03), y + 0.9, y + 0.96, ux, uz, hl, 0.03, iron);  // hand rail
            obox(geo, cx + nx * (d / 2 - 0.03), cz + nz * (d / 2 - 0.03), y + 0.08, y + 0.13, ux, uz, hl, 0.025, iron);
            for (let k = 0; k <= 6; k++) { const o = -hl + k * hl / 3; obox(geo, cx + ux * o + nx * (d / 2 - 0.03), cz + uz * o + nz * (d / 2 - 0.03), y, y + 0.92, ux, uz, 0.018, 0.018, iron); }
            for (const sd of [-1, 1]) obox(geo, cx + ux * hl * sd, cz + uz * hl * sd, y + 0.9, y + 0.96, ux, uz, 0.03, d / 2, iron);
            // the outdoor staircase: from the first balcony down to the pavement, along the wall
            if (stairs && !stairsDone && f === 1 && q === 0 && L > 7) {
              stairsDone = true;
              const steps = 14, rise = (y - b.base) / steps, run = 0.27, sw = 0.5;
              for (let k = 0; k < steps; k++) {
                const a = along - hl - 0.15 - (k + 0.5) * run;   // walks away from the balcony along the wall, going down
                if (a < 0.3) break;
                const sx = x1 + ux * a + nx * (d - sw), sz = z1 + uz * a + nz * (d - sw), ty = y - (k + 1) * rise;
                obox(geo, sx, sz, ty - 0.05, ty, ux, uz, run / 2 + 0.01, sw, iron);
                if (k % 2 === 0) obox(geo, sx + nx * sw, sz + nz * sw, ty, ty + 0.95, ux, uz, 0.018, 0.018, iron);
              }
            }
          } else if (ac && hash(idx * 3 + q * 7 + f * 13) < 0.22) {
            const cx = bx + nx * 0.27, cz = bz + nz * 0.27;
            obox(geo, cx, cz, y + 0.42, y + 0.84, ux, uz, 0.32, 0.27, AC_COL);
            obox(geo, cx + nx * 0.27, cz + nz * 0.27, y + 0.48, y + 0.78, ux, uz, 0.25, 0.006, AC_DARK);   // the grille
          }
        }
      }
    }
  }
  // Where the modelled pieces go (KIT). Each entry: [piece, x, y, z, yaw, sx, sy, sz, tint, building]
  const FLAT_ROOFS = [0x4d4b4b, 0x8d877c, 0xb4b2ab, 0x6d7f52, 0x716d68, 0x9a8f80, 0x8a6540, 0xa8623f].map(h => new THREE.Color(h)), FLAT_MIX = [0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7], TRIM = [0xf1ece0, 0xe9e2d0, 0x2f4a3e, 0x3a2f2b, 0xd8cdb8, 0x5a2a28].map(h => new THREE.Color(h)), kcA = new THREE.Color(), kcB = new THREE.Color();
  const kitPut = (K, idx, name, x, y, z, yaw, sx, sy, sz, col) => { K.push([KIT_I[name], x, y, z, yaw, sx, sy, sz, col == null ? 0xffffff : col.isColor ? col.getHex() : col, idx]); };
  function facadeKit(K, b, idx, st, top, shopBand, wc, ornate, doors) {
    const r0 = hash(idx * 17 + Math.round(b.cx * 5 + b.cz)), floors = Math.floor((b.h + 0.4) / FLOOR_H), hh = idx * 13 + Math.round(b.cz * 3);
    const homely = st !== 3 && st !== 6 && floors >= 2 && b.h <= 24, balconies = homely && r0 < 0.4, stairs = balconies && r0 < 0.24 && floors <= 4 && !shopBand;
    const escape = !b.g && (st <= 1 || st === 5) && r0 >= 0.4 && r0 < 0.62 && floors >= 3 && floors <= 8, bays = homely && !balconies && !escape && r0 < 0.86 && floors <= 5 && st !== 4;
    const iron = BAL_IRON[Math.floor(hash(idx + 9) * 3)], trim = TRIM[Math.floor(hash(hh + 1) * TRIM.length)], front = FRONT_COLS[Math.floor(hash(idx * 23 + 4) * FRONT_COLS.length)];
    kcA.copy(front).lerp(WHITE1, 0.12); kcB.copy(wc).lerp(WHITE1, 0.45);
    const ring = b.rings[0], n = ring.length / 2;
    let pipe = st !== 6 && b.h < 26 && hash(idx * 41 + 2) < 0.75, stairDone = !stairs, escDone = !escape, sign = shopBand && hash(hh + 7) < 0.22;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = ring[2 * i], z1 = ring[2 * i + 1], dx = ring[2 * j] - x1, dz = ring[2 * j + 1] - z1, L = Math.hypot(dx, dz);
      if (L < 3) continue;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, mx = x1 + dx / 2, mz = z1 + dz / 2;
      if (builtAt(mx + nx * 1.5, mz + nz * 1.5, b)) continue;
      let street = false;
      for (const k of [3, 6, 9]) if (roadAt(mx + nx * k, mz + nz * k)) { street = true; break; }
      if (!street) continue;
      const yaw = Math.atan2(-nx, -nz), nb = Math.max(1, Math.round(L / WIN_W)), cw = L / nb;
      const at = (name, a, y, sx, sy, sz, col, d) => kitPut(K, idx, name, x1 + ux * a + nx * (d || 0), y, z1 + uz * a + nz * (d || 0), yaw, sx, sy, sz, col);
      const y00 = Math.max(b.base - 1.6, Math.min(b.base, groundAt(mx + nx * 0.5, mz + nz * 0.5) - 0.1));
      if (ornate) { const m = Math.max(1, Math.round(L / 1.2)), w = L / m; for (let q = 0; q < m; q++) at('cornice', (q + 0.5) * w, top + 0.12, w / 1.2, 1, 1, kcB); }
      if (L < 4.5) continue;
      if (shopBand && st !== 6) {
        for (let q = 0; q < nb; q++) { const a = (q + 0.5) * cw, y = bayY(b.base, x1 + ux * a + nx * 0.6, z1 + uz * a + nz * 0.6) - 0.1; at('front', a, y, cw / 3.6, (3.2 + b.base - y) / 3.2, 1, kcA); }
        if (sign && floors >= 2) { sign = false; at('tooth', 0.5, b.base + 4.3, 1, 1, 1); }
      }
      if (pipe) { pipe = false; const a = hash(idx * 43) < 0.5 ? 0.28 : L - 0.28, h = top - 0.35 - y00, m = Math.max(1, Math.round(h / 3)); for (let q = 0; q < m; q++) at('pipe', a, y00 + q * h / m, 1, h / m, 1, PIPE_COL); at('shoe', a, curbY(x1 + ux * a + nx * 0.4, z1 + uz * a + nz * 0.4), 1, 1, 1); }
      const foot = a => b.base - Math.max(-0.4, Math.min(1.4, b.base - groundAt(x1 + ux * a + nx, z1 + uz * a + nz)));   // where the ground is, a metres along
      const taken = new Set();   // bays with something built in front of them
      if (!escDone && L > 7) {
        escDone = true; if ((W.escapes = W.escapes || []).push([mx, mz, nx, nz]) > 60) W.escapes.shift();
        const w = Math.min(1, (L - 0.6) / 5), q = Math.floor(nb / 2), c = Math.min(L - 2.6 * w, Math.max(2.6 * w, (q + 0.5) * cw));
        for (let f = 1; f < floors; f++) at('escape', c, b.base + f * FLOOR_H, w, 1, 1, BAL_IRON[0]);
        for (let o = 0; o < nb; o++) if (Math.abs((o + 0.5) * cw - c) < 2.6 * w + 0.7) taken.add(o);
      }
      if (balconies) {
        const sc = cw * 0.84 / 3, wide = nb > 2;
        for (let q = 0; q < nb; q++) {
          if (wide && (q + (r0 * 10 | 0)) % 2) continue;
          const a = (q + 0.5) * cw; taken.add(q);
          for (let f = 1; f < floors; f++) at('balcony', a, b.base + f * FLOOR_H, sc, 1, 1, iron);
          if (!stairDone && a + 1.5 * sc + 4.4 < L && !(doors && doors.some(d => d.i === i && d.a > a - 1 && d.a < a + 1.5 * sc + 6.5))) { stairDone = true; const y = foot(a + 1.5 * sc + 4) + 0.03; for (const pc of ['stair', 'stairx', 'stairpad']) at(pc, a + 1.5 * sc, y, 1, (b.base + FLOOR_H - y) / 3.3, 1, pc === 'stairpad' ? null : iron); }
        }
      }
      if (bays) for (let q = nb > 2 ? 1 - (hh & 1) : 0; q < nb; q += 2) {
        if (cw < 2.8) break;
        const a = (q + 0.5) * cw; taken.add(q);
        for (let f = 1; f < floors; f++) at('baywin', a, b.base + f * FLOOR_H, 1, 1, 1, trim);
      }
      for (let q = 0; q < nb; q++) if (!taken.has(q)) for (let f = 1; f < floors; f++) {
        const h = hash(hh + q * 7 + f * 31 + i * 3);
        if (st <= 2 && f < 5 && h < 0.16) at('winbox', (q + 0.5) * cw, b.base + f * FLOOR_H + 0.86, 1, 1, 1);
        else if (homely && h > 0.88) at('ac', (q + 0.5) * cw, b.base + f * FLOOR_H + 0.86, 1, 1, 1);
      }
    }
  }
  function roofKit(K, b, top, idx, wc) {
    const p = b.p, n = p.length / 2, hh = idx * 7 + Math.round(b.cx);
    if (b.area < 45 || b.h < 4) return;
    kcA.copy(wc).lerp(WHITE1, 0.12);
    const ph = 0.7 + hash(hh + 40) * 0.7;
    for (let i = 0; i < n; i++) { // the low wall round the edge
      const j = (i + 1) % n, dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1], L = Math.hypot(dx, dz);
      if (L < 0.5) continue;
      kitPut(K, idx, 'parapet', p[2 * i] + dx / 2, top, p[2 * i + 1] + dz / 2, Math.atan2(dz / L, -dx / L), L, ph, 1, kcA);
    }
    const w = b.x1 - b.x0, d = b.z1 - b.z0, fits = (x, z, r) => { for (let a = 0; a < 8; a++) if (!inRings(b.rings, x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return false; return true; };
    let yaw = 0, best = 0;   // things stand square to the longest wall
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[2 * j] - p[2 * i], dz = p[2 * j + 1] - p[2 * i + 1], L = Math.hypot(dx, dz); if (L > best) { best = L; yaw = Math.atan2(dz / L, -dx / L); } }
    const put = [], want = Math.min(7, 1 + Math.floor(b.area / 75)), R = { tank: 2.1, sky: 1.5, plant: 2.1, chimney: 0.8, terrace: 2.4 };
    const mix = b.h > 24 ? ['plant', 'sky', 'tank', 'plant'] : ['tank', 'chimney', 'sky', 'plant', 'terrace', 'chimney', 'sky'];
    for (let t = 0, got = 0; t < want * 4 && got < want; t++) {
      const k = mix[Math.floor(hash(hh + t * 5 + 1) * mix.length)], r = R[k], x = b.cx + (hash(hh + t * 5 + 2) - 0.5) * w * 0.86, z = b.cz + (hash(hh + t * 5 + 3) - 0.5) * d * 0.86;
      if ((k === 'tank' || k === 'terrace') && put.some(q => q[3] === k)) continue;
      if (!fits(x, z, r + 0.35) || put.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r)) continue;
      put.push([x, z, r, k]); got++;
      kitPut(K, idx, k, x, top + (k === 'chimney' ? 0.35 : 0), z, yaw + Math.floor(hash(hh + t * 5 + 4) * 4) * Math.PI / 2, 1, 1, 1, k === 'chimney' ? kcB.copy(wc).lerp(CHIM, 0.6) : 0xffffff);
    }
  }
  function gableKit(K, b, y, idx, wc) { // dormers in the slopes, a chimney at the ridge
    const p = b.p, P = i => [p[2 * (i % 4)], p[2 * (i % 4) + 1]], s = Math.hypot(p[2] - p[0], p[3] - p[1]) >= Math.hypot(p[4] - p[2], p[5] - p[3]) ? 0 : 1, hh = idx * 11 + Math.round(b.cx);
    const E = [[P(s), P(s + 1)], [P(s + 2), P(s + 3)]], half = Math.hypot(P(s + 2)[0] - P(s + 1)[0], P(s + 2)[1] - P(s + 1)[1]) / 2;
    if (b.area < 35) return;
    { const [A, B] = E[0], [C, D] = E[1], t = 0.2 + hash(hh) * 0.6, x = (A[0] + D[0]) / 2 * (1 - t) + (B[0] + C[0]) / 2 * t, z = (A[1] + D[1]) / 2 * (1 - t) + (B[1] + C[1]) / 2 * t;
      kitPut(K, idx, 'chimney', x, y + b.g - 0.1, z, Math.atan2(B[0] - A[0], B[1] - A[1]), 1, 1, 1, kcA.copy(wc).lerp(CHIM, 0.65)); }
    if (b.g < 1.7 || half < 2.6) return;
    kcB.copy(wc).lerp(WHITE1, 0.4);
    for (const [A, B] of E) {
      const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, m = Math.min(4, Math.floor(L / 4.2)), k = Math.min(1, b.g / 2.8), f = 0.14;
      for (let q = 0; q < m; q++) { const a = (q + 0.5) * L / m; kitPut(K, idx, 'dormer', A[0] + dx / L * a - nx * half * f, y + b.g * f - 0.15, A[1] + dz / L * a - nz * half * f, Math.atan2(-nx, -nz), k, k, Math.min(1.2, half * 0.75 / 2.4), kcB); }
    }
  }
  // An upright box in a flat-shaded Geo (roof huts, tanks, antennas)
  function gbox(geo, x, z, y0, y1, hw, hd, col, top) {
    const c = [[x - hw, z - hd], [x + hw, z - hd], [x + hw, z + hd], [x - hw, z + hd]];
    for (let i = 0; i < 4; i++) {
      const a = c[i], b = c[(i + 1) % 4], nx = i === 1 ? 1 : i === 3 ? -1 : 0, nz = i === 0 ? -1 : i === 2 ? 1 : 0;
      geo.vert(a[0], y0, a[1], nx, 0, nz, col, 0, 0); geo.vert(b[0], y1, b[1], nx, 0, nz, col, 0, 0); geo.vert(b[0], y0, b[1], nx, 0, nz, col, 0, 0);
      geo.vert(a[0], y0, a[1], nx, 0, nz, col, 0, 0); geo.vert(a[0], y1, a[1], nx, 0, nz, col, 0, 0); geo.vert(b[0], y1, b[1], nx, 0, nz, col, 0, 0);
    }
    geo.quadFlat(c[0][0], c[0][1], c[1][0], c[1][1], c[2][0], c[2][1], c[3][0], c[3][1], y1, top || col);
  }
  // Rooftop huts, water tanks, vents and, on towers, an antenna: only on big flat roofs
  const ROOF_COLS = [0x9aa0a6, 0x7c8288, 0xb7b1a4, 0x6f7a86, 0xa8734a].map(h => new THREE.Color(h));
  const TANK_COL = new THREE.Color(0x8a5a3a), TANK_TOP = new THREE.Color(0x6b4428), MAST_COL = new THREE.Color(0xd9d9d9), MAST_RED = new THREE.Color(0xe23b2e);
  function roofClutter(geo, b, top, idx) {
    if (LOW || b.area < 110 || b.h < 6) return;
    const sx = (b.x1 - b.x0) * 0.3, sz = (b.z1 - b.z0) * 0.3, n = Math.min(GFX ? 7 : 4, 1 + Math.floor(b.area / (GFX ? 220 : 500)));
    const fits = (x, z, r) => inRings(b.rings, x, z) && inRings(b.rings, x + r, z + r) && inRings(b.rings, x - r, z + r) && inRings(b.rings, x + r, z - r) && inRings(b.rings, x - r, z - r);
    for (let k = 0; k < n; k++) {
      const hh = idx * 7 + k * 13 + Math.round(b.cx);
      const x = b.cx + (hash(hh) - 0.5) * 2 * sx, z = b.cz + (hash(hh + 1) - 0.5) * 2 * sz, q = hash(hh + 2);
      if (!fits(x, z, 2.2)) continue;
      if (q < 0.3) { gbox(geo, x, z, top, top + 0.5, 0.12, 0.12, ROOF_COLS[1]); gbox(geo, x + 1.2, z, top, top + 0.5, 0.12, 0.12, ROOF_COLS[1]); gbox(geo, x + 0.6, z, top + 0.5, top + 2.3, 1.0, 1.0, TANK_COL, TANK_TOP); } // water tank on legs
      else if (q < 0.65) gbox(geo, x, z, top, top + 1.1 + hash(hh + 3) * 0.5, 1.4, 0.9, ROOF_COLS[Math.floor(hash(hh + 4) * 4)]);  // AC unit
      else gbox(geo, x, z, top, top + 2.6, 1.5, 1.8, ROOF_COLS[2 + Math.floor(hash(hh + 5) * 3)]);                               // stair hut
    }
    if (b.h > 38 && fits(b.cx, b.cz, 1)) { gbox(geo, b.cx, b.cz, top, top + 9, 0.14, 0.14, MAST_COL); gbox(geo, b.cx, b.cz, top + 9, top + 9.5, 0.2, 0.2, MAST_RED); }
  }
  // A slanted roof (2026-12-31, the user: "rework the front triangle of the roofs"): the roof reaches over the walls on boards
  // with some thickness, and the two triangles under it go on with the wall's own material, windows and all (cft-gfx gableEnd).
  // An end that a neighbour stands against stays flush, so nothing pokes into the house next door.
  // attic windows: [piece of the kit, wide, high] in metres at scale 1; the same order as the shader's
  const GWIN = [null, ['gwRound', 0.95, 0.95], ['gwArch', 0.95, 1.35], ['gwSash', 0.9, 1.15], ['gwTwin', 1.7, 1.1], ['gwLun', 1.6, 0.8], ['gwVent', 0.6, 0.6]];
  const gcA = new THREE.Color(), gcB = new THREE.Color(), gcC = new THREE.Color(), gcD = new THREE.Color(), GPANE = new THREE.Color(0x39434f);
  function gable(walls, geo, b, y, rc, wc, idx, K) {
    const p = b.p, rh = b.g, P = i => [p[2 * (i % 4)], p[2 * (i % 4) + 1]];
    const s = Math.hypot(p[2] - p[0], p[3] - p[1]) >= Math.hypot(p[4] - p[2], p[5] - p[3]) ? 0 : 1;
    const A = P(s), B = P(s + 1), C = P(s + 2), D = P(s + 3), top = y + rh;
    const m1 = [(D[0] + A[0]) / 2, (D[1] + A[1]) / 2], m2 = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2], RL = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]) || 1, ux = (m2[0] - m1[0]) / RL, uz = (m2[1] - m1[1]) / RL;
    const free = (x, z) => !builtAt(x, z, b), hh = idx * 41 + Math.round(b.cx * 2), r1 = hash(hh + 1), r2 = hash(hh + 2), r3 = hash(hh + 3);
    const clear = (a, c, nx, nz, d) => !LOW && [0.02, 0.5, 0.98].every(t => free(a[0] + (c[0] - a[0]) * t + nx * d, a[1] + (c[1] - a[1]) * t + nz * d));
    const o1 = clear(D, A, -ux, -uz, 0.45) ? 0.34 : 0.03, o2 = clear(B, C, ux, uz, 0.45) ? 0.34 : 0.03;   // how far it reaches out over each end
    const side = (E, F, nx, nz) => clear(E, F, nx, nz, 0.4) ? 0.26 : 0;
    // the two slopes: from the ridge down past the eaves
    const trim = gcA.setHex(TRIM_HEX[Math.floor(r1 * TRIM_HEX.length)]), under = gcB.copy(trim).multiplyScalar(0.55), ridge = gcC.copy(rc).multiplyScalar(0.72);
    const tri = (a, c, d, col, n) => geo.tri(a, c, d, col, n[0], n[1], n[2]), quad = (a, c, d, e, col, n) => { tri(a, c, d, col, n); tri(a, d, e, col, n); };
    const R1 = [m1[0] - ux * o1, top, m1[1] - uz * o1], R2 = [m2[0] + ux * o2, top, m2[1] + uz * o2], dn = (q, d) => [q[0], q[1] - d, q[2]], up = [0, 1, 0];
    const ends = [[], []];
    for (const [E, e, F, f] of [[A, m1, B, m2], [D, m1, C, m2]]) {   // E at the first end, F at the second
      const h1 = Math.hypot(E[0] - m1[0], E[1] - m1[1]) || 1, h2 = Math.hypot(F[0] - m2[0], F[1] - m2[1]) || 1, nx = (E[0] - m1[0]) / h1, nz = (E[1] - m1[1]) / h1, o = side(E, F, nx, nz);
      const out = (q, m, h, k, oe) => [q[0] + (q[0] - m[0]) / h * o + ux * oe * k, y - rh * o / h, q[1] + (q[1] - m[1]) / h * o + uz * oe * k];
      const E1 = out(E, m1, h1, -1, o1), F1 = out(F, m2, h2, 1, o2), side3 = [nx, 0, nz];
      quad(E1, F1, R2, R1, rc, up); ends[0].push(E1); ends[1].push(F1);
      if (LOW) continue;
      // the ridge tiles, the board along the eaves (its gutter), and the boxed-in underside
      const rx = nx * 0.17, rz = nz * 0.17, rd = rh / h1 * 0.17;
      quad([R1[0], top + 0.05, R1[2]], [R2[0], top + 0.05, R2[2]], [R2[0] + rx, top + 0.035 - rd, R2[2] + rz], [R1[0] + rx, top + 0.035 - rd, R1[2] + rz], ridge, up);
      if (o) {
        const fd = 0.17, E2 = dn(E1, fd), F2 = dn(F1, fd), ew = [E[0] - ux * o1, E2[1], E[1] - uz * o1], fw = [F[0] + ux * o2, F2[1], F[1] + uz * o2];
        quad(dn(E1, 0.005), dn(F1, 0.005), F2, E2, trim, side3); quad(E2, F2, fw, ew, under, [0, -1, 0]);
        const g1 = [E1[0] + nx * 0.09, E1[1] - 0.02, E1[2] + nz * 0.09], g2 = [F1[0] + nx * 0.09, F1[1] - 0.02, F1[2] + nz * 0.09];   // the gutter
        quad(g1, g2, dn(g2, 0.09), dn(g1, 0.09), PIPE_COL, side3); quad(dn(g1, 0.09), dn(g2, 0.09), dn(F1, 0.13), dn(E1, 0.13), PIPE_COL, [0, -1, 0]);
      }
    }
    // the triangles, on the grid of the wall under them (the same u as addWalls)
    const wv = walls.wv, seed = wv[1], st = wv[0], h01 = Math.min(3, Math.floor(r2 * 8));
    [[(s + 3) % 4, m1, -1, o1], [(s + 1) % 4, m2, 1, o2]].forEach(([i, m, k, oe], end) => {
      const q1 = P(i), q2 = P(i + 1), L = Math.hypot(q2[0] - q1[0], q2[1] - q1[1]); if (L < 0.3) return;
      const n = Math.max(1, Math.round(L / WIN_W)), u0 = i % 4, nx = -(q2[1] - q1[1]) / L, nz = (q2[0] - q1[0]) / L, out = [nx, 0, nz];
      const hx = m[0] + nx * 0.6, hz = m[1] + nz * 0.6, seen = free(hx, hz) || heightAt(hx, hz) < b.h + rh * 0.35;
      if (LOW) {
        geo.tri([q1[0], y, q1[1]], [q2[0], y, q2[1]], [m[0], top, m[1]], wc, nx, 0, nz);
        if (seen && rh > 1.2 && L > 4) { const vx = (q2[0] - q1[0]) / L, vz = (q2[1] - q1[1]) / L, box = (w, y0, y1, d, col) => quad([m[0] - vx * w + nx * d, y0, m[1] - vz * w + nz * d], [m[0] + vx * w + nx * d, y0, m[1] + vz * w + nz * d], [m[0] + vx * w + nx * d, y1, m[1] + vz * w + nz * d], [m[0] - vx * w + nx * d, y1, m[1] - vz * w + nz * d], col, out), wy = y + rh * 0.2, wh = rh * 0.36; box(0.52, wy, wy + wh, 0.02, trim); box(0.42, wy + 0.1, wy + wh - 0.1, 0.03, GPANE); }
        return;
      }
      // what fills it: brick houses keep their brick (some with a pattern), boarded ones get shingles or battens, some of each are half-timbered
      const inf = L < 3 ? 0 : st === 4 ? (r3 < 0.3 ? 2 : r3 < 0.5 ? 3 : r3 < 0.62 ? 1 : 0) : r3 < 0.16 ? 1 : r3 < 0.32 ? 2 : r3 < 0.4 ? 3 : r3 < 0.58 && st <= 1 ? 4 : 0;
      // the attic window: the biggest that fits between the ledge and the slopes
      const want = st === 4 || inf === 1 ? [3, 4, 1, 6] : [2, 1, 5, 4, 3, 6], from = Math.floor(r2 * (want.length - 1)); let kind = 0, sc = 0, wy = 0;
      if (seen && L >= 2.5) for (let t = 0; t < want.length && !kind; t++) {
        const w = want[(from + t) % want.length], [, ww, wh] = GWIN[w], yb = 0.34, fit = (0.84 - yb / rh) / (wh / rh + ww / L);
        if (fit < (w === 6 ? 0.5 : 0.7)) continue;
        kind = w; sc = Math.floor(Math.min(w === 6 ? 1 : 1.3, fit) * 10) / 10; const spare = rh * (0.84 - sc * ww / L) - yb - sc * wh; wy = Math.round((b.h + yb + sc * wh / 2 + Math.max(0, spare) * 0.35) * 20) / 20;
      }
      walls.wv = [20 + st + 10 * inf, seed + 1000 * (Math.max(12, Math.min(63, Math.round(L / (n * WIN_W) * 32))) + 64 * Math.round(sc * 10)), -(1000 + Math.min(63, 2 * u0 + n) + 64 * kind + 512 * Math.round(wy * 20))];
      const v0 = b.h / FLOOR_H / 4, v1 = (b.h + rh) / FLOOR_H / 4;
      walls.vert(q1[0], y, q1[1], nx, 0, nz, wc, u0 / 4, v0); walls.vert(q2[0], y, q2[1], nx, 0, nz, wc, (u0 + n) / 4, v0); walls.vert(m[0], top, m[1], nx, 0, nz, wc, (u0 + n / 2) / 4, v1);
      if (!seen) return;
      // the ledge between wall and triangle, and the boards under the two slopes, thick enough to throw a shadow
      const vx = (q2[0] - q1[0]) / L, vz = (q2[1] - q1[1]) / L, ap = end ? R2 : R1;
      obox(geo, m[0], m[1], y - 0.09, y + 0.07, vx, vz, L / 2 - 0.02, 0.09, trim); const cut = b.h % FLOOR_H, frz = cut > 0.8 && cut < 1.5 ? cut - 0.7 : 0.17;   // a row of windows that the roof cut down to a slit goes behind a taller frieze
      obox(geo, m[0], m[1], y - frz, y - 0.09, vx, vz, L / 2 - 0.02, 0.045, frz > 0.2 ? gcD.copy(trim).multiplyScalar(0.9) : under);
      const deep = 0.24, th = 0.055, bk = q => [q[0] - nx * th, q[1], q[2] - nz * th], top0 = q => [q[0] - nx * 0.012, q[1] - 0.012, q[2] - nz * 0.012];
      for (const e of ends[end]) {
        const a = top0(ap), c = top0(e), a2 = dn(a, deep), c2 = dn(c, deep), inw = [m[0] - e[0], 0, m[1] - e[2]];
        quad(a, c, c2, a2, trim, out); quad(a2, c2, bk(c2), bk(a2), under, [inw[0], -1, inw[2]]); quad(c, c2, bk(c2), bk(c), trim, [-inw[0], 0, -inw[2]]);
        if (oe > 0.1) quad(bk(a), bk(c), bk(c2), bk(a2), under, [-nx, 0, -nz]);
        // a second, thinner board on top of it: the step in the moulding
        const f = q => [q[0] + nx * 0.03, q[1], q[2] + nz * 0.03]; quad(f(a), f(c), dn(f(c), 0.08), dn(f(a), 0.08), trim, out); quad(dn(f(a), 0.08), dn(f(c), 0.08), dn(c, 0.08), dn(a, 0.08), under, [0, -1, 0]);
        if (oe > 0.1) { const wa = [m[0], top - 0.02, m[1]], we = [e[0] - ux * oe * k, e[1] - 0.02, e[2] - uz * oe * k]; quad(bk(a), bk(c), we, wa, under, [0, -1, 0]); }   // the underside
      }
      if (!K) return;
      const yaw = Math.atan2(-nx, -nz), tc = trim.getHex();
      if (kind) kitPut(K, idx, GWIN[kind][0], m[0], b.base + wy, m[1], yaw, sc, sc, 1, tc);
      if (oe > 0.1) {
        const fx = ap[0] - nx * 0.03, fz = ap[2] - nz * 0.03;
        if (r1 * 7 % 1 < 0.6) kitPut(K, idx, 'finial', fx, top, fz, yaw, 1, 1, 1, tc);
        if (rh > 1.9 && r2 * 9 % 1 < 0.45 && (!kind || b.h + rh - wy - GWIN[kind][2] * sc / 2 > 1.05)) kitPut(K, idx, 'gtruss', fx, top - 0.06, fz, yaw, L / 2 / rh, 1, 1, tc);
      }
    });
    walls.wv = wv;
  }
  const TRIM_HEX = [0xf1ece0, 0xf1ece0, 0xe4dbc6, 0x2f4a3e, 0x4a3024, 0x2d3a50, 0x6d2a26];
  // the modelled parts of a gable (the kit draws them near you): mouldings round the attic windows with their sills and
  // keystones, a louvred vent, the finial on the point of the roof, a little truss under it. Origin: the middle of the window,
  // on the wall, looking along -z
  function gableGeos(out) {
    const WH = 0xffffff, SH = 0xcfc8ba, put = (n, fn) => { const m = new Merge(); fn(m); out[n] = shared(m.build()); };
    const shape = (k, w, h, o) => {   // the opening, o metres bigger
      const S = new THREE.Shape(), W2 = w / 2 + o, H = h / 2;
      if (k === 1) S.absarc(0, 0, W2, 0, Math.PI * 2, false);
      else if (k === 2) { S.moveTo(-W2, -H - o); S.lineTo(W2, -H - o); S.lineTo(W2, H - w / 2); S.absarc(0, H - w / 2, W2, 0, Math.PI, false); S.lineTo(-W2, -H - o); }
      else if (k === 5) { S.moveTo(-W2, -H - o); S.lineTo(W2, -H - o); S.lineTo(W2, -H); S.absarc(0, -H, W2, 0, Math.PI, false); S.lineTo(-W2, -H - o); }
      else { S.moveTo(-W2, -H - o); S.lineTo(W2, -H - o); S.lineTo(W2, H + o); S.lineTo(-W2, H + o); S.lineTo(-W2, -H - o); }
      return S;
    };
    const ring = (m, k, w, h, o1, o2, d, col) => { const S = shape(k, w, h, o2); S.holes.push(shape(k, w, h, o1)); m.add(new THREE.ExtrudeGeometry(S, { depth: d - 0.008, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelOffset: -0.008, bevelSegments: 1, curveSegments: 7 }), col, 0, 0, -d); };
    GWIN.forEach((G, k) => { if (G) put(G[0], m => {
      const [, w, h] = G, H = h / 2;
      ring(m, k, w, h, 0, 0.12, 0.05, WH); ring(m, k, w, h, 0.075, 0.135, 0.085, WH);
      if (k > 1 && k < 6) { m.box(w + 0.42, 0.07, 0.17, WH, 0, -H - 0.055, -0.08); m.box(w + 0.32, 0.05, 0.1, SH, 0, -H - 0.115, -0.045); for (const x of [-1, 1]) m.box(0.09, 0.15, 0.09, SH, x * (w / 2 + 0.03), -H - 0.2, -0.045); }
      if (k === 2 || k === 5 || k === 1) { m.box(0.13, 0.2, 0.12, WH, 0, H + 0.075, -0.06); m.box(0.17, 0.04, 0.14, SH, 0, H + 0.19, -0.07); }
      if (k === 1) for (const a of [Math.PI / 2, Math.PI, -Math.PI / 2]) m.box(0.11, 0.17, 0.11, WH, Math.sin(a) * (H + 0.065), Math.cos(a) * (H + 0.065), -0.055, 0, 0, -a);
      if (k === 3 || k === 4) { m.box(w + 0.34, 0.06, 0.13, WH, 0, H + 0.15, -0.065); m.box(w + 0.42, 0.035, 0.18, SH, 0, H + 0.197, -0.09); }
      if (k === 6) for (let i = 0; i < 7; i++) m.box(w - 0.02, 0.016, 0.085, i % 2 ? WH : SH, 0, -H + 0.06 + i * 0.08, -0.03, 0.7);
      if (k === 4) m.box(0.09, h, 0.045, WH, 0, 0, -0.012);
    }); });
    put('finial', m => { m.box(0.12, 0.62, 0.12, WH, 0, 0.0, 0); m.box(0.19, 0.05, 0.19, SH, 0, 0.32, 0); m.add(SPHERE, WH, 0, 0.44, 0, 0, 0, 0, 0.19, 0.19, 0.19); m.add(CONE, WH, 0, 0.68, 0, 0, 0, 0, 0.09, 0.36, 0.09); m.add(CONE, SH, 0, -0.38, 0, Math.PI, 0, 0, 0.15, 0.16, 0.15); });
    // half as wide as deep: stretched to the roof's own pitch
    put('gtruss', m => { const t = -0.95; m.box(1.9, 0.09, 0.07, WH, 0, t, 0); for (const x of [-1, 1]) { for (let i = 0; i < 5; i++) { const a = i / 5 * 1.45, c = (i + 1) / 5 * 1.45, R = 0.62; seg(m, STICK, WH, x * (0.72 - R * Math.sin(a) * 0.95), t + 0.04 + R * (1 - Math.cos(a)) * 0.75, 0, x * (0.72 - R * Math.sin(c) * 0.95), t + 0.04 + R * (1 - Math.cos(c)) * 0.75, 0, 0.055); } m.add(SPHERE, SH, x * 0.32, t + 0.17, 0, 0, 0, 0, 0.1, 0.1, 0.07); } });
  }
  const dashCol = new THREE.Color(0xe9e2c4);
  // 2026-11-17 graphics pass: road edge lines, pavements and their kerb strip (KERB_Y = height above the ground: just above
  // the road surface, so people's feet don't sink into it)
  const edgeCol = new THREE.Color(0xeeeee6), paveCol = new THREE.Color(0x9c9890), kerbCol = new THREE.Color(0xaaa69e), kerbSide = new THREE.Color(0x8d8a83);
  const kerbBevel = new THREE.Color(0xbcb8b0), gutterCol = new THREE.Color(0x2f3036), drainCol = new THREE.Color(0x17191e), drainBar = new THREE.Color(0x585b63);
  // Centre lines. The borough's look picks the colour and pattern (dash 3 m every 9 m, long 6 every 9, dots 0.6 every 2.4,
  // double = two solid lines), so each borough's streets read differently at a glance.
  const DASH = { dash: [3, 9, 0.09], long: [6, 9, 0.11], dots: [0.6, 2.4, 0.16], double: [0, 0, 0.07] };
  // ---------------------------------------------------------------- street names on the road (2026-11-20)
  // The street's name lies on the road like a carpet: yellow letters with a black outline, running along it and following
  // its bends and hills. Since 2026-11-24 (the user: "half size, always in the same direction so it doesn't flicker, a
  // continuous text"): the letters are a quarter of the street wide, one reading direction per street (left to right on the
  // map, never turned round by the camera), and the name repeats all along the street with one word's length between
  // (the texture is "name + gap", repeated). The ribbon breaks at sharp corners and only ever shows whole names.
  // 2026-12-15 (the user: "clean up oversized street text/decals so they follow perspective naturally without looking
  // stretched or fighting spotlight/zone decals"): the letters are road-paint size (NAME_K x the street's width, 0.75 to
  // 1.5 m tall, not half the street), worn cream paint with a thin dark edge instead of a yellow sticker, set in one lane
  // beside the centre line (never over it), never squeezed (a long name gets a smaller font, not narrower letters), each
  // name a separate stretch of paint every NAME_EVERY metres or so, and drawn at the decal priority (biasMat PRIO.name)
  // so lamp pools and markers sit cleanly over or under it.
  const NAME_MAX = 160, NAME_H = 128, NAME_K = 0.14, NAME_MIN = 0.75, NAME_MAXH = 1.5, NAME_EVERY = 46, nameMats = new Map();
  const nameTint = new THREE.Color(1, 1, 1);  // shared by every name's material, set by the time of day
  const nameSpots = W.nameSpots = [];  // where names lie (tests, debug)
  function nameMat(name) {
    let m = nameMats.get(name);
    if (m) { nameMats.delete(name); nameMats.set(name, m); return m; }
    const c = document.createElement('canvas'), g = c.getContext('2d');
    let px = Math.round(NAME_H * 0.74);
    const fontOf = q => '800 ' + q + 'px "Arial Rounded MT Bold", "Arial Black", "Trebuchet MS", system-ui, sans-serif';
    g.font = fontOf(px);
    let nw = Math.ceil(g.measureText(name).width) + 20;
    if (nw > 2048) { px = Math.floor(px * 2028 / nw); g.font = fontOf(px); nw = Math.ceil(g.measureText(name).width) + 20; }   // smaller font, same shape
    c.width = Math.min(2048, nw); c.height = NAME_H;
    g.font = fontOf(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.translate(c.width / 2, NAME_H / 2 + 4);
    g.lineWidth = GFX ? 3 : 7; g.strokeStyle = GFX ? 'rgba(30,30,34,0.6)' : 'rgba(30,30,34,0.85)'; g.strokeText(name, 0, 0);
    g.fillStyle = '#f1ecdc'; g.fillText(name, 0, 0);
    // wear: little chips and scuffs where tyres run over the paint (seeded by the name, so a street always looks the same)
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
    let sd = 0; for (const ch of name) sd = (sd * 31 + ch.charCodeAt(0)) | 0;
    for (let i = 0; i < c.width * 0.22; i++) { const x = hash(sd + i * 3) * c.width, y = hash(sd + i * 3 + 1) * NAME_H, r = 1 + hash(sd + i * 3 + 2) * 3.5; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = 'rgba(0,0,0,' + (0.35 + hash(sd + i) * 0.6).toFixed(2) + ')'; g.fill(); }
    g.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = Math.min(LOW ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    // unlit paint, dimmed by W.setClock (nameTint): a lit material came out nearly black under the high-quality lighting
    // (high quality since 2026-12-15: lit road paint, damp and worn, so a lamp lights the letters like the road around them)
    m = biasMat(GFX ? new THREE.MeshStandardMaterial({ map: tex, color: 0xaaa595, roughness: 0.55, metalness: 0, alphaTest: 0.5, envMapIntensity: 0.4 })
      : new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, alphaTest: 0.5, side: THREE.DoubleSide }), PRIO.name);
    if (!GFX) m.color = nameTint;
    // drawn 0.22 m nearer the eye than it lies: on a bumpy street the road's 5 m pieces rise through flat letters and cut them up
    const bias = m.onBeforeCompile, bKey = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => { bias.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tif (mvPosition.z < -1.0) { vec4 tp = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 0.22 / length(mvPosition.xyz)), 1.0); gl_Position.z = tp.z / tp.w * gl_Position.w; }'); };
    m.customProgramCacheKey = () => bKey.call(m) + '|name';
    m.userData.aspect = c.width / NAME_H * (NAME_H * 0.74 / px);   // the name's length in letter heights (a smaller font = a longer name)
    nameMats.set(name, m);
    if (nameMats.size > NAME_MAX) { const [k, old] = nameMats.entries().next().value; nameMats.delete(k); old.map.dispose(); old.dispose(); }
    return m;
  }
  function streetNames(s, group) {
    if (!s.names || !s.names.length) return;
    const byMat = new Map();   // one mesh per name in a sub-tile (2026-12-16: every repeat was its own draw, a quarter of all draws)
    for (const nm of s.names) {
      const p = nm.p, n = p.length / 2;
      if (n < 2) continue;
      const cum = [0];
      for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]));
      const total = cum[n - 1];
      if (total < 6) continue;
      const at = d => { // point + direction d metres along the line
        d = Math.max(0, Math.min(total, d));
        let i = 1; while (i < n - 1 && cum[i] < d) i++;
        const L = cum[i] - cum[i - 1] || 1, t = (d - cum[i - 1]) / L;
        const dx = p[2 * i] - p[2 * i - 2], dz = p[2 * i + 1] - p[2 * i - 1];
        return [p[2 * i - 2] + dx * t, p[2 * i - 1] + dz * t, dx / L, dz / L];
      };
      const mid = at(total / 2), road = nearestRoad(s, mid[0], mid[1]);
      if (!road || !CAR.has(road.t) || road.t === 'track' || road.w < 4 || (road.tu && road.lv && !road.lv.flat)) continue;
      const mat = nameMat(nm.n), Q = Math.max(NAME_MIN, Math.min(NAME_MAXH, road.w * NAME_K)), per = Q * mat.userData.aspect;   // letter height, one name
      const flip = p[2 * n - 2] - p[0] < 0;   // the whole street reads left to right on the map
      // 4.5 cm over the road surface: road triangles span 5 m and sit a few cm above the true hill in dips (a chord), so paint
      // that follows the hill more closely must clear that, or it vanishes into the road in patches
      const hf = road.deck || groundAt, lift = roadStyle(road.t).y + 0.075;
      // in the lane to the left of the reading direction, clear of the centre line and the kerb; narrow streets: the middle
      const lane = Math.min(road.w * 0.24, road.w / 2 - Q / 2 - 0.7), off = lane > Q * 0.5 + 0.25 ? lane : 0;
      // runs between sharp corners
      const runs = []; let r0 = 0;
      for (let i = 1; i < n - 1; i++) {
        const ax = p[2 * i] - p[2 * i - 2], az = p[2 * i + 1] - p[2 * i - 1], bx = p[2 * i + 2] - p[2 * i], bz = p[2 * i + 3] - p[2 * i + 1];
        if ((ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1) < 0.9) { runs.push([r0, cum[i]]); r0 = cum[i]; }
      }
      runs.push([r0, total]);
      // and around every crossing with another named street, so two names never print over each other
      let parts = runs;
      for (const o of s.names) {
        if (o === nm || o.n === nm.n) continue;
        const q = o.p;
        for (let i = 1; i < n; i++) {
          const ax = p[2 * i - 2], az = p[2 * i - 1], sx = p[2 * i] - ax, sz = p[2 * i + 1] - az;
          for (let k = 2; k < q.length; k += 2) {
            const bx = q[k - 2], bz = q[k - 1], tx = q[k] - bx, tz = q[k + 1] - bz, den = sx * tz - sz * tx;
            if (Math.abs(den) < 1e-9) continue;
            const t = ((bx - ax) * tz - (bz - az) * tx) / den, u = ((bx - ax) * sz - (bz - az) * sx) / den;
            if (t < 0 || t > 1 || u < 0 || u > 1) continue;
            const cr = nearestRoad(s, bx + tx * u, bz + tz * u), half = Math.max(5, (cr ? cr.w / 2 : 4) + 2.5), d = cum[i - 1] + t * Math.hypot(sx, sz);
            parts = parts.flatMap(([r1, r2]) => d + half <= r1 || d - half >= r2 ? [[r1, r2]] : [[r1, d - half], [d + half, r2]].filter(r => r[1] - r[0] > 0.5));
          }
        }
      }
      for (const [a0, a1] of parts) {
        const e0 = a0 + (a0 > 0 ? 3 : 1), e1 = a1 - (a1 < total ? 3 : 1), room = e1 - e0;
        if (room < per) continue;
        // whole names only: one every NAME_EVERY m (at least two name lengths apart), the set centred in the run
        const step = Math.max(per * 2.2, NAME_EVERY), reps = 1 + Math.floor((room - per) / step), span = per + (reps - 1) * step, first = e0 + (room - span) / 2;
        for (let r = 0; r < reps; r++) {
          const s0 = first + r * step, s1 = s0 + per;
          const am = at((s0 + s1) / 2);
          nameSpots.push({ n: nm.n, x: am[0], z: am[1], ux: flip ? -am[2] : am[2], uz: flip ? -am[3] : am[3], reps, q: Q }); if (nameSpots.length > 400) nameSpots.shift();
          if (!byMat.has(mat)) byMat.set(mat, { pos: [], uv: [], idx: [] });
          const steps = Math.max(2, Math.ceil(per / 1.2)), { pos, uv, idx } = byMat.get(mat), v0 = pos.length / 3;
          for (let j = 0; j <= steps; j++) {
            const d = s0 + per * j / steps, a = at(d), b = at(Math.max(a0, d - 1.2)), e = at(Math.min(a1, d + 1.2));
            let ux = e[0] - b[0], uz = e[1] - b[1]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
            if (flip) { ux = -ux; uz = -uz; }
            const nx = uz * Q / 2, nz = -ux * Q / 2, cx = a[0] - uz * off, cz = a[1] + ux * off, u = (flip ? s1 - d : d - s0) / per;
            for (const [sx, v] of [[1, 1], [-1, 0]]) {
              const x = cx + nx * sx, z = cz + nz * sx;
              pos.push(x, (hf === groundAt ? groundFace(x, z) : hf(x, z)) + lift, z); uv.push(u, v);
            }
            if (j) { const k = v0 + 2 * j; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
          }
        }
      }
    }
    for (const [mat, g] of byMat) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      geo.setIndex(g.idx); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true; m.renderOrder = 1; m.raycast = () => {}; m.userData.lod = 'name';
      group.add(m);
    }
  }
  // ---------------------------------------------------------------- house numbers on the walls (2026-11-24)
  // Every OSM house number becomes a little enamel plate (navy, white border and digits) on the wall facing the street:
  // where the line from the nearest street to the address point meets the building, 2.3 m up (lower on low buildings).
  // One atlas canvas + one mesh per sub-tile (s.hnMat, disposed in dropSub); only drawn near you (lod 'hi'), not on LOW.
  const HN_W = 176, HN_H = 72, HN_COLS = 6, HN_PLATE = 0.3, HN_MAX = 360;
  const hnPlates = W.hnPlates = [];   // where plates hang (tests, debug): {t, x, y, z, nx, nz}
  function houseNumbers(s, group) {
    if (s.hnMat) { s.hnMat.map.dispose(); s.hnMat.dispose(); s.hnMat = null; }
    if (LOW || !s.hn || !s.hn.length || !s.buildings || !s.buildings.length) return;
    const spots = [];
    for (const h of s.hn) {
      const t = String(h.t).trim().slice(0, 7);
      if (!t || spots.length >= HN_MAX) continue;
      let q = null, qd = 45;   // the nearest point on a street with cars
      for (const sg of s.walk) {
        if (!sg.car) continue;
        const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, L = dx * dx + dz * dz;
        const tt = L > 0 ? Math.max(0, Math.min(1, ((h.x - sg.x1) * dx + (h.z - sg.z1) * dz) / L)) : 0;
        const px = sg.x1 + tt * dx, pz = sg.z1 + tt * dz, d = Math.hypot(px - h.x, pz - h.z);
        if (d < qd) { qd = d; q = { x: px, z: pz }; }
      }
      if (!q || qd < 0.5) continue;
      // from the street towards the address point (and 12 m past it): the first wall on the way
      const ux = (h.x - q.x) / qd, uz = (h.z - q.z) / qd, reach = qd + 12, ex = q.x + ux * reach, ez = q.z + uz * reach;
      let best = null, bt = reach;
      for (const b of s.buildings) {
        if (b.h < 2.6 || (b.m || 0) > 0.5) continue;
        if (Math.max(q.x, ex) < b.x0 || Math.min(q.x, ex) > b.x1 || Math.max(q.z, ez) < b.z0 || Math.min(q.z, ez) > b.z1) continue;
        const bp = b.p, bn = bp.length / 2;
        for (let i = 0, k = bn - 1; i < bn; k = i++) {
          const ax = bp[2 * k], az = bp[2 * k + 1], sx = bp[2 * i] - ax, sz = bp[2 * i + 1] - az, den = ux * sz - uz * sx;
          if (Math.abs(den) < 1e-6) continue;
          const wx = ax - q.x, wz = az - q.z, t1 = (wx * sz - wz * sx) / den, t2 = (wx * uz - wz * ux) / den;
          if (t1 > 0.5 && t1 < bt && t2 > 0.05 && t2 < 0.95) { bt = t1; best = { x: q.x + ux * t1, z: q.z + uz * t1, sx, sz, b }; }
        }
      }
      if (!best) continue;
      const sl = Math.hypot(best.sx, best.sz) || 1;
      let nx = -best.sz / sl, nz = best.sx / sl;
      if (nx * ux + nz * uz > 0) { nx = -nx; nz = -nz; }   // out of the wall, towards the street
      if (spots.some(o => o.t === t && Math.hypot(o.x - best.x, o.z - best.z) < 4)) continue;
      spots.push({ t, x: best.x + nx * 0.04, z: best.z + nz * 0.04, nx, nz, y: groundAt(best.x, best.z) + Math.min(2.3, best.b.h - 0.5) });
    }
    if (!spots.length) return;
    const rows = Math.ceil(spots.length / HN_COLS), c = document.createElement('canvas');
    c.width = HN_W * HN_COLS; c.height = HN_H * rows;
    const g = c.getContext('2d');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.font = '900 46px "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    spots.forEach((o, i) => {
      const x0 = (i % HN_COLS) * HN_W, y0 = Math.floor(i / HN_COLS) * HN_H, txw = g.measureText(o.t).width || 1;
      const w = Math.min(HN_W - 8, Math.max(HN_H, txw + 34)), px = x0 + (HN_W - w) / 2;
      rr(px + 2, y0 + 3, w - 4, HN_H - 6, 12); g.fillStyle = '#23407a'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#f4f1e8'; rr(px + 8, y0 + 9, w - 16, HN_H - 18, 8); g.stroke();
      g.save(); g.translate(px + w / 2, y0 + HN_H / 2 + 2); g.scale(Math.min(1, (w - 26) / txw), 1); g.fillStyle = '#ffffff'; g.fillText(o.t, 0, 0); g.restore();
      o.k = w / HN_H; o.u0 = px / c.width; o.u1 = (px + w) / c.width; o.v0 = 1 - (y0 + HN_H) / c.height; o.v1 = 1 - y0 / c.height;
    });
    const pos = [], nrm = [], uv = [];
    for (const o of spots) {
      const rx = o.nz, rz = -o.nx, hw = HN_PLATE * o.k / 2, hh = HN_PLATE / 2;   // right, as seen from the street
      const V = (sx, sy, u, v) => { pos.push(o.x + rx * hw * sx, o.y + hh * sy, o.z + rz * hw * sx); nrm.push(o.nx, 0, o.nz); uv.push(u, v); };
      V(-1, -1, o.u0, o.v0); V(1, -1, o.u1, o.v0); V(1, 1, o.u1, o.v1);
      V(-1, -1, o.u0, o.v0); V(1, 1, o.u1, o.v1); V(-1, 1, o.u0, o.v1);
      hnPlates.push({ t: o.t, x: o.x, y: o.y, z: o.z, nx: o.nx, nz: o.nz }); if (hnPlates.length > 600) hnPlates.shift();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    s.hnMat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const m = new THREE.Mesh(geo, s.hnMat);
    m.userData.lod = 'hi'; m.raycast = () => {};
    group.add(m);
  }
  function nearestRoad(s, x, z) { // the sub-tile's road closest to (x, z), within its half width + 2 m
    let best = null, bd = Infinity;
    for (const r of s.roads) {
      const p = r.p;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = dx * dx + dz * dz;
        let t = L > 0 ? ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = Math.hypot(x - p[i] - t * dx, z - p[i + 1] - t * dz) - r.w / 2;
        if (d < bd) { bd = d; best = r; }
      }
    }
    return bd < 2 ? best : null;
  }
  function dashes(geo, x, z, ux, uz, L, hf, lift, lk, rw) {
    const [len, step, hw] = DASH[lk ? lk.dash : 'dash'], col = lk ? lk.lc : dashCol;
    const line = (off, a, b) => {
      const nx = -uz * hw, nz = ux * hw, ox = -uz * off, oz = ux * off;
      const ax = x + ux * a + ox, az = z + uz * a + oz, bx = x + ux * b + ox, bz = z + uz * b + oz;
      // no centre line across a junction (2026-12-15): a street on either side here = it crosses ours
      if (rw) { const mx = (ax + bx) / 2, mz = (az + bz) / 2, o = rw + 1.2; if (onStreet(mx - uz * o, mz + ux * o) || onStreet(mx + uz * o, mz - ux * o)) return; }
      geo.dquad(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz, hf, lift, col);
    };
    if (!len) { for (let s = 0; s < L; s += GS) { const e = Math.min(L, s + GS); line(0.16, s, e); line(-0.16, s, e); } return; }
    for (let s = 2; s + len < L; s += step) line(0, s, s + len);
  }
  function disk(geo, x, z, r, hf, lift, col) {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2;
      geo.dtri(x, z, x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r, hf, lift, col, GS);
    }
  }
  const MM_MARGIN = 40;
  function drawSubMap(s) {
    const c = document.createElement('canvas');
    const x0 = s.x0 - MM_MARGIN, z0 = s.z0 - MM_MARGIN;
    c.width = Math.ceil(s.x1 - s.x0 + 2 * MM_MARGIN); c.height = Math.ceil(s.z1 - s.z0 + 2 * MM_MARGIN);
    const g = c.getContext('2d');
    const path = (p, close) => { for (let i = 0; i < p.length; i += 2) { const X = p[i] - x0, Z = p[i + 1] - z0; if (i) g.lineTo(X, Z); else g.moveTo(X, Z); } if (close) g.closePath(); };
    for (const a of s.areas.concat(s.water)) { g.fillStyle = (AREA[a.k] || AREA.grass)[2]; g.beginPath(); path(a.p, true); for (const h of a.hs || []) path(h, true); g.fill('evenodd'); }
    g.lineCap = g.lineJoin = 'round';
    const pass = (filter, color, width) => { g.strokeStyle = color; for (const r of s.roads) { if (!filter(r)) continue; g.lineWidth = width(r); g.beginPath(); path(r.p); g.stroke(); } };
    pass(r => !CAR.has(r.t), '#f7f4ee', () => 2);
    pass(r => r.tu, '#dcd8cf', r => Math.max(2, r.w * 0.7));   // tunnels: faint, under everything
    pass(r => CAR.has(r.t) && !r.tu && !MAJOR.has(r.t), '#ffffff', r => Math.max(2, r.w));
    pass(r => MAJOR.has(r.t) && !r.tu, '#ffe7a3', r => Math.max(2.5, r.w));
    g.lineWidth = 1;
    for (const b of s.buildings) { // buildings take their borough's colour on the maps too
      if (b.m >= 2.5) continue;
      const lk = lookAt(b.cx, b.cz);
      g.fillStyle = lk ? lk.map : '#cbc3b4'; g.strokeStyle = lk ? lk.mapLine : '#b3a998';
      g.beginPath(); for (const r of b.rings) path(r, true); g.fill('evenodd'); g.stroke();
    }
    return c;
  }

  // ---------------------------------------------------------------- queries
  // footY (the campaign update, 2026-11-18: "everything jumpable"): feet above a building's roof walk over it, not into it
  // things that aren't part of the map but are solid or can be stood on: {floor(x, z, y) -> {y, vx, vz, land(fall) -> bounce speed}
  // | null, push(pos, R, footY) -> true when it moved pos out} (2026-12-24: cft-build.js pieces, cft-wreck.js chunks)
  W.plats = [];
  function platFloor(x, z, y) { let r = null; for (const q of W.plats) { const f = q.floor && q.floor(x, z, y); if (f && (!r || f.y > r.y)) r = f; } return r; }
  W.platFloor = platFloor;
  // the edge you can pull yourself up onto at (x, z): a roof, or the top of something built there
  function edgeAt(x, z) { let r = roofAt(x, z, player.pos.y + BODY); for (const q of W.plats) { const t = q.top ? q.top(x, z, player.pos.y) : null; if (t != null && (r == null || t > r)) r = t; } return r; }
  function collide(pos, R, footY) {
    let hit = buried(pos.x, pos.z, footY) ? false : collideMap(pos, R, footY);   // the houses above a tunnel are not in it
    for (const q of W.plats) if (q.push && q.push(pos, R || ride.radius, footY)) hit = true;
    if (LV && LV.push(pos, R || ride.radius, footY)) hit = true;   // parapets, piers, tunnel walls
    return hit;
  }
  // The parts of buildings near (x, z). Mapped towers are drawn from several parts: a podium, and the tower that starts on its roof
  // (b.m). Until 2026-12-28 only the parts on the ground were solid, so every such tower was a ghost ("i am clipping through it").
  // Without a height (cars, people on the street) only the ones on the ground count.
  const HEADROOM = 1.6;   // less than this between a roof and the part above it = one solid block
  const BODY = 1.35;       // you fit under a part this far above your feet (a little less than where your head stops: ceilAt)
  function solidsAt(x, z, y) {
    const k = bkey(x, z), a = buckets.get(k), u = y == null ? null : upBuckets.get(k);
    return u ? (a ? a.concat(u) : u) : a;
  }
  // Inside a wall: out by the nearest edge that does not lead into the next part (they overlap, and you were thrown to and fro)
  function wayOut(pos, R, footY, list) {
    const inY = b => !b.gone && !(footY != null && b.base != null && (footY > b.base + b.h - 0.45 || (b.m >= 2.5 && footY + BODY < b.base + b.m)));
    const L = list.filter(b => inY(b) && pos.x > b.x0 - 30 && pos.x < b.x1 + 30 && pos.z > b.z0 - 30 && pos.z < b.z1 + 30), on = L.filter(b => inRings(b.rings, pos.x, pos.z)); if (on.length < 2 && L.length < 2) return false;
    let best = Infinity, bx = 0, bz = 0;
    for (const b of L) for (const p of b.rings) { const n = p.length / 2; for (let i = 0, k = n - 1; i < n; k = i++) {
      const x1 = p[2 * k], z1 = p[2 * k + 1], dx = p[2 * i] - x1, dz = p[2 * i + 1] - z1, q = Math.hypot(dx, dz); if (q < 0.05) continue;
      const t = Math.max(0, Math.min(1, ((pos.x - x1) * dx + (pos.z - z1) * dz) / (q * q))), cx = x1 + t * dx, cz = z1 + t * dz, d = (pos.x - cx) ** 2 + (pos.z - cz) ** 2;
      if (d >= best) continue;
      for (const e of [1, -1]) { const ox = cx - dz / q * (R + 0.01) * e, oz = cz + dx / q * (R + 0.01) * e; if (!L.some(o => inRings(o.rings, ox, oz))) { best = d; bx = ox; bz = oz; break; } }
    } }
    if (best === Infinity) return false;
    pos.x = bx; pos.z = bz; return true;
  }
  function collideMap(pos, R, footY) {
    R = R || ride.radius;
    let hit = false;
    for (let it = 0; it < 3; it++) {
      const list = solidsAt(pos.x, pos.z, footY);
      if (!list) return hit;
      let moved = false;
      for (const b of list) {
        if (b.gone || pos.x < b.x0 - R || pos.x > b.x1 + R || pos.z < b.z0 - R || pos.z > b.z1 + R) continue;
        if (footY != null && b.base != null && (footY > roofTop(b, pos.x, pos.z) - 0.45 || (b.m >= 2.5 && footY + BODY < b.base + b.m))) continue;
        let inside = false, best = Infinity, bx = 0, bz = 0;
        for (const p of b.rings) {
          const n = p.length / 2;
          for (let i = 0, k = n - 1; i < n; k = i++) {
            const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1];
            if ((z2 > pos.z) !== (z1 > pos.z) && pos.x < (x1 - x2) * (pos.z - z2) / (z1 - z2) + x2) inside = !inside;
            const dx = x2 - x1, dz = z2 - z1, L = dx * dx + dz * dz;
            let t = L > 0 ? ((pos.x - x1) * dx + (pos.z - z1) * dz) / L : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const cx = x1 + t * dx, cz = z1 + t * dz, dd = (pos.x - cx) ** 2 + (pos.z - cz) ** 2;
            if (dd < best) { best = dd; bx = cx; bz = cz; }
          }
        }
        const dist = Math.sqrt(best) || 1e-6;
        if (inside && wayOut(pos, R, footY, list)) moved = hit = true;
        else if (inside) { pos.x = bx + (bx - pos.x) / dist * (R + 0.01); pos.z = bz + (bz - pos.z) / dist * (R + 0.01); moved = hit = true; }
        else if (dist < R) { pos.x = bx + (pos.x - bx) / dist * R; pos.z = bz + (pos.z - bz) / dist * R; moved = hit = true; }
      }
      if (!moved) return hit;
    }
    return hit;
  }
  // The roof height of the building at (x, z), or null (open ground / not built yet). Roofs are walkable (campaign update).
  // Gabled roofs (houses, b.g = the rise) follow their slope (2026-11-19, the user: "some angled roofs you can't walk on,
  // they have no tangibleness"): before, they counted as flat at the eaves, so you sank into the slope.
  function gableRise(b, x, z) {
    const p = b.p, P = i => [p[2 * (i % 4)], p[2 * (i % 4) + 1]];
    const s = Math.hypot(p[2] - p[0], p[3] - p[1]) >= Math.hypot(p[4] - p[2], p[5] - p[3]) ? 0 : 1;   // the same choice as gable()
    const A = P(s), B = P(s + 1), C = P(s + 2), D = P(s + 3);
    const m1x = (D[0] + A[0]) / 2, m1z = (D[1] + A[1]) / 2, m2x = (B[0] + C[0]) / 2, m2z = (B[1] + C[1]) / 2;
    const ux = m2x - m1x, uz = m2z - m1z, L = Math.hypot(ux, uz) || 1;
    const across = q => Math.abs(((q[0] - m1x) * uz - (q[1] - m1z) * ux) / L);   // distance from the ridge line
    const half = Math.max(0.5, (across(A) + across(D)) / 2);
    return b.g * Math.max(0, 1 - across([x, z]) / half);
  }
  function roofTop(b, x, z) { return b.base + b.h + (b.g && b.p.length === 8 ? gableRise(b, x, z) : 0); }
  W.roofTop = roofTop;
  // Parts on top of each other are one block: the answer is its top. A part high up with air under it (a passage, a bridge between
  // towers) only counts when you say how high you are (y): the block you are in or above.
  const overAt = (b, x, z) => b.base != null && !b.gone && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && inRings(b.rings, x, z);
  function roofAt(x, z, y) {
    const k = bkey(x, z), list = buckets.get(k), up = upBuckets.get(k);
    let top = null;
    if (list) for (const b of list) if (overAt(b, x, z)) { const t = roofTop(b, x, z); if (top == null || t > top) top = t; }
    if (up) {
      let L = null; for (const b of up) if (overAt(b, x, z)) (L = L || []).push(b);
      if (L) for (const b of L.length > 1 ? L.sort((p, q) => p.base + p.m - q.base - q.m) : L) {
        const lo = b.base + b.m, t = roofTop(b, x, z);
        if (top != null && lo <= top + HEADROOM) top = Math.max(top, t); else if (y != null && y >= lo) top = t;
      }
    }
    return top;
  }
  // the underside of a part over your head, or Infinity
  function ceilAt(x, z, y) { const up = upBuckets.get(bkey(x, z)); let c = Infinity; if (up) for (const b of up) if (overAt(b, x, z) && b.base + b.m >= y + 1) c = Math.min(c, b.base + b.m); return c; }
  W.roofAt = roofAt;
  // registered sub-tiles (buildings, roads) within r of (x, z): the campaign's secret finder reads their footprints
  W.subsNear = (x, z, r) => allSubs.filter(s => s.reg && s.buildings && rectDist(s, x, z) < r);
  function streetAt(x, z) {
    const list = nameBuckets.get(bkey(x, z));
    if (!list) return '';
    let best = 14, name = '';
    for (const s of list) {
      const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = dx * dx + dz * dz;
      let t = L > 0 ? ((x - s.x1) * dx + (z - s.z1) * dz) / L : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - s.x1 - t * dx, z - s.z1 - t * dz) + (s.car ? 0 : 3);
      if (d < best) { best = d; name = s.name; }
    }
    return name;
  }
  function nearestWalk(x, z, maxD, carOnly) {
    let best = null, bd = maxD || 300;
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > bd) continue;
      for (const sg of s.walk) {
        if ((carOnly && !sg.car) || sg.br) continue;   // a street, never a bridge or a tunnel: places, doors and starts are down here
        const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, L = dx * dx + dz * dz;
        let t = L > 0 ? ((x - sg.x1) * dx + (z - sg.z1) * dz) / L : 0;
        t = Math.max(0, Math.min(1, t));
        const px = sg.x1 + t * dx, pz = sg.z1 + t * dz, d = Math.hypot(px - x, pz - z) + (sg.car ? 0 : 3);
        if (d < bd && !heightAt(px, pz)) { bd = d; best = { x: px, z: pz, yaw: Math.atan2(-dx, -dz), car: sg.car, w: sg.w, dist: d }; }
      }
    }
    return best;
  }
  // Open ground for someone of radius r at (x, z): no building footprint under them or r around them.
  const clearAt = (x, z, r) => !inMetro(x, z, r * 0.6) && !heightAt(x, z) && !heightAt(x + r, z) && !heightAt(x - r, z) && !heightAt(x, z + r) && !heightAt(x, z - r);
  W.clearAt = (x, z, r) => clearAt(x, z, r == null ? 0.5 : r);
  // A fixed place to stand for someone tied to a spot (mission givers, turf bosses; 2026-11-24, the user: "people giving
  // missions are inside the building ... they need to have a specific place"). On the pavement of a street with cars,
  // facing the street; slot (an integer) spreads several people 1.6 m apart along the kerb.
  // Returns {x, z, yaw, onStreet} (yaw = a figure facing the street; figures face their -z), never inside a wall: with no
  // street loaded yet it pushes (x, z) out of any building and onStreet is false (the caller tries again later).
  // 2026-12-25: the BEST free kerb around, not the first one found. A mapped sidewalk used to count as "road", so on every
  // street that has one the kerb was refused and people ended up in the alley behind the house (Max 38 m from your door).
  // Metres from (x, z) decide; the far side of the street, a back alley and every metre of wall in between cost extra.
  // 2026-12-28 ("zoe is inside her store not outside of it"): never under a roof the coarse height grid missed or under the upper floors
  // of a raised building (those are in no grid), and a closed courtyard behind the shop only when there is nothing else.
  const covered = (x, z) => { for (const [a, b] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) if (roofAt(x + a, z + b) != null) return true;
    for (const s of allSubs) if (s.reg && s.buildings && rectDist(s, x, z) < 60) { if (!s.raised) s.raised = s.buildings.filter(b => b.m >= 2.5); for (const b of s.raised) if (!b.gone && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inRings(b.rings, x, z)) return true; }
    return false; };
  const boxedIn = (x, z) => { let k = 0; for (let a = 0; a < 16; a++) { const c = Math.cos(a * 0.3927), s = Math.sin(a * 0.3927); for (let r = 1; r < 26; r += 0.8) if (heightAt(x + c * r, z + s * r)) { k++; break; } if (a - k > 0) return false; } return true; };
  W.covered = covered; W.boxedIn = boxedIn;
  W.standSpot = function (x, z, slot) {
    const s0 = (slot || 0) * 1.6;
    const wallsTo = (px, pz) => { const L = Math.hypot(px - x, pz - z), n = Math.ceil(L); let c = 0; for (let i = 1; i < n; i++) if (heightAt(px + (x - px) * i / n, pz + (z - pz) * i / n)) c++; return c; };
    const around = (R, carOnly) => {
      let best = null, bs = 1e9;
      for (const s of allSubs) {
        if (!s.reg || rectDist(s, x, z) > R) continue;
        for (const sg of s.walk) {
          if (carOnly && !sg.car && sg.t !== 'pedestrian') continue;
          const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
          const t = Math.max(0, Math.min(L, (x - sg.x1) * ux + (z - sg.z1) * uz)), wx = sg.x1 + t * ux, wz = sg.z1 + t * uz, d = Math.hypot(wx - x, wz - z), hw = (sg.w || 6) / 2;
          if (d > R || d - hw - 2 > bs) continue;
          const own = (x - wx) * nx + (z - wz) * nz < 0 ? -1 : 1, alley = sg.t === 'service' || sg.t === 'track' ? 14 : sg.car ? 0 : 6;
          for (const sd of [own, -own]) for (const k of [0, 2, -2, 4, -4, 7, -7, 11, -11]) for (const off of [hw + 1.1, hw + 0.7, hw + 1.7]) {
            const px = wx + ux * (s0 + k) + nx * off * sd, pz = wz + uz * (s0 + k) + nz * off * sd;
            let c = Math.hypot(px - x - ux * s0, pz - z - uz * s0) + alley + (sd === own ? 0 : 5);
            if (c >= bs || !clearAt(px, pz, 0.55) || onStreet(px, pz) || carAt(px, pz, 0.3)) continue;
            c += wallsTo(px, pz) * 1.5 + (c < bs && W.propNear(px, pz, 0.9) ? 3 : 0);   // not in the middle of a café table
            if (c < bs && covered(px, pz)) continue;
            if (c < bs && boxedIn(px, pz)) c += 45;
            if (c < bs) { bs = c; best = { x: px, z: pz, yaw: Math.atan2(-sd * nx, -sd * nz) + Math.PI, onStreet: true }; }
          }
        }
      }
      return best;
    };
    const kerb = around(60, true) || around(40) || around(160, true) || around(160);
    if (kerb) return kerb;
    // no free kerb at all: the middle of the street (nearestWalk never answers from inside a building), else (nothing loaded
    // yet) pushed out of the wall for now; the caller tries again
    const w = nearestWalk(x, z, 160, true) || nearestWalk(x, z, 160);
    if (w && clearAt(w.x, w.z, 0.3)) return { x: w.x, z: w.z, yaw: w.yaw, onStreet: true };
    const pos = { x, z };
    collide(pos, 0.6);
    return { x: pos.x, z: pos.z, yaw: w ? Math.atan2(pos.x - w.x, pos.z - w.z) : 0, onStreet: false };
  };
  // Puts you `d` metres in front of a figure for a talk (mission scenes): in front of where they stand facing (their
  // userData.standYaw, else their rotation), or a little to either side when a wall is there. On foot only.
  W.TALK_GAP = 1.35 * CHAR_K;   // half a person of air between the two of you (2026-12-24, the user; it was 2 m x CHAR_K)
  W.stageBefore = function (fig, d) {
    if (d == null) d = W.TALK_GAP;
    if (!fig || ride.mode === 'drive' || player.carAir) return false;
    const fx = fig.position.x, fz = fig.position.z, base = fig.userData && fig.userData.standYaw != null ? fig.userData.standYaw : fig.rotation.y;
    for (const turn of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, Math.PI]) {
      const a = base + turn, px = fx - Math.sin(a) * d, pz = fz - Math.cos(a) * d;
      if (!clearAt(px, pz, 0.45) || carAt(px, pz, 0.25)) continue;
      player.pos.set(px, surfaceAt(px, pz), pz); player.vel.set(0, 0, 0); player.vy = 0; player.speed = 0; player.grounded = true;
      player.face = player.heading = Math.atan2(fx - px, fz - pz) + Math.PI;
      fig.rotation.y = Math.atan2(px - fx, pz - fz) + Math.PI;   // and they turn to you
      W.settle();
      return true;
    }
    return false;
  };
  // You stand still, right now (2026-12-25, toxic round 4: "mid-roll", "a headless torso", "they look away from each other"):
  // rolls, swings and the web end, and the figure goes where you are. A scene stops the world, and with it updatePlayer, the
  // only place that moved the figure: until then it stayed where and how it was, while the camera looked at your new place.
  W.settle = function () {
    if (ride.mode === 'drive') return;
    player.dodge = null; player.climb = player.vault = null; W.tether = null; player.vel.set(0, 0, 0); player.vy = 0; player.speed = 0; player.pitch = 0; player.grounded = true; player.sliding = false; player.moveYaw = null;
    avatar.position.copy(player.pos); avatar.rotation.set(0, player.face, 0); avatar.updateMatrixWorld(true);
  };
  // A random point on a street between minD and maxD from (cx, cz); optional filter(x, z).
  const LEVELS = f => { f.levels = true; return f; };
  function randomWalkSpot(cx, cz, minD, maxD, filter, rnd) {
    rnd = rnd || Math.random;
    const subs = allSubs.filter(s => s.reg && s.walkLen > 0 && rectDist(s, cx, cz) < maxD);
    if (!subs.length) return null;
    const total = subs.reduce((a, s) => a + s.walkLen, 0);
    for (let a = 0; a < 200; a++) {
      let r = rnd() * total, s = subs[0];
      for (const q of subs) { if (r < q.walkLen) { s = q; break; } r -= q.walkLen; }
      const rr = rnd() * s.walkLen, ws = s.walk;
      let lo = 0, hi = ws.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (ws[mid].acc < rr) lo = mid + 1; else hi = mid; }
      const sg = ws[lo], t = rnd();
      const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1, L = Math.hypot(dx, dz) || 1, off = (rnd() - 0.5) * sg.w * 0.5;
      const x = sg.x1 + dx * t - dz / L * off, z = sg.z1 + dz * t + dx / L * off;
      const d = Math.hypot(x - cx, z - cz);
      if (d < minD || d > maxD) continue;
      if (heightAt(x, z) || heightAt(x + 1.5, z) || heightAt(x - 1.5, z) || heightAt(x, z + 1.5) || heightAt(x, z - 1.5)) continue;
      if (sg.br && !(filter && filter.levels)) continue;   // missions, coins and shops stay on the streets; traffic and people (LEVELS) use the bridges too
      if (filter && !filter(x, z, sg)) continue;
      return { x, z, yaw: Math.atan2(-dx, -dz), car: sg.car };
    }
    return null;
  }
  function buildingsNear(x, z, r) {
    const out = [];
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > r) continue;
      for (const b of s.buildings) if (b.m < 2.5 && Math.hypot(b.cx - x, b.cz - z) < r) out.push(b);
    }
    return out;
  }
  // A point on the outside wall of building b that faces the nearest street: {x, z, nx, nz, street:{x,z,yaw}}
  function wallSpot(b) {
    const st = nearestWalk(b.cx, b.cz, 80);
    if (!st) return null;
    const p = b.p, n = p.length / 2;
    let best = null, bd = Infinity;
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1];
      const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz;
      if (L2 < 9) continue;
      let t = ((st.x - x1) * dx + (st.z - z1) * dz) / L2;
      t = Math.max(0.2, Math.min(0.8, t));
      const cx = x1 + t * dx, cz = z1 + t * dz, d = Math.hypot(cx - st.x, cz - st.z);
      if (d < bd) { const L = Math.sqrt(L2); bd = d; best = { x: cx, z: cz, nx: dz / L, nz: -dx / L }; }
    }
    if (!best) return null;
    // the outward normal points away from the centroid
    if ((best.x - b.cx) * best.nx + (best.z - b.cz) * best.nz < 0) { best.nx = -best.nx; best.nz = -best.nz; }
    best.street = st;
    return best;
  }
  function housenumbersNear(x, z, r) {
    const out = [];
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > r) continue;
      for (const h of s.hn) if (Math.hypot(h.x - x, h.z - z) < r) out.push(h);
    }
    return out;
  }
  function waterNear(x, z, r) { // nearest street point next to water or a park area, {x, z, kind}
    let best = null, bd = r;
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > r) continue;
      for (const a of s.water) for (let i = 0; i < a.p.length; i += 8) {
        const d = Math.hypot(a.p[i] - x, a.p[i + 1] - z);
        if (d < bd) { const w = nearestWalk(a.p[i], a.p[i + 1], 60); if (w) { bd = d; best = { x: w.x, z: w.z, kind: 'water' }; } }
      }
    }
    return best;
  }
  function areaNear(x, z, r, kinds) {
    let best = null, bd = r;
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > r) continue;
      for (const a of s.areas) {
        if (!kinds.includes(a.k) || Math.abs(signedArea(a.p)) < 1500) continue;
        const d = Math.hypot(a.p[0] - x, a.p[1] - z);
        if (d < bd) { const w = nearestWalk(a.p[0], a.p[1], 60); if (w) { bd = d; best = { x: w.x, z: w.z, kind: a.k }; } }
      }
    }
    return best;
  }
  Object.assign(W, { heightAt, roadAt, collide, streetAt, nearestWalk, randomWalkSpot, buildingsNear, wallSpot, housenumbersNear, waterNear, areaNear,
    groundAt, surfaceAt: surfaceNear, elevAt, normalAt,
    terrain: () => ({ on: !terr.off && terr.h0 != null, off: terr.off, h0: terr.h0, exag: EXAG, grid: GS, tiles: terr.tiles.size, inflight: terr.inflight }),
    terrainReady: s => terrainReady(s), to15: (x, z) => to15(x, z),
    terrainTiles: () => terr.tiles,
    inside: (x, z) => (buckets.get(bkey(x, z)) || []).some(b => b.m < 2.5 && !b.gone && inRings(b.rings, x, z)), subs: () => allSubs, tiles: () => tiles });
  // Off the car lanes (2026-12-18, the user: "the car road should not have objects spawning on it, other than cars"):
  // a spot on or touching a lane moves out to the pavement beside the nearest car street, on the side it was on (the
  // other side if that is a wall). null when there is no open pavement there.
  function offLane(x, z) {
    if (!laneNear(x, z, 0.6)) return { x, z };
    const w = nearestWalk(x, z, 30, true);
    if (!w) return null;
    const dx = -Math.sin(w.yaw), dz = -Math.cos(w.yaw), nx = -dz, nz = dx, side = (x - w.x) * nx + (z - w.z) * nz >= 0 ? 1 : -1;
    for (const sd of [side, -side]) for (const extra of [1.3, 2.1, 0.8]) {
      const o = (w.w || 6) / 2 + extra, kx = w.x + nx * o * sd, kz = w.z + nz * o * sd;
      if (!laneNear(kx, kz, 0.5) && clearAt(kx, kz, 0.6)) return { x: kx, z: kz };
    }
    return null;
  }
  W.offLane = offLane;
  // what the game's modules use: never in a lane (traffic and passers-by use the street one, randomWalkSpot)
  // A filter that reads the street, (x, z, sg) => sg.car ..., is choosing a road on purpose (stunt ramps, tests): that
  // spot stays on the street.
  W.randomWalkSpot = function (cx, cz, minD, maxD, filter, rnd) {
    if (filter && filter.length >= 3) return randomWalkSpot(cx, cz, minD, maxD, filter, rnd);
    for (let t = 0; t < 8; t++) {
      const sp = randomWalkSpot(cx, cz, minD, maxD, filter, rnd);
      if (!sp) return null;
      const q = offLane(sp.x, sp.z);
      if (!q) continue;
      const d = Math.hypot(q.x - cx, q.z - cz);
      if (d < minD * 0.9 || d > maxD * 1.05 || (filter && !filter(q.x, q.z))) continue;
      sp.x = q.x; sp.z = q.z; sp.car = false;
      return sp;
    }
    return null;
  };

  // ---------------------------------------------------------------- people, animals, figments: how they look and move (cft-figures.js)
  const MOTION = W.motion = window.CFTMotion ? window.CFTMotion.create({ still: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), poses: n => !!(W.poses && W.poses[n]) }) : null;   // how movement feels (cft-motion.js)
  const { shade, hipsAt, skateLegs, RIDE_FIT, plantFeet, castSrc, modelPeople, modelEntry, hairBend, FACES, syncModels,
    MON_MODELS, MON_LAZY, MON_H, monSrc } = window.CFTFigures.create({
    opts, THREE, LOW, GFX, camera, MAT, _c, Merge, CYL, SPHERE, CONE, CYL8, TAPER, seg, SHARED, shared, W, CHAR_K, PERF,
    hash, angDiff, motion: MOTION, destroyed: () => destroyed, me: () => body, still: () => !!W.frozen, monModel: (...a) => monModel(...a) });

  // ---------------------------------------------------------------- the modelled cars (2026-12-16, tools/car_models.py)
  // cars.glb: b_<kind> bodies, l_<kind> light strips, two wheels. Parked cars = one instanced geometry per style (body +
  // lights + four wheels); everything that drives = a chassis that rolls and pitches on its springs, wheels that turn
  // (W.rollCar), lights in the glow material and, at night, the headlamps' light on the road (cft-air beam).
  const CARS = { ready: false, g: {} }, carWait = new Set(), carPaint = new Map(), wheelAxle = new Map();
  W.CARS = CARS;
  function joinGeo(parts) { // [[geometry, matrix or null, flip]] -> one indexed geometry {position, normal, color, mk}
    const P = [], N = [], C = [], M = [], I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const [g, m] of parts) {
      const A = g.attributes, at = P.length / 3, mk = A.mk;
      if (m) nm.getNormalMatrix(m);
      for (let i = 0; i < A.position.count; i++) {
        v.fromBufferAttribute(A.position, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(A.normal, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
        C.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i)); M.push(mk ? mk.getX(i) : 0);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(at + g.index.getX(i)); else for (let i = 0; i < A.position.count; i++) I.push(at + i);
    }
    const o = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['mk', M, 1]]) o.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    o.setIndex(I); o.computeBoundingSphere();
    return o;
  }
  const wheelMat = (s, sx, z, y) => new THREE.Matrix4().compose(new THREE.Vector3(sx * (s.Wd / 2 - 0.12), y, z), new THREE.Quaternion().setFromAxisAngle(BLOB_UP, sx > 0 ? 0 : Math.PI), new THREE.Vector3(s.wr, s.wr, s.wr));
  const wheelOf = k => CARS.g[k === 'van' || k === 'bus' ? 'wheel_s' : 'wheel_a'];
  function loadCars() {
    if (LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    new THREE.GLTFLoader().load('_/theme/cars.glb?v=1', gl => {
      if (destroyed) return;
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        const A = o.geometry.attributes, g = new THREE.BufferGeometry();
        g.setAttribute('position', A.position); g.setAttribute('normal', A.normal); g.setAttribute('color', A._col); g.setAttribute('mk', A._mk); g.setIndex(o.geometry.index);
        CARS.g[o.name] = g;
      });
      const K = new THREE.Matrix4().makeScale(CAR_K, CAR_K, CAR_K);
      for (const [k, to] of [['hatch', PROP.carHi[0]], ['sedan', PROP.carHi[1]], ['suv', PROP.carHi[2]], ['van', PROP.vanHi]]) {
        const s = CAR_SPEC[k], L2 = s.L / 2, w = wheelOf(k);
        const g = joinGeo([[CARS.g['b_' + k], null], [CARS.g['l_' + k], null], ...[s.wf, s.wb].flatMap(a => [1, -1].map(sx => [w, wheelMat(s, sx, a - L2, s.wr)]))]).applyMatrix4(K);
        for (const t of [to, cullGeos.get(to)]) if (t) { for (const n in g.attributes) t.setAttribute(n, g.attributes[n]); t.setIndex(g.index); if (t === to) t.computeBoundingSphere(); }
      }
      CARS.ready = true;
      lodT = 0;
      for (const w of carWait) if (w.g.parent) dressCar(w.g, w.kind, w.color, w.opts);   // the ones already on the road change clothes
      carWait.clear();
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('The car models did not load; the simple cars stay.', e && e.message));
  }
  function paintedBody(k, paint) { // the body with its paint mixed in (shared per colour)
    const key = k + '|' + paint;
    let g = carPaint.get(key);
    if (!g) {
      const b = CARS.g['b_' + k], C = b.attributes.color, M = b.attributes.mk, a = new Float32Array(C.count * 3), c = new THREE.Color(paint);
      for (let i = 0; i < C.count; i++) { const t = Math.abs(M.getX(i) - 1) < 0.4; a[i * 3] = C.getX(i) * (t ? c.r : 1); a[i * 3 + 1] = C.getY(i) * (t ? c.g : 1); a[i * 3 + 2] = C.getZ(i) * (t ? c.b : 1); }
      g = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'mk']) g.setAttribute(n, b.attributes[n]);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setIndex(b.index); g.computeBoundingSphere();
      carPaint.set(key, shared(g));
    }
    return g;
  }
  function axleGeo(k, sides) { // one or both wheels of an axle, turning round x at the origin
    const key = k + '|' + sides.join();
    if (!wheelAxle.has(key)) wheelAxle.set(key, shared(joinGeo(sides.map(sx => { const m = wheelMat(CAR_SPEC[k], sx, 0, 0); if (sides.length === 1) m.elements[12] = 0; return [wheelOf(k), m]; }))));
    return wheelAxle.get(key);
  }
  const carLate = new Set();   // cars dressed before mod-rides.glb was in (loadPacks dresses them again)
  // Fills group g0 with the modelled car: chassis (body, extras, lights) + axles. opts.steer: the front wheels turn (yours).
  function dressCar(g0, kind, color, o) {
    o = o || {};
    const k = CAR_KIND[kind], s = CAR_SPEC[k], L2 = s.L / 2;
    for (const c of g0.children.slice()) { g0.remove(c); c.traverse(q => { if (q.isMesh && q.geometry && !SHARED.has(q.geometry)) q.geometry.dispose(); }); }
    const ch = new THREE.Group(), x = new Merge(), lm = new Merge();
    const at = { cabZ: (s.rf + s.rb) / 2 - L2 }, load = o.silly && kind !== 'bus' && kind !== 'truck' ? o.silly : null;
    const own = { taxi: 1, police: 1, truck: 1, bus: 1 }[kind] && 'car_' + kind, had = !!W.packs && W.packs.has('rides');
    if (had) {   // the modelled ones (tools/models_rides.py)
      const add = (n, mat, y, z) => { const g = W.piece(n); if (!g) return; const q = new THREE.Mesh(g, mat); q.position.set(0, y, z); q.castShadow = !LOW && mat !== MAT.glow; ch.add(q); };
      if (own) { add(own, MAT.vc, 0, 0); add(own + '_glow', MAT.glow, 0, 0); }
      if (load) add('load_' + load, MAT.vc, s.roof + 0.09, at.cabZ);
    } else { carExtras(x, lm, kind, s, at, o.silly); if ((own || load) && carLate.size < 300) carLate.add({ g: g0, kind, color, opts: o }); }
    const mesh = (g, mat, sh) => { const m = new THREE.Mesh(g, mat); m.castShadow = !LOW && sh; return m; };
    ch.add(mesh(paintedBody(k, carPaintOf(kind, color)), MAT.vc, true), mesh(shared(CARS.g['l_' + k]), MAT.glow, false));
    if (x.p.length) ch.add(x.mesh());
    if (lm.p.length) ch.add(new THREE.Mesh(lm.build(), MAT.glow));
    g0.add(ch);
    const wheels = [], steer = [];
    const axle = (z, sides, lock) => {
      const piv = new THREE.Group(), m = mesh(axleGeo(k, sides), MAT.vc, false);   // the body's shadow covers the wheels
      piv.position.set(sides.length > 1 ? 0 : sides[0] * (s.Wd / 2 - 0.12), s.wr, z - L2); piv.add(m); g0.add(piv);
      wheels.push(m); if (lock) steer.push(piv);
    };
    if (o.steer) { axle(s.wf, [1], true); axle(s.wf, [-1], true); } else axle(s.wf, [1, -1], false);
    axle(s.wb, [1, -1], false);
    if (AIR && !o.still) { const b = AIR.beam(8.5, 20); b.position.set(0, 0.09, -L2 + 0.1); g0.add(b); }
    g0.userData.car = { ch, wheels, steer, wr: s.wr * CAR_K, spin: 0, roll: 0, rv: 0, pit: 0, pv: 0, L: s.L * CAR_K, Wd: s.Wd * CAR_K, wb: (s.wb - L2) * CAR_K };
  }
  // Wheels, steering and springs of a modelled car: v = speed (m/s, + = forwards), lock = front wheels (radians, + = left),
  // side / fore = the push sideways (+ = towards the car's right) and forwards (m/s2) that the body leans against.
  W.rollCar = function (g0, dt, v, lock, side, fore) {
    const c = g0 && g0.userData.car;
    if (!c || !(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    c.spin = (c.spin - v * dt / c.wr) % (Math.PI * 2);
    for (const w of c.wheels) w.rotation.x = c.spin;
    for (const p of c.steer) p.rotation.y = lock || 0;
    const tr = Math.max(-0.085, Math.min(0.085, (side || 0) * 0.0062)), tp = Math.max(-0.05, Math.min(0.06, (fore || 0) * 0.0042));
    c.rv += ((tr - c.roll) * 90 - c.rv * 11) * dt; c.roll += c.rv * dt;
    c.pv += ((tp - c.pit) * 90 - c.pv * 11) * dt; c.pit += c.pv * dt;
    c.ch.rotation.set(c.pit, 0, c.roll);
  };
  function loadProps() {
    if (LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    new THREE.GLTFLoader().load('_/theme/props.glb?v=5', gl => {
      if (destroyed) return;
      const to = { lamp: PROP.lamp, bench: PROP.bench, hydrant: PROP.hydrant, bin: PROP.bin, box: PROP.box, manhole: PROP.hole, drain0: PROP.drain[0], drain1: PROP.drain[1], drain2: PROP.drain[2], planter_a: DECOR.planter.a, planter_b: DECOR.planter.b, da_boxplanter: DECOR.boxplanter.a };
      for (const k of ['bags', 'bikes', 'news', 'aframe', 'meter', 'bollards', 'barrier', 'boxplanter', 'crates', 'cabinet']) to['d_' + k] = DECOR[k].b;
      gl.scene.traverse(o => { if (o.isMesh && to[o.name]) { swapGeo(to[o.name], unpackGeo(o)); if (/^drain/.test(o.name)) drainOpening(to[o.name], o.name === 'drain2'); } });   // packed since 2026-12-24 (glb_pack.py)
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('Street furniture models did not load; the simple shapes stay.', e && e.message));
  }
  // the opening of a drain (op, see MAT.drain) = the box round its floor, 42 cm down
  function drainOpening(t, round) {
    const P = t.attributes.position, b = [1e9, -1e9, 1e9, -1e9], n = P.count, a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) if (P.getY(i) < -0.419) { b[0] = Math.min(b[0], P.getX(i)); b[1] = Math.max(b[1], P.getX(i)); b[2] = Math.min(b[2], P.getZ(i)); b[3] = Math.max(b[3], P.getZ(i)); }
    for (let i = 0; i < n; i++) a.set([(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[1] - b[0]) / 2, (b[3] - b[2]) / 2 * (round ? -1 : 1)], i * 4);
    for (const x of [t, cullGeos.get(t)]) if (x) x.setAttribute('op', new THREE.BufferAttribute(a, 4));
  }
  // Shapes packed by tools/glb_pack.py: int16 positions in steps of the node's extras.q metres
  function unpackGeo(o) {
    const g = o.geometry, P = g.attributes.position, q = o.userData.q || 1, f = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { f[i * 3] = P.getX(i) * q; f[i * 3 + 1] = P.getY(i) * q; f[i * 3 + 2] = P.getZ(i) * q; }
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.computeBoundingSphere();
    return g;
  }
  function swapGeo(t, g) { // the new shape into a shared geometry (and its culling twin), so everything already standing changes
    const A = g.attributes, put = { position: A.position, normal: A.normal, color: A._col, mk: A._mk, uv: A.uv };
    for (const x of [t, cullGeos.get(t)]) { if (!x) continue; for (const k in put) if (put[k]) x.setAttribute(k, put[k]); x.setIndex(g.index); if (x === t) x.computeBoundingSphere(); }
  }
  // The trees and bushes from Blender (tools/tree_models.py -> trees.glb, 2026-12-24): t<kind>_<level> wood, c<kind>_<level> leaf cards
  function loadTrees() {
    if (LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    new THREE.GLTFLoader().load('_/theme/trees.glb?v=1', gl => {
      if (destroyed) return;
      const lv = { hi: TREE_HI, mid: TREE, lo: TREE_LO }, pairs = {};
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        const m = /^([tc])(\d)_(hi|mid|lo)$/.exec(o.name), b = /^b(\d)$/.exec(o.name);
        if (m) (pairs[m[3] + m[2]] = pairs[m[3] + m[2]] || {})[m[1]] = unpackGeo(o); else if (b) swapGeo(BUSH[+b[1]], unpackGeo(o));
      });
      for (const n of ['hi', 'mid', 'lo']) for (let k = 0; k < 5; k++) { const q = pairs[n + k], T = lv[n][k]; if (!q) continue; if (q.t && q.c) liftTree(k, 'model', q.t, q.c); if (q.t) swapGeo(T.trunk, q.t); if (q.c) swapGeo(T.crown, q.c); }
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('Tree models did not load; the simple trees stay.', e && e.message));
  }
  // The architecture kit and the street landmarks (tools/city_models.py -> city.glb, 2026-12-24)
  function loadCity() {
    if (!KITON) return;
    new THREE.GLTFLoader().load('_/theme/city.glb?v=3', gl => {
      if (destroyed) return;
      const geos = {};
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        const m = /^(k|h|hg)_(\w+)$/.exec(o.name);
        if (!m) return;
        const g = unpackGeo(o);
        if (m[1] !== 'k') { if (DECOR[m[2]]) swapGeo(DECOR[m[2]][m[1] === 'h' ? 'b' : 'glow'], g); return; }
        const A = g.attributes; geos[m[2]] = shared(new THREE.BufferGeometry().setAttribute('position', A.position).setAttribute('normal', A.normal).setAttribute('color', A._col).setAttribute('mk', A._mk).setIndex(g.index));
      });
      stepGeos(geos); gableGeos(geos); footGeos(geos);
      kitPool = KIT.map(([name, , cap, cast]) => { const im = new THREE.InstancedMesh(geos[name], MAT.kit, cap); im.setColorAt(0, _c.set(0xffffff)); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = false; im.raycast = () => {}; scene.add(im); return im; });
      poolT = null; W.cityModels = true;
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('City models did not load; walls and roofs stay plain.', e && e.message));
  }
  function loadMonsters() {
    if (!THREE.GLTFLoader || !THREE.SkeletonUtils || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    monLoader = new THREE.GLTFLoader();
    for (const k of Object.keys(MON_MODELS)) if (!MON_LAZY.has(k)) for (const n of MON_MODELS[k]) loadMon(n, false);
    for (const k of monWanted) W.needMonster(k);
  }
  // one at a time, small ones first in line; an asked-for one jumps the queue
  const MON_V = { goose: 5 };   // a remodelled one gets a new number, so nobody keeps the old file (the goose: cft-honk.js asks for the same)
  let monLoader = null; const monQ = [], monAsked = new Set(), monWanted = new Set(), monFailed = new Set(); let monBusy = 0;
  function loadMon(name, first) { if (monAsked.has(name)) return; monAsked.add(name); if (first) monQ.unshift(name); else monQ.push(name); nextMon(); }
  W.needMonster = kind => { const l = MON_MODELS[kind]; if (!l || (l.every(n => monAsked.has(n)))) return; if (!monLoader) { monWanted.add(kind); return; } for (const n of l) loadMon(n, true); };
  // true when its model is in, or when it will never come (no models, failed): then the stand-in is all there is
  W.monsterReady = kind => !MON_LAZY.has(kind) || !monLoader || MON_MODELS[kind].some(n => monSrc[n] || monFailed.has(n));
  let noGlow = null;
  // The glow map is added on top of the material's emissive colour (which stays free for the white hit flash, W.hitFlash)
  const glowFix = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\n totalEmissiveRadiance += texture2D( emissiveMap, vUv ).rgb * 1.7;\n#endif'); };
  function nextMon() {
    if (monBusy >= 4 || !monQ.length || destroyed) return;
    const name = monQ.shift(); monBusy++;
    const over = () => { monBusy--; nextMon(); };
    monLoader.load('_/theme/mon-' + name + '.glb?v=' + (MON_V[name] || 4), gl => {
      if (destroyed) return;
      const sc = gl.scene, texs = [];
      sc.traverse(o => {
        if (!o.isMesh) return;
        SHARED.add(o.geometry);   // every figure of the kind is a clone with the same geometry
        o.castShadow = !LOW; o.frustumCulled = false;   // skinned: the bind-pose bounds lag behind the animation
        // since 2026-11-27 each model carries a Blender-baked colour map + normal map + roughness (tools/monster_render.py);
        // our own (tools/figment_kit.py) also a roughness + metal map and a glow map
        const old = o.material, map = old.map, normalMap = old.normalMap || null, orm = old.metalnessMap || null;
        let glow = old.emissiveMap || null;
        if (orm && !glow) glow = noGlow || (noGlow = Object.assign(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1), { needsUpdate: true }));   // so all of ours share one shader
        for (const t of [map, glow]) if (t && t !== noGlow) { t.encoding = THREE.LinearEncoding; t.anisotropy = 4; t.needsUpdate = true; }   // this game draws in display colours
        o.material = GFX ? new THREE.MeshStandardMaterial(Object.assign({ map, normalMap, roughness: orm ? 1 : normalMap ? old.roughness : 0.5, metalness: orm ? 1 : 0, envMapIntensity: orm ? 0.9 : 0.6, side: orm ? THREE.FrontSide : old.side }, orm ? { roughnessMap: orm, metalnessMap: orm, emissiveMap: glow } : {}))
          : new THREE.MeshLambertMaterial(Object.assign({ map, side: orm ? THREE.FrontSide : old.side }, orm ? { emissiveMap: glow } : {}));
        if (orm) { o.material.onBeforeCompile = glowFix; o.material.customProgramCacheKey = () => 'cft-figment-glow'; }
        if (GFX) GFX.rim(o.material);   // sets defines only, so it sits next to glowFix
        seeThrough(o.material, 0, 'mega');   // between the camera and you: you see yourself through it (2026-12-25, toxic round 3); its white-flash and tint copies take it along
        texs.push(map, normalMap, orm, glow);
        old.dispose();
      });
      const box = new THREE.Box3().setFromObject(sc);
      const clip = n => gl.animations.find(a => a.name === n) || null;
      const any = (...ns) => { for (const n of ns) { const c = clip(n); if (c) return c; } return null; };
      const rec = { scene: sc, h0: Math.max(0.2, box.max.y - box.min.y), y0: box.min.y,
        clips: { idle: any('Idle', 'Flying_Idle'), walk: any('Walk', 'Flying_Idle'), run: any('Run', 'Fast_Flying', 'Walk'), atk: any('Punch', 'Bite_Front', 'Headbutt', 'Weapon'), hit: any('HitReact', 'HitRecieve'), honk: any('Honk') } };
      // its pictures go to the graphics card one per breath, not all in the frame it first appears
      const up = () => { if (destroyed) return; const t = texs.shift(); if (t) { try { renderer.initTexture(t); } catch (e) { /* the first draw does it */ } setTimeout(up, 40); return; } monSrc[name] = rec; over(); for (const f of creWait.get(name) || []) f(); creWait.delete(name); };
      up();
    }, undefined, () => { monFailed.add(name); over(); /* a missing model: that figment stays the built one */ });
  }
  // Creatures (2026-12-28, the user: "much more detailed mini creatures"): the Dex animals, dogs... sculpted, rigged and animated like
  // the figments, one file each: mon-c-<id>.glb (tools/creatures_*.py), fetched the first time one is wanted.
  //   W.creature(id, h, cb)   cb(mm) once it is here (at once if it already is; never if there is no file): mm.obj stands on y = 0, faces -z,
  //                           h metres high; W.creatureStep(mm, dt, speed) plays Idle / Walk / Run, mm.play(clip, secs) one of the others
  const creWait = new Map();
  W.creature = function (id, h, cb) {
    const n = 'c-' + id, go = () => { if (!destroyed) cb(monInst(n, h, n)); };
    if (monSrc[n]) return go(); if (monFailed.has(n) || !THREE.GLTFLoader || !THREE.SkeletonUtils || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    if (!monLoader) monLoader = new THREE.GLTFLoader(); if (!creWait.has(n)) creWait.set(n, []); creWait.get(n).push(go); loadMon(n, true);
  };
  W.creatureStep = function (mm, dt, speed) {
    if (mm.once > 0) { mm.once -= dt; mm.mixer.update(dt); return; }
    const want = speed > 3 && mm.acts.run ? 'run' : speed > 0.12 && mm.acts.walk ? 'walk' : 'idle'; playMon(mm, want, 0.2);
    mm.mixer.update(dt * (want === 'idle' ? 1 : Math.max(0.5, Math.min(2.2, speed / (want === 'run' ? 4.5 : 1.4)))));
  };
  // Packs of still models (tools/models_*.py -> mod-<pack>.glb, packed by glb_pack.py; not on low quality). A node's name says where it goes:
  //   da_ / dc_ / dg_<kind>   a decor piece: its tinted part (white), its own-coloured part, its glowing part (same parts as its def in DECOR)
  //   anything else           a piece by name: W.usePiece(mesh, name, paint) puts it in a mesh that shows a stand-in until then
  // paint (a colour) is mixed into the parts of surface class 1. Pieces are shared: never dispose them.
  const PACKS = {   // one line per pack: file name: version (raise it after every re-run)
    decor2: 1,   // tools/models_decor2.py: the big duck, statues, doughnut, crystal, sunflowers, picnic
    toys: 1,     // tools/models_toys.py: piñata, beach ball, sewer lid, whoopee cushion, tube man, blimp, balloons, sky whale, hoop
    build: 1,   // what you can build (tools/models_build.py, cft-build.js)
    roofs: 1,   // the weird rooftops (tools/models_sets.py, cft-roofs.js)
    sets: 1,   // the villains' streets, the stash, the spring, the collecting games (tools/models_sets.py)
    decor1: 1,   // models_decor1.py: cafe, cones, gnome, flamingo, vend, balloons, couch, potty, cart, mushroom, floatduck, floatring, flag
    hand: 1, gear: 1, crowd: 1,   // tools/models_hand.py: weapons; shields, shots, jetpack, extinguisher; what passers-by hold, street things
    rides: 1,     // tools/models_rides.py: what you ride, what cars carry
    street: 1,    // tools/models_street.py: traffic signals, banners, awnings, sign posts, metro stairs
  };
  // late: fetched a while after the start, or at once when somebody asks for a piece that is not here (the bosses)
  const PACKS_LATE = {
    boss1: 1,   // tools/models_boss1.py: Major Meter, the Throne, what they throw
    boss2: 1,   // tools/models_boss2.py: the Watts knight, Baron von Bin, raccoons, lids, bags
    boss3: 1,   // tools/models_boss3.py: Captain Pressure, the Marble Mayor, Vendetta, Quackzilla's crest and jaw
    boss4: 1,   // tools/models_boss4.py: the Gnome King, Percy's things, Barkimedes, the fairies
    vil1: 1,   // tools/models_vil1.py: Careful's and the Greeners' things, the walking cone and hedge
    vil2: 1,   // tools/models_vil2.py: Buzz's poles and mast, the Odd Machines
    vil3: 1,   // tools/models_vil3.py: the book: Alice, Toad and his car, the bear, Holmes, Pinocchio
    vil4: 2,   // tools/models_vil4.py: the book: Quixote, the Tin Man, Yaga, the blank page, the giant, the hut
    vil5: 1,   // tools/models_vil5.py: the Tax Man, his things, what the bosses throw and leave
    vil6: 1,   // tools/models_vil6.py: things of the new missions (cft-encore.js)
    vil7: 1,   // tools/models_vil7.py: creatures and sets of the new missions (cft-encore.js)
  };
  // big ones, fetched only when one of theirs is on the way: [version, the pieces that ask for it] (six megabytes together)
  const PACKS_ASK = {
    family: [1, /^s_fam_/],   // tools/models_family.py: the crib, the stroller, the baby awake and asleep (from the first child on)
    boss5: [1, /^s_rb_(belle|ball|brick|wall|link|chair|board|papers|post|flag|letter|parcel|stamp|mailbag)/],   // tools/models_boss5.py: the Wrecking Belle, the Chairman, General Delivery, their things (cft-rubble.js)
    boss6: [1, /^s_rb_(judge|gavel|book|bench|duke|tcone|sign|roller|fence|spoke|bigwheel|wheel)/],   // tools/models_boss6.py: Judge Bench, Duke Detour, the Spokesman
    boss7: [1, /^s_rb_(editor|ed[la]|paper$|plane|headline|bundle|ink|couch|cushion|popcorn|tv|pause|friar|fry|pot|bun$|bell$|ogre|block|token)/],   // tools/models_boss7.py: the Editor, the Couch Potentate, the Deep Friar, the Game Ogre
  };
  W.askPiece = n => { for (const p in PACKS_ASK) if (PACKS_ASK[p][1].test(n)) loadPack(p, PACKS_ASK[p][0]); };
  const PIECE = {}, pieceWait = new Map(), piecePaint = new Map(), asked = new Set();
  W.piece = n => PIECE[n] || null;
  W.onPiece = (n, fn) => { if (PIECE[n]) fn(PIECE[n]); else { if (!pieceWait.has(n)) pieceWait.set(n, []); pieceWait.get(n).push(fn); } };
  W.paintedPiece = function (n, paint, as) {   // as: the painted parts take this surface class instead (6 = an awning's cloth)
    const key = n + '|' + paint + '|' + (as || ''); let g = piecePaint.get(key); if (g || !PIECE[n]) return g || null;
    const b = PIECE[n], C = b.attributes.color, M = b.attributes.mk, a = new Float32Array(C.count * 3), c = new THREE.Color(paint);
    for (let i = 0; i < C.count; i++) { const t = Math.abs(M.getX(i) - 1) < 0.4; a[i * 3] = C.getX(i) * (t ? c.r : 1); a[i * 3 + 1] = C.getY(i) * (t ? c.g : 1); a[i * 3 + 2] = C.getZ(i) * (t ? c.b : 1); }
    g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'mk']) g.setAttribute(k, b.attributes[k]); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setIndex(b.index); g.computeBoundingSphere();
    if (as) { const k = M.clone(); for (let i = 0; i < k.count; i++) if (Math.abs(M.getX(i) - 1) < 0.4) k.setX(i, as); g.setAttribute('mk', k); }
    piecePaint.set(key, shared(g)); return g;
  };
  W.usePiece = function (mesh, n, paint) {
    if (/^s_(rb|fam)_/.test(n)) W.askPiece(n); else if (/^s_(gr_|gnome|percy|oak|fairy|en_|tl_|tax|odd|scratch|buzz|mega|mast|cone|hedge|phonesign|streakflame|bigplug|spanner|bigcone|bubblewrap|hazbox|rentlawn|doormat)/.test(n)) W.latePacks();
    W.onPiece(n, g => { const was = mesh.geometry; mesh.geometry = paint == null ? g : W.paintedPiece(n, paint); if (was && !SHARED.has(was)) was.dispose(); }); return mesh;
  };
  function loadPacks() {
    if (LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    for (const p of Object.keys(PACKS)) loadPack(p, PACKS[p]);
    setTimeout(() => { if (!destroyed) W.latePacks(); }, 25000);
  }
  W.latePacks = () => { for (const p of Object.keys(PACKS_LATE)) loadPack(p, PACKS_LATE[p]); };
  function loadPack(p, v) {
    if (asked.has(p) || LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return; asked.add(p);
    new THREE.GLTFLoader().load('_/theme/mod-' + p + '.glb?v=' + v, gl => {
      if (destroyed) return;
      gl.scene.traverse(o => {
        if (!o.isMesh) return; const m = /^d([acg])_(\w+)$/.exec(o.name), src = unpackGeo(o), at = m && DECOR[m[2]];
        if (at) { const t = at[{ a: 'a', c: 'b', g: 'glow' }[m[1]]]; if (t) swapGeo(t, src); else console.warn('mod-' + p + ': ' + o.name + ' has no such part in DECOR'); return; }
        const A = src.attributes, g = new THREE.BufferGeometry().setAttribute('position', A.position).setAttribute('normal', A.normal).setAttribute('color', A._col); if (A._mk) g.setAttribute('mk', A._mk); g.setIndex(src.index); g.computeBoundingSphere();
        PIECE[o.name] = shared(g); for (const f of pieceWait.get(o.name) || []) f(PIECE[o.name]); pieceWait.delete(o.name);
      });
      (W.packs = W.packs || new Set()).add(p);
      if (p === 'rides') { for (const w of carLate) if (w.g.parent) dressCar(w.g, w.kind, w.color, w.opts); carLate.clear(); } if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('Models of ' + p + ' did not load; the simple shapes stay.', e && e.message));
  }
  // the instanced ones change their shape in place (signals and banners that stand already, too)
  for (const [n, t] of [['sig_pole', PROP.sigPole], ['sig_lamp', PROP.sigLamp], ['banner', PROP.banner]]) W.onPiece(n, g => { for (const x of [t, cullGeos.get(t)]) if (x) { for (const k in g.attributes) x.setAttribute(k, g.attributes[k]); x.setIndex(g.index); if (x === t) x.computeBoundingSphere(); } });
  W.packsReady = late => LOW || Object.keys(late ? PACKS_LATE : PACKS).every(p => W.packs && W.packs.has(p));
  setTimeout(loadPacks, 500);
  function monModel(kind) {
    const list = (MON_MODELS[kind] || []).filter(n => monSrc[n]);
    if (!list.length) return null;
    const name = list[Math.random() * list.length | 0];
    return monInst(name, MON_H[name] * (kind === 'blob' ? 2.7 : 1), kind);
  }
  function monInst(name, h, kind) {
    const src = monSrc[name];
    const obj = THREE.SkeletonUtils.clone(src.scene);
    const k = h / src.h0;
    obj.scale.setScalar(k); obj.position.y = -src.y0 * k; obj.rotation.y = Math.PI;   // glTF faces +z, figments face -z
    const mixer = new THREE.AnimationMixer(obj), acts = {};
    for (const c in src.clips) if (src.clips[c]) { acts[c] = mixer.clipAction(src.clips[c]); if (c === 'atk' || c === 'hit' || c === 'honk') { acts[c].setLoop(THREE.LoopOnce, 1); acts[c].clampWhenFinished = true; } }
    const mm = { obj, mixer, acts, cur: null, h, name, once: 0 }; mm.play = (c, secs) => { if (acts[c]) { playMon(mm, c, 0.12); mm.once = secs || 0.8; } };
    if (kind === 'stoplight') mm.lamps = lampsFor(obj);
    playMon(mm, 'idle', 0);
    mixer.update(Math.random() * 2);
    return mm;
  }
  // the Stoplight Cyclops' three eyes: u.lamp (0 red, 1 amber, 2 green; set by cft-moves) says what it is about to do
  const LAMP_C = [0xff2a1f, 0xffb300, 0x2bff6a]; let lampTex = null, lampMats = null;
  function lampsFor(obj) {
    const head = obj.getObjectByName('head'); if (!head) return null;
    if (!lampTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = c.getContext('2d'), gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.32, 'rgba(255,255,255,.85)'); gr.addColorStop(0.42, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      lampTex = new THREE.CanvasTexture(c); lampMats = LAMP_C.map(q => new THREE.SpriteMaterial({ map: lampTex, color: q, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    }
    return lampMats.map((mt, i) => { const s = new THREE.Sprite(mt); s.position.set(0, 0.78 - i * 0.35, 0.37); s.scale.setScalar(0.62); s.visible = false; head.add(s); return s; });
  }
  function playMon(mm, c, fade) {
    const a = mm.acts[c] || mm.acts.idle;
    if (!a || mm.cur === a) return;
    a.reset(); a.setEffectiveWeight(1); a.play();
    if (mm.cur && fade) mm.cur.crossFadeTo(a, fade, false); else if (mm.cur) mm.cur.stop();
    mm.cur = a;
  }
  setTimeout(loadMonsters, 1200);
  setTimeout(loadProps, 300); setTimeout(loadTrees, 60); setTimeout(loadCity, 120);
  setTimeout(loadCars, 400);
  W.animateMonster = function (g, dt, speed) {
    const u = g.userData, b = u.body;
    u.phase += dt * (3 + speed * 1.6);
    if (u.model) {
      const mm = u.model, A = mm.acts;
      if (mm.lamps) { const on = u.lamp != null ? u.lamp : Math.floor(u.phase * 0.12) % 3; mm.lamps.forEach((l, i) => { l.visible = i === on; if (i === on) l.scale.setScalar(u.lamp != null ? 0.85 + 0.2 * Math.sin(u.phase * 5) : 0.5); }); }
      if (u.honk > 0) u.honk -= dt;
      const want = u.hurt > 0 && A.hit ? 'hit' : A.honk && (u.act === 'honk' || (u.honk > 0 && !u.act)) ? 'honk' : (u.act === 'wind' || u.act === 'honk') && A.atk ? 'atk' : speed > 4.2 ? 'run' : speed > 0.25 ? 'walk' : 'idle';
      playMon(mm, want, 0.18);
      const loco = want === 'walk' || want === 'run';
      mm.mixer.update(dt * (loco ? Math.max(0.6, Math.min(1.8, speed / (want === 'run' ? 5.5 : 2.6))) : 1));
      if (mm.name === 'ghost' || mm.name === 'ghostskull') b.position.y = 0.3 + Math.sin(u.phase * 0.6) * 0.18;   // ghosts drift
      hitReact(g, u, b, dt);
      return;
    }
    const s = Math.sin(u.phase), k = u.mkind;
    if (k === 'slime' || k === 'blob') { const q = 1 + s * 0.14; b.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q)); b.position.y = Math.max(0, s) * (speed > 0.3 ? 0.5 : 0.08); }
    else if (k === 'sock') { b.position.y = 0.25 + s * 0.14; b.rotation.z = s * 0.14; }
    else if (k === 'wisp') { b.position.y = 0.3 + s * 0.25; b.rotation.y += dt * 0.6; b.rotation.z = Math.sin(u.phase * 0.5) * 0.08; }
    else if (k === 'worm') { b.rotation.z = s * 0.16; b.rotation.x = Math.cos(u.phase * 0.7) * 0.1; b.scale.y = 1 + s * 0.05; }
    else if (k === 'spider') { b.position.y = Math.abs(s) * 0.12 * Math.min(1, speed + 0.3); b.rotation.y = Math.sin(u.phase * 2) * 0.08; }
    else if (k === 'brute' || k === 'gargoyle') { b.rotation.z = s * 0.06 * Math.min(1, speed + 0.2); b.position.y = Math.abs(s) * 0.05; b.rotation.y = s * 0.05; }
    else if (k === 'gull') { const f = Math.sin(u.phase * 2.6) * 0.75; if (u.wings) { u.wings.wl.rotation.z = f; u.wings.wr.rotation.z = -f; } b.position.y = Math.sin(u.phase) * 0.15; b.rotation.z = Math.sin(u.phase * 0.5) * 0.15; }
    else if (k === 'wifi') { b.position.y = Math.sin(u.phase * 0.8) * 0.2; b.rotation.y = Math.sin(u.phase * 0.4) * 0.3; b.rotation.z = Math.sin(u.phase * 1.7) * 0.05; }
    else if (k === 'bin') { b.rotation.z = s * 0.1 * Math.min(1, speed); b.position.y = Math.abs(s) * 0.08 * Math.min(1, speed); if (u.lid) u.lid.rotation.x = -Math.max(0, Math.sin(u.phase * 0.7)) * 0.7; }
    else { b.rotation.z = s * 0.12 * Math.min(1, speed + 0.2); b.position.y = Math.abs(s) * 0.1 * Math.min(1, speed + 0.2); }
    hitReact(g, u, b, dt);
  };
  // A figment taking a hit (2026-12-15, the user: "a crisp recoil/flash on the monster and subtle hit reaction"): u.hurt
  // (set to 0.3 by cft-fun's hitMonster on the contact frame) drives a squash that springs back with one overshoot and a
  // tilt away from the blow (u.hitDir, from the attacker); W.hitFlash turns it white for a moment.
  const _hrA = new THREE.Vector3(), WHITE = new THREE.Color(0xffffff);
  function hitReact(g, u, b, dt) {
    const sz = u.size || 1;
    if (u.hurt > 0) {
      u.hurt -= dt;
      const t = Math.max(0, 0.3 - u.hurt), sq = Math.exp(-t * 16) * Math.cos(t * 34);   // 1 at the hit, springs through 0
      const sy = 1 - (u.hitBig ? 0.38 : 0.24) * sq, sxz = 1 / Math.sqrt(sy);
      g.scale.set(sz * sxz, sz * sy, sz * sxz);
      if (b) {   // lean away from the hit, around the feet
        const d = u.hitDir, tilt = (u.hitBig ? 0.8 : 0.5) * Math.exp(-t * (u.hitBig ? 7 : 11)) * Math.min(1, t * 40 + 0.4);
        if (d) { _hrA.set(d.z, 0, -d.x).applyAxisAngle(BLOB_UP, -g.rotation.y); b.rotation.x = _hrA.x * tilt; b.rotation.z = _hrA.z * tilt; }
      }
      if (u.hurt <= 0 && b) { b.rotation.x = 0; b.rotation.z = 0; }
    } else g.scale.setScalar(sz);
    if (u.hop && b) {   // a finisher launches it: up, turning over a little, and down with a squash (only what you see moves)
      const h = u.hop; h.t += dt; const k = h.t / h.T;
      if (k >= 1) { u.hop = null; if (u.model) b.position.y = h.y0; b.rotation.z = 0; u.hurt = Math.max(u.hurt, 0.26); u.hitBig = false; }
      else { b.position.y = (u.model ? h.y0 : b.position.y) + h.h * 4 * k * (1 - k); b.rotation.z += Math.sin(k * Math.PI) * 0.5 * h.s; }
    }
    if (u.flash > 0) {
      u.flash = Math.max(0, u.flash - dt * 8);
      const f = u.flash * u.flash;
      for (const m of u.flashMats || []) { m.emissive.copy(m.userData.e0).lerp(WHITE, f); m.emissiveIntensity = m.userData.ei0 + f * 1.6; }
    }
  }
  // the white hit flash: the figment's materials are copied for it on its first hit (shared ones stay untouched)
  W.hitFlash = function (o, k, dir) {
    const u = o && o.userData;
    if (!u) return;
    if (dir) u.hitDir = { x: dir.x, z: dir.z };
    if (!u.flashMats) {
      u.flashMats = [];
      o.traverse(n => {
        if (!n.isMesh || !n.material) return;
        const one = mt => {
          if (!mt.emissive) return mt;
          const c = mt.clone(); c.defines = Object.assign({}, mt.defines); c.onBeforeCompile = mt.onBeforeCompile; c.customProgramCacheKey = mt.customProgramCacheKey;
          c.userData.e0 = mt.emissive.clone(); c.userData.ei0 = mt.emissiveIntensity; c.userData.flashCopy = true;
          u.flashMats.push(c); return c;
        };
        n.material = Array.isArray(n.material) ? n.material.map(one) : one(n.material);
      });
    }
    u.flash = Math.max(u.flash || 0, k || 1);
  };
  // Another colour for a figment (cft-foes.js, 2026-12-25): its own shading in the new colour, eyes and teeth (nearly white
  // or black, no colour of their own) left alone. One material per model part and colour, shared; col is kept by reference, so
  // a colour that moves (disco) moves on all of them.
  const tintMats = new Map();
  W.tintFoe = function (g, id, col, k) {
    g.traverse(n => {
      const mt = n.isMesh && n.material;
      if (!mt || Array.isArray(mt) || !mt.emissive) return;
      const key = mt.uuid + id; let c = tintMats.get(key);
      if (!c) {
        c = mt.clone(); c.defines = Object.assign({}, mt.defines);
        const uc = { value: col }, uk = { value: k };
        c.onBeforeCompile = (sh, r) => {
          mt.onBeforeCompile(sh, r);
          sh.uniforms.uFoeCol = uc; sh.uniforms.uFoeK = uk;
          sh.fragmentShader = 'uniform vec3 uFoeCol; uniform float uFoeK;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
            { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)), l = dot(diffuseColor.rgb, vec3(.3, .59, .11));
              float plain = (1. - smoothstep(.06, .2, hi - lo)) * max(smoothstep(.74, .88, l), .5 * (1. - smoothstep(.05, .14, l)));
              diffuseColor.rgb = mix(diffuseColor.rgb, clamp(uFoeCol * (.38 + 1.15 * l), 0., 1.), uFoeK * (1. - plain)); }`);
        };
        c.customProgramCacheKey = () => mt.customProgramCacheKey() + '|foe';
        tintMats.set(key, c);
      }
      n.material = c;
    });
  };
  W.launchFoe = function (o, big) {   // big = a finisher
    const u = o && o.userData; if (!u) return;
    u.hitBig = !!big;
    if (big && !u.hop) u.hop = { t: 0, T: 0.42, h: 0.75, y0: u.body ? u.body.position.y : 0, s: Math.random() < 0.5 ? -1 : 1 };
  };
  // the impact burst on the contact frame: a bright ring and spikes that snap out and fade in a sixth of a second,
  // sized to what was hit (r = its radius), drawn over everything so it reads on grey streets and on colour
  let impactTex = null;
  const impacts = [];
  W.impactFx = function (x, y, z, r, col) {
    if (BITS) { BITS.flash(x, y, z, Math.max(0.7, (r || 0.6) * 1.9), col); return; }
    if (!impactTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d');
      g2.translate(64, 64); g2.lineCap = 'round';
      g2.strokeStyle = '#1f1a3d'; g2.lineWidth = 11; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; g2.beginPath(); g2.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); g2.lineTo(Math.cos(a) * (i % 2 ? 46 : 58), Math.sin(a) * (i % 2 ? 46 : 58)); g2.stroke(); }
      g2.strokeStyle = '#ffffff'; g2.lineWidth = 6; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; g2.beginPath(); g2.moveTo(Math.cos(a) * 27, Math.sin(a) * 27); g2.lineTo(Math.cos(a) * (i % 2 ? 44 : 56), Math.sin(a) * (i % 2 ? 44 : 56)); g2.stroke(); }
      g2.beginPath(); g2.arc(0, 0, 20, 0, Math.PI * 2); g2.lineWidth = 7; g2.strokeStyle = '#1f1a3d'; g2.stroke(); g2.lineWidth = 4; g2.strokeStyle = '#fff6d0'; g2.stroke();
      impactTex = new THREE.CanvasTexture(c);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: impactTex, color: col || 0xffffff, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    sp.position.set(x, y, z); sp.renderOrder = 9; sp.material.rotation = Math.random() * 6.28;
    const s0 = Math.max(0.7, (r || 0.6) * 2.2);
    sp.scale.setScalar(s0 * 0.5);
    scene.add(sp); impacts.push({ sp, t: 0, s0 });
    if (impacts.length > 12) { const o = impacts.shift(); scene.remove(o.sp); o.sp.material.dispose(); }
  };
  function updateImpacts(dt) {
    for (let i = impacts.length - 1; i >= 0; i--) {
      const o = impacts[i]; o.t += dt; const k = o.t / 0.17;
      if (k >= 1) { scene.remove(o.sp); o.sp.material.dispose(); impacts.splice(i, 1); continue; }
      o.sp.scale.setScalar(o.s0 * (0.55 + 0.65 * (1 - Math.pow(1 - k, 3)))); o.sp.material.opacity = 1 - k * k;
    }
  }
  // One tree (kind 0-3, see TREE) or bush (0-2, high quality only) as a plain mesh: screenshots and the play-test panel.
  W.treeMesh = function (k, col) {
    const T = (TREE_HI || TREE)[k] || TREE[0], g = new THREE.Group(), c = new THREE.Mesh(T.crown, crownLoose(col || [0x5e9a3e, 0x6aa046, 0x2f6e48, 0x9cc25a, 0xf0a3bd][k] || 0x5e9a3e));
    const t = new THREE.Mesh(T.trunk, MAT.trunk); t.castShadow = c.castShadow = !LOW; g.add(t, c); return g;
  };
  W.bushMesh = function (k) {
    const g = new THREE.Group(); if (!BUSH) return g;
    g.add(new THREE.Mesh(BUSH[k] || BUSH[0], k === 2 ? new THREE.MeshLambertMaterial({ color: 0x4a8a3a, vertexColors: true }) : crownLoose(0x5a9a40)));
    if (k === 1) g.add(new THREE.Mesh(FLOWERS, MAT.prop));
    return g;
  };
  // Things to hold (and swing). W.setWeapon(kind | null) puts one in the player's right hand, W.swing() swings it.
  // Since 2026-12-25 ("my weapon is a cardboard box") most of them are rounded models from cft-strike.js (HELD); the boxes are what is left.
  const heldGeo = new Map();
  function heldMesh(kind, col) {   // built once per kind and colour, shared
    const key = kind + ':' + (col || ''); let g = heldGeo.get(key);
    if (g === undefined) { const m = new Merge(); g = window.CFTStrike.held(m, kind, LOW, col) ? shared(m.build()) : null; heldGeo.set(key, g); }
    if (!g) return null;
    const o = new THREE.Mesh(g, MAT.held); o.castShadow = !LOW; return o;
  }
  // Since 2026-12-28 most are modelled (tools/models_hand.py: h_<kind>, shields h_s_, shots h_p_, passers-by h_c_); what is built here
  // stays as the stand-in: low quality, and until the file is in. handPiece(mesh, name, paint) = swap it then.
  const MODELLED = new Set('blower rake tether bubble launcher cannon boomer sniper popper grenade potato chickenl gnomezooka yoyo noodle straw plunger'.split(' '));
  const PLACED = new Set('sign cup blanket cart peel pad ufo crate chute pin'.split(' '));   // these stand in the street
  W.pieceMesh = function (n, paint, mat) { if (!PIECE[n]) return null; const o = new THREE.Mesh(paint == null ? PIECE[n] : W.paintedPiece(n, paint), mat || MAT.vc); o.castShadow = !LOW; return o; };
  W.handPiece = (mesh, n, paint) => LOW ? mesh : W.usePiece(mesh, n, paint);
  W.propMesh = function (kind) {
    const arm = MODELLED.has(kind), n = 'h_' + kind; if (!arm && !PLACED.has(kind)) return standIn(kind);
    const o = W.pieceMesh(n, null, arm ? MAT.held : MAT.vc) || W.handPiece(standIn(kind), n); if (arm) o.material = MAT.held; return o;
  };
  function standIn(kind) {
    const hm = heldMesh(kind); if (hm) return hm;
    const m = new Merge();
    switch (kind) {
      case 'blower': m.box(0.24, 0.26, 0.4, 0xf2b134, 0, 0, -0.15); m.add(CYL, 0x33373f, 0, -0.02, -0.7, Math.PI / 2, 0, 0, 0.16, 0.8, 0.16); m.box(0.06, 0.16, 0.2, 0x1f1a3d, 0, 0.2, -0.1); break;
      // bonkers with very different reach (2026-11-19): the shape says how far it goes
      case 'rake': m.add(CYL8, 0x9a6a3c, 0, 0, -0.85, Math.PI / 2, 0, 0, 0.04, 1.7, 0.04); m.box(0.6, 0.05, 0.06, 0x6f7a86, 0, 0, -1.7); for (let k = 0; k < 7; k++) m.box(0.025, 0.16, 0.025, 0x6f7a86, -0.27 + k * 0.09, -0.08, -1.7); break;
      case 'tether': m.add(CYL8, 0xf4f1ea, 0, 0, -0.6, Math.PI / 2, 0, 0, 0.02, 1.2, 0.02); m.add(SPHERE, 0xffc21f, 0, 0, -1.3, 0, 0, 0, 0.26, 0.26, 0.26); m.box(0.53, 0.04, 0.04, 0x1f1a3d, 0, 0, -1.3); break;
      case 'bubble': m.box(0.12, 0.2, 0.34, 0xff5c8a, 0, 0, -0.18); m.add(CYL, 0x9fe3d0, 0, 0.04, -0.46, Math.PI / 2, 0, 0, 0.2, 0.24, 0.2); m.box(0.08, 0.2, 0.1, 0xff5c8a, 0, -0.14, -0.06); break;
      // ranged weapons (2026-11-18)
      case 'launcher': m.add(CYL, 0x35e06a, 0, 0.05, -0.35, Math.PI / 2, 0, 0, 0.2, 0.8, 0.2); m.add(SPHERE, 0x38bdf8, 0, 0.05, -0.78, 0, 0, 0, 0.26, 0.26, 0.26); m.box(0.08, 0.22, 0.12, 0x1f1a3d, 0, -0.12, -0.1); m.add(CYL, 0xffc21f, 0, 0.05, -0.05, Math.PI / 2, 0, 0, 0.24, 0.12, 0.24); break;
      case 'cannon': m.add(CYL, 0xe8453c, 0, 0.06, -0.4, Math.PI / 2, 0, 0, 0.3, 1.0, 0.3); m.add(CYL, 0xffc21f, 0, 0.06, -0.9, Math.PI / 2, 0, 0, 0.34, 0.08, 0.34); m.box(0.1, 0.24, 0.14, 0x1f1a3d, 0, -0.14, -0.15); m.add(CYL8, 0x9fc3dd, 0, 0.28, -0.2, 0, 0, 0, 0.16, 0.2, 0.16); break;
      case 'boomer': m.box(0.1, 0.07, 0.45, 0xf7d94c, 0, 0, -0.2, 0, 0.4); m.box(0.1, 0.07, 0.45, 0xf7d94c, 0.12, 0, -0.55, 0, -0.4); m.box(0.06, 0.08, 0.06, 0x6b4f37, 0.2, 0, -0.75); break;
      case 'sniper': m.add(CYL, 0xffc21f, 0, 0.04, -0.5, Math.PI / 2, 0, 0, 0.12, 1.3, 0.12); m.add(CONE, 0xe8a317, 0, 0.04, -1.2, -Math.PI / 2, 0, 0, 0.12, 0.16, 0.12); m.box(0.08, 0.2, 0.3, 0xe8453c, 0, -0.1, -0.05); m.add(CYL8, 0x1f1a3d, 0, 0.17, -0.45, Math.PI / 2, 0, 0, 0.07, 0.3, 0.07); break;
      case 'popper': m.add(CONE, 0xff5c8a, 0, 0.05, -0.35, -Math.PI / 2, 0, 0, 0.3, 0.6, 0.3); for (let k = 0; k < 4; k++) m.box(0.31, 0.04, 0.04, [0xffc21f, 0x38bdf8, 0x35e06a, 0x9b5cf6][k], 0, 0.05, -0.15 - k * 0.12, 0, 0, k); m.box(0.08, 0.18, 0.1, 0x1f1a3d, 0, -0.1, -0.05); break;
      case 'grenade': m.add(SPHERE, 0xff8fb8, 0, 0.05, -0.2, 0, 0, 0, 0.32, 0.22, 0.32); m.add(CYL8, 0xe8453c, 0, 0.05, -0.38, Math.PI / 2, 0, 0, 0.06, 0.12, 0.06); break;
      case 'potato': m.add(CYL, 0x8a8f99, 0, 0.06, -0.45, Math.PI / 2, 0, 0, 0.22, 1.1, 0.22); m.add(CYL, 0x5b5f66, 0, 0.06, 0.05, Math.PI / 2, 0, 0, 0.34, 0.3, 0.34); m.add(SPHERE, 0xc8a165, 0, 0.06, -1.0, 0, 0, 0, 0.2, 0.18, 0.24); break;
      case 'chickenl': m.add(CYL, 0xffc21f, 0, 0.06, -0.38, Math.PI / 2, 0, 0, 0.26, 0.9, 0.26); m.box(0.16, 0.2, 0.3, 0xf7d94c, 0, 0.06, -0.92); m.box(0.05, 0.1, 0.1, 0xe8453c, 0, 0.18, -0.95); m.box(0.08, 0.22, 0.12, 0x1f1a3d, 0, -0.12, -0.1); break;
      case 'gnomezooka': m.add(CYL, 0x35a05a, 0, 0.12, -0.3, Math.PI / 2, 0, 0, 0.32, 1.3, 0.32); m.add(CONE, 0xe8453c, 0, 0.12, -1.1, -Math.PI / 2, 0, 0, 0.3, 0.4, 0.3); m.add(SPHERE, 0xffffff, 0, 0.12, -0.92, 0, 0, 0, 0.26, 0.26, 0.2); m.box(0.1, 0.26, 0.14, 0x1f1a3d, 0, -0.1, -0.1); break;
      case 'sign': m.box(0.05, 0.9, 0.05, 0x9a6a3c, 0, 0.3, 0); m.box(0.7, 0.45, 0.04, 0xc9a26a, 0, 0.9, 0); break;
      case 'cup': m.add(CYL, 0xf4f1ea, 0, 0.09, 0, 0, 0, 0, 0.16, 0.18, 0.16); break;
      case 'blanket': m.box(0.9, 0.06, 1.3, 0x7b52c7, 0, 0.03, 0); m.box(0.9, 0.065, 0.2, 0xf2b134, 0, 0.03, -0.3); m.box(0.9, 0.065, 0.2, 0xf2b134, 0, 0.03, 0.3); break;
      case 'cart': m.box(0.7, 0.5, 1.0, 0xb9c0c8, 0, 0.75, 0); m.box(0.6, 0.3, 0.9, 0x8a5a2b, 0, 1.0, 0); m.box(0.7, 0.05, 0.05, 0xe8453c, 0, 1.05, 0.6); for (const [x, z] of [[-0.3, -0.4], [0.3, -0.4], [-0.3, 0.4], [0.3, 0.4]]) m.add(CYL, 0x222428, x, 0.12, z, 0, 0, Math.PI / 2, 0.24, 0.08, 0.24); m.box(0.04, 0.4, 0.04, 0xb9c0c8, -0.3, 0.35, 0); m.box(0.04, 0.4, 0.04, 0xb9c0c8, 0.3, 0.35, 0); break;
      case 'peel': m.box(0.3, 0.05, 0.12, 0xf7d94c, 0, 0.04, 0, 0, 0.5); m.box(0.3, 0.05, 0.12, 0xf7d94c, 0, 0.04, 0, 0, -0.6); m.box(0.12, 0.12, 0.12, 0xe9c63a, 0, 0.1, 0); break;
      case 'pad': m.add(CYL, 0x1f1a3d, 0, 0.1, 0, 0, 0, 0, 2.0, 0.2, 2.0); m.add(CYL, 0xff5c8a, 0, 0.22, 0, 0, 0, 0, 1.7, 0.08, 1.7); m.add(CYL, 0xffc21f, 0, 0.27, 0, 0, 0, 0, 0.9, 0.06, 0.9); break;
      case 'ufo': m.add(SPHERE, 0xb9c0c8, 0, 0, 0, 0, 0, 0, 5, 1.0, 5); m.add(SPHERE, 0x9fe3d0, 0, 0.5, 0, 0, 0, 0, 2.2, 1.6, 2.2); for (let i = 0; i < 8; i++) m.add(SPHERE, [0xff5c8a, 0xffc21f, 0x35e06a][i % 3], Math.cos(i * 0.785) * 2.1, -0.15, Math.sin(i * 0.785) * 2.1, 0, 0, 0, 0.4, 0.3, 0.4); break;
      case 'crate': m.box(0.9, 0.9, 0.9, 0xc9a26a, 0, 0.45, 0); m.box(0.94, 0.12, 0.94, 0xe8453c, 0, 0.45, 0); m.box(0.12, 0.94, 0.94, 0xe8453c, 0, 0.45, 0); break;
      case 'chute': m.add(SPHERE, 0xff5c8a, 0, 2.6, 0, 0, 0, 0, 2.4, 1.3, 2.4); m.box(0.03, 2.1, 0.03, 0xf4f1ea, -0.6, 1.5, 0, 0, 0, 0.3); m.box(0.03, 2.1, 0.03, 0xf4f1ea, 0.6, 1.5, 0, 0, 0, -0.3); break;
      case 'pin': m.add(CYL, 0xc9a26a, 0, 0, -0.4, Math.PI / 2, 0, 0, 0.12, 0.6, 0.12); m.add(CYL, 0x9a6a3c, 0, 0, -0.02, Math.PI / 2, 0, 0, 0.05, 0.2, 0.05); m.add(CYL, 0x9a6a3c, 0, 0, -0.78, Math.PI / 2, 0, 0, 0.05, 0.2, 0.05); break;
      default: m.box(0.1, 0.1, 0.6, 0x9a6a3c, 0, 0, -0.3); break;
    }
    return m.mesh();
  }
  // For cft-chaos.js and screenshots: the geometry helpers and one decor piece as a plain mesh
  W.Merge = Merge; W.GEO = { CYL, CYL8, SPHERE, CONE, BOX: UNIT_BOX, TORUS };
  W.DECOR_KINDS = DECOR_KINDS;
  W.decorMesh = function (kind, tint) {
    const d = DECOR[kind], g = new THREE.Group(); if (!d) return g;
    if (d.a) { const m = new THREE.Mesh(d.a, seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true, color: tint || (DECOR_TINTS[kind] || [0xffffff])[0] }))); m.castShadow = !LOW; g.add(m); }
    if (d.b) { const m = new THREE.Mesh(d.b, MAT.vc); m.castShadow = !LOW; g.add(m); }
    if (d.glow) g.add(new THREE.Mesh(d.glow, MAT.glow));
    return g;
  };
  W.streetMesh = function (kind) { const g = PROP[kind]; if (!g || !g.isBufferGeometry) return null; const m = new THREE.Mesh(g, MAT.vc); m.castShadow = !LOW; return m; };   // one lamp, bench, hydrant, bin, box as a plain mesh
  W.decorCount = () => { let n = 0; for (const s of allSubs) if (s.decor) for (const k of DECOR_KINDS) n += (s.decor[k] || []).length / 5; return n; };
  // Off-hand shields (loot slot "hand", 2026-11-17): facing -z, centred on the forearm. col = the rarity colour.
  // The umbrella is a group: rolled up on your arm, open only while you block with it (umbrellaPose).
  W.shieldMesh = function (kind, col) {
    if (kind === 'umbrella') {
      const h = [16, 8, 0].map(b => (col || 0) >> b & 255); if (Math.max(...h) - Math.min(...h) < 40) col = 0x7b52c7;   // a common one is grey: violet, like its picture
      const g = new THREE.Group(), furled = heldMesh('furled', col), open = heldMesh('open', col);
      open.visible = false; g.add(furled, open); g.userData = { umbrella: true, furled, open, u0: 0 }; return g;
    }
    const m = new Merge(), c = col || 0x9aa3ad, name = 'h_s_' + (['pizza', 'pan', 'deck', 'tray'].includes(kind) ? kind : 'lid');
    const done = W.pieceMesh(name, c, MAT.held); if (done) return done;
    switch (kind) {
      case 'pizza': m.box(0.62, 0.62, 0.07, 0xd9b27c, 0, 0, 0); m.box(0.5, 0.5, 0.01, c, 0, 0, -0.04); m.add(SPHERE, 0xe8453c, 0, 0, -0.05, 0, 0, 0, 0.22, 0.22, 0.02); break;
      case 'pan': m.add(CYL, 0x26282e, 0, 0, 0, Math.PI / 2, 0, 0, 0.58, 0.08, 0.58); m.add(CYL, c, 0, 0, -0.045, Math.PI / 2, 0, 0, 0.46, 0.01, 0.46); m.box(0.07, 0.42, 0.05, 0x5b4636, 0, -0.48, 0); break;
      case 'deck': m.box(0.28, 0.86, 0.05, c, 0, 0, 0); m.box(0.26, 0.82, 0.01, 0x1f1a3d, 0, 0, -0.03); for (const y of [-0.28, 0.28]) { m.add(CYL6, 0xf4f1ea, -0.12, y, 0.06, 0, 0, Math.PI / 2, 0.08, 0.05, 0.08); m.add(CYL6, 0xf4f1ea, 0.12, y, 0.06, 0, 0, Math.PI / 2, 0.08, 0.05, 0.08); } break;
      case 'tray': m.box(0.7, 0.48, 0.04, c, 0, 0, 0); m.box(0.72, 0.04, 0.07, shade(c, 0.75), 0, 0.24, -0.02); m.box(0.72, 0.04, 0.07, shade(c, 0.75), 0, -0.24, -0.02); break;
      default: m.add(CYL, 0x9aa3ad, 0, 0, 0, Math.PI / 2, 0, 0, 0.66, 0.06, 0.66); m.add(CYL, c, 0, 0, -0.035, Math.PI / 2, 0, 0, 0.5, 0.01, 0.5); m.add(SPHERE, 0x7c8288, 0, 0, -0.06, 0, 0, 0, 0.16, 0.16, 0.08); // a trash-can lid
    }
    const mesh = m.mesh(MAT.held); mesh.castShadow = !LOW;
    return W.handPiece(mesh, name, c);
  };
  // Vehicles: skateboard, kickscooter, bike, moped, car, suv, sports (+ taxi, van, bus, truck, police in traffic). Facing -z.
  // Cars use the realistic bodies (carShape, CAR_SPEC) on high quality. opts.silly (traffic only, W.SILLY_CARS): something
  // daft strapped to the roof: a giant rubber duck, a mattress, a sofa, a Christmas tree, a canoe, a tower of suitcases.
  W.SILLY_CARS = ['duck', 'mattress', 'sofa', 'xmas', 'canoe', 'suitcases'];
  const CAR_KIND = { car: 'hatch', suv: 'suv', sports: 'sports', taxi: 'sedan', police: 'sedan', van: 'van', truck: 'van', bus: 'bus' };
  const carPaintOf = (kind, col) => kind === 'taxi' ? 0xf7c21a : kind === 'police' ? 0xf4f1ea : kind === 'truck' ? 0xffd1e3 : kind === 'bus' ? [0x2b6cb0, 0xe8453c, 0x2f9e6e][(col || 0) % 3] : col;
  // Signs, light bars, the ice cream van's cone and the silly roof loads: into m (lit) and lm (glowing).
  function carExtras(m, lm, kind, s, at, silly) {
    const top = s.roof + 0.03, cz = at.cabZ;
    if (kind === 'taxi') { m.box(0.56, 0.16, 0.26, 0x1f1a3d, 0, top + 0.08, cz); lm.box(0.46, 0.1, 0.02, 0xfff1a8, 0, top + 0.08, cz - 0.135); for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) m.box(0.01, 0.07, 0.14, k % 2 ? 0x1f1a3d : 0xf4f1ea, sx * (s.Wd / 2 + 0.006), s.belt - 0.12, -1.2 + k * 0.14 + 0.6); }
    if (kind === 'police') { for (const sx of [-1, 1]) m.box(0.012, 0.36, s.L * 0.5, 0x24324a, sx * (s.Wd / 2 + 0.004), s.sill + 0.33, 0.05); m.box(1.0, 0.05, 0.26, 0x2b2e34, 0, top + 0.02, cz); lm.box(0.42, 0.12, 0.22, 0xff3b30, -0.24, top + 0.1, cz); lm.box(0.42, 0.12, 0.22, 0x3b82f6, 0.24, top + 0.1, cz); }
    if (kind === 'truck') { // an ice cream van: hatch, awning, the giant cone
      m.add(CONE, 0xd9a05b, 0, top + 0.5, 0.6, Math.PI, 0, 0, 0.5, 0.9, 0.5); m.add(SPHERE, 0xff8fb8, 0, top + 1.08, 0.6, 0, 0, 0, 0.62, 0.62, 0.62); m.add(SPHERE, 0xd94a5a, 0, top + 1.42, 0.6, 0, 0, 0, 0.14, 0.14, 0.14);
      m.box(0.02, 0.62, 1.4, 0x3a3d44, s.Wd / 2 + 0.008, s.belt + 0.4, 0.75); m.box(0.5, 0.03, 1.5, 0x9fe3d0, s.Wd / 2 + 0.24, s.roof - 0.12, 0.75, 0, 0, -0.35);
      for (let k = 0; k < 5; k++) m.box(0.02, 0.1, 0.3, k % 2 ? 0xf4f1ea : 0xff8fb8, s.Wd / 2 + 0.47, s.roof - 0.26, 0.15 + k * 0.3, 0, 0, -0.35);
    }
    if (kind === 'bus') { m.box(1.3, 0.26, 0.04, 0x1f2229, 0, s.roof - 0.25, -s.L / 2 - 0.02); lm.box(1.1, 0.14, 0.02, 0xffb020, 0, s.roof - 0.25, -s.L / 2 - 0.045); for (const z of [-2.2, 1.0]) m.box(0.02, s.roof - s.sill - 0.4, 0.95, 0x3a3d44, s.Wd / 2 + 0.006, (s.roof + s.sill) / 2 - 0.15, z); }
    if (silly && kind !== 'bus' && kind !== 'truck') { // roof rails, then the silly load
      for (const sx of [-1, 1]) m.box(0.04, 0.05, (s.rb - s.rf) * 0.8, 0x2b2e34, sx * s.Wd * 0.33, top + 0.02, cz);
      const y = top + 0.06;
      if (silly === 'duck') { m.add(SPHERE, 0xffd23f, 0, y + 0.45, cz + 0.1, 0, 0, 0, 1.1, 0.8, 1.4); m.add(SPHERE, 0xffd23f, 0, y + 1.05, cz - 0.45, 0, 0, 0, 0.62, 0.62, 0.62); m.add(SPHERE, 0xff8a3d, 0, y + 0.98, cz - 0.82, 0, 0, 0, 0.32, 0.12, 0.34); for (const sx of [-1, 1]) m.add(SPHERE, 0x1c1a24, sx * 0.17, y + 1.15, cz - 0.7, 0, 0, 0, 0.08, 0.1, 0.06); m.add(SPHERE, 0xffd23f, 0, y + 0.75, cz + 0.75, -0.6, 0, 0, 0.3, 0.5, 0.2); }
      if (silly === 'mattress') { m.box(1.5, 0.22, 2.0, 0xf4efe4, 0, y + 0.13, cz, 0.04, 0, 0.03); for (let k = -2; k <= 2; k++) m.box(1.52, 0.02, 0.04, 0x8fb3d9, 0, y + 0.25, cz + k * 0.38, 0.04); for (const z of [-0.6, 0.6]) m.box(s.Wd + 0.04, 0.03, 0.05, 0xe8453c, 0, y + 0.18, cz + z); }
      if (silly === 'sofa') { m.box(1.6, 0.3, 0.8, 0x7b52c7, 0, y + 0.18, cz); m.box(1.6, 0.45, 0.2, 0x6a45ad, 0, y + 0.5, cz + 0.32); for (const sx of [-1, 1]) m.box(0.18, 0.4, 0.8, 0x6a45ad, sx * 0.8, y + 0.32, cz); m.box(0.3, 0.3, 0.12, 0xffd23f, 0.3, y + 0.45, cz + 0.12, -0.3, 0.3, 0); }
      if (silly === 'xmas') { m.add(CONE, 0x2f7a45, 0, y + 0.3, cz, Math.PI / 2, 0, 0, 0.75, 2.4, 0.75); m.add(CYL8, 0x6b4f37, 0, y + 0.3, cz + 1.35, Math.PI / 2, 0, 0, 0.14, 0.4, 0.14); for (const z of [-0.4, 0.4]) m.box(s.Wd + 0.04, 0.03, 0.05, 0xe8453c, 0, y + 0.5, cz + z); }
      if (silly === 'canoe') { m.add(SPHERE, 0xe8453c, 0, y + 0.18, cz, 0, 0, 0, 0.75, 0.32, 4.4); m.add(SPHERE, 0xf4f1ea, 0, y + 0.26, cz, 0, 0, 0, 0.6, 0.18, 4.1); }
      if (silly === 'suitcases') { const cs = [0x2b6cb0, 0xe8453c, 0x2f9e6e, 0xf2b134, 0x7b52c7]; for (let k = 0; k < 5; k++) m.box(0.75 - k * 0.08, 0.32, 0.5, cs[k], (k % 2 ? 0.08 : -0.06), y + 0.17 + k * 0.32, cz + (k % 3 - 1) * 0.08, 0, (k % 2 ? 0.25 : -0.2), 0); }
    }
  }
  W.vehicle = function (kind, color, opts) {
    if (kind === 'duck') { const g = new THREE.Group(), d = W.decorMesh('duckbig'); d.scale.setScalar(0.62); g.add(d); g.userData = { kind: 'vehicle', vkind: 'duck' }; return g; }   // the duck taxi (cft-grudge.js): you stand on its back
    const m = new Merge(), col = color || 0xe8453c, dark = 0x222428, glass = 0x9fc3dd, chrome = 0xcfd3d6;
    const wheel = (x, y, z, r, w) => m.add(CYL, dark, x, y, z, 0, 0, Math.PI / 2, r * 2, w, r * 2);
    if (kind === 'skateboard') { m.box(0.24, 0.025, 0.8, col, 0, 0.12, 0); m.box(0.2, 0.03, 0.12, col, 0, 0.13, -0.42, -0.35); m.box(0.2, 0.03, 0.12, col, 0, 0.13, 0.42, 0.35); m.box(0.18, 0.04, 0.05, chrome, 0, 0.085, -0.28); m.box(0.18, 0.04, 0.05, chrome, 0, 0.085, 0.28); for (const z of [-0.28, 0.28]) { wheel(-0.09, 0.04, z, 0.035, 0.04); wheel(0.09, 0.04, z, 0.035, 0.04); } }
    else if (kind === 'kickscooter') { m.box(0.14, 0.04, 0.72, col, 0, 0.1, 0); seg(m, STICK, chrome, 0, 0.1, -0.36, 0, 1.05, -0.42, 0.035); m.box(0.48, 0.03, 0.03, dark, 0, 1.05, -0.42); for (const sx of [-1, 1]) m.add(CYL8, 0x333333, sx * 0.24, 1.05, -0.42, 0, 0, Math.PI / 2, 0.04, 0.1, 0.04); wheel(0, 0.08, -0.4, 0.08, 0.05); wheel(0, 0.08, 0.36, 0.08, 0.05); }
    else if (kind === 'bike') { // a diamond frame, spoked wheels, saddle, bars
      for (const z of [-0.52, 0.52]) { m.add(WHEEL, 0x1b1c1f, 0, 0.34, z, 0, 0, Math.PI / 2, 0.68, 0.05, 0.68); m.add(CYL8, 0x9aa0a8, 0, 0.34, z, 0, 0, Math.PI / 2, 0.08, 0.06, 0.08); if (!LOW) for (let k = 0; k < 6; k++) m.box(0.006, 0.6, 0.006, 0xb8bec6, 0, 0.34, z, k * 0.5236, 0, 0); }
      const B = [0, 0.4, 0.04], S = [0, 0.86, 0.18], H = [0, 0.9, -0.38];
      seg(m, STICK, col, B[0], B[1], B[2], S[0], S[1], S[2], 0.035); seg(m, STICK, col, B[0], B[1], B[2], H[0], H[1] - 0.12, H[2] + 0.03, 0.035); seg(m, STICK, col, S[0], S[1] - 0.06, S[2] - 0.02, H[0], H[1] - 0.06, H[2] + 0.02, 0.03);
      seg(m, STICK, col, B[0], B[1], B[2], 0, 0.34, 0.52, 0.025); seg(m, STICK, col, S[0], S[1] - 0.04, S[2], 0, 0.34, 0.52, 0.025); seg(m, STICK, chrome, H[0], H[1], H[2], 0, 0.34, -0.52, 0.03);
      m.add(SPHERE, dark, 0, 0.93, 0.2, 0, 0, 0, 0.14, 0.06, 0.26); m.box(0.56, 0.03, 0.03, dark, 0, 1.0, -0.42); m.add(CYL8, 0x3a3a3a, 0, 0.4, 0.04, 0, 0, Math.PI / 2, 0.16, 0.03, 0.16);
    }
    else if (kind === 'moped') { wheel(0, 0.25, -0.62, 0.25, 0.12); wheel(0, 0.25, 0.55, 0.25, 0.12); m.add(SPHERE, col, 0, 0.5, 0.25, 0, 0, 0, 0.42, 0.42, 0.9); m.box(0.3, 0.1, 0.55, dark, 0, 0.74, 0.2); m.box(0.4, 0.75, 0.16, col, 0, 0.7, -0.5, -0.25); m.box(0.62, 0.05, 0.06, chrome, 0, 1.12, -0.62); m.box(0.18, 0.12, 0.05, 0xfff3b0, 0, 0.95, -0.66); m.box(0.5, 0.06, 0.5, dark, 0, 0.3, -0.1); }
    else if (LOW || !CAR_KIND[kind]) { // the low-quality box cars (and anything unknown)
      const big = kind === 'bus', tall = kind === 'van' || kind === 'truck';
      const body = kind === 'taxi' ? 0xf7c21a : kind === 'police' ? 0xf4f1ea : kind === 'truck' ? 0xffd1e3 : kind === 'bus' ? [0x2b6cb0, 0xe8453c, 0x2f9e6e][Math.floor(Math.random() * 3)] : col;
      const L = big ? 7.6 : tall ? 4.7 : kind === 'sports' ? 4.3 : kind === 'suv' ? 4.6 : 3.9, Wd = big ? 2.3 : tall ? 1.95 : kind === 'suv' ? 1.9 : 1.75;
      const H = big ? 1.1 : tall ? 1.0 : kind === 'sports' ? 0.55 : kind === 'suv' ? 0.95 : 0.75, base = 0.32;
      m.box(Wd, H, L, body, 0, base + H / 2, 0);
      const cabL = big ? L * 0.94 : tall ? L * 0.7 : kind === 'sports' ? 1.7 : L * 0.55, cabH = big ? 1.15 : tall ? 0.95 : kind === 'sports' ? 0.42 : kind === 'suv' ? 0.7 : 0.62;
      const cabZ = big ? 0 : tall ? 0.5 : kind === 'sports' ? 0.3 : 0.15;
      m.box(Wd * (big || tall ? 0.97 : 0.88), cabH, cabL, kind === 'truck' ? 0xfdf6e8 : glass, 0, base + H + cabH / 2, cabZ);
      m.box(Wd * (big || tall ? 0.99 : 0.9), 0.06, cabL * (big ? 1 : 0.9), body, 0, base + H + cabH + 0.03, cabZ);
      if (kind === 'taxi') m.box(0.5, 0.16, 0.24, 0x1f1a3d, 0, base + H + cabH + 0.14, cabZ);
      if (kind === 'police') m.box(Wd * 1.01, 0.22, L * 0.5, 0x24324a, 0, base + H * 0.55, 0);
      if (kind === 'truck') { m.add(CONE, 0xd9a05b, 0, base + H + cabH + 0.55, cabZ, Math.PI, 0, 0, 0.5, 0.9, 0.5); m.add(SPHERE, 0xff8fb8, 0, base + H + cabH + 1.12, cabZ, 0, 0, 0, 0.62, 0.62, 0.62); }
      for (const [x, z] of [[-Wd / 2, -L * 0.33], [Wd / 2, -L * 0.33], [-Wd / 2, L * 0.33], [Wd / 2, L * 0.33]]) wheel(x, 0.34, z, 0.34, 0.26);
      const lm = new Merge();
      lm.box(Wd * 0.2, 0.14, 0.05, 0xfff6c8, -Wd * 0.32, base + H * 0.6, -L / 2 - 0.02); lm.box(Wd * 0.2, 0.14, 0.05, 0xfff6c8, Wd * 0.32, base + H * 0.6, -L / 2 - 0.02);
      lm.box(Wd * 0.2, 0.12, 0.05, 0xff2a2a, -Wd * 0.32, base + H * 0.6, L / 2 + 0.02); lm.box(Wd * 0.2, 0.12, 0.05, 0xff2a2a, Wd * 0.32, base + H * 0.6, L / 2 + 0.02);
      if (kind === 'police') { lm.box(0.3, 0.14, 0.2, 0xff3b30, -0.22, base + H + cabH + 0.12, cabZ); lm.box(0.3, 0.14, 0.2, 0x3b82f6, 0.22, base + H + cabH + 0.12, cabZ); }
      const g0 = new THREE.Group(); g0.add(m.mesh(), new THREE.Mesh(lm.build(), MAT.glow));
      g0.userData = { kind: 'vehicle', vkind: kind }; g0.scale.setScalar(CAR_K);
      return g0;
    }
    else { // realistic cars, taxis, police cars, vans, the ice cream truck and buses
      const s = CAR_SPEC[CAR_KIND[kind]], silly = opts && opts.silly, g0 = new THREE.Group();
      g0.userData = { kind: 'vehicle', vkind: kind, silly: silly || null }; g0.scale.setScalar(CAR_K);
      if (CARS.ready) { dressCar(g0, kind, col, opts); return g0; }
      const at = carShape(m, s, carPaintOf(kind, col), CAR_GLASS, true), lm = new Merge();   // the coded shape, until cars.glb is in
      carLights(lm, at, s.Wd, kind === 'bus');
      carExtras(m, lm, kind, s, at, silly);
      g0.add(m.mesh(), new THREE.Mesh(lm.build(), MAT.glow));
      if (W.modelsOn()) carWait.add({ g: g0, kind, color: g0.userData.paint = carPaintOf(kind, col), opts });
      return g0;
    }
    const mesh = m.mesh(); const g = new THREE.Group(); g.add(mesh);
    g.userData = { kind: 'vehicle', vkind: kind };
    if (RIDE_KIT[kind]) rideParts(g, mesh, kind, col);
    return g;
  };
  // The modelled rides (tools/models_rides.py): a body, and the parts that turn at their places [piece, y, z] (metres before CHAR_K; r = wheel radius)
  const RIDE_KIT = { skateboard: { body: 'board' }, kickscooter: { body: 'scoot', r: 0.08, turn: [['scoot_wheel', 0.08, -0.4], ['scoot_wheel', 0.08, 0.36]] },
    bike: { body: 'bike', r: 0.34, turn: [['bike_wheel', 0.34, -0.52], ['bike_wheel', 0.34, 0.52]], crank: ['bike_crank', 0.4, 0.04] },
    moped: { body: 'moped', r: 0.25, turn: [['moped_wheel', 0.25, -0.62], ['moped_wheel', 0.25, 0.55]] } };
  function rideParts(g, mesh, kind, col) {
    const K = RIDE_KIT[kind];
    W.onPiece(K.body, () => {
      W.usePiece(mesh, K.body, col);
      const put = ([n, y, z]) => { const q = new THREE.Mesh(new THREE.BufferGeometry(), mesh.material); q.position.set(0, y, z); q.castShadow = mesh.castShadow; W.usePiece(q, n, col); g.add(q); return q; };
      g.userData.ride = { wheels: (K.turn || []).map(put), crank: K.crank ? put(K.crank) : null, r: K.r || 1 };
    });
  }
  // Wheels roll with the road (v = metres per second), the crank follows the rider's feet (ph = their phase, W.animate 'pedal')
  W.rollRide = function (g, dt, v, ph) {
    const k = g && g.userData.ride; if (!k) return;
    for (const w of k.wheels) w.rotation.x = (w.rotation.x - v * dt / (k.r * CHAR_K)) % 6.283185;
    if (k.crank && ph != null) k.crank.rotation.x = -ph;
  };
  // Canvas textures for emoji tokens and text labels (cached)
  const texCache = new Map();
  // Small things in the world are 3D objects (cft-bits.js, 2026-12-28): emoji, comic words, markers, everything W.burst throws.
  // The flat pictures below are what is left: names, speech bubbles, health bars, signs with real words.
  const BITS = window.CFTBits ? window.CFTBits.create(THREE, { scene, camera, font: EMOJI_FONT, low: LOW, keep: g => { SHARED.add(g); return g; } }) : null;
  W.bits = BITS;
  W.emojiTex = function (emoji, bg, ring) {
    const key = 'e|' + emoji + '|' + bg + '|' + ring;
    if (texCache.has(key)) return texCache.get(key);
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    if (bg) { g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fillStyle = bg; g.fill(); if (ring) { g.lineWidth = 8; g.strokeStyle = ring; g.stroke(); } }
    g.font = (bg ? 72 : 96) + 'px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(emoji, 64, 70);
    const t = new THREE.CanvasTexture(c);
    texCache.set(key, t);
    return t;
  };
  // Every label in the city obeys one rule (2026-12-25, toxic round 2: "a speech bubble the size of a bus"): never bigger on
  // screen than D.TUNE.labels says (interface pixels), and see-through when it is right in front of the lens; a danger sign
  // (o.sign) only shrinks. It happens while the label is drawn and is put back after, so nobody else's scale or opacity is touched.
  const LB = (opts.tune && opts.tune.labels) || { px: 220, tall: 64, line: 24, wide: 0.42, fade: 3, wrap: 24 };
  function labelIn(r, s, cam) {
    const u = this.userData, m = this.matrixWorld.elements, v = cam.matrixWorldInverse.elements, e = cam.projectionMatrix.elements;
    const deep = Math.max(0.05, -(v[2] * m[12] + v[6] * m[13] + v[10] * m[14] + v[14])), w1 = cssW / W.uiK / 2, h1 = cssH / W.uiK / 2;
    const w = Math.hypot(m[0], m[1], m[2]) * e[0] / deep * w1, h = Math.hypot(m[4], m[5], m[6]) * e[5] / deep * h1;
    const k = u.k = Math.min(1, Math.min(LB.px, w1 * 2 * LB.wide) / (w || 1), Math.max(LB.tall, LB.line * (u.lines || 1)) / (h || 1));
    if (k < 1) for (let i = 0; i < 8; i++) m[i] *= k;
    u.op = this.material.opacity;
    if (!u.sign && deep < LB.fade) this.material.opacity = u.op * Math.max(0, deep * 2 / LB.fade - 1);
  }
  function labelOut() { const u = this.userData, m = this.matrixWorld.elements; if (u.k < 1) for (let i = 0; i < 8; i++) m[i] /= u.k; this.material.opacity = u.op; }
  const capLabel = (sp, sign) => { sp.userData.sign = !!sign; sp.onBeforeRender = labelIn; sp.onAfterRender = labelOut; return sp; };
  // o.wrap = letters per line (speech bubbles); more lines grow upwards from where one line would sit
  function wrapText(t, n) {
    if (!n || t.length <= n) return [t];
    const rows = Math.ceil(t.length / n), want = t.length / rows, out = ['']; let i = 0;
    for (const w of t.split(' ')) { if (out[i] && out[i].length + w.length * 0.5 > want && i < rows - 1) out[++i] = ''; out[i] += (out[i] ? ' ' : '') + w; }
    return out;
  }
  W.label = function (text, o) {
    o = o || {};
    if (BITS && !o.face) {
      const n = [...String(text).replace(/\uFE0F/g, '')].length, clear = /,\s*0?\.?0*\)$/.test(o.bg || ''), top = o.depthTest === false;
      const m = clear && o.stroke ? BITS.word(text, { fg: o.fg, stroke: o.stroke, top }) : n > 2 ? null : clear ? BITS.make(text) : o.bg ? BITS.token(text, { bg: o.bg, fg: o.fg, border: o.border, top }) : null;
      if (m) { const h = o.height || 0.8; m.scale.set(h * m.material.map.userData.aspect, h, 1); m.userData.h = h; if (top) m.renderOrder = 20; return o.free ? m : capLabel(m, o.sign); }
    }
    const rows = wrapText(String(text), o.wrap), L = rows.length;
    const key = 'l|' + text + '|' + (o.bg || '') + '|' + (o.fg || '') + '|' + (o.size || 40) + '|' + (o.stroke || '') + '|' + L + '|' + (o.face ? o.faceKey : '');
    let tex = texCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), size = o.size || 40;
      g.font = '700 ' + size + 'px Nunito, system-ui, ' + EMOJI_FONT;
      const h = Math.round(size * (0.35 + 1.1 * L)), fw = o.face ? size * 1.42 : 0, w = Math.min(900, Math.ceil(Math.max(...rows.map(q => g.measureText(q).width))) + size * 0.9 + fw);   // face: a head shot (W.headShot) in front of the words
      c.width = w; c.height = h;
      g.fillStyle = o.bg || 'rgba(31,26,61,.86)';
      g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, size * 0.43); else g.rect(0, 0, w, h); g.fill();
      if (o.border) { g.lineWidth = 4; g.strokeStyle = o.border; g.stroke(); }
      g.font = '700 ' + size + 'px Nunito, system-ui, ' + EMOJI_FONT; g.fillStyle = o.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (o.stroke) { g.lineWidth = size * 0.2; g.lineJoin = 'round'; g.strokeStyle = o.stroke; g.strokeText(rows[0], w / 2, h / 2 + size * 0.05, w - 8); }
      rows.forEach((q, i) => g.fillText(q, (w + fw * 0.8) / 2, h / 2 + size * (0.05 + (i - (L - 1) / 2) * 1.1), w - 8 - fw));
      if (o.face) { const r = size * 0.59, x = size * 0.81, y = h / 2; g.save(); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = '#ffc21f'; g.fill(); g.clip(); g.drawImage(o.face, x - r, y - r, r * 2, r * 2); g.restore(); }
      tex = new THREE.CanvasTexture(c);
      tex.userData = { aspect: w / h };
      texCache.set(key, tex);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: o.depthTest !== false, fog: false }));
    const hgt = (o.height || 0.8) * (0.35 + 1.1 * L) / 1.45;
    sp.scale.set(hgt * tex.userData.aspect, hgt, 1);
    if (L > 1) { sp.userData.lines = L; sp.center.set(0.5, 0.725 / (0.35 + 1.1 * L)); }
    sp.userData.h = hgt;
    if (o.depthTest === false) sp.renderOrder = 20;
    return o.free ? sp : capLabel(sp, o.sign);
  };
  // puts another picture on a label that hangs already (its place, height and state stay as they are)
  W.relabel = function (sp, text, o) { const n = W.label(text, o); sp.material.map = n.material.map; sp.material.needsUpdate = false; sp.scale.x = sp.scale.y * n.material.map.userData.aspect; n.material.dispose(); };
  // A figment's name plate (2026-11-21, the user: "each enemy has their health bar and name above their head, not in the HUD"):
  // its own little canvas (name + level on a pill coloured by rank, a health bar with a fading "just lost" part, an optional
  // hint line), redrawn only when something changed. plate.set({name, lvl, pct, rank, sub}); rank '', champ, guard, rare,
  // boss, captain, mega. World height = o.height (default 0.82 m for the two-line plate).
  const PLATE_RANK = { '': ['rgba(31,26,61,.9)', '#ffffff'], champ: ['rgba(28,80,190,.95)', '#ffffff'], guard: ['rgba(255,194,31,.97)', '#1f1a3d'],
    rare: ['rgba(214,219,227,.97)', '#1f1a3d'], boss: ['rgba(255,194,31,.97)', '#1f1a3d'], captain: ['rgba(200,16,46,.95)', '#ffffff'], mega: ['rgba(160,20,50,.95)', '#ffffff'] };
  W.foePlate = function (o) {
    o = o || {};
    const big = !!o.big, c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = big ? 640 : 400; c.height = big ? 200 : 116;
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: !big, fog: false }));
    const hgt = o.height || (big ? 2.6 : 0.82);
    sp.scale.set(hgt * c.width / c.height, hgt, 1);
    sp.userData.h = hgt; sp.renderOrder = big ? 21 : 6; capLabel(sp, big);
    let key = '', shown = 1, lostT = 0;
    const draw = (s) => {
      const W0 = c.width, H0 = c.height, pad = big ? 10 : 6, fs = big ? 44 : 30;
      g.clearRect(0, 0, W0, H0);
      const [bg, fg] = PLATE_RANK[s.rank || ''] || PLATE_RANK[''];
      g.font = '800 ' + fs + 'px Nunito, system-ui, ' + EMOJI_FONT;
      const text = (s.name || '') + (s.lvl ? '  Lv ' + s.lvl : '');
      const tw = Math.min(W0 - 8, g.measureText(text).width + fs * 0.9), th = fs * 1.3, tx = (W0 - tw) / 2;
      g.fillStyle = bg; g.beginPath(); if (g.roundRect) g.roundRect(tx, 2, tw, th, th * 0.35); else g.rect(tx, 2, tw, th); g.fill();
      g.lineWidth = 3; g.strokeStyle = '#1f1a3d'; g.stroke();
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W0 / 2, 2 + th / 2 + fs * 0.04, W0 - 16);
      // the bar: dark track, a pale "just lost" part, then the health colour (green > yellow > red)
      const by = th + pad + 2, bh = big ? 34 : 22, bw = W0 - pad * 4, bx = pad * 2, p = Math.max(0, Math.min(1, s.pct)), q = Math.max(p, Math.min(1, s.ghost == null ? p : s.ghost));
      g.fillStyle = '#1f1a3d'; g.beginPath(); if (g.roundRect) g.roundRect(bx - 3, by - 3, bw + 6, bh + 6, (bh + 6) / 2); else g.rect(bx - 3, by - 3, bw + 6, bh + 6); g.fill();
      if (q > p) { g.fillStyle = '#ffe9a8'; g.fillRect(bx, by, bw * q, bh); }
      g.fillStyle = p > 0.5 ? '#35d07f' : p > 0.25 ? '#ffc21f' : '#ff3b5c'; g.fillRect(bx, by, bw * p, bh);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(bx, by, bw * p, bh * 0.4);
      if (s.sub) { g.font = '800 ' + Math.round(fs * 0.62) + 'px Nunito, system-ui, ' + EMOJI_FONT; g.lineWidth = 6; g.strokeStyle = '#1f1a3d'; g.strokeText(s.sub, W0 / 2, by + bh + fs * 0.62, W0 - 12); g.fillStyle = '#ffe36b'; g.fillText(s.sub, W0 / 2, by + bh + fs * 0.62, W0 - 12); }
      tex.needsUpdate = true;
    };
    sp.userData.plate = {
      // dt-driven: the "just lost" part catches up after a short pause
      set(s, dt) {
        const p = Math.max(0, Math.min(1, s.pct));
        if (p < shown - 0.001) { lostT += dt || 0; if (lostT > 0.45) shown = Math.max(p, shown - (dt || 0) * 0.9); } else { shown = p; lostT = 0; }
        const k = (s.name || '') + '|' + (s.lvl || '') + '|' + (s.rank || '') + '|' + Math.round(p * 200) + '|' + Math.round(shown * 100) + '|' + (s.sub || '');
        if (k === key) return;
        key = k; draw(Object.assign({}, s, { ghost: shown }));
      },
      dispose() { tex.dispose(); sp.material.dispose(); },
    };
    return sp;
  };
  W.emojiSprite = function (emoji, size, bg, ring) {
    if (BITS) { const m = bg ? BITS.token(emoji, { bg, border: ring }) : BITS.make(emoji); m.scale.setScalar(size || 1); return m; }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: W.emojiTex(emoji, bg, ring), transparent: true, depthWrite: false, fog: false }));
    sp.scale.set(size || 1, size || 1, 1);
    return sp;
  };
  // Speech bubble above an object for a few seconds
  const bubbles = [];
  // passers-by, drivers and animals keep quiet while a fight is on (W.sayGate: the director, cft-ui.js); answer = you asked
  // raw: the line before a name was filled in (its voice is found by it). Out loud: W.onSay (cft-voices.js)
  W.say = function (obj, text, secs, answer, raw) {
    if (!answer && W.sayGate && !W.sayGate(obj)) return;
    if (obj.userData && obj.userData.model && obj.userData.model.acts && obj.userData.model.acts.honk) obj.userData.honk = 0.95;   // the goose says it with all of himself
    const old = bubbles.find(b => b.obj === obj);
    if (old) { obj.remove(old.sp); bubbles.splice(bubbles.indexOf(old), 1); }
    const sp = W.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#1f1a3d', size: 34, height: 0.55, border: '#1f1a3d', wrap: LB.wrap });
    // above the head of a person at any size (CHAR_K, kids): the bubble keeps its readable size and a 0.7 m gap
    const fig = obj.userData && obj.userData.kind === 'person' ? obj : obj.children.find(c => c.userData && c.userData.kind === 'person');
    if (fig === obj) { const k = obj.scale.y || 1; sp.position.set(0, 1.75 + 0.7 / k, 0); sp.scale.multiplyScalar(1 / k); }
    else if (fig) sp.position.set(0, fig.position.y + 1.75 * (fig.scale.y || 1) + 0.7, 0);
    else sp.position.set((obj.userData && obj.userData.sayX) || 0, (obj.userData && obj.userData.sayY) || 2.45, 0);   // sayX: beside a tall boss, or the bar at the top of the screen covers it
    obj.add(sp);
    const bub = { obj, sp, t: secs || 3, hush: !answer && !!W.sayGate }; bubbles.push(bub);
    if (W.onBubble) W.onBubble(obj, String(text));   // the message log (cft-ui.js)
    if (W.onSay) W.onSay(obj, String(text), bub, !!answer, raw);
    return true;
  };

  // contact shadows (see above) follow every figure, animal, figment and vehicle built from here on: sized once from the
  // model's own footprint (vehicles: car-shaped, turned with it)
  {
    const box = new THREE.Box3(), sz = new THREE.Vector3();
    const foot = o => { o.updateWorldMatrix(true, true); box.makeEmpty(); o.traverse(q => { if (q.isMesh && !q.material.transparent) box.expandByObject(q); }); if (box.isEmpty()) box.setFromObject(o); box.getSize(sz); return sz; };   // not the headlight beams: they made a car's shadow 12 m long
    const wrap = (name, opt) => { const f = W[name]; W[name] = function () { const o = f.apply(this, arguments); try { blobFor(o, opt(o, arguments)); } catch (e) { /* a footprint is decoration: never stop a model being made */ } return o; }; };
    wrap('person', () => ({ r: 0.38 * CHAR_K, k: 0.8, tall: 1.75 * CHAR_K }));
    wrap('animal', o => { const v = foot(o); return { r: Math.max(0.15, Math.max(v.x, v.z) * 0.42), k: 0.5 }; });
    wrap('monster', o => { const v = foot(o); return { r: Math.max(0.3, Math.min(2.4, Math.max(v.x, v.z) * 0.45)), k: 0.6 }; });
    wrap('vehicle', o => { const v = foot(o); return v.z > 1.6 ? { w: v.x * 1.2, l: v.z * 1.08, k: 0.75 } : { r: Math.max(0.25, v.z * 0.45), k: 0.5 }; });
  }
  scene.add(dynRound, dynRect);
  // ---------------------------------------------------------------- the player's character + ride
  const avatar = new THREE.Group();
  avatar.rotation.order = 'YXZ'; // yaw, then the slope tilt for rides
  scene.add(avatar);
  W.avatar = avatar;
  let body = null, rideMesh = null;
  let bodyWas = null;   // the old look stays until the new one can be drawn: no blink while you try things on
  W.setLook = function (look) {
    if (body && body.visible) { if (bodyWas) avatar.remove(bodyWas); bodyWas = body; } else if (body) avatar.remove(body);
    const swap = () => { if (bodyWas) { avatar.remove(bodyWas); if (FACES) FACES.drop(bodyWas.userData); bodyWas = null; } }, ub = body && body.userData;
    capeShirt = (look && look.shirt) || 0x3b5bdb;
    body = look && !look.model ? W.realPerson(look, 'player') : W.person(look);   // your own look = the closest realistic townsperson
    avatar.add(body);
    if (ub) Object.assign(body.userData, { mood: ub.mood, moodT: ub.moodT, moodRest: ub.moodRest });   // new clothes, same feelings
    body.traverse(o => { if (o.isMesh) o.castShadow = !LOW; });
    // you are never drawn twice (2026-12-18, the user saw the low-poly figure first, then the realistic one): while your
    // realistic model loads, nothing is shown; the built figure only comes back if the model can't load (8 s at most)
    const u0 = body.userData;
    if (u0.modelId && !u0.model && W.modelsOn() && castSrc[u0.modelId] !== 'fail') {
      const b = body, t0 = performance.now(); b.visible = false;
      const wait = () => { if (body !== b) return; if (u0.model || castSrc[u0.modelId] === 'fail' || performance.now() - t0 > 8000) { b.visible = true; swap(); return; } setTimeout(wait, 30); };
      wait();
    } else swap();
    applyRidePose();
    holdWeapon();
  };
  // ---- the jacket cape (2026-12-24, cft-cape.js): W.glide = {pro, draft, high} while you glide (cft-wild sets it every
  // frame), W.capeWorn = the shop's glider jacket is on (folded, it hangs as a short cape). fly.k is how open it is, on a
  // spring: open in about a quarter of a second with a crack past the end, shut quicker. fly.pitch / roll = the lean and the
  // bank of the whole figure. W.onGlide(open) = the cloth just opened or folded (sound).
  const fly = { k: 0, v: 0, pitch: 0, roll: 0, flare: 0, on: false, pro: false }, CAPE = window.CFTCape ? window.CFTCape.create(THREE, { scene, gfx: GFX }) : null;
  const CAST_TOP = { ava: 0xa3161c, diego: 0x2a2a2d, grace: 0x5d3a7a, kenji: 0xe0b02c, lena: 0x3f7a46, marcus: 0x2f4277, nora: 0xe2751e, otis: 0x5a3d26, raj: 0xdcdce2, zoe: 0xe8689e, vitalijs: 0x2b2b31 };   // the tops in tools/cast_models/mpfb/build_cast.py
  W.fly = fly; W.cape = CAPE; W.glide = null; W.capeWorn = false;
  function topColour() {
    const id = body && body.userData.modelId, e = id && modelEntry(id);
    return CAST_TOP[id] != null ? CAST_TOP[id] : e && e.crowd ? capeShirt : e && e.tc != null ? e.tc : capeShirt;
  }
  let capeShirt = 0x3b5bdb;
  function flyTick(dt) {
    const g = W.glide, on = !!g && !player.grounded && !player.climb && !player.vault && !player.dodge && !W.tether && ride.mode === 'foot', h = Math.min(dt, 0.033);
    if (on !== fly.on) { fly.on = on; if (on) fly.pro = !!g.pro; if (W.onGlide) W.onGlide(on, fly.pro); }
    fly.v += (((on ? 1 : 0) - fly.k) * (on ? 420 : 300) - fly.v * (on ? 27 : 35)) * h;
    fly.k = Math.max(0, Math.min(1.12, fly.k + fly.v * h));
    if (!on && fly.k < 0.004) { fly.k = fly.v = 0; }
    const hs = Math.hypot(player.vel.x, player.vel.z), turn = dt > 0 && body && body.userData.face0 != null ? angDiff(player.face, body.userData.face0) / dt : 0;
    const wantFl = on ? Math.max(g.draft ? 0.75 : 0, Math.min(1, Math.max(0, (3.4 - g.high) / 2)), hs < 2 ? 0.45 : 0) : 0;
    fly.flare += (wantFl - fly.flare) * Math.min(1, dt * 7);
    const wantP = on ? (-0.3 - 0.75 * Math.min(1, hs / 9)) * (1 - fly.flare * 0.72) : 0;
    fly.pitch += (wantP - fly.pitch) * Math.min(1, dt * (on ? 7 : 14));
    const wantR = on ? Math.max(-0.85, Math.min(0.85, turn * 0.3)) : 0;
    fly.roll += (wantR - fly.roll) * Math.min(1, dt * (on ? 5 : 14));
  }
  function capeDraw(dt) {
    if (!CAPE) return;
    const c = topColour(), pro = fly.k > 0.02 ? fly.pro : W.capeWorn, showing = !!body && body.visible && avatar.visible && !ride.kind;
    if (fly.col !== c) { fly.col = c; fly.lin = CAPE.lining(c); }
    CAPE.update(dt, body, { k: fly.k, pro, worn: W.capeWorn, col: pro ? 0x2b2350 : c, lin: pro ? 0xffc21f : fly.lin, flare: fly.flare, turn: fly.roll, show: showing,
      speed: Math.hypot(player.vel.x, player.vel.z, fly.k > 0.1 ? player.vy : 0) });
  }
  // the umbrella: rolled up it hangs from its crook over the left forearm, a little behind your step; blocking opens it with a
  // snap in front of you, the shaft in your left fist
  const _um = new THREE.Vector3();
  function umbrellaPose(sh, bk) {
    const d = sh.userData, u = body.userData, up = bk > 0.35;
    d.open.visible = up; d.furled.visible = !up;
    body.updateMatrixWorld(true);
    if (up) {
      const k = Math.min(1, (bk - 0.35) / 0.5), w = k < 1 ? k * (1.25 - 0.25 * k) : 1;   // it pops
      d.at.getWorldPosition(_um); sh.parent.worldToLocal(_um);
      sh.position.copy(_um); sh.position.z -= 0.2; sh.rotation.set(0, 0, 0);   // the fist is on the shaft, just before the crook
      d.open.scale.set(0.2 + 0.8 * w, 0.2 + 0.8 * w, 1); return;
    }
    _um.set(0, d.at.parent.position.y * 0.62, 0); u.elbowL.localToWorld(_um); sh.parent.worldToLocal(_um);   // on the forearm, above the wrist
    sh.position.copy(_um); sh.position.y += 0.012;
    const s = Math.max(-0.5, Math.min(0.5, (u.armL.rotation.x + u.elbowL.rotation.x) * 0.22)); d.u0 += (s - d.u0) * 0.15;
    sh.rotation.set(d.u0 - 0.1, 0.25, -0.1);
  }
  // The fire extinguisher in your hands while it sprays (cft-camp.js sets W.spray = {on, el}; 2026-12-28, the user: "make it
  // animate appropriately"): a red cylinder hanging from the right fist, a hose that follows both hands, the nozzle in the
  // left. W.sprayTip = where the foam leaves it (world); your weapon is out of sight meanwhile.
  W.spray = { on: false, el: 0 }; W.sprayTip = new THREE.Vector3();
  let ext = null;
  const HS = 12, HR = 6, _eR = new THREE.Vector3(), _eL = new THREE.Vector3(), _eT = new THREE.Vector3(), _eN = new THREE.Vector3(), _eB = new THREE.Vector3(), _eP = new THREE.Vector3();
  function makeExt() {
    const g = new THREE.Group(), t = new Merge(), n = new Merge(), red = 0xd8262c, dark = 0x23262c;
    t.add(CYL, red, 0, -0.31, 0, 0, 0, 0, 0.19, 0.38, 0.19); t.add(SPHERE, red, 0, -0.12, 0, 0, 0, 0, 0.19, 0.13, 0.19); t.add(CYL, dark, 0, -0.505, 0, 0, 0, 0, 0.2, 0.035, 0.2);
    t.add(CYL, 0xf4f1ea, 0, -0.33, 0, 0, 0, 0, 0.194, 0.15, 0.194); t.box(0.07, 0.09, 0.01, 0xffc21f, 0, -0.33, -0.098);   // the label
    t.add(CYL8, 0xc9a24a, 0, -0.045, 0, 0, 0, 0, 0.065, 0.06, 0.065); t.add(CYL8, 0xffffff, 0.045, -0.045, 0, 0, 0, Math.PI / 2, 0.05, 0.03, 0.05);   // brass neck, the gauge
    t.box(0.035, 0.02, 0.17, dark, 0, -0.012, 0.03); const lever = new Merge(); lever.box(0.03, 0.018, 0.17, dark, 0, 0, 0.075);
    n.add(CYL8, dark, 0, 0, -0.02, Math.PI / 2, 0, 0, 0.045, 0.16, 0.045); n.add(CONE, dark, 0, 0, -0.19, Math.PI / 2, 0, 0, 0.13, 0.24, 0.13); n.add(CYL, 0xeef6ff, 0, 0, -0.312, Math.PI / 2, 0, 0, 0.105, 0.006, 0.105);
    const mk = m => { const o = new THREE.Mesh(m.build(), MAT.held); o.castShadow = !LOW; return o; };
    const tank = mk(t), lev = mk(lever), noz = mk(n); lev.position.set(0, 0.028, -0.05); tank.add(lev);
    W.handPiece(tank, 'h_ext_tank'); W.handPiece(lev, 'h_ext_lever'); W.handPiece(noz, 'h_ext_nozzle');
    const hg = new THREE.BufferGeometry(), idx = []; hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((HS + 1) * HR * 3), 3)); hg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((HS + 1) * HR * 3), 3));
    for (let i = 0; i < HS; i++) for (let j = 0; j < HR; j++) { const a = i * HR + j, b = i * HR + (j + 1) % HR; idx.push(a, a + HR, b, b, a + HR, b + HR); }
    hg.setIndex(idx);
    const hose = new THREE.Mesh(hg, new THREE.MeshLambertMaterial({ color: dark, side: THREE.DoubleSide })); hose.frustumCulled = false;
    g.add(tank, noz, hose); g.userData = { tank, lev, noz, hose, k: 0, p: 0, t: 0 };
    return g;
  }
  function sprayPose(dt) {   // after every other pose; true when it moved the trunk
    const on = W.spray.on && !ride.kind && !player.climb && !W.tether && !player.dodge;
    if (!ext) { if (!on) return false; ext = makeExt(); }
    const e = ext.userData, u = body.userData;
    e.k += ((on ? 1 : 0) - e.k) * Math.min(1, dt * (on ? 16 : 11)); e.p += ((on ? 1 : 0) - e.p) * Math.min(1, dt * 14); e.t += dt;
    if (!on && e.k < 0.06) { if (e.k) { e.k = 0; if (ext.parent) ext.parent.remove(ext); if (weaponMesh) weaponMesh.visible = true; if (u.shield) u.shield.visible = true; } return false; }
    if (ext.parent !== body) body.add(ext);
    if (weaponMesh) weaponMesh.visible = false; if (u.shield) u.shield.visible = false;
    STRIKE.sprayPose(u, e.k, e.p, W.spray.el, e.t);
    return true;
  }
  function sprayHold() {   // the hands are where they will be drawn: put the cylinder, the nozzle and the hose there
    if (!ext || !ext.parent) return;
    const e = ext.userData, u = body.userData, s = Math.min(1, 0.3 + e.k * 0.8), j = Math.sin(e.t * 90) * 0.012 * e.p;
    body.updateMatrixWorld(true);
    u.handR.getWorldPosition(_eR); body.worldToLocal(_eR); u.handL.getWorldPosition(_eL); body.worldToLocal(_eL);
    e.tank.position.copy(_eR); e.tank.scale.setScalar(s); e.tank.rotation.set(0.1 * Math.sin(e.t * 5) * (1 - e.p * 0.6) + j, 0, -0.06 + j); e.lev.rotation.x = 0.28 * (1 - e.p);
    e.noz.position.copy(_eL); e.noz.scale.setScalar(s); e.noz.rotation.set(W.spray.el + j * 2, 0, 0);
    // the hose: out of the neck, sagging in front of you, into the back of the nozzle
    _eT.set(0, -0.045, -0.03).applyEuler(e.tank.rotation).add(_eR); _eN.set(0, 0, 0.07).applyEuler(e.noz.rotation).add(_eL);
    const p = e.hose.geometry.attributes.position, n = e.hose.geometry.attributes.normal, cx = (_eT.x + _eN.x) / 2, cy = Math.min(_eT.y, _eN.y) - 0.22 + Math.sin(e.t * 47) * 0.012 * e.p, cz = Math.min(_eT.z, _eN.z) - 0.02;
    for (let i = 0; i <= HS; i++) {
      const t = i / HS, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
      const x = a * _eT.x + b * cx + c * _eN.x, y = a * _eT.y + b * cy + c * _eN.y, z = a * _eT.z + b * cz + c * _eN.z;
      _eP.set((1 - t) * (cx - _eT.x) + t * (_eN.x - cx), (1 - t) * (cy - _eT.y) + t * (_eN.y - cy), (1 - t) * (cz - _eT.z) + t * (_eN.z - cz)).normalize();
      _eB.set(-_eP.z, 0, _eP.x); if (_eB.lengthSq() < 1e-4) _eB.set(1, 0, 0); _eB.normalize(); _eP.cross(_eB);
      for (let q = 0; q < HR; q++) { const w = q / HR * 6.2832, cw = Math.cos(w), sw = Math.sin(w), nx = _eB.x * cw + _eP.x * sw, ny = _eB.y * cw + _eP.y * sw, nz = _eB.z * cw + _eP.z * sw, id = i * HR + q; p.setXYZ(id, x + nx * 0.016 * s, y + ny * 0.016 * s, z + nz * 0.016 * s); n.setXYZ(id, nx, ny, nz); }
    }
    p.needsUpdate = n.needsUpdate = true;
    W.sprayTip.set(0, 0, -0.34 * s).applyEuler(e.noz.rotation).add(_eL); body.localToWorld(W.sprayTip);
  }
  // Tagging a wall (cft-game.js paintWall sets W.tagPose = {on, x, y, shake, col}; 2026-12-30, the user: "animate spray painting"):
  // the right arm sweeps over the wall with a can in the fist. W.canTip = where the paint comes out (world).
  W.tagPose = { on: false, x: 0, y: 0, shake: 0, col: 0x6b4eff, sponge: false }; W.canTip = new THREE.Vector3();
  let can = null, canK = 0, canT = 0;
  function makeCan() {
    const g = new THREE.Group(), t = new Merge(), c = new Merge(), s = new Merge(), mk = m => { const o = new THREE.Mesh(m.build(), MAT.held); o.castShadow = !LOW; return o; };
    t.add(CYL, 0xf4f1ea, 0, 0, 0, 0, 0, 0, 0.1, 0.24, 0.1); t.add(CYL, 0x23262c, 0, -0.118, 0, 0, 0, 0, 0.104, 0.014, 0.104); t.add(CYL, 0x9aa3ad, 0, 0.13, 0, 0, 0, 0, 0.078, 0.03, 0.078); t.add(CYL8, 0xffffff, 0, 0.165, 0, 0, 0, 0, 0.036, 0.045, 0.036);
    c.add(CYL, 0xffffff, 0, 0.01, 0, 0, 0, 0, 0.103, 0.13, 0.103); s.box(0.2, 0.09, 0.13, 0xffd23f, 0, 0, 0); s.box(0.2, 0.03, 0.13, 0x2f9e6e, 0, -0.055, 0);
    const label = mk(c); label.material = new THREE.MeshLambertMaterial({ color: 0x6b4eff }); const tin = mk(t); tin.add(label); const sponge = mk(s); g.add(tin, sponge); g.userData = { tin, label, sponge }; return g;
  }
  function tagPose(dt) {
    const T = W.tagPose, on = T.on && !ride.kind; canK += ((on ? 1 : 0) - canK) * Math.min(1, dt * 12); canT += dt;
    if (!on && canK < 0.05) { if (canK) { canK = 0; if (can && can.parent) can.parent.remove(can); if (weaponMesh) weaponMesh.visible = true; if (body.userData.shield) body.userData.shield.visible = true; } return false; }
    if (!can) can = makeCan(); if (can.parent !== body) body.add(can);
    if (weaponMesh) weaponMesh.visible = false; if (body.userData.shield) body.userData.shield.visible = false;
    can.userData.tin.visible = !T.sponge; can.userData.sponge.visible = T.sponge; can.userData.label.material.color.setHex(T.col);
    STRIKE.tagPose(body.userData, canK, T.x, T.y, T.shake, canT); return true;
  }
  function tagHold() {   // the can goes where the fist will be drawn
    if (!can || !can.parent) return;
    body.updateMatrixWorld(true); body.userData.handR.getWorldPosition(_eR); body.worldToLocal(_eR); can.position.copy(_eR); can.position.z -= 0.03;
    can.rotation.set(-0.12 + W.tagPose.shake * Math.sin(canT * 46) * 0.35, 0, W.tagPose.shake * 0.5); can.scale.setScalar(Math.min(1, 0.3 + canK));
    W.canTip.set(0, 0.17, -0.03).applyEuler(can.rotation).add(can.position); body.localToWorld(W.canTip);
  }
  W.paintMist = function (x, y, z, col) {   // from the can to the point on the wall
    const t = W.canTip, dx = x - t.x, dy = y - t.y, dz = z - t.z, v = 5;
    if (AIR && AIR.puff) { AIR.puff(t.x + dx * 0.15, t.y + dy * 0.15, t.z + dz * 0.15, { n: 2, size: 0.07, grow: 4, life: 0.16, up: dy * v, spread: 0.12, vx: dx * v, vz: dz * v, col, a: 0.8 }); AIR.puff(x, y, z, { n: 1, size: 0.2, grow: 1.8, life: 0.45, up: 0.15, spread: 0.35, col, a: 0.4 }); }
  };
  // the foam: thick white puffs that shoot out of the nozzle, swell and hang (vx, vy, vz = the way it goes, unit length)
  W.foamJet = function (x, y, z) {
    const t = W.sprayTip, v = 15;
    if (AIR && AIR.puff) {
      AIR.puff(t.x, t.y, t.z, { n: 3, size: 0.15, grow: 5.5, life: 0.6, up: y * v, spread: 0.6, vx: x * v, vz: z * v, col: 0xf6fbff, a: 0.95 });
      AIR.puff(t.x + x * 0.45, t.y + y * 0.45, t.z + z * 0.45, { n: 2, size: 0.2, grow: 2.2, life: 0.22, up: y * 6, spread: 0.3, vx: x * 6, vz: z * 6, col: 0xffffff, a: 0.95 });   // thick right at the nozzle
      AIR.puff(t.x + x * 5, t.y + y * 5, t.z + z * 5, { n: 1, size: 0.8, grow: 1.6, life: 1.1, up: 0.25, spread: 1.1, vx: x * 3, vz: z * 3, col: 0xeaf3fa, a: 0.6 });
    } else for (let d = 0.4; d < 7; d += 1.6) W.burst(t.x + x * d, t.y + y * d, t.z + z * d, Math.random() < 0.5 ? '☁️' : '⚪', 1, { spread: 0.3 + d * 0.15, up: 0.6, size: 0.3 + d * 0.06, life: 0.4, grav: 1 });
  };
  let weaponKind = null, weaponMesh = null;
  function holdWeapon() {
    if (weaponMesh && weaponMesh.parent) weaponMesh.parent.remove(weaponMesh);
    weaponMesh = null;
    if (!weaponKind || !body) return;
    weaponMesh = W.propMesh(weaponKind);
    weaponMesh.position.set(0, -0.03, -0.02);
    weaponMesh.rotation.x = 0.3;
    body.userData.handR.add(weaponMesh);
  }
  W.setWeapon = function (kind) { weaponKind = kind || null; holdWeapon(); };
  // something in your hand for a moment instead of the weapon (a camera: cft-game.js aimCamera); null puts it away
  let heldUp = null;
  W.holdUp = function (kind) {
    if (heldUp) { if (heldUp.parent) heldUp.parent.remove(heldUp); if (body && body.userData.held === heldUp) body.userData.held = null; heldUp = null; if (weaponMesh) weaponMesh.visible = true; if (body && body.userData.shield) body.userData.shield.visible = true; }
    if (!kind || !body || !CROWD || !body.userData.handR) return;
    heldUp = CROWD.make(kind); body.userData.handR.add(heldUp); body.userData.held = heldUp; body.userData.ct = 0; if (weaponMesh) weaponMesh.visible = false; if (body.userData.shield) body.userData.shield.visible = false;
  };
  // A swing shows its reach (2026-11-19, the user: "different weapons to bonk with... I want to see them have different
  // ranges"): a bright crescent as far out as the weapon reaches, as wide as its arc (degrees).
  const arcGeos = new Map(), arcs = [];
  function arcGeo(r, deg) {
    const key = r.toFixed(1) + ':' + Math.round(deg);
    let g = arcGeos.get(key);
    if (!g) { const a = Math.min(Math.PI * 2, deg * Math.PI / 180); g = new THREE.RingGeometry(Math.max(0.3, r - Math.max(0.4, r * 0.3)), r, Math.max(8, Math.round(deg / 8)), 1, -a / 2, a); g.rotateX(-Math.PI / 2); arcGeos.set(key, g); }
    return g;
  }
  function arcFx(r, deg, y, col, life, ground, normal) {
    const m = new THREE.Mesh(arcGeo(r, deg), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, depthWrite: false, blending: normal ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.position.set(player.pos.x, y, player.pos.z); m.rotation.y = player.face + Math.PI / 2; m.renderOrder = 3;
    scene.add(m); arcs.push({ m, t: 0, life, ground, k0: normal ? 0.62 : 0.42 });
  }
  // bare hands punch (2026-11-27, the user: "make the punching more like punching, rather than raising a hand"): jab and
  // cross, alternating fists; anything held is still swung overhead.
  // 2026-12-15 (the user: "break the attack into clear anticipation, active strike, and recovery beats... brief hit-stop or
  // impact feedback"): every swing has four beats (SWING: anticipation, strike, follow-through, recovery, as fractions of
  // its length). The hit itself still counts the moment you press (the game stays as responsive as before), but what you
  // see of it (the trail, words, flash, recoil, hit-stop) lands on the contact frame: W.impactIn() = seconds until then.
  // 2026-12-24: the poses, chains, ribbon and sparks live in cft-strike.js (STRIKE); W.swing(reach, arc, {cd, fast, col})
  // starts the next blow of the chain. Without a reach it is a throw. W.shootPose(mesh, power, colour) = recoil + muzzle
  // flash, W.castPose(element) = that element's gesture.
  const STRIKE = window.CFTStrike.create({ flash: BITS && BITS.flash, THREE, scene, camera, player, CHAR_K, LOW, PERF, hipsAt, skateLegs, standAt: standNear,
    kick: (fov, shake) => { cam.punch = Math.max(cam.punch || 0, fov); if (shake) W.shake(shake); }, shake: a => W.shake(a),
    dust: (x, y, z) => { if (AIR && AIR.puff) AIR.puff(x, y + 0.15, z, { n: 7, size: 0.5, grow: 2.2, life: 0.7, up: 0.7, spread: 2.6 }); else W.burst(x, y + 0.2, z, '💨', 3, { spread: 2.4, up: 0.6, size: 0.6, life: 0.4 }); } });
  W.strike = STRIKE;
  W.swing = function (reach, arc, o) {
    if (!reach) { STRIKE.cast('throw'); return; }
    const g = player.dodge, air = !player.grounded && !g && !player.climb && player.pos.y - surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6) > 0.7;
    STRIKE.swing(Object.assign({ kind: weaponKind, reach, arc: arc || 160, air, dodge: !!g || player.dodgeAgo > 0, sprint: player.running && player.speed > 9 && player.grounded }, o));
    if (air && !input.hold && !W.tether && player.vy < 6) player.diveT = 0.12;   // an attack in the air comes down with you
  };
  W.shootPose = (kind, power, col) => STRIKE.shoot(kind || weaponKind, power, col);
  W.castPose = kind => STRIKE.cast(kind);
  W.impactIn = () => STRIKE.impactIn();
  W.swingInfo = () => STRIKE.info();
  W.showReach = function (reach) { if (reach) { arcFx(reach, 360, player.pos.y + 0.3, 0xffffff, 1.2, true); arcs[arcs.length - 1].k0 = 0.2; } };
  W.arcCount = () => arcs.length + (STRIKE.waves ? 1 : 0);
  // The bonk reach on the ground, all the time (2026-11-21, the user: "a visual indication how far the melee attack reaches").
  // cft-fun.js feeds W.reachMarker({r, arc, hot, near, ranged}) every tick (r = the real hit distance for an ordinary figment,
  // arc = the weapon's swing in degrees). A faint white fan + edge in front of you, only while a figment is near (about twice
  // your reach); a little brighter when it is inside (a swing now would hit). Never gold: gold means "open, hit now" (2026-12-26).
  // Hidden on rides, while aiming, in cut-scenes, in the wardrobe; null hides it.
  const reachU = { rr: { value: 1 }, ra: { value: 1 } };
  const reachFill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const reachEdge = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const reachLine = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x1f1a3d, transparent: true, opacity: 0.15, depthWrite: false, side: THREE.DoubleSide, fog: false }));   // a dark rim: the white reads on bright paint too
  if (GFX) {   // light on the ground instead of a painted band (2026-12-15): a thin bright line in a soft glow that fades out at both ends
    const soft = (m, band) => { m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vRP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvRP = position;');
      sh.uniforms.rr = reachU.rr; sh.uniforms.ra = reachU.ra;
      sh.fragmentShader = 'uniform float rr, ra; varying vec3 vRP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
	{ float a = abs(atan(vRP.z, vRP.x)), r = length(vRP.xz);
	  diffuseColor.a *= ra > 3.1 ? 1.0 : 1.0 - smoothstep(ra * 0.72, ra, a);
	  ${band ? 'diffuseColor.a *= exp(-abs(r - rr) * 11.0);' : 'diffuseColor.rgb *= 1.25;'} }`);
    }; m.customProgramCacheKey = () => 'cft-reach' + band; };
    soft(reachLine.material, 1); soft(reachEdge.material, 0);
  }
  reachFill.renderOrder = 2; reachLine.renderOrder = 3; reachEdge.renderOrder = 4; reachFill.visible = reachEdge.visible = reachLine.visible = false;
  scene.add(reachFill, reachLine, reachEdge);
  const reachGeos = new Map();
  let reachInfo = null, reachKey = '';
  function reachGeo(r, deg, edge) {
    const key = (edge || 'f') + r.toFixed(2) + ':' + Math.round(deg);
    let g = reachGeos.get(key);
    if (!g) {
      const a = Math.min(Math.PI * 2, deg * Math.PI / 180), seg = Math.max(10, Math.round(deg / 6));
      const [r0, r1] = GFX ? (edge === 'o' ? [Math.max(0.2, r - 0.34), r + 0.22] : edge ? [Math.max(0.2, r - 0.12), r + 0.05] : [0.55, r - 0.08])
        : edge === 'o' ? [r + 0.04, r + 0.12] : edge ? [Math.max(0.2, r - 0.11), r + 0.04] : [0.55, r - 0.11];
      g = new THREE.RingGeometry(r0, r1, seg, 1, -a / 2, a); g.rotateX(-Math.PI / 2); reachGeos.set(key, g);
    }
    return g;
  }
  W.reachMarker = function (info) { reachInfo = info; };
  W.reachShown = () => reachEdge.visible;
  W.reachRadius = () => (reachInfo ? reachInfo.r : 0);
  W.reachHeight = () => reachEdge.position.y - player.pos.y;   // tests: how far above your feet the arc floats
  function updateReach() {
    const i = reachInfo;
    const show = !!i && !i.ranged && ride.mode === 'foot' && (!W.aiming || !!i.aim) && !W.cine && !W.showOff && avatar.visible && !player.climb && !W.tether;
    reachFill.visible = reachEdge.visible = reachLine.visible = show;
    if (!show) return;
    const key = i.r.toFixed(2) + ':' + Math.round(i.arc);
    if (key !== reachKey) { reachKey = key; reachU.rr.value = i.r; reachU.ra.value = Math.min(Math.PI, i.arc * Math.PI / 360); reachFill.geometry = reachGeo(i.r, i.arc, null); reachEdge.geometry = reachGeo(i.r, i.arc, 'e'); reachLine.geometry = reachGeo(i.r, i.arc, 'o'); }
    const fx = -Math.sin(player.face), fz = -Math.cos(player.face), px = player.pos.x, pz = player.pos.z;   // higher than the road and whatever rises ahead (2026-11-21)
    const y = Math.max(player.pos.y, standNear(px + fx * i.r * 0.5, pz + fz * i.r * 0.5), standNear(px + fx * i.r, pz + fz * i.r)) + 0.3, rot = player.face + Math.PI / 2;
    reachFill.position.set(player.pos.x, y, player.pos.z); reachLine.position.set(player.pos.x, y + 0.004, player.pos.z); reachEdge.position.set(player.pos.x, y + 0.008, player.pos.z);
    reachFill.rotation.y = reachEdge.rotation.y = reachLine.rotation.y = rot;
    // always there on foot (2026-12-30, the user: "the arc of the weapon range is hidden now"): quiet in an empty street, clear with a
    // figment near, bright when a swing would hit. White on a dark rim, so it reads on sunlit paving too; a power has its own colour
    const near = i.near !== false; for (const m of [reachEdge, reachFill]) m.material.color.set(i.col || 0xffffff);
    reachEdge.material.opacity = i.hot ? 1 : near ? 0.85 : 0.6;
    reachFill.material.opacity = i.hot ? 0.13 : near ? 0.08 : 0.035;
    reachLine.material.color.setHex(0x1f1a3d); reachLine.material.opacity = i.hot ? 0.42 : near ? 0.32 : 0.18;
  }
  // Rainbow light guides on the floor (2026-11-19, the user: "when a monster is nearby a little wave of rainbow energy
  // emanates towards it on the floor... the arrow on the head is for missions"): chevrons run from you to (x, z) in two waves.
  const CHEV = (() => { const g = new THREE.BufferGeometry(), v = [-0.9, 0, 0.35, 0, 0, -0.55, 0, 0, -0.05, -0.9, 0, 0.35, 0, 0, -0.05, -0.9, 0, 0.8, 0.9, 0, 0.35, 0, 0, -0.05, 0, 0, -0.55, 0.9, 0, 0.35, 0.9, 0, 0.8, 0, 0, -0.05];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; })();
  const guides = [];
  W.guide = function (x, z, o) {
    o = o || {};
    const px = player.pos.x, pz = player.pos.z, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
    if (d < 4) return null;
    const ux = dx / d, uz = dz / d, end = Math.min(d - 1.5, o.max || 80), step = 2.4, list = [];
    for (let s0 = 2.2, i = 0; s0 <= end && i < 34; s0 += step, i++) {
      const cx = px + ux * s0, cz = pz + uz * s0;
      const m = new THREE.Mesh(CHEV, new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL((i * 0.075 + (o.hue || 0)) % 1, 1, 0.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      m.position.set(cx, surfaceAt(cx, cz, player.pos.y + 2) + 0.32, cz); m.rotation.y = Math.atan2(-ux, -uz); m.renderOrder = 5; m.scale.set(1.2, 1, 1.2);   // above the road drape (it sits a little over the terrain)
      scene.add(m); list.push({ m, s: s0 });
    }
    const g = { list, t: 0, end, speed: o.speed || 34, waves: o.waves || 2 };
    guides.push(g);
    return g;
  };
  W.guides = () => guides.length;
  function updateArcs(dt) {
    STRIKE.tick(dt);
    updateImpacts(dt);
    updateReach();
    updateColorWaves(dt);
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i]; a.t += dt; const k = a.t / a.life;
      if (k >= 1) { scene.remove(a.m); a.m.material.dispose(); arcs.splice(i, 1); continue; }
      a.m.material.opacity = (a.ground ? 0.4 : a.k0 || 0.42) * (1 - k * k);
      if (!a.ground) a.m.scale.setScalar(0.85 + 0.15 * Math.min(1, k * 3)); else a.m.position.set(player.pos.x, a.m.position.y, player.pos.z);
    }
    for (let i = guides.length - 1; i >= 0; i--) {
      const g = guides[i]; g.t += dt;
      let alive = false;
      for (const c of g.list) {
        let op = 0;
        for (let w = 0; w < g.waves; w++) { const head = (g.t - w * 0.5) * g.speed, k = head - c.s; if (k > 0) op = Math.max(op, k < 3 ? k / 3 : Math.max(0, 1 - (k - 3) / 10)); if (head < c.s + 13) alive = true; }
        c.m.material.opacity = op * 0.85;
        const sc = 1 + op * 0.5; c.m.scale.set(sc, 1, sc);
      }
      if (!alive) { for (const c of g.list) { scene.remove(c.m); c.m.material.dispose(); } guides.splice(i, 1); }
    }
  }
  W.swinging = () => STRIKE.busy();
  W.flinch = (side) => { const u = body && body.userData; if (!u) return; u.flinch = 1; u.flinchSide = side || (Math.random() < 0.5 ? -1 : 1); };
  const SMALL_RIDE = { skateboard: 1, kickscooter: 1, bike: 1, moped: 1 };   // sized to the rider (CHAR_K); cars are CAR_K (W.vehicle)
  function applyRidePose() {
    if (!body) return;
    const k = ride.kind;
    body.visible = !(k === 'car' || k === 'suv' || k === 'sports');
    body.position.set(0, (k === 'skateboard' || k === 'kickscooter' ? 0.15 : k === 'moped' ? 0.1 : k === 'bike' ? 0.32 : k === 'duck' ? 1.72 : 0) * CHAR_K, k === 'moped' ? 0.15 * CHAR_K : 0);
  }
  // spec: {kind: null|'skateboard'|..., mode: 'foot'|'ride'|'drive', walk, run, jump, radius, turn, accel}
  W.setRide = function (spec) {
    player.loop = null; player.drift = null; player.nitroOn = false; player.stuckT = 0; player.crash = null; mendCar();
    ride = Object.assign({ mode: 'foot', walk: 6.2, run: 12.5, jump: 8.5, radius: 0.4, turn: 1.9, accel: 9 }, spec || {});
    if (player.carAir && ride.mode !== 'drive') { player.vy = Math.min(player.vy, 0); player.pitch = 0; }
    player.carAir = null; player.onRamp = null; player.boostT = 0; player.loop = null; player.drift = null; player.sliding = false; player.moveYaw = null;
    if (rideMesh) { avatar.remove(rideMesh); rideMesh = null; }
    if (ride.kind) { rideMesh = W.vehicle(ride.kind, ride.color, { steer: true }); if (SMALL_RIDE[ride.kind]) rideMesh.scale.setScalar(CHAR_K); avatar.add(rideMesh); }
    player.heading = player.face; player.moveYaw = null; player.drifting = player.sliding = false; player.steer = player.yawRate = player.lastSpeed = 0;
    applyRidePose();
  };
  W.ride = () => ride;

  // Followers (partner, kids, friends, pets) trail the player along a breadcrumb path
  const trail = [];
  let followers = [];
  W.setFollowers = function (list) { // list of THREE groups (from W.person / W.animal) with userData.followSpeed optional
    for (const f of followers) scene.remove(f.obj);
    followers = list.map((obj, i) => ({ obj, i, speed: 0 }));
    for (const f of followers) { const x = player.pos.x + 1 + f.i, z = player.pos.z + 1; f.obj.position.set(x, standAt(x, z), z); scene.add(f.obj); }
  };
  W.followers = () => followers;
  function updateFollowers(dt) {
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last.x - player.pos.x, last.z - player.pos.z) > 0.6) { trail.push({ x: player.pos.x, z: player.pos.z }); if (trail.length > 160) trail.shift(); }
    const inCar = ride.mode === 'drive';
    followers.forEach((f, idx) => {
      f.obj.visible = !inCar && !f.obj.userData.tucked;   // tucked: the baby lies in the stroller
      if (f.obj.userData.doing) return;   // cft-doing.js moves them: they hand you something
      const du = f.obj.userData.duty; if (du && !inCar && f.obj.visible) {   // helping you in a fight (cft-family.js)
        const o = f.obj.position, dx = du.x - o.x, dz = du.z - o.z, d = Math.hypot(dx, dz), sp = du.warp ? 0 : Math.min(d * 5, du.sp || 0);
        if (du.warp) { o.x = du.x; o.z = du.z; } else if (d > 0.05) { const e = { x: o.x + dx / d * Math.min(d, sp * dt), z: o.z + dz / d * Math.min(d, sp * dt) }; W.collide(e, 0.3); o.x = e.x; o.z = e.z; }
        const y = d > 0.3 && !du.warp ? Math.atan2(-dx, -dz) : du.face; if (y != null) f.obj.rotation.y += angDiff(y, f.obj.rotation.y) * Math.min(1, dt * 12);
        o.y = surfaceAt(o.x, o.z, player.pos.y + 0.6) + (du.hop || 0); f.speed = d > 0.15 ? sp : 0; W.animate(f.obj, f.speed, dt, f.speed ? null : du.pose || null); if (f.obj.userData.after) f.obj.userData.after(f.obj.userData); return;
      }
      const want = 2.2 + idx * 1.5;
      let acc = 0, tx = player.pos.x, tz = player.pos.z;
      for (let i = trail.length - 1; i > 0; i--) {
        const a = trail[i], b = trail[i - 1], d = Math.hypot(a.x - b.x, a.z - b.z);
        if (acc + d >= want) { const t = (want - acc) / d; tx = a.x + (b.x - a.x) * t; tz = a.z + (b.z - a.z) * t; break; }
        acc += d; tx = b.x; tz = b.z;
      }
      const p = f.obj.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      const maxSp = f.obj.userData.maxSpeed || 14;
      if ((d > 40 && !f.obj.userData.maxSpeed) || d > 120 || inCar) { p.x = tx; p.z = tz; f.speed = 0; }
      else {
        const sp = Math.min(d * 3, maxSp);
        if (d > 0.05) { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; f.obj.rotation.y += angDiff(Math.atan2(-dx, -dz), f.obj.rotation.y) * Math.min(1, dt * 8); }
        f.speed = d > 0.15 ? sp : 0;
      }
      p.y = surfaceAt(p.x, p.z, player.pos.y + 0.6);
      W.animate(f.obj, f.speed, dt); if (f.obj.userData.after) f.obj.userData.after(f.obj.userData);   // hands on the stroller (cft-doing.js)
    });
  }

  // ---------------------------------------------------------------- movement
  W.lastHit = 0;
  // Rise per metre at the player along (dx, dz): + uphill, - downhill.
  function slopeAlong(dx, dz) {
    const L = Math.hypot(dx, dz);
    if (L < 1e-4 || terr.h0 == null) return 0;
    const ux = dx / L * 1.5, uz = dz / L * 1.5, x = player.pos.x, z = player.pos.z;
    if (LV && LV.any()) { const y = player.pos.y + 0.6, f = LV.floor(x, z, y, groundAt(x, z)); if (f) return (LV.y(f.r, x + ux, z + uz) - LV.y(f.r, x - ux, z - uz)) / 3; }
    return (groundAt(x + ux, z + uz) - groundAt(x - ux, z - uz)) / 3;
  }
  // Hills change your speed: a lot on boards, scooters and bikes, a little in cars and on foot.
  function slopeMul(sl) {
    const k = ride.mode === 'ride' ? [2.2, 0.55, 1.45] : ride.mode === 'drive' ? [0.9, 0.75, 1.2] : [0.6, 0.8, 1.15];
    return Math.max(k[1], Math.min(k[2], 1 - sl * k[0]));
  }
  // side: -1 left, 1 right, 0 backwards; low = the roll. Returns false when you can't.
  // salto (2026-12-28, the user: "forward salto if right or left key is held into the direction of this side step key"): you turn
  // the way you go and flip forwards, higher and further than the side jump.
  W.dodge = function (dx, dz, side, low, salto) {
    const L = Math.hypot(dx, dz), DS = SALTO;
    if (L < 0.05 || ride.mode !== 'foot' || player.dodge) return false;
    salto = !!(salto && side && !low);
    player.dodge = { x: dx / L, z: dz / L, side, roll: !!low, salto, t: 0, T: low ? 0.5 : salto ? DS.secs : 0.54, k: 0, far: salto ? DS.far : 1 };
    if (salto) player.holdYaw = Math.atan2(-dx, -dz); else player.face = player.holdYaw = cam.yaw;   // you keep facing the fight; a salto faces where it goes
    player.holdT = player.dodge.T + 0.05;
    player.dodgeAgo = player.dodge.T + 0.35;   // how long the next blow still counts as "out of a dodge"
    input.jump = false; STRIKE.cancel();   // a dodge cuts any recovery short
    if (!low) { player.vy = salto ? DS.up : 6.8; player.grounded = false; player.jumps = 1; }
    W.burst(player.pos.x, player.pos.y + 0.2, player.pos.z, '💨', 4, { up: 0.5, spread: 1.6, size: 0.5, life: 0.4 });
    if (W.onDodge) W.onDodge(low ? 'roll' : salto ? 'salto' : side ? 'side' : 'back');
    return true;
  };
  // the dodge as one button (G, 🤸): the way you push, else to the side
  W.dodgeNow = function () {
    if (ride.mode !== 'foot' || !player.grounded || player.climb || W.tether || player.dodge || player.dodgeCd > 0 || W.cine) return false;
    const f = (input.f ? 1 : 0) - (input.b ? 1 : 0) - (input.jy || 0), s0 = (input.r ? 1 : 0) - (input.l ? 1 : 0) + (input.jx || 0), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), still = Math.hypot(f, s0) < 0.2, s = still ? 1 : s0;
    return W.dodge(-sy * f + cy * s, -cy * f - sy * s, Math.abs(s) > 0.3 ? Math.sign(s) : 0, input.sprint);
  };
  // the web lets go (cft-aim): the speed stays, a little lift comes with it
  // SWINGING (2027-01-01): a real pendulum. W.tether = {swing: true, x, y, z = where the rope hangs, L = its length, t}. Gravity
  // pulls, the rope only stops you from going further away than L (your speed along the arc stays), W pushes you on along
  // the arc, A / D lean. The rope gets shorter where the street would come too near, so you always skim over it. At the far end of
  // the arc it lets go by itself (W.onTetherEnd 'swing'; cft-aim.js throws the next one while R stays down). Numbers: D.TUNE.aim.swing.
  const SW = Object.assign({ grav: 21, pump: 11, lean: 9, max: 27, clear: 1.5, reel: 9, minL: 5, hop: 9.5, secs: 6, off: 0.6, keep: 13, up: 7, turn: 1.5, hold: 0.94 }, (opts.tune && opts.tune.aim && opts.tune.aim.swing) || {});
  function swingTick(t, dt, ctl, fwdIn, sideIn) {
    const P = player.pos, v = player.vel, hy = 1.1 * CHAR_K, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    const end = how => { W.tether = null; player.webAir = 2; if (W.onTetherEnd) W.onTetherEnd(how); return false; };
    const feet = player.grounded; t.t += dt; player.grounded = false; player.fell = 0;
    if (feet && t.t > 0.05 && player.vy < 6.5) player.vy = 6.5;   // your feet touched the street: you push off and swing on
    if (ctl && input.jump) { input.jump = false; player.jumps = 1; player.vy = Math.max(player.vy, 0) * 0.6 + SW.hop; return end('jump'); }
    player.vy -= SW.grav * (W.gravMul || 1) * dt;
    const h = Math.hypot(v.x, v.z);
    if (ctl && (fwdIn || sideIn)) {
      const go = h < SW.max ? fwdIn * (fwdIn > 0 ? SW.pump : SW.pump * 0.7) : 0, le = sideIn * SW.lean;
      v.x += (-sy * go + cy * le) * dt; v.z += (-cy * go - sy * le) * dt;
    }
    if (ctl && h > 3) { let q = (cam.yaw - Math.atan2(-v.x, -v.z)) % 6.28318; if (q > Math.PI) q -= 6.28318; if (q < -Math.PI) q += 6.28318; if (Math.abs(q) < 1.7) { q = Math.max(-SW.turn * dt, Math.min(SW.turn * dt, q)); const c = Math.cos(q), n = Math.sin(q), vx = v.x; v.x = vx * c + v.z * n; v.z = -vx * n + v.z * c; } }   // you curve towards where you look
    const s = Math.hypot(v.x, player.vy, v.z), top = SW.max * 1.15; if (s > top) { const q = top / s; v.x *= q; v.z *= q; player.vy *= q; }
    // the street under you and a little ahead: the rope must end above it
    const gy = Math.max(surfaceAt(P.x, P.z, P.y + 0.6), surfaceAt(P.x + v.x * 0.35, P.z + v.z * 0.35, P.y + 0.6)), want = Math.max(SW.minL, Math.min(t.L0, t.y - gy - SW.clear - hy));
    if (player.vy < 0) { const low = Math.sqrt(90 * Math.max(0, P.y - gy - 0.5)); if (-player.vy > low) { const was = Math.hypot(v.x, player.vy, v.z), h1 = Math.hypot(v.x, v.z); player.vy = -low; if (h1 > 1) { const q = Math.min(top, Math.sqrt(Math.max(h1 * h1, was * was - low * low))) / h1; v.x *= q; v.z *= q; } } }   // caught late and low: the fall bends into the way you fly, not into the street
    t.L = t.L > want ? Math.max(want, t.L - Math.min(SW.reel, 2 + (t.L - want) * 2.5) * dt)   /* softly: it must never feel like being reeled in */ : Math.min(want, t.L + 3 * dt);
    let x = P.x + v.x * dt - t.x, y = P.y + player.vy * dt + hy - t.y, z = P.z + v.z * dt - t.z; const d = Math.hypot(x, y, z) || 1e-6;
    if (d > t.L && dt > 0) {   // at the end of the rope: back onto the ball round its hook, and the speed is what that leaves
      const q = Math.max(t.L, d - 14 * dt) / d; x *= q; y *= q; z *= q;
      v.x = (x + t.x - P.x) / dt; player.vy = (y + t.y - hy - P.y) / dt; v.z = (z + t.z - P.z) / dt;
      if (!t.caught) { t.caught = true; const s0 = Math.min(top, s) * SW.hold, s1 = Math.hypot(v.x, player.vy, v.z); if (s1 > 1 && s1 < s0) { const q2 = s0 / s1; v.x *= q2; v.z *= q2; player.vy *= q2; } }   // the rope catches a fall: its speed goes round the arc instead of into a jerk
    }
    const ahead = h > 1 ? (x * v.x + z * v.z) / h : 0;   // how far past the hook you are, the way you fly
    t.tx = -x; t.ty = -y; t.tz = -z;
    if (player.vy > 4 && ahead > 0) t.up = true;
    if (t.t > SW.secs || (t.t > 0.35 && ahead > t.L * SW.off && player.vy > -3) || (t.up && player.vy < 1.5)) {   // let go on the way up, and fly on: the speed of the climb goes forward, not into the sky
      const all = Math.hypot(h, player.vy), go = Math.max(h, Math.min(SW.max, all * 0.88), SW.keep), k = h > 1 ? go / h : 0;
      if (k) { v.x *= k; v.z *= k; } else { v.x = -sy * go; v.z = -cy * go; }
      player.vy = Math.max(SW.up, Math.min(SW.up * 1.5, player.vy * 0.6)); return end('swing');
    }
    if (t.hit > 0.18) { t.hit = 0; return true; }
    return false;
  }
  W.webLetGo = function (hop) { W.tether = null; player.vy = Math.max(player.vy, 0) + (hop || 0); player.grounded = false; player.jumps = 1; player.noGrab = 0.35; player.webAir = 1.4; };
  W.dodging = () => player.dodge;
  W.iframe = () => { const g = player.dodge; return !!g && g.t < (g.roll ? 0.4 : 0.36); };
  // Curled up in a ball: knees to the chest, arms round the shins (k 0..1). Drawn after every other pose.
  function tuck(u, k) {
    const to = (r, a, v) => { r[a] += (v - r[a]) * k; };
    to(u.legL.rotation, 'x', 2.15); to(u.legR.rotation, 'x', 2.05); to(u.legL.rotation, 'z', -0.1); to(u.legR.rotation, 'z', 0.1);
    to(u.kneeL.rotation, 'x', -2.3); to(u.kneeR.rotation, 'x', -2.35);
    to(u.armL.rotation, 'x', 1.15); to(u.armR.rotation, 'x', 1.15); to(u.armL.rotation, 'z', 0.32); to(u.armR.rotation, 'z', -0.32);
    to(u.elbowL.rotation, 'x', 1.25); to(u.elbowR.rotation, 'x', 1.25);
    to(u.body.rotation, 'x', -0.55); to(u.body.rotation, 'y', 0); to(u.head.rotation, 'x', -0.6);
  }
  // ---- driving helpers (the feel round, 2026-12-24)
  let roadT = 0, roadQ = null;
  // Wheel let go: how much to turn this frame so the car settles along the street, or towards a stunt's lane just ahead.
  function driveAssist(dt) {
    const p = player.pos;
    for (const l of W.stuntLanes) {
      const dx = p.x - l.x, dz = p.z - l.z, a = dx * l.ux + dz * l.uz, c = -dx * l.uz + dz * l.ux - (l.off || 0);
      if (a < -46 || a > (l.len || 0) || Math.abs(c) > 5) continue;
      const axis = Math.atan2(-l.ux, -l.uz), d = angDiff(axis, player.heading);
      if (Math.abs(d) < 0.5) return angDiff(axis + Math.max(-0.3, Math.min(0.3, c * 0.09)), player.heading) * (1 - Math.exp(-DRIVE.magnet * dt));
    }
    if ((roadT -= dt) <= 0) { roadT = 0.15; roadQ = nearestWalk(p.x, p.z, 12, true); }
    if (!roadQ || roadQ.dist > roadQ.w / 2 + 2) return 0;
    let d = angDiff(roadQ.yaw, player.heading);
    if (Math.abs(d) > Math.PI / 2) d = angDiff(roadQ.yaw + Math.PI, player.heading);
    return Math.abs(d) < 0.42 ? d * (1 - Math.exp(-DRIVE.assist * dt)) : 0;
  }
  function endDrift(tier) {
    const dr = player.drift; player.drift = null;
    if (!dr) return;
    if (tier > 0) { player.boostT = Math.max(player.boostT || 0, tier * 0.5); player.speed = Math.min(ride.run * STUNT.boostMul, player.speed + 2 + tier * 2); player.nitro = Math.min(1, player.nitro + tier * 0.12); }
    if (W.onDrift) W.onDrift(tier, dr.t);
  }
  // PULLING YOURSELF UP (2026-12-27, the user: "once i reach the top there is no finishing climbing animation. the character just
  // shoots forward ... smooth and fast is the goal"): the last metre of a climb, a jump onto a box and a web that ends under a
  // roof used to put you on top in one frame. Now one quick move of about 0.3 s: hands on the edge, up, a knee over it, and you
  // walk on at the speed you hold. n = the wall's normal, top = the edge's height. T: D.TUNE.climb.vault + vaultM a metre.
  function startVault(nx, nz, top) {
    const p = player.pos, dh = Math.abs(top - p.y), T = CLIMB.vault + CLIMB.vaultM * dh;
    player.vault = { t: 0, T, x0: p.x, y0: p.y, z0: p.z, x1: p.x - nx * 0.78, y1: top + 0.02, z1: p.z - nz * 0.78, nx, nz, vy: Math.max(0, Math.min(5, player.vy)), into: Math.max(0, -(player.vel.x * nx + player.vel.z * nz)), x: p.x, z: p.z, jump: false, side: Math.random() < 0.5 };
    player.climb = null; player.dodge = null; player.vy = 0; player.vel.set(0, 0, 0); player.jumps = 0; player.fell = 0; player.climbPush = 0; player.grounded = false;
  }
  function vaultTick(dt, ctl, fwdIn) {
    const v = player.vault; if (!v) return false;
    const p = player.pos;
    if (W.tether || Math.hypot(p.x - v.x, p.z - v.z) > 0.6) { player.vault = null; return false; }   // a new web, or something else moved you
    v.t += dt; if (input.jump) v.jump = true;
    const q = Math.min(1, v.t / v.T), herm = (s, m0, m1) => ((s - 2) * s + 1) * s * m0 + (3 - 2 * s) * s * s + (s - 1) * s * s * m1;
    const go = ctl && fwdIn > 0.1 ? Math.max(3.5, Math.min(ride.walk, v.into)) : 0.8;   // how fast you leave the edge
    const uq = Math.min(1, q / 0.72), fq = Math.max(0, (q - 0.3) / 0.7), rise = v.y1 - v.y0;
    const h = herm(uq, Math.abs(rise) > 0.05 ? Math.min(1.5, v.vy * v.T * 0.72 / Math.abs(rise)) : 0, 0), f = herm(fq, 0, Math.min(2.4, go * v.T * 0.7 / 0.78));
    p.x = v.x = v.x0 + (v.x1 - v.x0) * f; p.z = v.z = v.z0 + (v.z1 - v.z0) * f; p.y = v.y0 + rise * h;
    player.face += angDiff(Math.atan2(v.nx, v.nz), player.face) * Math.min(1, dt * 18); player.pitch *= Math.max(0, 1 - dt * 10);
    player.vy = 0; player.fell = 0; player.speed = 0; player.running = false;
    if (q >= 1) {
      player.vault = null; player.grounded = true; player.speed = go; player.vel.set(-v.nx * go, 0, -v.nz * go);
      if (v.jump && ctl && ride.jump > 0) { player.vy = ride.jump; player.grounded = false; player.jumps = 1; if (W.feet && ride.mode === 'foot') W.feet('jump'); }   // Space on the way up = a jump off the edge
      else if (W.feet && ride.mode === 'foot') W.feet('step');
    }
    return true;
  }
  // the body meanwhile (after the 'air' pose): arms from overhead press down on the edge, one knee comes over, the other leg follows
  function vaultPose(u) {
    const v = player.vault, q = Math.min(1, v.t / v.T), sm = (a, b) => { const k = Math.max(0, Math.min(1, (q - a) / (b - a))); return k * k * (3 - 2 * k); };
    const press = sm(0.05, 0.6), knee = sm(0.15, 0.55), stand = sm(0.6, 1), lean = Math.sin(Math.min(1, q / 0.95) * Math.PI);
    const [L1, K1, L2, K2] = v.side ? [u.legL, u.kneeL, u.legR, u.kneeR] : [u.legR, u.kneeR, u.legL, u.kneeL];
    const arm = 2.7 - 2.25 * press - 0.35 * stand, el = 0.5 + 0.9 * Math.sin(press * Math.PI) - 0.25 * stand;
    u.armL.rotation.x = arm; u.armR.rotation.x = arm; u.armL.rotation.z = -0.22; u.armR.rotation.z = 0.22; u.elbowL.rotation.x = u.elbowR.rotation.x = Math.max(0.1, el);
    L1.rotation.x = 0.5 + 1.2 * knee - 1.35 * stand; K1.rotation.x = -0.9 - 1.0 * knee + 1.65 * stand;
    L2.rotation.x = 0.5 - 0.75 * knee + 0.75 * stand; K2.rotation.x = -0.9 + 0.3 * knee - 0.2 * stand;
    u.body.rotation.x -= 0.42 * lean; u.head.rotation.x += 0.25 * lean;
  }
  const STILL = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // a cartoon dent in the nose of the car you drive: its own copy of the shape, pushed in where it hit (a crash into a wall). Parking it mends it
  function dentCar(k) {
    const kind = ride.kind; if (!rideMesh || !(kind === 'car' || kind === 'suv' || kind === 'sports')) return;
    const u = rideMesh.userData, deep = Math.min(DRIVE.dent * k, DRIVE.dentMax - (u.dented || 0)); if (deep < 0.03) return;
    u.dented = (u.dented || 0) + deep;
    const root = u.car ? u.car.ch : rideMesh, at = (Math.random() - 0.5) * 0.9, v = new THREE.Vector3(), list = [];
    rideMesh.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(); let nose = 1e9;
    root.traverse(q => { if (!q.isMesh || !q.geometry || !q.geometry.attributes.position || q.material.transparent) return; const m = inv.clone().multiply(q.matrixWorld); list.push([q, m]); q.geometry.computeBoundingBox(); const b = q.geometry.boundingBox.clone().applyMatrix4(m); nose = Math.min(nose, b.min.z); });
    for (const [q, m] of list) {
      if (!q.userData.dent) { q.geometry = q.geometry.clone(); q.userData.dent = true; }   // the shape is shared with every car in town
      const g = q.geometry, a = g.attributes.position, back = m.clone().invert();
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m); const f = 1 - (v.z - nose) / 1.15; if (f <= 0) continue;
        const w = Math.exp(-(v.x - at) * (v.x - at) * 2.2), s = f * f * (3 - 2 * f);
        v.z += deep * s * (0.45 + 0.75 * w); v.y += deep * 0.28 * Math.sin(f * 3.1) * w;   // in, and the bonnet buckles up
        v.applyMatrix4(back); a.setXYZ(i, v.x, v.y, v.z);
      }
      a.needsUpdate = true; g.computeBoundingSphere();
    }
  }
  const mendCar = () => { if (rideMesh && rideMesh.userData.dented) rideMesh.traverse(q => { if (q.userData.dent) q.geometry.dispose(); }); };
  // Nose-on into a wall at speed (D.TUNE.drive.crash*): it bounces back, the gas does nothing for a moment while it turns towards the
  // road, and it drives on. Freeze, sparks, sound: W.onCarCrash (cft-stunt.js)
  function carCrash(v, nx, nz) {
    const k = Math.min(1, v / 32), q = nearestWalk(player.pos.x, player.pos.z, 25, true);
    let d = q ? angDiff(q.yaw, player.heading) : 0; if (Math.abs(d) > Math.PI / 2) d = angDiff(q.yaw + Math.PI, player.heading);
    player.crash = { t: DRIVE.crashSecs, turn: d * DRIVE.crashTurn };
    player.speed = -Math.min(DRIVE.crashBack, v * 0.32); player.boostT = 0; player.nitroOn = false; player.sliding = false; player.moveYaw = player.heading;
    if (!STILL) cam.shake = Math.max(cam.shake, DRIVE.crashShake * (0.6 + 0.4 * k));
    dentCar(0.5 + 0.5 * k);
    if (W.onCarCrash) W.onCarCrash(v, player.pos.x - nx * 1.1, player.pos.y, player.pos.z - nz * 1.1, nx, nz, k);
  }
  // Against a wall (px, pz = how far it pushed you out): a scrape slides you along it and keeps your speed, only a nose-on hit stops you.
  function carWall(px, pz, dt) {
    const l = Math.hypot(px, pz); if (l < 1e-5) return;
    const nx = px / l, nz = pz / l, vn = player.vel.x * nx + player.vel.z * nz; if (vn >= 0) return;
    const v = Math.abs(player.speed), sg = player.speed < 0 ? -1 : 1, tx = player.vel.x - nx * vn, tz = player.vel.z - nz * vn, tl = Math.hypot(tx, tz);
    let through = false;
    if (v > 6 && -vn > 5 && W.onCarWall) through = W.onCarWall(-vn, player.pos.x - nx * 1.2, player.pos.z - nz * 1.2) === 'down';   // walls crack (cft-wreck.js)
    if (v > 4 && -vn > 3) { W.lastHit = performance.now(); if (!STILL) cam.shake = Math.max(cam.shake, Math.min(0.4, -vn * 0.018)); }
    if (-vn > v * 0.82) { // nose-on
      if (player.drift) endDrift(0);
      const q = sg > 0 ? nearestWalk(player.pos.x, player.pos.z, 14, true) : null; let d = q ? angDiff(q.yaw, player.heading) : 9;
      if (Math.abs(d) > Math.PI / 2) d = q ? angDiff(q.yaw + Math.PI, player.heading) : 9;
      if (sg > 0 && v >= DRIVE.crashV && !player.carAir && !through && !(q && Math.abs(d) < 0.4)) return carCrash(v, nx, nz);   // (along the street into a notch: the nudge below)
      if (q && Math.abs(d) < 1.15) { // a notch or a corner while driving along a street: it nudges you back round towards the road
        player.heading += d * 0.55; player.moveYaw = player.heading; player.sliding = false; player.speed = v * 0.6;
        player.pos.x += nx * 0.15; player.pos.z += nz * 0.15;
      } else player.speed = v > 5 ? -player.speed * 0.25 : 0;
      return;
    }
    player.speed = sg * tl;
    const d = angDiff(Math.atan2(-tx * sg, -tz * sg), player.heading), k = 1 - Math.exp(-12 * dt);
    if (!player.carAir) player.heading += d * k;
    if (player.moveYaw != null) player.moveYaw += angDiff(Math.atan2(-tx * sg, -tz * sg), player.moveYaw) * (player.sliding || player.carAir ? 1 : k);
  }
  // THE LOOP (W.loops, built by cft-stunt.js): once you are on it the car runs round it by itself, from the left lane to the right one.
  function tryLoop() {
    if (player.carAir || player.speed < 8 || !W.loops.length) return;
    for (const L of W.loops) {
      if (L.k < 0.999 || L.at > performance.now() - 1200) continue;
      const dx = player.pos.x - L.x, dz = player.pos.z - L.z, a = dx * L.ux + dz * L.uz, c = -dx * L.uz + dz * L.ux;
      if (a < -0.5 || a > 3 || Math.abs(c + L.s) > 2.4 || -Math.sin(player.heading) * L.ux - Math.cos(player.heading) * L.uz < 0.8) continue;
      if (player.drift) endDrift(0);
      player.loop = { L, th: Math.max(0, a) / L.R, c0: c + L.s }; if (W.onCarLoop) W.onCarLoop(L, false);
      return;
    }
  }
  function loopTick(dt) {
    const q = player.loop, L = q.L;
    player.speed += (Math.max(DRIVE.loopV, Math.min(player.speed, 32)) - player.speed) * Math.min(1, dt * 4);
    q.th += player.speed * dt / L.R;
    const done = q.th >= TAU, th = done ? TAU : q.th, a = L.R * Math.sin(th), c = -L.s + 2 * L.s * th / TAU + q.c0 * Math.max(0, 1 - th);
    player.pos.set(L.x + L.ux * a - L.uz * c, L.y0 + L.R * (1 - Math.cos(th)) + 0.06, L.z + L.uz * a + L.ux * c);
    player.heading = player.moveYaw = Math.atan2(-L.ux, -L.uz); player.steer = player.yawRate = 0; player.sliding = false; player.grounded = true; player.vy = 0;
    if (done) { player.loop = null; L.at = performance.now(); player.boostT = Math.max(player.boostT || 0, 0.8); if (W.onCarLoop) W.onCarLoop(L, true); }
  }
  function updatePlayer(dt) {
    const ctl = W.controls.enabled;
    const cr = player.crash;   // the moment after a crash: no gas, the nose comes round to the road
    if (cr) { cr.t -= dt; const s = Math.min(1, dt / DRIVE.crashSecs); player.heading += cr.turn * s; if (cr.t <= 0 || ride.mode !== 'drive') player.crash = null; }
    const fwdIn = !ctl || cr ? 0 : input.f - input.b + input.jy, sideIn = ctl ? input.r - input.l + input.jx : 0;
    const sx = player.pos.x, sz = player.pos.z;
    if (ride.mode === 'drive') {
      // car stunts (2026-11-19, cft-stunt.js): W.ramps launch you, Shift + Space hops, and in the air W/S flip, A/D spin,
      // Space barrel-rolls (player.carAir). Land on four wheels or wipe out. Boost pads set player.boostT.
      // Space held on the road is the handbrake (2026-12-02, play-test 23): sharper turns, the car slides (player.moveYaw =
      // the way it travels lags the way it points), then grips again. Knobs: D.TUNE.stunt drift*.
      // THE FEEL ROUND (2026-12-24, the user: "just feels difficult to control. Part of fun is control"): W.DRIVE knobs.
      //   drift  = Space + a direction: the car holds a slide you steer (in = tighter, out = wider); the longer, the bigger the
      //            burst of speed when you let go (player.drift, W.onDrift)
      //   nitro  = Shift: always the quick speed, and extra while the gauge (player.nitro 0..1) lasts
      //   assist = with the wheel let go the car settles along the street, or towards a stunt's lane (W.stuntLanes)
      const air = player.carAir;
      const hx = -Math.sin(player.heading), hz = -Math.cos(player.heading), back = player.speed < 0 ? -1 : 1;
      const spaceHeld = !air && ctl && input.hold && player.speed > STUNT.driftMin;
      if (player.nitro == null) player.nitro = 1;
      player.nitroOn = false;
      if (player.loop) loopTick(dt);
      else if (!air) {
        const boost = ctl && (input.sprint || Math.abs(input.jy) > 0.95);
        if (player.nitro <= 0) player.nitroDry = true; else if (player.nitro > 0.15) player.nitroDry = false;
        const nit = player.nitroOn = boost && fwdIn > 0 && !player.nitroDry;
        player.nitro = Math.max(0, Math.min(1, player.nitro + (nit ? -DRIVE.nitroUse : DRIVE.nitroFill) * dt));
        player.slope = slopeAlong(hx * back, hz * back);
        const bst = player.boostT > 0 ? STUNT.boostMul : 1;
        if (player.boostT > 0) player.boostT -= dt;
        const top = (boost || bst > 1 ? ride.run : ride.walk) * Math.max(bst, nit ? DRIVE.nitroMul : 1) * (W.speedMul || 1) * slopeMul(player.slope);
        const target = fwdIn > 0 || bst > 1 ? top * (bst > 1 ? 1 : Math.min(1, fwdIn)) : fwdIn < 0 ? -top * 0.35 * Math.min(1, -fwdIn) : 0;
        const v = player.speed, braking = fwdIn && Math.sign(target) !== Math.sign(v) && Math.abs(v) > 0.3;
        // quick off the line, easing near the top; real brakes; letting go rolls on instead of braking; a boost fades out gently
        const rate = ride.accel * (braking ? 3 : !fwdIn && bst === 1 ? 0.5 : target < v && v > 0 ? 0.6 : (1.7 - Math.min(1, Math.abs(v) / Math.max(1, top))) * (bst > 1 ? 3 : nit ? 1.8 : 1));
        player.speed += Math.max(-rate * dt, Math.min(rate * dt, target - v));
        // steering (2026-12-16, the user: "right and left turn it too much and too fast, needs to be smooth"): the keys move
        // the wheel towards full lock instead of setting it, the faster you go the slower it moves and the less it turns
        // the car (like a real one), and the turn itself eases in and out. Knobs: D.TUNE.drive.
        const want = Math.max(-1, Math.min(1, sideIn)), st = player.steer || 0, av = Math.abs(player.speed);
        const back2 = want === 0 || want * st < 0;
        const rate2 = (back2 ? DRIVE.steerOut : DRIVE.steerIn) / (1 + av / DRIVE.steerSlow);
        player.steer = st + Math.max(-rate2 * dt, Math.min(rate2 * dt, want - st));
        let dr = player.drift;
        if (!dr && spaceHeld && Math.abs(want) > 0.3 && player.speed > DRIVE.driftFrom) dr = player.drift = { dir: Math.sign(want), t: 0, ch: 0, tier: 0 };
        if (dr && (!spaceHeld || player.speed < 5)) { endDrift(spaceHeld || player.speed < 5 ? 0 : dr.tier); dr = null; }   // stopped by something: that was no drift
        if (dr) {
          const into = player.steer * dr.dir;   // 1 = steering into the corner, -1 = out of it
          dr.t += dt; dr.ch += dt * (0.75 + 0.5 * Math.max(0, into));
          const tier = DRIVE.tiers.filter(q => dr.ch >= q).length;
          if (tier > dr.tier) { dr.tier = tier; if (W.onDriftTier) W.onDriftTier(tier); }
          const turn = -dr.dir * (DRIVE.driftTurn + DRIVE.driftSteer * into);
          player.yawRate = (player.yawRate || 0) + (turn - (player.yawRate || 0)) * (1 - Math.exp(-10 * dt));
          player.moveYaw = (player.moveYaw == null ? player.heading : player.moveYaw) + player.yawRate * dt;
          const slip = -dr.dir * (DRIVE.slip + DRIVE.slipSteer * into);
          player.heading += player.yawRate * dt; player.heading += angDiff(player.moveYaw + slip, player.heading) * (1 - Math.exp(-7 * dt));
          if (player.speed > top * 0.9 && bst === 1) player.speed += (top * 0.9 - player.speed) * Math.min(1, dt * 2);
          player.sliding = true;
        } else {
          if (spaceHeld && !boost) player.speed *= Math.exp(-1.8 * dt);   // the handbrake in a straight line
          // a held turn takes the speed off for you, like lifting before a corner (not while boosting)
          const hold = Math.max(0, Math.abs(player.steer) - 0.5) * 2, vMax = Math.max(DRIVE.brakeV, top * (1 - DRIVE.brake * hold));
          if (hold > 0 && bst === 1 && !boost && player.speed > vMax) player.speed = Math.max(vMax, player.speed - ride.accel * 2.2 * dt);
          const wheel = player.steer * (0.6 + 0.4 * Math.abs(player.steer));   // fine near the middle
          const yaw = -wheel * ride.turn * DRIVE.turnK / (1 + Math.pow(av / DRIVE.fade, DRIVE.fadePow)) * Math.max(-1, Math.min(1, player.speed / 6));
          player.yawRate = (player.yawRate || 0) + (yaw - (player.yawRate || 0)) * (1 - Math.exp(-DRIVE.settle * dt));
          player.heading += player.yawRate * dt;
          if (Math.abs(want) < 0.15 && player.speed > 5) player.heading += driveAssist(dt);
        }
        // stuck with the gas down (nose in a corner, behind a bench): lifted back onto the street, pointing along it
        const at = player.stuckAt;   // measured over the ground: in a corner it shivers between 0 and 3 m/s without getting anywhere
        if (fwdIn > 0.5 && av < 5 && at && Math.hypot(player.pos.x - at.x, player.pos.z - at.z) < 1.5) player.stuckT = (player.stuckT || 0) + dt;
        else { player.stuckT = 0; player.stuckAt = { x: player.pos.x, z: player.pos.z }; }
        if (player.stuckT > 1.3) {
          player.stuckT = -3; const q = nearestWalk(player.pos.x, player.pos.z, 40, true);
          if (q) { const yw = Math.abs(angDiff(q.yaw, player.heading)) < Math.PI / 2 ? q.yaw : q.yaw + Math.PI; W.teleport(q.x, q.z, yw); player.moveYaw = null; player.sliding = false; W.burst(q.x, player.pos.y + 0.5, q.z, '✨', 6, { spread: 2.5, size: 0.5 }); }
        }
      } else {
        if (player.drift) endDrift(0);
        carAirTick(air, dt, ctl, fwdIn, sideIn); player.steer = player.yawRate = 0;
        if (!air.crash) player.moveYaw = (player.moveYaw == null ? player.heading : player.moveYaw) - Math.max(-1, Math.min(1, ctl ? sideIn : 0)) * DRIVE.airSteer * dt;   // lean on the air a little
        const gd = air.guide;   // a clean launch is carried down the middle, through the rings; steer and it lets go
        if (gd && Math.abs(sideIn) < 0.3 && !air.crash) {
          const c = -(player.pos.x - gd.x) * gd.uz + (player.pos.z - gd.z) * gd.ux, k = c * (1 - Math.exp(-3 * dt));
          player.pos.x += gd.uz * k; player.pos.z -= gd.ux * k; player.moveYaw += angDiff(gd.yaw, player.moveYaw) * (1 - Math.exp(-5 * dt));
        } else if (gd && Math.abs(sideIn) >= 0.3) air.guide = null;
      }
      if (!player.loop) { // grip: the way it travels catches up with the way it points (none in the air)
        const gd = player.moveYaw == null ? 0 : angDiff(player.heading, player.moveYaw);
        if (player.moveYaw == null || (Math.abs(gd) > 2.2 && !air) || (!player.sliding && !air)) player.moveYaw = player.heading;
        else if (!air && !player.drift) { // out of a drift: nose and travel meet half way, so you leave the corner where you aimed
          const k = 1 - Math.exp(-STUNT.regrip * dt); player.moveYaw += gd * k * 0.6; player.heading -= gd * k * 0.4;
          if (Math.abs(gd) < 0.04) player.sliding = false;
        }
        player.drifting = !!player.drift && Math.abs(gd) > 0.15;
      }
      player.vel.set(-Math.sin(player.moveYaw) * player.speed, 0, -Math.cos(player.moveYaw) * player.speed);
      const fx0 = player.pos.x, fz0 = player.pos.z;
      if (!player.loop) { player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; tryLoop(); }
      const wx = player.pos.x, wz = player.pos.z;
      if (!player.loop && rideWalls()) carWall(player.pos.x - wx, player.pos.z - wz, dt);
      const lowAir = !player.loop && (!air || player.pos.y - surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6) < 1.4);
      // driving into street furniture, trees and parked cars smashes them (the game decides what that's worth: W.onDriveHit)
      if (lowAir && Math.abs(player.speed) > 4.5 && W.onDriveHit) {
        const hx2 = -Math.sin(player.heading) * Math.sign(player.speed), hz2 = -Math.cos(player.heading) * Math.sign(player.speed);
        const nb = rideBox(), nose = nb ? nb.hl : ride.radius, e = W.propNear(player.pos.x + hx2 * nose, player.pos.z + hz2 * nose, (nb ? nb.hw : ride.radius) + 0.5, { cars: Math.abs(player.speed) > 9 });
        if (e) { W.onDriveHit(e, Math.abs(player.speed), { x: hx2, z: hz2 }); player.speed *= e.car ? 0.8 : e.k === 'tree' || e.k === 'lamp' ? 0.86 : 0.97; player.nitro = Math.min(1, (player.nitro || 0) + (e.car ? 0.12 : 0.05)); }   // smashing is fun, not a full stop (it was 0.45 / 0.7 / 0.88)
      }
      const mine = !air && !player.loop ? rideBox() : null, ph = mine && parkedHit(mine, player.pos.y), pc = mine ? ph && ph.pc : !air && !player.loop ? carAt(player.pos.x, player.pos.z, ride.radius * 0.5, player.pos.y) : null;
      if (pc && pc.prop && smashed.get(pc.prop.key) === 'wreck') player.speed *= Math.exp(-0.5 * dt);   // over a wreck you already flattened: bump, bump
      else if (ph) { // your car's outline against a parked one: along its side you scrape past, nose first it is a wall
        const px = ph.nx * ph.d, pz = ph.nz * ph.d; player.pos.x += px; player.pos.z += pz;
        if (ph.nx * player.vel.x + ph.nz * player.vel.z < -0.5 * Math.abs(player.speed)) carWall(px, pz, dt); else player.speed *= Math.exp(-0.7 * dt);
        rideWalls();
      } else if (pc) { // squeeze past parked cars; one standing across your way is a wall (it used to hold you there at full speed)
        const dx = player.pos.x - pc.x, dz = player.pos.z - pc.z, across = -dx * pc.uz + dz * pc.ux, sd = across >= 0 ? 1 : -1, push = (carBox2(pc).hw + 0.03 + ride.radius * 0.5 - Math.abs(across)) * sd, px = -pc.uz * push, pz = pc.ux * push;
        player.pos.x += px; player.pos.z += pz; player.speed *= Math.exp(-0.7 * dt);
        if (px * player.vel.x + pz * player.vel.z < -0.6 * Math.abs(push) * Math.abs(player.speed)) carWall(px, pz, dt);
      }
      let tc = !air && !player.loop && !mine ? W.trafficAt(player.pos.x, player.pos.z, ride.radius * 0.7, player.pos.y) : null, th = null;
      if (mine) { const me = rideBox(); for (const c of life.cars) { if (Math.abs(c.obj.position.y - player.pos.y) > 1.5) continue; const b = trafficBoxOf(c), h = carHit(me, b); if (h && (!th || h.d > th.d)) { th = h; const dx = me.x - b.x, dz = me.z - b.z; tc = { c, along: dx * b.ux + dz * b.uz, across: -dx * b.uz + dz * b.ux, hl: b.hl, hw: b.hw, ux: b.ux, uz: b.uz, top: c.obj.position.y + c.box.h }; } } }
      if (tc && player.pos.y < tc.top - 0.2) { // bumper cars: it gets shoved and twisted, you lose speed, both drive on
        const v = player.speed, vx = player.vel.x - tc.ux * tc.c.speed, vz = player.vel.z - tc.uz * tc.c.speed, hit = Math.hypot(vx, vz);
        const side = !th ? outOfTraffic(tc, player.pos, ride.radius * 0.7) : Math.abs(th.nx * tc.ux + th.nz * tc.uz) > 0.7 ? 'front' : 'side', now = performance.now();
        if (th) { player.pos.x += th.nx * th.d; player.pos.z += th.nz * th.d; rideWalls(); if (th.nx * player.vel.x + th.nz * player.vel.z < -0.7 * Math.abs(v)) player.speed *= Math.exp(-5 * dt); }   // pushing against it slows you
        if (hit > 3 && now - (tc.c.bumpT || 0) > 500) {
          tc.c.bumpT = now; player.speed = v * 0.75;
          W.rockTraffic(tc.c, { down: 0.8, vx: vx * 0.45, vz: vz * 0.45, spin: (side === 'side' ? tc.along / tc.hl * Math.sign(tc.across || 1) : tc.across / tc.hw) * Math.min(3, hit * 0.2), roll: Math.sign(tc.across || 1) * Math.min(1.6, hit * 0.12) });
          cam.shake = Math.max(cam.shake, Math.min(0.45, hit * 0.025));
          W.burst((player.pos.x + tc.c.obj.position.x) / 2, player.pos.y + 0.7, (player.pos.z + tc.c.obj.position.z) / 2, '⭐', 5, { spread: 2.5, size: 0.5, life: 0.5 });
          if (W.onTraffic) W.onTraffic(tc.c, 'crash', hit);
        }
      }
      if (dt > 0) player.went = Math.hypot(player.pos.x - fx0, player.pos.z - fz0) / dt;   // what it really covered, whatever the speed says
      player.face = player.heading;
      if (rideMesh && dt > 0) {
        const c = player.crash, p = c ? 1 - c.t / DRIVE.crashSecs : 1; rideMesh.scale.z = rideMesh.scale.x * (c && !STILL ? 1 - 0.26 * Math.exp(-5 * p) * Math.cos(13 * p) : 1);   // squashed like a tin, and back
        const acc = (player.speed - (player.lastSpeed || 0)) / dt; player.lastSpeed = player.speed;
        W.rollCar(rideMesh, dt, player.speed, -(player.steer || 0) * 0.5, -(player.yawRate || 0) * player.speed, player.carAir ? 0 : acc);
        if (!player.carAir) { player.rx0 = player.pos.x; player.rz0 = player.pos.z; player.ry0 = player.heading; wheelRings(player, Math.abs(player.speed), dt, 0.7); }
        if (AIR && !player.carAir) wheelDust(player.pos.x, player.pos.y, player.pos.z, player.heading, player.speed, dt, rideMesh.userData.car, player.drifting ? 4 : 1);
      }
      if (performance.now() - cam.lookT > 700) {
        const way = player.drift && player.moveYaw != null ? player.moveYaw + angDiff(player.heading, player.moveYaw) * 0.4 : player.heading;   // in a drift it watches the corner, not the nose
        cam.yaw += angDiff(way + (player.yawRate || 0) * DRIVE.lookIn - (player.loop ? 0.7 : 0), cam.yaw) * (1 - Math.exp(-DRIVE.camFollow * dt));
        if (performance.now() - cam.lookT > 2500 && player.speed > 8) cam.pitch += (DRIVE.camPitch - cam.pitch) * (1 - Math.exp(-0.9 * dt));
      }   // the view leans into the turn; round a loop it swings to the left, where the car isn't hidden behind the ribbon
      if (!player.loop) carVertical(dt, ctl);
      if (!player.carAir) player.pitch += (Math.atan(slopeAlong(hx, hz)) - player.pitch) * Math.min(1, dt * 8);
    } else if (vaultTick(dt, ctl, fwdIn)) { /* pulling yourself over an edge: it owns you for a moment */
    } else {
      const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
      let fwd = fwdIn, side = sideIn;
      const len = Math.hypot(fwd, side);
      if (len > 1) { fwd /= len; side /= len; }
      const running = ctl && !W.noRun && (input.sprint || Math.hypot(input.jx, input.jy) > 0.92);
      const dirX = -sy * fwd + cy * side, dirZ = -cy * fwd - sy * side;
      player.slope = slopeAlong(dirX, dirZ);
      const speed = (running && (!W.aiming || W.aimSoft) ? ride.run : ride.walk) * (W.speedMul || 1) * slopeMul(player.slope) * (W.aiming && !W.aimSoft ? 0.75 : 1);
      const tx = dirX * speed, tz = dirZ * speed;
      const k = W.tether && W.tether.swing ? 0 : 1 - Math.exp(-(player.grounded ? (ride.mode === 'ride' ? 5.5 : 15) : player.webAir > 0 ? 0.35 : player.noGrab > 0 ? 0.6 : 3.5) * dt);   // just jumped off a wall, or let go of the web: momentum first
      if (player.webAir > 0) player.webAir = player.grounded || W.tether ? 0 : player.webAir - dt;
      player.vel.x += (tx - player.vel.x) * k; player.vel.z += (tz - player.vel.z) * k;
      // climbing (2026-11-18, Breath of the Wild-style): hold forward against a building and you go up it, paying stamina
      // (W.stam, set by cft-wild.js). The wall normal comes from collide's push-back each frame.
      const cl = player.climb, TC = CLIMB;
      if (player.noClimb > 0) player.noClimb -= dt;   // in a fight you bump into walls, you don't climb them (cft-fun F.hurt sets it too)
      if (player.dodge || W.aiming || (W.swinging && W.swinging())) { player.noClimb = Math.max(player.noClimb || 0, TC.fightWait); player.climbPush = 0; }
      if (cl) { const tgx = -cl.nz, tgz = cl.nx, sd = ctl ? sideIn : 0; player.vel.x = -cl.nx * 2.5 + tgx * sd * 1.5; player.vel.z = -cl.nz * 2.5 + tgz * sd * 1.5; }
      // the web (2026-11-19, cft-aim.js sets W.tether = {x, y, z, v0, acc, max, life}): it reels you in toward where it stuck.
      // Jump lets go with a hop; reaching the wall = grab it (climb) or pull up onto the roof.
      const teth = !cl && ride.mode === 'foot' ? W.tether : null;
      let tethD = Infinity;
      if (teth && teth.swing) { if (swingTick(teth, dt, ctl, fwdIn, sideIn)) tethD = 0; }   // 0 = you swung into a wall: hold on to it (below)
      else if (teth) {
        teth.t = (teth.t || 0) + dt;
        const dx = teth.x - player.pos.x, dy = teth.y - (player.pos.y + 1.1 * CHAR_K), dz = teth.z - player.pos.z;
        tethD = Math.hypot(dx, dy, dz) || 1e-6;
        const sp = Math.min(teth.max || 30, (teth.v0 || 8) + (teth.acc || 60) * teth.t), sd = ctl ? sideIn * 4 : 0, fw = ctl && tethD > 6 ? Math.max(0, fwdIn) * 8 : 0;   // you steer the pull: forward along the street, or to the side
        if (ctl && input.jump) { // let go: keep the speed, add a hop (web-swing style)
          W.tether = null; player.vy = Math.max(player.vy, 9.5); player.jumps = 1; input.jump = false; player.grounded = false;
          if (W.onTetherEnd) W.onTetherEnd('jump');
        } else if (tethD > 1.5) {
          player.vel.x = dx / tethD * sp + cy * sd - sy * fw; player.vel.z = dz / tethD * sp - sy * sd - cy * fw;
          player.vy = dy / tethD * sp + (dy < 4 && tethD > 8 ? 3.4 : 1.2); player.grounded = false;   // a level pull still lifts you off the road
        }
      }
      if (player.dodge) { // the dodge owns your speed until it ends (or a wall, the web or a climb takes over)
        const g = player.dodge; g.t += dt;
        if (cl || teth || !ctl || g.t >= g.T || (!g.roll && player.grounded && g.t > 0.12)) { player.dodge = null; player.dodgeCd = 0.1; }
        else { const v = (g.roll ? 16 - 9 * (g.t / g.T) : 11.5) * (g.far || 1); player.vel.x = g.x * v; player.vel.z = g.z * v; }
      }
      player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt;
      const preX = player.pos.x, preZ = player.pos.z;
      const wallHit = W.ghost ? false : collide(player.pos, ride.radius, player.pos.y);   // W.ghost: straight through (cft-super.js)
      // everything is jumpable (campaign update): a wall you run into in the air can be kicked off (wall jump), and a roof
      // edge within reach pulls you up (mantle). Roofs are walkable (roofAt below).
      let wnx = player.pos.x - preX, wnz = player.pos.z - preZ;
      const wnl = Math.hypot(wnx, wnz);
      if (wnl > 1e-4) { wnx /= wnl; wnz /= wnl; }
      const into = wnl > 1e-4 ? -(dirX * wnx + dirZ * wnz) : 0;   // how hard you push into the wall (1 = straight at it)
      if (teth && teth.swing && W.tether === teth) { if (wallHit && wnl > 1e-4) { const n = player.vel.x * wnx + player.vel.z * wnz; if (n < 0) { player.vel.x -= wnx * n; player.vel.z -= wnz * n; } teth.hit = into > 0.55 || Math.hypot(player.vel.x, player.vel.z) < 3 ? (teth.hit || 0) + dt : 0; } else teth.hit = 0; }   // along a wall you slide; straight into it you grab it
      if (player.noGrab > 0) player.noGrab -= dt;   // just jumped off a wall: don't stick straight back onto it
      const stam = W.stam;
      if (teth && W.tether === teth && (tethD < 1.6 || (wallHit && wnl > 1e-4 && tethD < 5.5) || (!teth.swing && teth.t > (teth.life || 3.2)))) {
        W.tether = null;
        let nx = wallHit && wnl > 1e-4 ? wnx : 0, nz = wallHit && wnl > 1e-4 ? wnz : 0;
        if (!nx && !nz) {   // there a frame before touching it: feel for the wall one step ahead
          const hx = teth.x - player.pos.x, hz = teth.z - player.pos.z, hl = Math.hypot(hx, hz) || 1, q = { x: player.pos.x + hx / hl * 1.2, z: player.pos.z + hz / hl * 1.2 }, qx = q.x, qz = q.z;
          if (collide(q, ride.radius, player.pos.y)) { const ql = Math.hypot(q.x - qx, q.z - qz); if (ql > 1e-4) { nx = (q.x - qx) / ql; nz = (q.z - qz) / ql; player.pos.x = q.x; player.pos.z = q.z; } }
        }
        const rf = nx || nz ? edgeAt(player.pos.x - nx * 0.7, player.pos.z - nz * 0.7) : null;
        let how = 'drop';
        if (rf != null && rf - player.pos.y < 2.4 && rf - player.pos.y > -1) { // the web stuck near the top: up and over
          startVault(nx, nz, rf); how = 'roof';
        } else if ((nx || nz) && (!stam || stam.can('climb'))) { // stick to the wall, ready to climb
          player.climb = { nx, nz, t: 0, lost: 0, idle: -TC.webHold }; player.vy = 0; player.vel.set(0, 0, 0); how = 'wall';
        } else { player.vy = Math.max(player.vy * 0.3, 3); player.vel.x *= 0.4; player.vel.z *= 0.4; }
        if (W.onTetherEnd) W.onTetherEnd(how);
      }
      if (cl) {
        cl.t += dt;
        if (wallHit && wnl > 1e-4) { cl.nx = wnx; cl.nz = wnz; cl.lost = 0; } else cl.lost += dt;
        // hands off (toxic round 2, "the walls are made of glue"): every key up for TC.letGo = near the ground you step off,
        // higher up you slide down; any key held (Shift is enough) keeps you on the wall
        const holds = input.f || input.b || input.l || input.r || input.sprint || input.hold || Math.hypot(input.jx, input.jy) > 0.15;
        cl.idle = holds ? 0 : (cl.idle || 0) + dt;
        const slides = cl.idle > TC.letGo, stepOff = slides && player.pos.y - surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6) < TC.dropH;
        const rf = edgeAt(player.pos.x - cl.nx * 0.7, player.pos.z - cl.nz * 0.7);
        const up = ctl ? fwdIn : 0;
        if (up > 0 && !cl.out && upBuckets.size) { // an overhang (a tower's wide crown, a balcony floor): swing out round its lip and climb on
          const x = player.pos.x, z = player.pos.z, y = player.pos.y, c = ceilAt(x, z, y);
          if (c - y < 1.6) for (let d = 0.4; d < 16; d += 0.2) { const qx = x + cl.nx * d, qz = z + cl.nz * d, r = roofAt(qx, qz, y); if (r != null && r > y + 0.3) break;
            if (ceilAt(qx, qz, y) > c + 2) { cl.out = { x, y, z, tx: qx + cl.nx * 0.4, ty: c - 1.1, tz: qz + cl.nz * 0.4, t: 0, T: 0.25 + d * 0.08 }; break; } }
        }
        if (cl.out && ctl) {
          const o = cl.out, k = Math.min(1, (o.t += dt) / o.T), h = Math.min(1, k * 1.4), v = Math.max(0, k * 2 - 1); player.pos.x = o.x + (o.tx - o.x) * h; player.pos.z = o.z + (o.tz - o.z) * h; player.pos.y = o.y + (o.ty - o.y) * v;
          player.vy = 0; player.vel.set(0, 0, 0); cl.lost = 0; if (k >= 1) cl.out = null;
        } else if (rf != null && rf - player.pos.y < 1.1 && rf - player.pos.y > -0.6 && up > 0) { // over the top
          startVault(cl.nx, cl.nz, rf);
          if (W.onMantle) W.onMantle();
        } else if (cl.lost > 0.25 || !ctl || stepOff || (stam && !stam.can('hang'))) { // let go (or too tired to hold on)
          player.climb = null; if (stepOff) player.noClimb = 0.5; if (stam && !stam.can('hang') && W.onTired) W.onTired();
        } else if (input.jump && Math.sin(cam.yaw) * cl.nx + Math.cos(cam.yaw) * cl.nz > TC.look) {
          // Space (2026-12-28, the user: "pressing space should push you off if not looking at it, and push up if you are"): your eyes on
          // the wall = a leap up it. Out of breath: you stay where you are instead of falling off.
          if (!stam || stam.use('climbjump')) { player.vy = 7.6; if (W.onClimbJump) W.onClimbJump(); }
        } else if (input.jump) { // looking away: off the wall, where you look (never back into it), steered by A/D, no re-grabbing for a moment
          const lx = -Math.sin(cam.yaw), lz = -Math.cos(cam.yaw), out = lx * cl.nx + lz * cl.nz, ax = lx - out * cl.nx, az = lz - out * cl.nz, tgx = -cl.nz, tgz = cl.nx, sd = ctl ? sideIn : 0;
          player.climb = null; player.vy = ride.jump * 1.15; player.vel.x = cl.nx * 8.5 + ax * 6 + tgx * sd * 4; player.vel.z = cl.nz * 8.5 + az * 6 + tgz * sd * 4;
          player.jumps = 1; player.noGrab = 0.5; player.face = Math.atan2(-player.vel.x, -player.vel.z); input.jump = false;
          W.burst(player.pos.x, player.pos.y + 0.8, player.pos.z, '💨', 4, { up: 0.5, spread: 1.4, size: 0.5, life: 0.5 });
          if (W.onWallJump) W.onWallJump();
        } else {
          if (player.vy > 1.6 || player.vy < -1.6 || !input.jump) player.vy += ((up > 0.2 ? 1.6 : up < -0.2 ? -2.4 : slides ? -TC.slide : 0) - player.vy) * Math.min(1, dt * 10);
          if (stam && !slides) stam.use(up > 0.2 || Math.abs(sideIn) > 0.2 ? 'climb' : 'hang', dt);
          player.face = Math.atan2(cl.nx, cl.nz);
        }
        input.jump = false;
      } else if (!player.vault && wallHit && wnl > 1e-4 && ctl && into > TC.straight && fwdIn > 0.3 && stam && stam.can('climb') && ride.mode === 'foot' && !(player.noClimb > 0) && !(player.noGrab > 0) && !buried(player.pos.x, player.pos.z, player.pos.y)) {
        // grab the wall: straight away when you jump into it, from the ground only after pushing straight at it for a moment
        // (sliding along it at an angle, or bumping into it in a fight, never sticks)
        player.climbPush = !player.grounded && player.fell > 0.08 ? 9 : (player.climbPush || 0) + dt;
        const rf0 = edgeAt(player.pos.x - wnx * 0.7, player.pos.z - wnz * 0.7);
        if (player.climbPush > TC.push && !(rf0 != null && rf0 - player.pos.y < 1.7 && !player.grounded)) {
          player.climb = { nx: wnx, nz: wnz, t: 0, lost: 0 }; player.vy = 0; player.grounded = false; player.pos.y += 0.05; player.climbPush = 0;
          if (W.onClimb) W.onClimb();
        }
      } else player.climbPush = 0;
      if (!player.climb && !player.vault && wallHit && wnl > 1e-4 && !player.grounded) {
        const rf = edgeAt(player.pos.x - wnx * 0.7, player.pos.z - wnz * 0.7);
        if (rf != null && rf - player.pos.y < 1.7 && rf - player.pos.y > -0.5 && player.vy > -6 && ctl && (fwdIn || sideIn)) { // mantle onto the roof
          startVault(wnx, wnz, rf);
          if (W.onMantle) W.onMantle();
        } else if (ctl && input.jump && ride.jump > 0) { // wall jump: up and away from the wall, as often as you like
          player.vy = ride.jump * 1.55; player.vel.x += wnx * 7; player.vel.z += wnz * 7; player.jumps = 1; input.jump = false;
          W.burst(player.pos.x, player.pos.y + 1, player.pos.z, '💨', 4, { up: 0.5, spread: 1.4, size: 0.5, life: 0.5 });
          if (W.onWallJump) W.onWallJump();
        }
      }
      // THE DODGE (2026-12-24, the user: "holding right or left and pressing space should provide a dodge animation to the side.
      // If the user is holding shift the roll should be low, if not it should be a side jump where the character balls up"):
      // A or D (or the thumb stick to the side) + Space. Shift = a low roll, else a tucked side jump. Pure S + Space hops
      // backwards when something is about to hit you (W.threat, cft-moves.js). A moment of it can't be hit (W.iframe).
      // A or D already held when you press Space = a forward salto that way; a quick tap with Space = the side jump.
      const sideNow = ctl && Math.abs(sideIn) > 0.45 && fwdIn < 0.4 ? Math.sign(sideIn) : 0;
      player.sideT = sideNow && sideNow === player.sideWas ? (player.sideT || 0) + dt : 0; player.sideWas = sideNow;
      if (player.dodgeCd > 0) player.dodgeCd -= dt;
      if (ctl && input.jump && player.grounded && ride.mode === 'foot' && !player.climb && !W.tether && !player.dodge && !(player.dodgeCd > 0)) {
        const aside = Math.abs(sideIn) > 0.45 && fwdIn < 0.4 && Math.abs(sideIn) > fwdIn, back = !aside && fwdIn < -0.5 && !!(W.threat && W.threat());
        if (aside || back) W.dodge(dirX, dirZ, back ? 0 : Math.sign(sideIn), input.sprint || Math.abs(input.jx) > 0.92, player.sideT > SALTO.hold);   // a thumb pushed all the way = the low roll
      }
      if (ctl && input.jump && ride.jump > 0) {
        if (player.grounded) { player.vy = ride.jump; player.grounded = false; player.jumps = 1; if (W.feet && ride.mode === 'foot') W.feet('jump'); }
        else if ((player.jumps || 0) < 2) { // a second jump in the air
          player.dodge = null;
          player.vy = ride.jump * 0.92; player.jumps = 2; if (W.feet && ride.mode === 'foot') W.feet('jump2');
          W.burst(player.pos.x, player.pos.y + 0.2, player.pos.z, '💨', 4, { up: 0.5, spread: 1.6, size: 0.5, life: 0.5 });
          if (W.onJump2) W.onJump2();
        }
      }
      // gravity: W.gravMul (a low-gravity street event), W.flyHook (cft-chaos.js: jetpack thrust, gliding) may change it
      let grav = player.climb || (W.tether && ride.mode === 'foot') ? 0 : GRAV * (W.gravMul || 1);
      if (W.flyHook && !player.climb) grav = W.flyHook(dt, player, input, grav, ctl);
      player.vy -= grav * dt;
      player.pos.y += player.vy * dt;
      if (player.vy > 0 && LV && LV.any()) { const c = LV.ceil(player.pos.x, player.pos.z, player.pos.y, groundAt(player.pos.x, player.pos.z)) - 1.4 * (W.bigK || 1); if (player.pos.y > c) { player.pos.y = c; player.vy = 0; } }   // your head under a bridge or a tunnel's roof
      if (player.vy > 0 && upBuckets.size) { const c = ceilAt(player.pos.x, player.pos.z, player.pos.y) - 1.4 * (W.bigK || 1); if (player.pos.y > c) { player.pos.y = c; player.vy = 0; } }   // or under a part of a building with air below it
      // stay on the ground going downhill (instead of hopping), land when falling onto it
      let gy = surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6);
      const hs0 = Math.hypot(player.vel.x, player.vel.z);
      const roofY = roofAt(player.pos.x, player.pos.z, player.pos.y), onRoof = roofY != null && player.pos.y > roofY - 0.6;
      if (onRoof) gy = Math.max(gy, roofY);
      const plt = W.plats.length ? platFloor(player.pos.x, player.pos.z, player.pos.y) : null;
      if (plt && plt.y > gy) {   // a built piece or a chunk under your feet: it carries you, or throws you up
        gy = plt.y; player.pos.x += (plt.vx || 0) * dt; player.pos.z += (plt.vz || 0) * dt;
        if (plt.land && player.vy < -1 && player.pos.y <= gy) { const up = plt.land(-player.vy); if (up > 0) { player.vy = up; player.pos.y = gy + 0.06; player.grounded = false; player.jumps = 1; player.chain = (player.chain || 0) + 1; player.fell = 0; } }
      }
      const plat = W.standOn ? W.standOn(player.pos.x, player.pos.z, player.pos.y) : null, onPlat = plat != null && player.pos.y > plat - 0.6;   // something of cft-wacky.js to stand on (its top, world y)
      if (onPlat) gy = Math.max(gy, plat);
      // nobody bounces for ever (2026-12-25): a fourth in a row with your hands off the keys and you hop off to the side
      const hopOff = (x, z) => {
        const i = input; if (i.f || i.b || i.l || i.r || i.jx || i.jy || i.jump || i.hold) { player.idleB = 0; return; }
        if ((player.idleB = (player.idleB || 0) + 1) < 4) return;
        const dx = player.pos.x - x, dz = player.pos.z - z, d = Math.hypot(dx, dz) || 1; player.vy = 7; player.vel.x = (dx / d || 1) * 6; player.vel.z = dz / d * 6; player.idleB = 0;
      };
      // bouncy (campaign update): falling onto a figment's head stomps it, onto a bench / bin / hydrant / gnome... bounces you
      // higher with every bounce in a row; a hard landing on a roof bounces too. The ground stays solid.
      if (player.vy < -2 && !player.grounded) {
        const st = W.stompHook && W.stompHook(player.pos.x, player.pos.y, player.pos.z);
        if (st) { player.chain = (player.chain || 0) + 1; player.vy = st * Math.min(1.5, 1 + 0.1 * player.chain); player.jumps = 1; }
        else if (player.pos.y - gy < 1.5 && player.pos.y - gy > 0.25) {
          const e = W.propNear(player.pos.x, player.pos.z, 0.75);
          if (e && e.k !== 'tree' && e.k !== 'lamp') {
            player.chain = (player.chain || 0) + 1;
            player.vy = Math.min(26, Math.max(11.5, -player.vy * 0.8) * Math.min(1.6, 1 + 0.12 * player.chain)); player.jumps = 1; hopOff(e.x, e.z);
            W.burst(player.pos.x, player.pos.y, player.pos.z, '⭐', 4, { spread: 2, size: 0.4 });
            if (W.onPropBounce) W.onPropBounce(e, player.chain);
          }
        }
      }
      if (onRoof && player.vy < -11 && player.pos.y <= gy) { // a hard landing on a roof: BOING
        player.chain = (player.chain || 0) + 1; player.vy = -player.vy * 0.55; player.pos.y = gy + 0.05; player.jumps = 1;
        if (W.onPropBounce) W.onPropBounce({ k: 'roof', x: player.pos.x, z: player.pos.z }, player.chain);
      }
      // parked cars: walk around them, or land on the roof and bounce
      const giant = W.bigK > 2 || onPlat;   // house-sized, or riding on top of something: cars don't push you about
      const pc = giant ? null : carAt(player.pos.x, player.pos.z, 0.3, player.pos.y);
      if (pc) {
        if (player.vy < -1 && player.pos.y - gy < 1.7 && player.pos.y - gy > 0.8) {
          player.vy = 12.5; player.jumps = 1; player.grounded = false; hopOff(pc.x, pc.z);
          W.burst(player.pos.x, gy + 1.5, player.pos.z, '⭐', 5, { spread: 2.5, size: 0.45 });
          if (W.onBounce) W.onBounce(pc);
        } else if (player.pos.y - gy < 0.8) {
          const dx = player.pos.x - pc.x, dz = player.pos.z - pc.z, across = -dx * pc.uz + dz * pc.ux, b = carBox2(pc);
          outOfTraffic({ hl: b.hl, hw: b.hw, along: dx * pc.ux + dz * pc.uz, across, ux: pc.ux, uz: pc.uz }, player.pos, 0.3);   // out by the nearest side: a bumper stops you, it doesn't throw you round the car
        }
      }
      // cars in traffic: BOING off the roof (higher with every bounce in a row, and the car's own speed carries you along),
      // solid from the side, and one that drives into you bonks you up and away (no damage)
      const tc = giant ? null : W.trafficAt(player.pos.x, player.pos.z, 0.3, player.pos.y);
      if (tc) {
        const up = player.pos.y - tc.top, c = tc.c;
        if (player.vy < -1 && up < 0.12 && up > player.vy * dt - 0.5) {
          const fall = -player.vy;
          player.chain = (player.chain || 0) + 1; player.pos.y = tc.top + 0.02;
          player.vy = Math.min(26, Math.max(12.5, fall * 0.75) * Math.min(1.5, 1 + 0.1 * (player.chain - 1))); player.jumps = 1; player.grounded = false; player.fell = 0;
          player.vel.x += tc.ux * c.speed * 0.6; player.vel.z += tc.uz * c.speed * 0.6; hopOff(player.pos.x + tc.uz * tc.across, player.pos.z - tc.ux * tc.across);
          W.rockTraffic(c, { down: 1.4 + fall * 0.08, pitch: -tc.along / tc.hl * 1.5, roll: -tc.across / tc.hw * 1.8 });
          W.burst(player.pos.x, tc.top + 0.1, player.pos.z, '⭐', 5, { spread: 2.5, size: 0.45 });
          if (W.onTraffic) W.onTraffic(c, 'bounce', player.chain);
        } else if (up < -0.2) {
          const run = Math.hypot(player.vel.x, player.vel.z), side = outOfTraffic(tc, player.pos, 0.3), now = performance.now();
          if (side === 'front' && c.speed > 2.5) {
            player.vel.x = tc.ux * (c.speed * 1.1 + 3); player.vel.z = tc.uz * (c.speed * 1.1 + 3); player.vy = 7.5; player.pos.y = Math.max(player.pos.y, gy + 0.06); player.jumps = 1; player.grounded = false;
            c.speed *= 0.4; W.rockTraffic(c, { down: 0.8, pitch: -1.2 });
            if (W.onTraffic) W.onTraffic(c, 'bonk', 1);
          } else if (run > 6 && now - (c.bumpT || 0) > 600) { c.bumpT = now; W.rockTraffic(c, { roll: -Math.sign(tc.across || 1) * 1.1, down: 0.3 }); }
        }
      }
      const wasAir = !player.grounded;
      if (player.pos.y <= gy || (player.grounded && player.vy <= 0 && player.pos.y - gy < 0.35 + hs0 * dt * 2)) { player.pos.y = gy; player.vy = 0; player.grounded = true; }
      else player.grounded = false;
      if (player.climb && player.grounded && player.vy <= 0) player.climb = null;
      if (wasAir && player.grounded && W.feet && ride.mode === 'foot' && (player.fell || 0) > 0.18) { W.feet('land', Math.min(1, (player.fell || 0) / 1.2)); ripple(player.pos.x, player.pos.z, 1.2); }
      if (wasAir && player.grounded && MOTION && body && ride.mode === 'foot' && (player.fell || 0) > 0.12) MOTION.land(body.userData, Math.min(16, player.fell * 14));
      if (wasAir && player.grounded) { player.jumps = 0; player.chain = 0; if (player.fell > 0.45) W.burst(player.pos.x, gy + 0.1, player.pos.z, '💨', 3, { up: 0.3, spread: 2, size: 0.45, life: 0.45 }); player.fell = 0; }
      if (!player.grounded) player.fell = (player.fell || 0) + dt;
      const tilt = ride.mode === 'ride' && player.grounded ? Math.atan(slopeAlong(-Math.sin(player.face), -Math.cos(player.face))) : 0;
      player.pitch += (tilt - player.pitch) * Math.min(1, dt * 8);
      const hs = Math.hypot(player.vel.x, player.vel.z);
      player.speed = hs;
      if (W.aiming && ride.mode === 'foot' && !player.climb) player.face += angDiff(cam.yaw, player.face) * Math.min(1, dt * 22);   // aiming: you face the sight
      else if (player.holdT > 0 && ride.mode === 'foot') { player.holdT -= dt; player.face += angDiff(player.holdYaw, player.face) * Math.min(1, dt * 30); }   // a left-click bonk keeps you facing it through the swing (W.faceFor)
      else if (hs > 0.3) { const da = angDiff(Math.atan2(-player.vel.x, -player.vel.z), player.face); player.face += da * Math.min(1, dt * (ride.mode === 'ride' ? 6 : 14)); }
      player.running = running && hs > 1;
    }
    input.jump = false;
    const moved = Math.hypot(player.pos.x - sx, player.pos.z - sz);
    if (moved < 5) { player.moved += moved; if (!ride.kind) player.footMoved += moved; }
    // footsteps (2026-12-18): one soft tap per stride on foot, on the ground (the sound itself: cft-game W.feet)
    if (moved < 5 && !ride.kind && player.grounded && !player.climb && W.feet) {
      player.stepAcc = (player.stepAcc || 0) + moved;
      const stride = Math.max(1.1, Math.min(4, player.speed * 0.27));
      if (player.stepAcc > stride) { player.stepAcc = 0; W.feet(player.running ? 'run' : 'step'); player.stepSide = -(player.stepSide || 1); const e = 0.11 * player.stepSide; ripple(player.pos.x + Math.cos(player.face) * e, player.pos.z - Math.sin(player.face) * e, player.running ? 0.6 : 0.38); }
    } else if (!player.grounded) player.stepAcc = 0.6;
    flyTick(dt);
    // pose
    if (body) {
      const k = ride.kind;
      { const u = body.userData; if (MOTION && !player.grounded && !player.climb && !player.vault && !player.dodge && !k) { u.air = u.air || { vy: 0, t: 0 }; u.air.vy = player.vy; u.air.t = player.fell || 0; } else u.air = null; }
      if (player.climb) { // hand over hand up the wall
        W.animate(body, 0, dt, 'air');
        const u = body.userData, ph = player.climb.t * (Math.abs(player.vy) > 0.3 || Math.abs(sideIn) > 0.2 ? 9 : 0);
        u.armL.rotation.x = 2.7 + Math.sin(ph) * 0.35; u.armR.rotation.x = 2.7 - Math.sin(ph) * 0.35; u.elbowL.rotation.x = 0.5; u.elbowR.rotation.x = 0.5;
        u.legL.rotation.x = 0.5 + Math.sin(ph + 1.6) * 0.35; u.legR.rotation.x = 0.5 - Math.sin(ph + 1.6) * 0.35; u.kneeL.rotation.x = -0.9; u.kneeR.rotation.x = -0.9;
      } else if (player.vault && !k) { W.animate(body, 0, dt, 'air'); vaultPose(body.userData); }
      else if (fly.k > 0.25 && !player.grounded && !player.dodge) W.animate(body, 0, dt, 'glide');
      else if (!player.grounded || player.dodge) W.animate(body, 0, dt, 'air');
      else if (k === 'bike') W.animate(body, Math.abs(player.speed), dt, 'pedal');
      else if (k === 'moped') W.animate(body, 0, dt, 'moped');
      else if (k === 'skateboard' || k === 'kickscooter') { W.animate(body, 0, dt, k === 'skateboard' ? 'ride' : 'scoot'); body.rotation.y = k === 'skateboard' ? Math.PI / 2 * 0.9 : 0; }
      else { // lean into the bend: how fast you turn x how fast you go
        const u = body.userData, turn = dt > 0 ? angDiff(player.face, u.face0 == null ? player.face : u.face0) / dt : 0;
        u.bank = (u.bank || 0) + (Math.max(-0.26, Math.min(0.26, turn * player.speed * 0.008)) - (u.bank || 0)) * Math.min(1, dt * 7);
        body.rotation.y = 0; W.animate(body, Math.abs(player.speed) / (W.bigK > 1 ? 1 + (W.bigK - 1) * 0.45 : 1), dt, W.pose || (MOTION && MOTION.idle(u, dt, player.speed < 0.1 && !W.aiming && !W.blocking && !W.cine && STRIKE.weight() < 0.05 && !foeNear(24))));
        if (MOTION && !W.aiming && !W.tether && !MOTION.idling()) MOTION.gaze(u, dt, player.pos, gazeAt(dt), player.face);
        if (u.brk > 0.5 && !u.puff) { u.puff = true; W.burst(player.pos.x, player.pos.y + 0.08, player.pos.z, '💨', 3, { up: 0.3, spread: 2.2, size: 0.4, life: 0.45 }); } else if (!(u.brk > 0.15)) u.puff = false;   // wheels sideways: a little dust
      }
      if (SMALL_RIDE[k]) W.rollRide(rideMesh, dt, player.speed, body.userData.phase);
      body.userData.face0 = player.face;
      if (fly.k > 0.02 && fly.k <= 1.5) body.userData.head.rotation.x += Math.max(0, -fly.pitch) * 0.62 * Math.min(1, fly.k);   // eyes on where you are going
      if (k !== 'skateboard') body.rotation.y = 0;
      const stride = body.userData.poseKey === 'move' && !body.userData.blendFrom && !ride.kind;
      let posed = false;   // something below moved the trunk: put the skates back on the ground
      if (player.dodgeAgo > 0) player.dodgeAgo -= dt;
      if (player.diveT > 0) { player.diveT -= dt; if (player.diveT <= 0 && !player.grounded && !input.hold && !W.tether) player.vy = Math.min(player.vy, -15); }
      STRIKE.pose(body.userData, body, dt, { speed: player.speed, stride: body.userData.poseKey === 'move', air: !player.grounded || !!player.dodge, weapon: weaponMesh, dodgeK: player.dodge ? player.dodge.k : 0 });
      { const F = RIDE_FIT[body.userData.poseKey]; if (F && F.grips) body.userData.fist = Math.max(0.95, body.userData.fist); }   // still holding on
      const strikeW = STRIKE.weight();
      if (W.onPose) W.onPose(body.userData, dt, strikeW);   // your arms round what you carry (cft-doing.js)
      // a flinch when something hits you (W.flinch): the body snaps back and settles
      if (body.userData.flinch > 0) {
        const u = body.userData, f = u.flinch; u.flinch = Math.max(0, f - dt * 5);
        const k = Math.sin(f * Math.PI) * f;
        posed = true;
        u.body.rotation.x += 0.22 * k; u.head.rotation.x += 0.18 * k; u.body.rotation.z += 0.06 * k * (u.flinchSide || 1);
        u.armL.rotation.x += 0.35 * k; u.armR.rotation.x += 0.35 * k;
      }
      // aiming (hold the right mouse button, 2026-11-19): the arm points along the sight
      const ak = body.userData.aimK = (body.userData.aimK || 0) + ((W.aiming && !ride.kind && !player.climb ? 1 : 0) - (body.userData.aimK || 0)) * Math.min(1, dt * 16);
      if (!ride.kind && !player.climb && STRIKE.aimPose(body.userData, body, ak, -Math.max(-1.35, Math.min(0.9, cam.pitch - 0.3)), weaponKind, weaponMesh)) posed = true;
      if (sprayPose(dt)) posed = true;
      if (tagPose(dt)) posed = true;
      { // on the web (2026-12-16, the user: "make the legs spread apart to a 90 degree angle with the torso and 120 degrees with
        // each other"): a flying split. Both thighs level (90 degrees to the torso), 60 degrees out to each side, knees
        // straight, toes flicking; the web hand up on the strand, the other flung out, the body swaying under it. It snaps
        // open on a spring (a little past the angle, then settles) and folds away when you let go. The web hand alternates.
        const u = body.userData, on = !!W.tether && !ride.kind && !player.climb;
        if (on && !u.webOn) u.webHand = -(u.webHand || -1);
        u.webOn = on;
        if (on || u.webK > 0.004) {
          u.webV = (u.webV || 0) + (((on ? 1 : 0) - (u.webK || 0)) * (on ? 190 : 260) - (u.webV || 0) * (on ? 20 : 30)) * Math.min(dt, 0.033);
          u.webK = Math.max(0, Math.min(1.08, (u.webK || 0) + u.webV * Math.min(dt, 0.033)));
          u.webT = on ? (u.webT || 0) + dt : 0;
          const k = u.webK, k1 = Math.min(1, k), T = u.webT, to = (r, a, v) => { r[a] += (v - r[a]) * k1; };
          u.legL.rotation.x += (Math.PI / 2 - u.legL.rotation.x) * k; u.legR.rotation.x += (Math.PI / 2 - u.legR.rotation.x) * k;
          u.legL.rotation.z += (-Math.PI / 3 - u.legL.rotation.z) * k; u.legR.rotation.z += (Math.PI / 3 - u.legR.rotation.z) * k;
          const kick = 0.07 + 0.07 * Math.sin(T * 8);
          to(u.kneeL.rotation, 'x', -kick); to(u.kneeR.rotation, 'x', -0.14 + kick);
          const R = u.webHand > 0, up = R ? u.armR : u.armL, ue = R ? u.elbowR : u.elbowL, out = R ? u.armL : u.armR, oe = R ? u.elbowL : u.elbowR, sd = R ? 1 : -1;
          to(up.rotation, 'x', 2.85 + 0.08 * Math.sin(T * 3)); to(up.rotation, 'z', sd * 0.12); to(ue.rotation, 'x', 0.12);
          to(out.rotation, 'x', 0.35 + 0.2 * Math.sin(T * 3.4)); to(out.rotation, 'z', -sd * (1.35 + 0.12 * Math.sin(T * 2.6))); to(oe.rotation, 'x', 0.25);
          to(u.body.rotation, 'x', 0.1 + 0.05 * Math.sin(T * 2.2)); u.body.rotation.z += sd * 0.13 * Math.sin(T * 2.5) * k1; u.body.rotation.y += sd * 0.16 * k1;
          u.head.rotation.x += 0.16 * k1;
        } else if (u.webK) u.webK = u.webV = 0;
      }
      if (posed && stride && !W.tether && strikeW < 0.05) { hipsAt(body.userData); skateLegs(body.userData); }
      if (player.dodge) { const g = player.dodge, q = g.t / g.T; g.k = Math.min(1, q / 0.16) * Math.min(1, (1 - q) / 0.2); tuck(body.userData, Math.max(0, g.k)); }
      const sh = body.userData.shield;
      if (sh) { // carried on the forearm
        sh.position.set(-0.43, 1.02, 0.03);
        sh.rotation.set(0, Math.PI / 2, 0);
        if (sh.userData.umbrella) umbrellaPose(sh, player.dodge ? player.dodge.k : 0);   // the umbrella pops open as you dodge
      }
    }
    avatar.position.copy(player.pos);
    player.rise = MOTION ? MOTION.rise(player, dt, player.grounded && !player.climb && !player.dodge && ride.mode !== 'drive') : 0;   // kerbs and steps glide
    avatar.position.y += player.rise;
    avatar.rotation.y = player.face;
    avatar.rotation.x = player.pitch;
    avatar.rotation.z = 0;
    { // on a swing the whole body hangs from the rope
      const t = W.tether, on = t && t.swing && t.ty > 0, c = Math.cos(player.face), s = Math.sin(player.face), f = on ? -(t.tx * s + t.tz * c) : 0, r = on ? t.tx * c - t.tz * s : 0, q = Math.min(1, dt * 9);
      player.hangX = (player.hangX || 0) + ((on ? -Math.max(-1.1, Math.min(1.1, Math.atan2(f, t.ty))) * 0.8 : 0) - (player.hangX || 0)) * q; player.hangZ = (player.hangZ || 0) + ((on ? -Math.max(-0.7, Math.min(0.7, Math.atan2(r, t.ty))) * 0.8 : 0) - (player.hangZ || 0)) * q;
      if (ride.mode === 'foot' && Math.abs(player.hangX) + Math.abs(player.hangZ) > 0.01) { avatar.rotation.x += player.hangX; avatar.rotation.z += player.hangZ; }
    }
    if (fly.k > 0.01 && ride.mode === 'foot' && !player.dodge && !player.climb) { // gliding: the whole figure leans and banks round its middle
      const c = 1.0 * CHAR_K; avatar.rotation.set(fly.pitch, player.face, fly.roll);
      const v = _sv.set(0, c, 0).applyQuaternion(avatar.quaternion);
      avatar.position.x -= v.x; avatar.position.y += c - v.y; avatar.position.z -= v.z;
    }
    if (player.dodge && ride.mode === 'foot') { // one full turn round the middle of the ball: sideways, backwards, or forwards (the salto)
      const g = player.dodge, q = Math.min(1, g.t / g.T), e = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2, a = e * Math.PI * 2, c = 1.0 * CHAR_K;
      avatar.rotation.set(g.salto ? -a : g.side ? 0 : a, player.face, g.side && !g.salto ? -g.side * a : 0);
      const v = _sv.set(0, c, 0).applyQuaternion(avatar.quaternion);
      avatar.position.x -= v.x; avatar.position.z -= v.z;
      avatar.position.y += c - v.y + (g.roll ? (0.52 - 1.0) * CHAR_K * Math.max(0, g.k) : 0);   // the roll stays close to the ground
    }
    const ca = ride.mode === 'drive' && player.carAir;
    if (ride.mode === 'drive' && player.loop) avatar.rotation.set(player.loop.th, player.face, 0);
    if (ca) { // flips, spins and rolls turn the car around its middle, not its wheels
      avatar.rotation.set(player.pitch + ca.pitch, player.face + ca.spin, ca.roll);
      const c = STUNT.pivot, v = _sv.set(0, c, 0).applyQuaternion(avatar.quaternion);
      avatar.position.x -= v.x; avatar.position.y += c - v.y; avatar.position.z -= v.z;
    }
    if (body) { sprayHold(); tagHold(); }
    if (body && ride.mode === 'foot') STRIKE.trailTick(body.userData, weaponMesh);
  }

  const foeNear = r => { if (W.foes) for (const m of W.foes()) if (!m.dead && Math.hypot(m.x - player.pos.x, m.z - player.pos.z) < r) return true; return false; };
  // who you look at: a figment close by first, then whoever passes within a few metres
  let gazeT = 0, gazeO = null; const gazeP = { x: 0, y: 0, z: 0 };
  function gazeAt(dt) {
    gazeT -= dt;
    if (gazeT <= 0) {
      gazeT = 0.35; let bd = 1; const was = gazeO; gazeO = null;
      const see = (o, x, z, reach, y) => { const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz); if (d < 0.8 || d > reach || Math.abs(angDiff(Math.atan2(-dx, -dz), player.face)) > 1.5) return; const k = d / reach * (o === was ? 0.75 : 1); if (k < bd) { bd = k; gazeO = o; gazeP.y = y; } };
      if (W.foes) for (const m of W.foes()) if (!m.dead) see(m, m.x, m.z, 14, (m.alt || 0) + ((m.obj && m.obj.userData.h) || 1.4) * 0.6 - 1.1);
      if (!gazeO) for (const q of life.peds) see(q.obj, q.obj.position.x, q.obj.position.z, 6, q.type === 'kid' ? -0.4 : 0);
    }
    if (!gazeO) return null;
    const q = gazeO.x != null ? gazeO : gazeO.position; gazeP.x = q.x; gazeP.z = q.z; return gazeP;
  }

  // ---------------------------------------------------------------- car stunts (2026-11-19, the user: "add more things for
  // doing car tricks. They appear as you get in the car. Get some air time, have some fun doing flips and jumping through
  // rings of fire"). cft-stunt.js places the ramps (W.ramps) and scores; the physics lives here.
  // ramp: {x, z (where it starts), ux, uz (the way it launches), L, H, w, gS, gE (ground at start / lip), vy (launch speed up), ref (speed it is built for)}
  const STUNT = Object.assign({ regrip: 7, driftMin: 4, airG: 0.6, hop: 7.5, flipRate: 8.4, spinRate: 7.4, rollRate: 10.5, landTol: 1, spinTol: 1, catchT: 0.38, catchTol: 1.9, boostMul: 1.3, pivot: 0.75, assist: 2.2 }, (opts.tune && opts.tune.stunt) || {});
  W.STUNT = STUNT; W.GRAV = GRAV;
  // how a car answers the keys (2026-12-16): steerIn / steerOut = full locks per second turning in / letting go, steerSlow =
  // the speed (m/s) that halves them; turnK x the car's own `turn` (D.VEHICLES) = radians per second at low speed, halved at
  // `fade` m/s; settle = how quickly the turn follows the wheel; brake / brakeV = a held turn slows the car by that share, not below brakeV; drift = extra turn with the handbrake
  const DRIVE = Object.assign({ steerIn: 6.5, steerOut: 9, steerSlow: 80, turnK: 1.0, fade: 26, fadePow: 1.6, settle: 14, brake: 0.28, brakeV: 9, camFollow: 5, lookIn: 0.2, camPitch: 0.24, assist: 2, magnet: 3.5, airSteer: 0.45, driftFrom: 7, driftTurn: 1.05, driftSteer: 0.75, slip: 0.42, slipSteer: 0.18, tiers: [0.8, 1.7, 2.8], nitroMul: 1.2, nitroUse: 0.34, nitroFill: 0.06, loopV: 24, mouseFree: 45 }, (opts.tune && opts.tune.drive) || {});
  W.DRIVE = DRIVE;
  W.ramps = []; W.loops = []; W.stuntLanes = [];   // stuntLanes: {x, z, ux, uz, len, off} run-ups the assist lines you up with
  const _sv = new THREE.Vector3();
  const TAU = Math.PI * 2;
  const wrapPi = a => a - TAU * Math.round(a / TAU);
  // The ramp surface under (x, z): {y, r, a (metres up the ramp)} or null. A ramp only carries you if you came on at the
  // bottom (from behind or the side you drive through it: cartoon physics, no invisible walls).
  function rampAt(x, z, y) {
    let best = null;
    for (const r of W.ramps) {
      if (r.k != null && r.k < 0.999) continue;   // still popping in / out
      const dx = x - r.x, dz = z - r.z, a = dx * r.ux + dz * r.uz;
      if (a < 0 || a > r.L) continue;
      const c = -dx * r.uz + dz * r.ux;
      if (Math.abs(c) > r.w / 2) continue;
      const sy = r.gS + (r.gE - r.gS) * a / r.L + r.H * a / r.L;
      if (player.onRamp !== r && a > r.L * 0.4 && !(y != null && y >= sy - 0.3)) continue;
      if (!best || sy > best.y) best = { y: sy, r, a };
    }
    return best;
  }
  W.rampAt = rampAt;
  // Up you go: vy (m/s), why ('ramp' | 'hop' | 'drop'), ramp
  function carLaunch(vy, why, r) {
    player.carAir = { t: 0, vy0: vy, why, ramp: r || null, pitch: 0, spin: 0, roll: 0, pv: 0, sv: 0, rv: 0, rollTo: 0, maxH: 0, x0: player.pos.x, z0: player.pos.z, flipsSeen: 0, spinsSeen: 0, rollsSeen: 0, crash: false, bounces: 0,
      heldF: Math.sign(input.f - input.b + input.jy), heldS: Math.sign(input.r - input.l + input.jx) };   // the gas still down from the road is not a flip: let go and press again
    player.vy = vy; player.grounded = false; player.onRamp = null;
    if (W.onCarAir) W.onCarAir(player.carAir);
  }
  W.carLaunch = carLaunch;
  function carAirTick(a, dt, ctl, fwdIn, sideIn) {
    a.t += dt;
    if (a.crash) { a.pitch += a.pv * dt; a.spin += a.sv * dt; a.roll += a.rv * dt; player.speed *= Math.exp(-1.2 * dt); return; }
    if (a.heldF && (Math.abs(fwdIn) < 0.3 || Math.sign(fwdIn) !== a.heldF)) a.heldF = 0;
    if (a.heldS && (Math.abs(sideIn) < 0.3 || Math.sign(sideIn) !== a.heldS)) a.heldS = 0;
    let fi = ctl && !a.heldF ? Math.max(-1, Math.min(1, fwdIn)) : 0, si = ctl && !a.heldS ? Math.max(-1, Math.min(1, sideIn)) : 0;
    // about to land: the car finds its wheels if it is anywhere near them (upside down is still a wipeout)
    const low = player.vy < 0 && player.pos.y - surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6) < -player.vy * STUNT.catchT;
    if (low) {
      const k = 1 - Math.exp(-11 * dt), ep = wrapPi(a.pitch), es = a.spin - Math.PI * Math.round(a.spin / Math.PI);
      if (Math.abs(ep) < STUNT.catchTol) { a.pitch -= ep * k; a.pv *= 1 - k; fi = 0; }
      a.spin -= es * k; a.sv *= 1 - k; si = 0;
    }
    a.pv += (-fi * STUNT.flipRate - a.pv) * Math.min(1, dt * 7);   // W = nose down (front flip), S = back flip
    a.sv += (-si * STUNT.spinRate - a.sv) * Math.min(1, dt * 7);   // A / D = spin
    a.pitch += a.pv * dt; a.spin += a.sv * dt;
    if (!fi) a.pitch += (TAU * Math.round(a.pitch / TAU) - a.pitch) * Math.min(1, dt * STUNT.assist);   // let go and the nose levels out
    if (!si) a.spin += (Math.PI * Math.round(a.spin / Math.PI) - a.spin) * Math.min(1, dt * STUNT.assist);
    if (ctl && input.jump) { a.rollTo += TAU * (si > 0.2 ? -1 : 1); input.jump = false; }   // Space = a barrel roll (queue several)
    const rd = a.rollTo - a.roll;
    a.roll += Math.sign(rd) * Math.min(Math.abs(rd), STUNT.rollRate * dt);
    // the moment a trick completes, the game shouts it (W.onCarTrick)
    const fl = Math.floor((Math.abs(a.pitch) + 0.6) / TAU), sp = Math.floor((Math.abs(a.spin) + 0.5) / Math.PI), rl = Math.floor((Math.abs(a.roll) + 0.4) / TAU);
    if (W.onCarTrick) {
      if (fl > a.flipsSeen) W.onCarTrick(a.pitch < 0 ? 'front' : 'back', fl, a);
      if (sp > a.spinsSeen) W.onCarTrick('spin', sp, a);
      if (rl > a.rollsSeen) W.onCarTrick('roll', rl, a);
    }
    a.flipsSeen = fl; a.spinsSeen = sp; a.rollsSeen = rl;
  }
  // The car's height: on the road, up a ramp, off its lip, through the air, onto a roof, and the landing.
  function carVertical(dt, ctl) {
    const x = player.pos.x, z = player.pos.z;
    let gy = surfaceAt(x, z, player.pos.y + 0.6);
    const rf = roofAt(x, z, player.pos.y);
    if (rf != null && player.pos.y > rf - 0.6) gy = Math.max(gy, rf);   // a car on a roof (landed there)
    const rp = W.ramps.length ? rampAt(x, z, player.pos.y) : null;
    if (rp && rp.y > gy) gy = rp.y;
    const plt = !rp && W.plats.length ? platFloor(x, z, player.pos.y) : null;
    if (plt && plt.y > gy) gy = plt.y;
    let a = player.carAir;
    if (!a) {
      const was = player.onRamp, along = was ? player.vel.x * was.ux + player.vel.z * was.uz : 0;
      if (was && (!rp || rp.r !== was) && along > 5 && was.lastA > was.L * 0.7) { // off the lip!
        const k = Math.max(0.4, Math.min(1.15, along / (was.ref || 25)));
        player.pos.y = was.gE + was.H;
        const axis = Math.atan2(-was.ux, -was.uz), clean = along > (was.ref || 25) * 0.62 && Math.abs(angDiff(axis, player.moveYaw == null ? player.heading : player.moveYaw)) < 0.35;
        if (clean && was.ref) player.speed = was.ref;   // straight off the lip: exactly the jump the rings were hung for
        carLaunch(was.vy * (clean ? 1 : k), 'ramp', was);
        if (clean) player.carAir.guide = { x: was.x, z: was.z, ux: was.ux, uz: was.uz, yaw: axis };
        if (was.twist) player.carAir.rollTo = TAU * was.twist;   // the corkscrew ramp
      } else if (ctl && input.jump && input.sprint && Math.abs(input.r - input.l + input.jx) < 0.3 && Math.abs(player.speed) > 2) { // Shift + Space: a little hop
        carLaunch(STUNT.hop, 'hop'); input.jump = false;
      } else if (player.pos.y > gy + 0.9) carLaunch(0, 'drop');   // off a roof or a bridge
      else { player.pos.y = gy; player.grounded = true; player.onRamp = rp ? rp.r : null; if (rp) rp.r.lastA = rp.a; }
      if (!player.carAir) input.jump = false;   // Space on the road is the handbrake: the tap doesn't queue a barrel roll for later
      return;
    }
    player.vy -= GRAV * (W.gravMul || 1) * STUNT.airG * dt;
    player.pos.y += player.vy * dt;
    a.maxH = Math.max(a.maxH, player.pos.y - groundAt(x, z));
    const tc = player.vy < -1 && !a.crash ? W.trafficAt(x, z, 0.4, player.pos.y) : null;
    if (tc && player.pos.y < tc.top + 0.12 && player.pos.y > tc.top + player.vy * dt - 0.6) { // a flying car bounces off a roof too
      player.pos.y = tc.top + 0.02; player.vy = 9.5;
      W.rockTraffic(tc.c, { down: 2.6, roll: -tc.across / tc.hw * 1.6 });
      if (W.onTraffic) W.onTraffic(tc.c, 'bounce', 1);
      return;
    }
    if (player.pos.y > gy || player.vy > 0) return;
    // touchdown
    player.pos.y = gy;
    if (a.crash) { // a wipeout: bounce, tumble, settle
      a.bounces++;
      if (a.bounces < 2) { player.vy = 4.5; a.pv *= 0.6; a.rv *= 0.6; a.sv *= 0.6; player.speed *= 0.75; W.burst(x, gy + 0.4, z, '💥', 3, { spread: 2, size: 0.6, life: 0.5 }); return; }
      player.carAir = null; player.grounded = true; player.speed = Math.max(0, player.speed) * 0.5; player.vy = 0; player.pitch = 0;
      player.heading += wrapPi(a.spin); player.face = player.heading;
      if (W.onCarSettle) W.onCarSettle(a);
      return;
    }
    const ep = wrapPi(a.pitch), er = wrapPi(a.roll), hs = Math.round(a.spin / Math.PI), es = a.spin - hs * Math.PI;
    const info = {
      t: a.t, h: a.maxH, why: a.why, ramp: a.ramp, dist: Math.hypot(x - a.x0, z - a.z0),
      flips: Math.round((a.pitch - ep) / TAU), halfSpins: Math.abs(hs), rolls: Math.abs(Math.round((a.roll - er) / TAU)),
      fakie: Math.abs(hs) % 2 === 1, clean: Math.abs(ep) < STUNT.landTol && Math.abs(er) < STUNT.landTol && Math.abs(es) < STUNT.spinTol, x, z, onRoof: rf != null && gy >= rf - 0.01,
    };
    if (info.clean) {
      player.carAir = null; player.grounded = true; player.vy = 0; player.pitch = 0;
      player.heading += es + (info.fakie ? Math.PI : 0); player.face = player.heading;
      if (info.fakie) player.speed = -Math.abs(player.speed) * 0.8;   // landed backwards: roll on in reverse
      if (a.t > 0.6) W.burst(x, gy + 0.1, z, '💨', 5, { up: 0.4, spread: 2.5, size: 0.6, life: 0.5 });
      cam.shake = Math.max(cam.shake, Math.min(0.5, a.maxH * 0.04));
    } else { // roof first: WIPEOUT
      a.crash = true; a.bounces = 0; player.vy = 6; player.speed *= 0.65;
      a.pv = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 5); a.sv = (Math.random() - 0.5) * 8; a.rv = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 5);
      cam.shake = Math.max(cam.shake, 0.7);
      W.burst(x, gy + 0.6, z, '💥', 6, { spread: 3, size: 0.8, life: 0.6 });
    }
    if (W.onCarLand) W.onCarLand(info);
  }
  W.carAir = () => player.carAir || null;
  // For tests and screenshots: a spot inside the nearest park / plaza / ... of these kinds (AREA keys), at least minA m².
  W.findArea = function (kinds, minA) {
    let best = null, bd = Infinity;
    for (const s of allSubs) for (const a of s.areas || []) {
      if (!kinds.includes(a.k) || Math.abs(signedArea(a.p)) < (minA || 300)) continue;
      let x = 0, z = 0; const n = a.p.length / 2;
      for (let i = 0; i < a.p.length; i += 2) { x += a.p[i]; z += a.p[i + 1]; }
      x /= n; z /= n;
      if (!inRings([a.p].concat(a.hs || []), x, z)) continue;
      const d = Math.hypot(x - player.pos.x, z - player.pos.z);
      if (d < bd) { bd = d; best = { x, z, k: a.k }; }
    }
    return best;
  };
  W.teleport = function (x, z, yaw) {
    player.pos.set(x, surfaceAt(x, z), z); player.vel.set(0, 0, 0); player.vy = 0; player.speed = 0; player.grounded = true; player.pitch = 0;
    player.carAir = null; player.onRamp = null; player.boostT = 0; player.loop = null; player.drift = null; player.sliding = false; player.moveYaw = null;
    if (yaw != null) { player.face = player.heading = yaw; cam.yaw = yaw; }
    trail.length = 0;
    for (const f of followers) f.obj.position.set(x + 1, standAt(x + 1, z + 1), z + 1);
    cam.cur = cam.dist; cam.oy = cam.op = cam.wy = cam.wp = cam.vy = cam.vp = 0;
  };

  const aimDirV = new THREE.Vector3(), _see = new THREE.Vector3();
  // Along a ray (the sight): the first building or ground it meets within maxD. {x, y, z, d, kind: 'wall' | 'ground'} or null.
  // Steps 0.5 m, then halves the last step, so the point sits on the wall (good enough for a web to stick to).
  // ---------------------------------------------------------------- knocking buildings down (2026-12-18, the house gun: cft-house.js)
  // A building is part of its block's merged walls + roofs, so knocking one down folds its vertices to one point under the
  // ground (only its slice of the buffer is sent to the GPU again) and putting it back copies them back. While it is down
  // (b.gone) nothing collides with it, roofs and the web ignore it and the height grid forgets it; it is remembered by id,
  // so a block rebuilt meanwhile stays knocked down. A reload brings everything back (nothing is saved).
  function hideVerts(bm, idx, on, upload) {
    const rg = bm && bm.range[idx];
    if (!rg) return;
    for (const [mesh, a, z] of rg) {
      if (!mesh || z <= a) continue;
      const attr = mesh.geometry.attributes.position, arr = attr.array, saved = mesh.userData.saved || (mesh.userData.saved = new Map());
      if (on) {
        if (saved.has(idx)) continue;
        saved.set(idx, arr.slice(a * 3, z * 3));
        const x = arr[a * 3], zz = arr[a * 3 + 2];
        for (let i = a * 3; i < z * 3; i += 3) { arr[i] = x; arr[i + 1] = -999; arr[i + 2] = zz; }
      } else {
        const sv = saved.get(idx);
        if (!sv) continue;
        arr.set(sv, a * 3); saved.delete(idx);
      }
      if (upload) {
        const u = attr.updateRange;
        if (u.count < 0) { u.offset = a * 3; u.count = (z - a) * 3; }
        else { const e = Math.max(u.offset + u.count, z * 3); u.offset = Math.min(u.offset, a * 3); u.count = e - u.offset; }
        attr.needsUpdate = true;
      }
    }
  }
  function reHeight(b) {   // the height grid under b: cleared, then every standing neighbour drawn back in
    rasterize(b.rings, (i, j) => { const k = ckey(i, j), a = hchunks.get(k); if (a) a[(j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH)] = 0; });
    const seen = new Set();
    for (let x = b.x0 - 2; x <= b.x1 + 2; x += BUCKET * 0.5) for (let z = b.z0 - 2; z <= b.z1 + 2; z += BUCKET * 0.5) {
      for (const o of buckets.get(bkey(x, z)) || []) {
        if (o.gone || o.m >= 2.5 || seen.has(o) || o.x1 < b.x0 - 1 || o.x0 > b.x1 + 1 || o.z1 < b.z0 - 1 || o.z0 > b.z1 + 1) continue;
        seen.add(o); const top = o.h + (o.g || 0);
        rasterize(o.rings, (i, j) => gridSet(hchunks, Float32Array, i, j, top));
      }
    }
  }
  W.smashBuilding = function (b, on) {
    if (!b || !!b.gone === !!on) return false;
    b.gone = !!on;
    if (on) downB.add(b.id); else downB.delete(b.id);
    if (b.sub && b.sub.group) { poolT = null; hideVerts(b.sub.group.userData.bm, b.si, !!on, true); }
    if (b.m < 2.5) reHeight(b);
    return true;
  };
  W.smashedCount = () => downB.size;
  // A building of ours, not of the map (2027-01-01, cft-tower.js): {id, p: its corners [x, z, ...], m: how high its belly is (2.5 or more: people and
  // cars pass under it), h: its roof, both over base}. Walls, roof, climbing, hooks and camera treat it like any other; nothing smashes it (no b.sub).
  W.addBlock = function (o) {
    let p = o.p; if (signedArea(p) > 0) p = reversed(p); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    const b = { id: o.id, p, hs: null, rings: [p], h: o.h, m: Math.max(2.5, o.m), g: 0, base: o.base, lo: o.base, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, area: Math.abs(signedArea(p)), sub: null, si: -1, gone: false, own: true };
    addToBuckets(upBuckets, x0 - 1, z0 - 1, x1 + 1, z1 + 1, b); return b;
  };
  W.dropBlock = function (b) { for (const l of upBuckets.values()) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } };
  // the standing building whose footprint holds (x, z) (or is nearest within r), and every one within r of (x, z), nearest first
  W.buildingAt = function (x, z, r) {
    const list = W.standingNear(x, z, r || 0.01);
    for (const b of list) if (inRings(b.rings, x, z)) return b;
    return r ? list[0] || null : null;
  };
  W.standingNear = function (x, z, r) {   // (not W.buildingsNear: that one lists every registered building, built or not)
    const out = new Set();
    for (let qx = x - r - BUCKET; qx <= x + r + BUCKET; qx += BUCKET) for (let qz = z - r - BUCKET; qz <= z + r + BUCKET; qz += BUCKET)
      for (const b of buckets.get(bkey(qx, qz)) || []) if (!b.gone && b.m < 2.5 && b.sub && b.sub.group && Math.max(b.x0 - x, x - b.x1, 0) ** 2 + Math.max(b.z0 - z, z - b.z1, 0) ** 2 <= r * r) out.add(b);
    return [...out].sort((a, c) => Math.hypot(a.cx - x, a.cz - z) - Math.hypot(c.cx - x, c.cz - z));
  };
  W.rayCast = function (ox, oy, oz, dx, dy, dz, maxD, from) {
    const hitAt = (x, y, z) => { const rf = roofAt(x, z, y); if (rf != null && y < rf) return 'wall'; if (y < surfaceAt(x, z, y + 0.5)) return 'ground'; return null; };
    let prev = from || 0;
    for (let t = prev + 0.5; t <= maxD; t += 0.5) {
      const k = hitAt(ox + dx * t, oy + dy * t, oz + dz * t);
      if (!k) { prev = t; continue; }
      let a = prev, b = t;
      for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (hitAt(ox + dx * m, oy + dy * m, oz + dz * m)) b = m; else a = m; }
      return { x: ox + dx * a, y: oy + dy * a, z: oz + dz * a, d: a, kind: k };
    }
    return null;
  };
  // ---- finding room for the camera (2026-12-25, "I stand near a wall and my guy stops existing"). The line from your head to
  // the camera is walked in steps against houses and hills (camRoom); when it is short, a few directions a little to the side
  // and higher up are tried (camSearch) and the camera eases round to the best one: cam.oy / cam.op, added to cam.yaw / cam.pitch
  // for the picture only. cam.yaw stays what your keys and shots follow. Knobs: D.TUNE.camera.
  const CAMV = Object.assign({ side: 0.32, step: 0.4, gap: 0.08, enough: 3.4, keep: 0.1, swing: 1.1, lift: 0.95, ease: 0.2, pull: 12, back: 3, near: 1.45, boss: 0.45, bossUp: 0.3 }, (opts.tune && opts.tune.camera) || {});
  const camTry = [];
  for (const po of [0, 0.35, 0.65, 1]) for (const yo of [0, 0.35, -0.35, 0.7, -0.7, 1, -1]) camTry.push([yo, po]);
  let camPieces = 0;   // loose pieces close to you (cft-wreck `lens`): they are see-through, so they only count for choosing a side
  function camRoom(T, yaw, pitch, dist, loose) {   // metres free from T (your head) towards the camera, at most dist
    const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp, sx = Math.cos(yaw) * CAMV.side, sz = -Math.sin(yaw) * CAMV.side, st = Math.max(CAMV.step, dist / 26);
    const hit = t => {
      const x = T.x + dx * t, y = T.y + dy * t, z = T.z + dz * t;
      const lv = LV ? LV.solid(x, y, z, 0.35) : 0; if (lv > 0) return true; if (lv < 0) return false;   // a deck, a tunnel's wall / the free air in a tunnel
      if (groundAt(x, z) > y - 0.42) return true;
      let r = roofAt(x, z, y); if (r != null && r > y - 0.35) return true;
      const n = Math.max(0, t - 0.3), nx = T.x + dx * n, nz = T.z + dz * n, ny = T.y + dy * n - 0.35;   // left and right edge of the lens, 0.3 m in front of it (camera.near)
      r = roofAt(nx + sx, nz + sz, ny); if (r != null && r > ny) return true;
      r = roofAt(nx - sx, nz - sz, ny); if (r != null && r > ny) return true;
      if (loose && camPieces) for (const q of W.plats) if (q.inLens && q.inLens(x, y, z)) return true;
      return false;
    };
    let p = 0;
    for (let t = Math.min(0.3, dist); ; t = Math.min(dist, t + st)) {
      if (hit(t)) { let a = p, b = t; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (hit(m)) b = m; else a = m; } return Math.max(0, a - CAMV.gap); }
      if (t >= dist) return dist;
      p = t;
    }
  }
  function camSearch(T, pitch, dist, free0) {
    const enough = Math.min(dist, CAMV.enough);
    let best = null, bs = -9;
    for (const [y, p] of camTry) {
      const yo = y * CAMV.swing, po = Math.max(0, Math.min(p * CAMV.lift, 1.22 - pitch));
      if (p && po < (p - 0.3) * CAMV.lift) continue;   // already looking down that steeply
      const f = !y && !p ? free0 : camRoom(T, cam.yaw + yo, pitch + po, dist, true);
      const n = 1 - Math.min(1, f / enough), s = 1 - n * n + 0.12 * f / dist - 0.2 * Math.abs(y) - 0.2 * p + (Math.abs(yo - cam.wy) < 0.01 && Math.abs(po - cam.wp) < 0.12 ? CAMV.keep : 0) - (yo * cam.oy < -0.02 ? 0.12 : 0);
      if (s > bs) { bs = s; best = [yo, po]; }
    }
    cam.wy = best[0]; cam.wp = best[1];
  }
  const camEase = (x, v, to, dt) => { const w = 2 / CAMV.ease, e = Math.exp(-w * dt), d = x - to, k = (v + w * d) * dt; return [to + (d + k) * e, (v - w * k) * e]; };   // a spring that never overshoots
  function overCars(q) {   // metres to lift the lens so that it looks over a parked car it would stand in; grows over the last 0.9 m, so it glides
    const list = carBuckets.get(bkey(q.x, q.z)); let up = 0; if (!list) return 0;
    for (const c of list) {
      if (c.gone) continue;
      const dx = q.x - c.x, dz = q.z - c.z, out = Math.max(Math.abs(dx * c.ux + dz * c.uz) - (c.van ? 2.5 : 2.3), Math.abs(-dx * c.uz + dz * c.ux) - 1.05, 0); if (out > 0.9) continue;
      const g = groundAt(c.x, c.z), top = c.van ? 2.45 : 1.85, k = 1 - out / 0.9;
      if (q.y > g - 1) up = Math.max(up, (g + top - q.y) * k * k * (3 - 2 * k));
    }
    return up;
  }
  const LAG_S = 0.075, LAG_M = 0.55;   // the camera is this many seconds behind your speed, at most so many metres
  function updateCamera(dt) {
    if (W.cine) { cineCamera(dt); return; }
    if (cineStand) standUp(false);
    const target = _v.set(player.pos.x, player.pos.y + (player.rise || 0) + (ride.mode === 'drive' ? 1.4 : 1.6 * CHAR_K * (W.bigK || 1)), player.pos.z);   // W.bigK: how many times your own size you are (cft-wacky.js)
    if (ride.mode === 'drive') { // look a little up the road; round a loop, stay back and watch the whole thing
      const lp = player.loop, my = player.moveYaw == null ? player.heading : player.moveYaw, ah = lp ? 0 : Math.max(0, Math.min(2.4, player.speed * 0.07));
      cam.loopK = (cam.loopK || 0) + ((lp ? 1 : 0) - (cam.loopK || 0)) * (1 - Math.exp(-4 * dt));
      target.x -= Math.sin(my) * ah; target.z -= Math.cos(my) * ah;
      if (lp) { target.x += (lp.L.x - target.x) * 0.7 * cam.loopK; target.z += (lp.L.z - target.z) * 0.7 * cam.loopK; target.y += (lp.L.y0 + lp.L.R - target.y) * 0.7 * cam.loopK; }
    } else cam.loopK = 0;
    // aiming (2026-11-19): the camera slides over your right shoulder and closes in; the screen centre is the sight
    cam.aimK += ((W.aiming && !W.aimSoft && ride.mode !== 'drive' && !W.showOff ? 1 : 0) - cam.aimK) * Math.min(1, dt * 12);
    const ak = cam.aimK;
    if (ak > 0.001) { // the shoulder point never goes into a wall on your right
      const ux = Math.cos(cam.yaw), uz = -Math.sin(cam.yaw); let r = 0.85 * CHAR_K;
      while (r > 0.05 && (roofAt(target.x + ux * (r + 0.36), target.z + uz * (r + 0.36), target.y) || -1e9) > target.y - 0.3) r -= 0.08;
      cam.shoulder += (Math.max(0, r) - cam.shoulder) * Math.min(1, dt * 14);
      target.x += ux * cam.shoulder * ak; target.z += uz * cam.shoulder * ak; target.y += 0.15 * CHAR_K * ak;
    } else cam.shoulder = 0.85 * CHAR_K;
    {   // a camera with weight (2026-12-30): it sets off a moment after you and drifts on when you stop, so you see yourself lean into a run
      const go = FXO.lag && !STILL && ride.mode !== 'drive' && !W.showOff, vx = go ? player.vel.x : 0, vz = go ? player.vel.z : 0, v = Math.hypot(vx, vz), k = Math.min(LAG_S, LAG_M / Math.max(v, 0.01)), e = 1 - Math.exp(-4.5 * dt);
      cam.lx = (cam.lx || 0) + (vx * k - (cam.lx || 0)) * e; cam.lz = (cam.lz || 0) + (vz * k - (cam.lz || 0)) * e;
      target.x -= cam.lx * (1 - ak); target.z -= cam.lz * (1 - ak);
    }
    // cars keep their old camera distance (7.5 x 1.35 at the default zoom): the car did not shrink
    const dist = W.showOff ? 3.4 * CHAR_K : cam.dist * (ride.mode === 'drive' ? (1.3 + Math.min(0.3, Math.abs(player.speed) * 0.008) + 0.7 * (cam.loopK || 0)) * 7.5 / CAM_DIST : 1) * (1 - ak) * (1 + 0.5 * Math.min(1, fly.k)) + Math.min(cam.dist, 3.6 * CHAR_K) * ak + (W.bigK > 1 && !W.showOff ? cam.dist * (W.bigK - 1) * 0.62 : 0) + (!W.showOff ? cam.dist * Math.max(CAMV.boss * cam.bossK, CAMV.tallBack * (cam.tallK || 0)) * (1 - ak) : 0);   // gliding: the camera drops back to show the wings; bossK: a MEGA is near
    cam.bossK += ((W.bossNear ? 1 : 0) - cam.bossK) * Math.min(1, dt * 1.5);   // W.bossNear: set by cft-camp while a MEGA is near
    [cam.tallK, cam.tallV] = camEase(cam.tallK || 0, cam.tallV || 0, W.tallOn && !W.bossNear && ride.mode !== 'drive' ? 1 : 0, dt * 0.35);   // W.tallOn: a figment that towers over you is close (cft-fun tallTick)
    let pitch = Math.max(cam.pitch, -0.2); const tilt = Math.max(0, -0.2 - cam.pitch);   // looking up: the camera stops sinking and tilts instead
    const free = ride.mode !== 'drive' && ak < 0.3 && fly.k < 0.3;   // the camera may look for a better place itself
    cam.lookIn -= dt;
    if (cam.lookIn <= 0) {
      cam.lookIn = 0.09; camPieces = 0; for (const q of W.plats) if (q.lens) camPieces += q.lens(target.x, target.y, target.z, dist);
      if (free) { const f0 = camRoom(target, cam.yaw, pitch, dist, true); if (f0 > dist * 0.97) cam.wy = cam.wp = 0; else camSearch(target, pitch, dist, f0); }
    }
    if (!free) cam.wy = cam.wp = 0;
    const wp = cam.wp > 0.01 || !free ? cam.wp : Math.min(0, Math.max(-0.15 - pitch, -CAMV.bossUp * (W.bossAhead || 0)));   // a MEGA in front of you: the picture looks up at it (W.bossAhead 0..1, cft-camp)
    [cam.oy, cam.vy] = camEase(cam.oy, cam.vy, cam.wy, dt); [cam.op, cam.vp] = camEase(cam.op, cam.vp, wp, dt);
    const yaw = cam.yaw + cam.oy; pitch = Math.min(Math.max(pitch, 1.35), pitch + cam.op);
    // how far back: never through a wall (hard); a wall just beside the line already pulls it in gently, so it doesn't jump
    const hard = camRoom(target, yaw, pitch, dist, false); let soft = hard;
    if (hard > 1 && ak < 0.5) soft = Math.min(hard, hard * 0.5 + (camRoom(target, yaw + 0.16, pitch, dist, false) + camRoom(target, yaw - 0.16, pitch, dist, false)) * 0.25);
    if (camPieces && free) soft = Math.min(soft, Math.max(1.8, camRoom(target, yaw, pitch, dist, true)));
    cam.cur += (soft - cam.cur) * (1 - Math.exp(-(soft < cam.cur ? CAMV.pull : CAMV.back) * dt));
    cam.cur = Math.max(0.1, Math.min(cam.cur, hard));
    const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    const cx = target.x + dx * cam.cur, cz = target.z + dz * cam.cur, up = Math.max(0, CAMV.near * Math.max(1, W.bigK || 1) - cam.cur) * 1.15 * (1 - ak);   // no room at all: over your head, looking down
    camera.position.set(cx, Math.max(surfaceAt(cx, cz, player.pos.y + 0.6) + 0.35, target.y + dy * cam.cur + up), cz);
    if (ride.mode !== 'drive') camera.position.y += overCars(camera.position);   // never inside a parked car or van
    if (cam.shake > 0.001) { // a bonk, a landing, a monster: the view jolts and settles
      cam.shT = (cam.shT || 0) + dt; const q = MOTION ? MOTION.shake(cam.shake, cam.shT) : [0, 0, 0, 0];   // a swing that dies away, not noise (cft-motion.js)
      camera.position.x += q[0]; camera.position.y += q[1]; camera.position.z += q[2]; cam.shR = q[3];
      cam.shake *= Math.exp(-9 * dt);
    } else cam.shR = cam.shT = 0;
    if (cam.op > 0.01) { target.x -= Math.sin(yaw) * cam.op * 0.5; target.z -= Math.cos(yaw) * cam.op * 0.5; }   // raised over you: it looks a little ahead
    camera.lookAt(target);
    if (tilt > 0.001) { // up to the sky: the same direction, raised by the extra pitch (flying figments, balloons, the whale)
      const ddx = target.x - camera.position.x, ddz = target.z - camera.position.z, hd = Math.hypot(ddx, ddz) || 1e-6;
      const el = Math.min(1.45, Math.atan2(target.y - camera.position.y, hd) + tilt * 1.15);
      camera.lookAt(camera.position.x + ddx / hd * Math.cos(el) * 10, camera.position.y + Math.sin(el) * 10, camera.position.z + ddz / hd * Math.cos(el) * 10);
    }
    if (cam.shR) camera.rotateZ(cam.shR);
    // the view widens a little when you go fast
    const sp = Math.abs(ride.mode === 'drive' ? player.speed : Math.hypot(player.vel.x, player.vel.z));
    const fov = (62 + Math.max(0, Math.min(13, (sp - 7) * 0.85)) + 7 * Math.min(1, fly.k) + (ride.mode === 'drive' && (player.boostT > 0 || player.nitroOn) ? 9 : 0)) * (1 - ak) + 50 * ak;
    // a blow lands: the view snaps in a few degrees and springs back (cam.punch, cft-strike.js)
    const pun = cam.punch > 0.02 ? (cam.punch *= Math.exp(-13 * dt)) : (cam.punch = 0), f0 = camera.fov + (cam.pun0 || 0), f1 = Math.abs(fov - f0) > 0.05 ? f0 + (fov - f0) * Math.min(1, dt * 4) : f0;
    if (Math.abs(f1 - pun - camera.fov) > 0.01) { camera.fov = f1 - pun; camera.updateProjectionMatrix(); }
    cam.pun0 = pun;
    const lens = Math.hypot(camera.position.x - target.x, camera.position.y - target.y, camera.position.z - target.z);
    avatar.visible = lens > 0.8 || ak > 0.5 && cam.shoulder > 0.35;   // only with the lens in your own head
    { // the hole in whatever stands in front of you (seeThrough): round your body, up to just before it
      const drv = ride.mode === 'drive', k = drv ? 1 : CHAR_K * (W.bigK || 1); camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      _see.set(player.pos.x, player.pos.y + (drv ? 0.9 : 0.95 * k), player.pos.z).applyMatrix4(camera.matrixWorldInverse); const z = -_see.z, h = 1 / Math.max(0.5, z) / Math.tan(camera.fov * Math.PI / 360);
      SEE.cftSeeA.value.set(_see.x * h / camera.aspect, _see.y * h, z - (drv ? 3.2 : 0.5 * Math.max(1, W.bigK || 1)), W.showOff || player.loop ? 0 : 1);
      SEE.cftSeeP.value.set(player.pos.x, player.pos.y + 0.95 * k, player.pos.z, drv || W.showOff ? 0 : 1);
      { // a MEGA round the lens, or its body between the lens and you: it turns to thin mist (W.megaBody, cft-camp megaView)
        const g = W.megaBody, V = SEE.cftSeeG.value; let to = 0;
        if (g && !W.showOff) {
          const lx = camera.position.x - g.x, lz = camera.position.z - g.z, qx = player.pos.x - camera.position.x, qz = player.pos.z - camera.position.z, L2 = qx * qx + qz * qz || 1;
          const s0 = -(lx * qx + lz * qz) / L2, s = Math.max(0, Math.min(1, s0)), side = Math.hypot(lx + qx * s, lz + qz * s), y = camera.position.y + (player.pos.y + 1 - camera.position.y) * s - g.y;
          if (y < g.h * 1.05) to = Math.hypot(lx, lz) < g.r + 1.2 ? 0.88 : s0 > 0 && s0 < 1 && side < g.r * 0.9 ? 0.7 : 0;   // behind you (s0 > 1) it stays solid: that is the fight
          V.x = g.x; V.y = g.z; V.z = Math.max(2, g.r * 0.5);
        }
        cam.megaK = (cam.megaK || 0) + (to - (cam.megaK || 0)) * (1 - Math.exp(-(to > (cam.megaK || 0) ? 14 : 5) * dt)); V.w = cam.megaK < 0.01 ? 0 : cam.megaK;
      }
      SEE.cftSeeB.value.x = camera.aspect / (h * (drv ? 2.6 : 1.45 * k)); SEE.cftSeeB.value.y = 1 / (h * (drv ? 1.7 : 1.7 * k));
    }
    camera.getWorldDirection(aimDirV); W.aimRay = { ox: camera.position.x, oy: camera.position.y, oz: camera.position.z, dx: aimDirV.x, dy: aimDirV.y, dz: aimDirV.z, from: lens };
    if (W.showOff) { avatar.rotation.y = cam.yaw + cam.oy + Math.PI + Math.sin(performance.now() / 1400) * 0.5; avatar.rotation.x = 0; if (body && !ride.kind) W.animate(body, 0, dt); }
    followLight();
  }
  // What a camera there would see (cft-cine.js tests its shots with it, 2026-12-25): the street drawn once, very small, and how far
  // away every bit of it is. -> {w, h, cam, at(x, y) = metres from the lens} or null (low quality: no depth picture). The same kind
  // of target as the real picture (cft-post.js), so no shader is built for it. One takes a few milliseconds: for a cut, not for every frame.
  let probe = null;
  W.shotDepth = function (pos, look, fov) {
    if (!POST || POST.level <= 0 || destroyed) return null;
    const PW = 128, PH = 72;
    if (!probe) {
      const dt = new THREE.DepthTexture(PW, PH); dt.type = THREE.UnsignedIntType;
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { d: { value: dt } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'varying vec2 v; uniform sampler2D d; void main() { float x = texture2D(d, v).r; gl_FragColor = vec4(floor(x * 255.0) / 255.0, fract(x * 255.0), fract(x * 65025.0), 1.0); }' }));
      q.frustumCulled = false;
      probe = { rt: new THREE.WebGLRenderTarget(PW, PH, { type: THREE.HalfFloatType, depthTexture: dt }), out: new THREE.WebGLRenderTarget(PW, PH, { depthBuffer: false }), scene: new THREE.Scene(), oc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), cam: new THREE.PerspectiveCamera(), buf: new Uint8Array(PW * PH * 4) };
      probe.scene.add(q);
    }
    const c = probe.cam, B = probe.buf, up = renderer.shadowMap.needsUpdate, see = SEE.cftSeeA.value.w;
    c.fov = fov; c.aspect = camera.aspect; c.near = camera.near; c.far = 400; c.position.copy(pos); c.lookAt(look); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    for (const g of modelPeople) if (g.parent && Math.hypot(g.position.x - pos.x, g.position.z - pos.z) < 16) syncModels(0, g);   // also those your own camera doesn't see (they are hidden until the next picture)
    renderer.shadowMap.needsUpdate = false; SEE.cftSeeA.value.w = 0;
    try { renderer.setRenderTarget(probe.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(probe.out); renderer.render(probe.scene, probe.oc); renderer.readRenderTargetPixels(probe.out, 0, 0, PW, PH, B); }
    finally { renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = up; SEE.cftSeeA.value.w = see; }
    const n = c.near, f = c.far;
    return { w: PW, h: PH, cam: c, at: (x, y) => { const i = (y * PW + x) * 4, z = B[i] / 255 + B[i + 1] / 65025 + B[i + 2] / 16581375; return z > 0.99999 ? f : n * f / (f - z * (f - n)); } };
  };
  // How far up or down you are looking, in radians (+ = up), for ranged weapons without the sight (2026-11-23, the user:
  // "projectiles need to respect the height of where the target is pointing... never up"). The chase camera looks down
  // at your head (default pitch 0.32), so AIM_BIAS makes the default view shoot about level; tilting up to the sky lifts it.
  const AIM_BIAS = 0.28;
  W.aimEl = function () {
    const r = W.aimRay;
    if (!r) return 0;
    return Math.max(-1.1, Math.min(1.35, Math.atan2(r.dy, Math.hypot(r.dx, r.dz)) + AIM_BIAS));
  };
  // Mission cut-scenes (cft-cine.js, 2026-11-20): W.cine = {pos, look, fov, face, pose} places the camera exactly; you are
  // always drawn, turned to `face` (yaw) and posed (`pose`: 'phone' on a call). Set to null and the normal camera returns.
  // still: a talk (cft-cine.js): you stand on your own two feet with empty hands; board, bike, weapon and shield come back after
  let cineStand = false;
  function standUp(on) {
    cineStand = on;
    if (weaponMesh) weaponMesh.visible = !on;
    if (body && body.userData.shield) body.userData.shield.visible = !on;
    if (!rideMesh || !body || ride.mode === 'drive') return;
    rideMesh.visible = !on;
    if (on) { body.position.set(0, 0, 0); body.rotation.y = 0; } else applyRidePose();
  }
  function cineCamera(dt) {
    const c = W.cine, still = !!c.still && ride.mode !== 'drive';
    if (still || cineStand) standUp(still);
    if (still) { avatar.position.copy(player.pos); avatar.rotation.set(0, c.face != null ? c.face : player.face, 0); for (const b of bubbles) b.t = Math.min(b.t, 0); }   // no speech bubbles in the shot
    camera.position.set(c.pos.x, Math.max(surfaceAt(c.pos.x, c.pos.z, c.pos.y) + 0.2, c.pos.y), c.pos.z);
    camera.lookAt(c.look.x, c.look.y, c.look.z);
    cam.pun0 = cam.punch = 0;
    if (c.fov && Math.abs(c.fov - camera.fov) > 0.05) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    avatar.visible = !c.solo;   // a big scene has its own you (cft-show.js)
    if (c.face != null && !ride.kind) { avatar.rotation.y = c.face; avatar.rotation.x = 0; }
    if (body && (still || !ride.kind)) W.animate(body, c.speed || 0, dt, c.pose || null);
    cam.cur = cam.dist;   // the normal camera comes back at full distance
    SEE.cftSeeA.value.w = 0;
    followLight();
  }
  // The street lamps and shopfronts that really light the street (high quality, 2026-12-15): the GFX.LAMPS nearest to a
  // point a little ahead of you go into the shaders' lamp list (cft-gfx CFT_LAMPS). The furthest ones fade out, so a lamp
  // never pops in or out of the list. A smashed lamp goes dark.
  const lampList = [];
  let lampT = 0, lampOn = false;
  function updateLamps() {
    if (!GFX) return;
    const now = performance.now() / 1000, E = GFX.env4;
    E[0] = now % 1000; E[1] = W.wetness(); E[2] = W.night; E[3] = Math.max(W.rain, rainNow);
    if (now - lampT < 0.15) return;
    lampT = now;
    const A = GFX.lamp, C = GFX.lampC, glow = W.glow || 0;
    if (glow < 0.02) { A.fill(0); if (lampOn) { lampOn = false; for (const sg of signs.values()) sg.mats[0].color.setScalar(1); } return; }
    lampOn = true;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), cx = player.pos.x + fx * 12, cz = player.pos.z + fz * 12;
    lampList.length = 0;
    for (const s of allSubs) {
      if (!s.props || !s.props.lamp || propDist(s, cx, cz) > 70) continue;
      const L = s.props.lamp;
      for (let i = 0; i < L.length; i += 3) {
        const x = L[i] - Math.sin(L[i + 2]) * 1.35, z = L[i + 1] - Math.cos(L[i + 2]) * 1.35, d = Math.hypot(x - cx, z - cz);
        if (d < 70 && !smashed.has(propKey('lamp', L[i], L[i + 1]))) lampList.push({ d, x, z, h: 5.15, k: 1, shop: 0 });
      }
    }
    for (const sg of signs.values()) {
      sg.mats[0].color.setScalar(1 + 0.75 * glow);
      const o = sg.obj.position, r = sg.obj.rotation.y, x = o.x + Math.sin(r) * 1.5, z = o.z + Math.cos(r) * 1.5, d = Math.hypot(x - cx, z - cz) + 8;
      if (d < 60) lampList.push({ d, x, z, y: o.y + 2.5, k: 0.4, shop: 1 });
    }
    if (FXO.fire) for (const f of W.fireSpots ? W.fireSpots() : []) { const d = Math.hypot(f.x - cx, f.z - cz) * 0.6; if (d < 60) lampList.push({ d, x: f.x, z: f.z, h: 1.3 * f.size, k: (0.3 + 0.35 * f.size) * (0.8 + 0.35 * Math.random()), shop: 0, fire: 1 }); }
    lampList.sort((a, b) => a.d - b.d);
    const N = GFX.LAMPS, far = lampList.length > N ? lampList[N].d : 70;
    for (let i = 0; i < N; i++) {
      const q = lampList[i], j = i * 4;
      if (!q) { A[j + 3] = 0; continue; }
      A[j] = q.x; A[j + 1] = q.y != null ? q.y : groundAt(q.x, q.z) + q.h; A[j + 2] = q.z;
      A[j + 3] = glow * q.k * 30 * Math.min(1, Math.max(0, (far - q.d) / (far * 0.25)));
      C[j] = 1; C[j + 1] = q.fire ? 0.3 : q.shop ? 0.66 : 0.56; C[j + 2] = q.fire ? 0.05 : q.shop ? 0.36 : 0.22; C[j + 3] = q.fire ? 170 : q.shop ? 90 : 420;   // linear colour, reach squared
    }
  }
  // How wet the streets are, 0 dry .. 1 pouring: settings 'wet' / 'dry' pin it; otherwise dew makes nights damp, some days
  // are wet from a shower (the same all day), and a storm soaks everything. W.rain = 0..1 while it pours (cft-camp.js).
  W.rain = 0; W.wetMode = 'auto';
  // Rainy evenings (2026-12-15, the user: "rainy evening atmosphere: warm shop lights, reflections, puddles, fog"): the
  // first evening and about two in three after it, from sunset until the small hours; a drizzle on wet days. The Streets
  // setting wins: Wet = it rains, Dry = it never does (storms still do). W.raining() = 0..1.
  // dust, fog, spray, steam and headlamp light (cft-air.js, 2026-12-16; high and medium quality)
  AIR = GFX && window.CFTAir ? window.CFTAir.create(THREE, { scene, camera, gfx: GFX, hash, medium: MEDIUM, size: () => canvas.height || 900 }) : null;
  W.air = AIR;
  // leaves, butterflies, fireflies, flocks (cft-drift.js, 2026-12-28)
  const isGreen = (x, z) => { if (heightAt(x, z) || roadAt(x, z) || paveAt(x, z)) return false; const s = allSubs.find(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1); if (!s || !s.group || !s.reg) return false; const k = DET_KIND[detKindAt(s, x, z)]; return !!k && k[0] > 100; };
  DRIFT = GFX && window.CFTDrift ? window.CFTDrift.create(THREE, { scene, camera, hash, medium: MEDIUM, size: () => canvas.height || 900, green: isGreen, ground: groundAt }) : null;
  W.drift = DRIFT; W.skyShow = null; W.meteor = meteor;
  // the nearest wall with ivy on it, seen from open ground (tests): the same hash as ivy() in cft-gfx.js, which tells a house by the number in b.fac
  const glHash = (x, y) => { const f = v => v - Math.floor(v); let a = f(x * 0.1031), b = f(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return f((a + b) * c); };
  W.ivySpot = (x, z, r) => {
    let best = null, bd = r || 260;
    for (const s of allSubs) if (s.reg && rectDist(s, x, z) < bd) for (const b of s.buildings) {
      if (b.gone || !b.fac || b.m > 0.5 || b.fac.wa[0] > 5.5 || b.fac.wa[2] > 0.5) continue; const who = glHash(b.fac.wa[1], 71); if (who > 0.27 || who < 0.1) continue;
      const P = b.p, m = P.length / 2;
      for (let i = 0; i < m; i++) { const j = (i + 1) % m, dx = P[2 * j] - P[2 * i], dz = P[2 * j + 1] - P[2 * i + 1], L = Math.hypot(dx, dz); if (L < 7) continue;
        const mx = P[2 * i] + dx / 2, mz = P[2 * i + 1] + dz / 2, d = Math.hypot(mx - x, mz - z); if (d > bd) continue;
        for (const k of [1, -1]) { const nx = -dz / L * k, nz = dx / L * k; if ([1, 3, 6, 9].some(q => heightAt(mx + nx * q, mz + nz * q))) continue; best = { x: mx, z: mz, nx, nz, who }; bd = d; } }
    }
    return best;
  };
  let rainNow = 0, rainLast = 0;
  W.raining = () => rainNow;
  function rainWant(h) {
    if (W.wetMode === 'dry') return W.rain;
    if (W.wetMode === 'wet') return Math.max(W.rain, 0.7);
    const day = (W.dayNo || 0) - (h < 6 ? 1 : 0), eve = day <= 1 || hash(day * 31 + 9) < 0.65;
    const late = h < 6 ? 1 - smooth(2, 4, h) : smooth(17.6, 19, h);
    return Math.max(W.rain, eve ? late * (0.55 + 0.35 * hash(day * 7 + 3)) : 0, hash((W.dayNo || 0) * 17 + 5) < 0.35 ? 0.22 : 0);
  }
  // falling drops: one mesh of thin quads in a box that travels with the camera; each drop wraps round inside it
  const RAIN_BOX = 26, RAIN_N = MEDIUM ? 1400 : 2600;
  const rainFall = !GFX ? null : (() => {
    const pos = new Float32Array(RAIN_N * 18), sd = new Float32Array(RAIN_N * 24), Q = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
    for (let i = 0; i < RAIN_N; i++) for (let k = 0; k < 6; k++) {
      pos.set([Q[k][0], Q[k][1], 0], (i * 6 + k) * 3); sd.set([hash(i * 5 + 1), hash(i * 5 + 2), hash(i * 5 + 3), hash(i * 5 + 4)], (i * 6 + k) * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('sd', new THREE.BufferAttribute(sd, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, amt: { value: 0 }, col: { value: new THREE.Color(0x9fb0c8) }, lamp: { value: GFX.lamp }, lampC: { value: GFX.lampC } },
      vertexShader: `attribute vec4 sd; uniform float t, amt; uniform vec4 lamp[16]; uniform vec4 lampC[16]; varying float vA; varying float vY; varying vec3 vL;
        void main() {
          float B = ${RAIN_BOX.toFixed(1)}, v = 9.0 + 3.0 * sd.w;
          vec3 p = vec3(sd.x * B, -t * v + sd.y * B, sd.z * B) + vec3(t * 0.9, 0.0, t * 0.4);
          p = mod(p - cameraPosition + B * 0.5, B) - B * 0.5 + cameraPosition;
          vec3 dir = normalize(vec3(-0.9, v, -0.4)), side = normalize(cross(dir, p - cameraPosition));
          float d = distance(p, cameraPosition);
          p += dir * position.y * (0.34 + 0.22 * sd.w) + side * position.x * (0.0022 + 0.0007 * d);
          vL = vec3(0.0);   // a drop passing a street lamp catches its light
          for (int i = 0; i < 16; i++) { vec3 q = lamp[i].xyz - p; float d2 = dot(q, q), w = clamp(1.0 - d2 / max(lampC[i].w, 0.01), 0.0, 1.0); vL += lampC[i].rgb * lamp[i].w * w * w / (1.0 + d2 * 0.11); }
          vA = step(sd.y * 0.37 + sd.x * 0.63, amt) * smoothstep(0.8, 2.5, d) * (1.0 - smoothstep(B * 0.32, B * 0.5, d)); vY = position.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'uniform vec3 col; varying float vA; varying float vY; varying vec3 vL; void main() { vec3 l = min(vL, vec3(1.6)); gl_FragColor = vec4(col + l * 0.5, vA * (0.24 + 0.24 * min(1.0, dot(l, vec3(0.4)))) * smoothstep(0.0, 0.25, vY) * (1.0 - smoothstep(0.6, 1.0, vY))); }' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 6; o.visible = false; scene.add(o);
    return o;
  })();
  function updateRain(h) {
    const now = performance.now() / 1000, dt = Math.min(0.5, now - rainLast); rainLast = now;
    rainNow += (rainWant(h) - rainNow) * Math.min(1, dt * 0.4);
    if (!rainFall) return;
    rainFall.visible = rainNow > 0.02 && !W.noRain;
    rainFall.material.uniforms.t.value = now % 600; rainFall.material.uniforms.amt.value = rainNow;
    rainFall.material.uniforms.col.value.setHex(0x8fa0bc).multiplyScalar(0.55 + 0.45 * (1 - W.night));
  }
  let wetNow = null, wetLast = 0;
  W.wetness = function () {
    const day = W.dayNo || 0, shower = hash(day * 17 + 5) < 0.35 ? 0.8 : 0.3;
    const want = W.wetMode === 'dry' ? 0 : W.wetMode === 'wet' ? 0.9 : Math.max(W.rain, rainNow, shower + (0.82 - shower) * Math.max(0, W.night));
    const now = performance.now() / 1000, dt = Math.min(1, now - wetLast); wetLast = now;
    wetNow = wetNow == null ? want : wetNow + (want - wetNow) * Math.min(1, dt * 0.25);
    return wetNow;
  };
  // The shadow map covers only as far as things cast (PERF.shadowR), so a person is some 20 to 30 texels tall on every preset. 2026-12-28
  // (the user: "I still see no shadows ... need them on characters that are real, physical objects"): the bias was a share of a 1,400 m
  // deep box = 0.84 m, so whatever was nearer than that to the ground (legs, benches, bins, most of a car) had no shadow at
  // all. It is in metres now, one texel.
  let shTexel = 0;
  function fitShadow() {
    const e = Math.min(120, Math.max(60, PERF.shadowR * 1.12)), t = 2 * e / sun.shadow.mapSize.x; if (t === shTexel) return t; shTexel = t;
    const c = sun.shadow.camera; c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix();
    sun.shadow.bias = -(0.02 + t * 0.6) / (c.far - c.near); sun.shadow.normalBias = 0.015 + t * 0.7; return t;
  }
  const nearOn = () => FXO.near && PERF.shadows !== false && recvOn, _ln = new THREE.Vector3();
  const _lr = new THREE.Vector3(), _lu = new THREE.Vector3(), _lp = new THREE.Vector3(), UP3 = new THREE.Vector3(0, 1, 0);
  function followLight() {
    // it moves in whole texels, along the light's own axes: edges stay still while you walk
    const snap = fitShadow(); _lr.crossVectors(UP3, sunDir).normalize(); _lu.crossVectors(sunDir, _lr); _lp.set(player.pos.x, player.pos.y, player.pos.z);
    const a = _lp.dot(_lr), b = _lp.dot(_lu); _lp.addScaledVector(_lr, Math.round(a / snap) * snap - a).addScaledVector(_lu, Math.round(b / snap) * snap - b);
    if (near && nearOn()) {   // a little ahead of you, where you look; wider at the wheel
      const e = ride.mode === 'drive' ? 24 : 15, S = near.shadow, c = S.camera, t = 2 * e / S.mapSize.x, f = ride.mode === 'drive' ? 9 : 6;
      if (c.right !== e) { c.left = c.bottom = -e; c.right = c.top = e; c.updateProjectionMatrix(); S.radius = 2 * e; S.bias = -(0.012 + t * 0.6) / (c.far - c.near); S.normalBias = 0.006 + t * 0.8; }
      _ln.set(player.pos.x - Math.sin(cam.yaw) * f, player.pos.y, player.pos.z - Math.cos(cam.yaw) * f); const u = _ln.dot(_lr), v = _ln.dot(_lu);
      _ln.addScaledVector(_lr, Math.round(u / t) * t - u).addScaledVector(_lu, Math.round(v / t) * t - v);
      near.target.position.copy(_ln); near.position.copy(_ln).addScaledVector(sunDir, SUN_FAR);
    }
    const px = _lp.x, py = _lp.y, pz = _lp.z;
    sun.target.position.set(px, py, pz);
    if (GFX) nightLight.position.set(player.pos.x + Math.sin(W.cam.yaw) * 2.6, player.pos.y + 4.6, player.pos.z + Math.cos(W.cam.yaw) * 2.6);   // behind you, on the camera's side: your back isn't a black shape
    else nightLight.position.set(player.pos.x, player.pos.y + 7, player.pos.z);
    updateLamps();
    sun.position.set(px + sunDir.x * SUN_FAR, py + sunDir.y * SUN_FAR, pz + sunDir.z * SUN_FAR);
    ground.position.x = Math.round(px / 100) * 100; ground.position.z = Math.round(pz / 100) * 100;
  }

  // ---------------------------------------------------------------- day and night
  const SKY = [[0, 0x0d1236], [4.5, 0x151c48], [6, 0x6e5a8f], [7, 0xffbe92], [8.5, 0xcfe0ee], [10.5, 0xb6d8f2], [15.5, 0xb6d8f2], [17, 0xf0d2b0], [18.5, 0xffa268], [19.6, 0xb8687c], [20.8, 0x322a68], [22, 0x0d1236], [24, 0x0d1236]];
  const SKY_TOP = [[0, 0x040618], [4.5, 0x0a1030], [6, 0x2b3f86], [7.2, 0x4a80d4], [9, 0x2f74dc], [15.5, 0x2468d6], [17, 0x3a72cc], [18.5, 0x4459b4], [19.8, 0x2a2672], [21, 0x0a1030], [22, 0x040618], [24, 0x040618]];
  const ca = new THREE.Color(), cb = new THREE.Color();
  // The light through the day (2026-11-21, the user: "change lighting throughout the day... it needs to be more apparent").
  // Key hours: [hour, sun colour, sun strength, sky light colour, ground bounce colour, sky light strength, exposure x, warmth,
  // saturation x]. Blue moonlight at night, a pink-orange sunrise with long shadows, crisp morning, bright white noon, warm
  // afternoon, an orange golden hour, a red sunset, a purple dusk, then the blue hour. Exposure / warmth / saturation go to
  // the post-processing grade on high quality (cft-post.js); low quality gets the colours of the lights and the fog.
  const LIGHT = [
    [0, 0x8fa6ff, 0.2, 0x6478cc, 0x2a2840, 0.52, 0.9, -3, 0.86],
    [4.6, 0x8a98ff, 0.2, 0x6874c4, 0x2c2842, 0.52, 0.9, -3, 0.8],
    [5.6, 0xb59cff, 0.2, 0x8a86d0, 0x3a3048, 0.5, 0.88, -1.5, 0.9],
    [6.5, 0xff8456, 0.56, 0xe8b8c0, 0x6a4c44, 0.7, 1.02, 3.5, 1.1],
    [7.6, 0xffad70, 0.76, 0xdcd4ec, 0x7a6a54, 0.74, 1.05, 2.5, 1.06],
    [9.5, 0xffeccd, 0.84, 0xd3e4ff, 0x7c7464, 0.8, 1.03, 0.8, 1.02],
    [12.5, 0xffffff, 0.88, 0xdde9ff, 0x857d6c, 0.84, 1.08, 0, 0.95],
    [15.5, 0xffeac0, 0.84, 0xe0e4f2, 0x827a66, 0.82, 1.05, 1.5, 1.02],
    [17.6, 0xffa052, 0.86, 0xe8d4cc, 0x8a7058, 0.9, 1.1, 4, 1.12],
    [18.8, 0xff7a45, 0.6, 0xdcb4ae, 0x745a54, 0.86, 1.1, 3, 1.06],
    [19.7, 0xc46aa6, 0.32, 0xa09cc8, 0x4c4456, 0.74, 1.05, 0.5, 0.96],
    [20.7, 0x8a9aff, 0.22, 0x727cd0, 0x302c48, 0.56, 0.94, -2, 0.9],
    [22, 0x8fa6ff, 0.2, 0x6478cc, 0x2a2840, 0.52, 0.9, -3, 0.86],
    [24, 0x8fa6ff, 0.2, 0x6478cc, 0x2a2840, 0.52, 0.9, -3, 0.86],
  ];
  const lc = new THREE.Color(), ld = new THREE.Color();
  let postBase = null;
  function lightAt(h) { // interpolated LIGHT row
    let i = 0;
    while (i < LIGHT.length - 2 && LIGHT[i + 1][0] <= h) i++;
    const A = LIGHT[i], B = LIGHT[i + 1], t = (h - A[0]) / (B[0] - A[0]), mix = (a, b) => a + (b - a) * t;
    const col = k => lc.setHex(A[k]).lerp(ld.setHex(B[k]), t).getHex();
    return { sun: col(1), sunI: mix(A[2], B[2]), sky: col(3), gnd: col(4), skyI: mix(A[5], B[5]), exp: mix(A[6], B[6]), warm: mix(A[7], B[7]), sat: mix(A[8], B[8]) };
  }
  const skyCol0 = c => { const l = c.r * 0.299 + c.g * 0.587 + c.b * 0.114; c.lerp(_c.setRGB(l, l, l), CGU.cftOff.value > 0.5 ? 0 : 0.22 * (1 - W.skySat)); const v = W.skyTint; return v && v.k > 0.001 ? c.lerp(_c.setRGB(l * v.r * 1.15, l * v.g * 1.15, l * v.b * 1.15), v.k) : c; };
  W.lightAt = lightAt; W.sunDir = sunDir; W.skySun = () => sunPos;   // tests read the sun height
  W.night = 0;
  W.setClock = function (h) {
    h = ((h % 24) + 24) % 24; W.hour = h;
    let i = 0;
    while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++;
    const t = (h - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]);
    ca.setHex(SKY[i][1]); cb.setHex(SKY[i + 1][1]);
    skyCol.copy(ca).lerp(cb, t);
    skyCol0(skyCol); gloomy(skyCol);   // since 2026-12-24 the sky keeps its colours over a grey block (a touch paler until the block is freed)
    scene.background.copy(skyCol);
    scene.fog.color.copy(skyCol);
    const day = smooth(5.5, 8, h) * (1 - smooth(18.3, 21, h));
    W.night = 1 - day;
    const L = lightAt(h);
    W.light = L;
    // high quality is lit in linear light, where dim lights get much dimmer: night gets a lift (the glow of a cloudy city sky)
    const lowSun = smooth(16.4, 18.2, h) * (1 - smooth(19.4, 20.8, h)) + smooth(5.4, 6.2, h) * (1 - smooth(7, 8.6, h));   // the sun is nearly level: the bright sky lights the street
    // shadows you can see (2026-12-18, the user: "there are no shadows"): they were there, but the sky's fill was nearly as
    // strong as the sun, so a patch in shade was hardly darker. By day the sun now does more and the sky less (lit ground
    // about as bright as before, shade clearly darker); the night is as it was. 2026-12-28 ("bring back shadows, the world looks bad
    // without them"): a cloud took 62% of the sun and every shadow under it with it: now 24%; the sky fills a little less.
    hemi.intensity = L.skyI * (GFX ? 0.5 + 0.9 * W.night + 0.75 * lowSun : 1) * (1 - (GFX ? FXO.bounce ? 0 : 0.24 : 0.15) * day);   // high quality: the sky's environment map does much of the fill
    hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd);
    // light that bounces off sunny walls and streets into the shade (2026-12-30, switch 'bounce'): by day the shade is a soft neutral
    // tone you can see into, not navy blue, and walls get a little warmth from the ground; the other half is cft-gfx BOUNCE. The sun is as
    // strong as before, so shadows stay clear.
    if (GFX && FXO.bounce) { hemi.color.lerp(lc.setHex(0xf4eee2), 0.45 * day); hemi.groundColor.lerp(lc.setHex(L.sun), 0.3 * day); }
    sun.intensity = L.sunI * (1 + (GFX ? 0.45 : 0.25) * day) + (GFX ? 0.14 * W.night : 0);
    nameTint.setScalar(0.4 + 0.55 * day);  // street names painted on the road
    MAT.blob.opacity = MAT.blobRect.opacity = 0.42 + 0.4 * day;   // contact shadows: softer under the night sky (lamps light from above)
    sun.color.setHex(L.sun);  // moonlight is blue, sunrise pink-orange, noon white, golden hour orange
    const a = (h - 6) / 12 * Math.PI;  // sun travels east -> west
    // low sun = long shadows at sunrise and in the golden hour; at night the moon stands high in the south-west
    if (day > 0.02) sunDir.set(Math.cos(a) * 0.6, Math.max(0.16, 0.98 * Math.sin(Math.max(0.12, Math.min(Math.PI - 0.12, a)))), 0.62).normalize();   // never straight above: noon has shadows you can see (2026-12-28)
    else sunDir.set(-0.35, 0.8, 0.5).normalize();
    if (POST) { // the colour grade follows the hour
      if (!postBase) postBase = { exposure: POST.params.exposure, sat: POST.params.sat };
      POST.params.exposure = postBase.exposure * L.exp; POST.params.sat = postBase.sat * L.sat * (W.moodSat || 1); POST.params.warm = L.warm * (L.warm > 0 && CGU.cftOff.value <= 0.5 ? 0.25 + 0.75 * W.skySat : 1);   // a silver block keeps a hint of the warm hour, not an olive wash
      POST.params.bloom = 0.45 + 0.08 * W.night;
    }
    MAT.walls.emissiveIntensity = Math.max(0, (W.night - 0.3) * 1.3);
    if (GFX) { GFX.U.uNight.value = W.night; GFX.U.uDay.value = day; }
    // mist: thicker at night and after rain (high quality)
    updateRain(h);
    const hz = AIR ? AIR.haze(h, rainNow, W.dayNo || 0) * 0.55 : 0;   // 0.55: the owner wants a clear picture (2026-12-30)
    W.haze = hz;
    const mist = GFX ? Math.max(rainNow, hz * 0.85) : 0;   // rain, dawn mist and night haze hang a veil between the houses
    scene.fog.near = GFX ? (110 - W.night * 88) * (1 - 0.7 * mist) : 120 - W.night * 40; scene.fog.far = GFX ? (600 - W.night * 250) * (1 - 0.38 * mist) : 600 - W.night * 180;
    if (scene.fog.far > PERF.viewR * 0.94) { scene.fog.far = PERF.viewR * 0.94; scene.fog.near = Math.min(scene.fog.near, scene.fog.far * 0.45); }   // a short view (Smooth, Potato) ends in haze, not at an edge
    if (GFX) scene.fog.color.lerp(ca.setHex(0x3a4668), W.night * 0.42);
    // the dome: deep blue overhead by day, almost black at night, the horizon keeps the fog colour
    i = 0;
    while (i < SKY_TOP.length - 2 && SKY_TOP[i + 1][0] <= h) i++;
    const tt = (h - SKY_TOP[i][0]) / (SKY_TOP[i + 1][0] - SKY_TOP[i][0]);
    ca.setHex(SKY_TOP[i][1]); cb.setHex(SKY_TOP[i + 1][1]);
    skyTop.copy(ca).lerp(cb, tt);
    skyCol0(skyTop); gloomy(skyTop);
    sunPos.set(Math.cos(a) * 0.75, Math.sin(a), 0.42).normalize();
    {   // the dome's sun, moon and clouds (2026-12-24)
      const u = skyMat.uniforms, wet = GFX ? rainNow : 0, up = smooth(-0.1, 0.06, sunPos.y);
      u.sunD.value.copy(sunPos); u.moonD.value.set(-sunPos.x * 1400, Math.max(0.25, -sunPos.y + 0.5) * 1100, -sunPos.z * 1400).normalize();
      u.sunC.value.setHex(L.sun).lerp(_c.setRGB(1, 0.96, 0.88), 0.25);
      u.k.value.x = up * (1 - 0.92 * wet); u.k.value.y = Math.min(1, Math.max(0, (W.night - 0.35) * 2.5)) * (1 - 0.75 * wet); u.k.value.w = Math.min(0.72, 0.42 + 0.08 * Math.sin((W.dayNo || 0) * 2.1) + 0.25 * wet);
      // the middle band: rose while the sun is low
      skyMid.copy(skyCol).lerp(skyTop, 0.5).lerp(cb.setHex(0xf0808e), 0.4 * lowSun);
      cloudLit.setRGB(1.02, 1.02, 1.02).lerp(u.sunC.value, 0.25 + 0.6 * lowSun).multiplyScalar(1 - 0.8 * W.night).lerp(cb.setHex(0x4a5790), W.night * 0.45);
      cloudShade.copy(skyCol).lerp(cb.setHex(0x7f93b8), 0.5).lerp(cb.setHex(0x8a5a90), 0.5 * lowSun).multiplyScalar((1 - 0.72 * W.night) * (1 - 0.35 * wet));
      // the haze towards the sun: the horizon's colour washed with sunlight; at night a hint of moon
      if (GFX) { cb.copy(skyCol).lerp(_c.setHex(L.sun), 0.35 + 0.4 * lowSun).multiplyScalar(1.05 + 0.14 * lowSun); if (W.night > 0.8) cb.copy(skyCol).lerp(_c.setHex(0x7d92d8), 0.3); GFX.hazeC[0] = cb.r; GFX.hazeC[1] = cb.g; GFX.hazeC[2] = cb.b; }
      if (CGU.cftGloom.value.x > 0) { gloomy(skyMid); gloomy(cloudLit); gloomy(cloudShade); gloomy(u.sunC.value); if (GFX) { gloomy(_c.setRGB(GFX.hazeC[0], GFX.hazeC[1], GFX.hazeC[2])); GFX.hazeC[0] = _c.r; GFX.hazeC[1] = _c.g; GFX.hazeC[2] = _c.b; } }   // a boss is on stage (W.setGloom)
      if (POST) {   // split tone of the hour: cool shadows, warm lights; stronger in the golden hour, blue at night
        const w = [day * (1 - Math.min(1, lowSun)), Math.min(1, lowSun), W.night * (1 - Math.min(1, lowSun))], mixT = (a, b, c) => a.map((v, j) => v * w[0] + b[j] * w[1] + c[j] * w[2]);
        POST.shT = mixT(FXO.bounce ? [0.0, 0.0, 0.008] : [-0.006, 0.0, 0.02], [0.006, 0.0, 0.024], [-0.008, 0.004, 0.03]); POST.hiT = mixT([0.014, 0.006, -0.012], [0.045, 0.01, -0.035], [0.03, 0.012, -0.012]);
      }
    }
    starMat.opacity = Math.max(0, (W.night - 0.45) * 1.8) * (1 - Math.min(1, (GFX ? rainNow : 0) * 1.6));   // no stars through rain clouds
    stars.visible = starMat.opacity > 0.01;
    // street lamps, light pools and lit shop signs
    const glow = smooth(0.35, 0.75, W.night);
    MAT.bulb.color.setHex(0x9a9a8c).lerp(cb.setHex(0xfff0b8), glow);
    MAT.pool.opacity = glow * (GFX ? 0.3 : 0.42);
    MAT.halo.opacity = glow * (0.3 + 0.16 * rainNow); if (MAT.cone) { MAT.cone.opacity = glow * (0.05 + 0.13 * rainNow); MAT.cone.visible = glow > 0.02 && FXO.mist; } MAT.halo.visible = glow > 0.02;
    nightLight.intensity = glow * (GFX ? 0.7 : 1.15);   // high quality has real lamps (updateLamps)
    MAT.pool.visible = glow > 0.02;
    W.glow = glow;
    if (GFX) { GFX.U.uSkyTop.value.copy(skyTop); GFX.U.uSkyLow.value.copy(skyCol); }
    // reflections: re-render the sky into the environment map when the hour has moved on (a game quarter hour = 15 s)
    if (GFX && (envH == null || Math.abs(angDiff(h / 24 * 6.2832, envH / 24 * 6.2832)) > 0.4)) {   // every hour and a half since 2026-12-24 (was every quarter hour: a hitch every 15 s)
      envH = h;
      scene.environment = GFX.updateEnv(skyTop, skyCol, sunDir, sun.color, W.night);
    }
  };
  let envH = null;

  // ---------------------------------------------------------------- ambient life: pedestrians, traffic, pigeons
  const TW = (opts.tune && opts.tune.world) || { peds: 44, pedsLow: 22, pedsNear: 13, pedsAhead: 8, loved: 1.4, cars: 20, carsLow: 9 };  // D.TUNE.world
  const life = { peds: [], cars: [], birds: [], max: LOW ? TW.pedsLow : TW.peds, maxCars: LOW ? TW.carsLow : TW.cars, flocks: LOW ? 1 : 3, t: 0 };
  W.life = life;
  const laneOff = sg => Math.max(1.3, Math.min(3.2, sg.w * 0.25 - 0.6)); // moving cars keep clear of the parked ones
  const levelY = (sg, x, z) => sg.lv ? LV.y(sg.lv, x, z) : groundAt(x, z);
  function nextSegs(x, z, not, carOnly) {
    const out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = segBuckets.get((Math.floor(x / BUCKET) + i) * 1e6 + Math.floor(z / BUCKET) + j);
      if (!list) continue;
      for (const sg of list) {
        if (sg === not || (carOnly && !sg.car)) continue;
        if ((sg.br || not.br) && (Math.min(Math.hypot(sg.x1 - x, sg.z1 - z), Math.hypot(sg.x2 - x, sg.z2 - z)) >= 2.5 || Math.abs(levelY(sg, x, z) - levelY(not, x, z)) > 0.9)) continue;   // the street under a bridge is not a turning
        if (Math.hypot(sg.x1 - x, sg.z1 - z) < 2.5) out.push([sg, 1]);
        else if (Math.hypot(sg.x2 - x, sg.z2 - z) < 2.5) out.push([sg, -1]);
      }
    }
    return out;
  }
  function segPoint(a) { // agent {sg, dir, t, off} -> world point (y on the ground, or the deck on a bridge) + direction
    const sg = a.sg, ux = (sg.x2 - sg.x1) / sg.L * a.dir, uz = (sg.z2 - sg.z1) / sg.L * a.dir;
    const sx = a.dir > 0 ? sg.x1 : sg.x2, sz = a.dir > 0 ? sg.z1 : sg.z2;
    const off = sg.br ? Math.max(-sg.w / 2 + 0.7, Math.min(sg.w / 2 - 0.7, a.off)) : a.off, x = sx + ux * a.t - uz * off, z = sz + uz * a.t + ux * off;   // no pavement on a bridge: along its edge
    return { x, z, y: sg.lv ? LV.y(sg.lv, x, z) + liftOf(sg) : standAt(x, z), ux, uz };
  }
  // Nobody walks or drives through a house (2026-12-30): a street whose middle runs into one is closed to them (looked at again after a while:
  // the houses of the next tile come later). Tunnels and bridges are never closed.
  function shut(sg) {
    if (sg.br || sg.lv) return false;
    if (sg.shutT > life.t) return sg.shut;
    let s = false; const n = Math.ceil(sg.L / 2); for (let i = 0; i <= n && !s; i++) if (heightAt(sg.x1 + (sg.x2 - sg.x1) * i / n, sg.z1 + (sg.z2 - sg.z1) * i / n)) s = true;
    sg.shutT = life.t + 8 + Math.random() * 6; return (sg.shut = s);
  }
  const tight = (x, z, r) => !!(heightAt(x, z) || heightAt(x + r, z) || heightAt(x - r, z) || heightAt(x, z + r) || heightAt(x, z - r));
  // One step of somebody on foot: they walk to their place on the pavement (never jump there: a corner is a few steps across), closer to
  // the kerb where a house stands out, back where the street ends in one, and off every wall. Returns the way they go {ux, uz}.
  const _aim = {};
  function walkOn(p, dt) {
    const o = p.obj.position, a = p.a;
    if (!(p.gap > 1.1)) advance(a, p.speed * dt, false);
    if (p.k == null) p.k = 1;
    Object.assign(_aim, a); _aim.t = Math.min(a.sg.L, a.t + 0.9); _aim.off = a.off * p.k;
    let q = segPoint(_aim);
    if (tight(q.x, q.z, 0.4)) { p.k = Math.max(0, p.k - dt * 1.6); if (!p.k && heightAt(q.x, q.z) && !(p.backT > life.t)) { p.backT = life.t + 3; a.dir = -a.dir; a.t = a.sg.L - a.t; a.off = -a.off; } }
    else if (p.k < 1) { const k = Math.min(1, p.k + 0.12); _aim.off = a.off * k; q = segPoint(_aim); if (!tight(q.x, q.z, 0.5)) p.k = Math.min(1, p.k + dt * 0.5); }
    _aim.t = a.t; _aim.off = a.off * p.k; q = segPoint(_aim);
    let dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
    if (d > 16 || p.lost > 4) { const n = W.agentOn(o.x, o.z, false); p.lost = 0; if (n && !shut(n.sg)) { n.off = a.sg.car === n.sg.car ? a.off : (Math.random() < 0.5 ? 1 : -1) * (n.sg.car ? n.sg.w / 2 + 0.9 : 0.3); p.a = n; } else { o.x = q.x; o.z = q.z; } q.x = o.x; q.z = o.z; q.y = standAt(o.x, o.z); return q; }
    const s = Math.min(d, p.speed * (d > 0.35 ? 1.3 : 1.02) * dt), x0 = o.x, z0 = o.z;
    if (d > 1e-4) { o.x += dx / d * s; o.z += dz / d * s; }
    if (collideMap(o, 0.3)) p.lost = (p.lost || 0) + (Math.hypot(o.x - x0, o.z - z0) < s * 0.4 ? dt : 0); else p.lost = 0;
    p.gap = Math.hypot(q.x - o.x, q.z - o.z);
    if (p.gap > 0.5 && d > 1e-4) { q.ux = dx / d; q.uz = dz / d; }
    q.x = o.x; q.z = o.z; q.y = standAt(o.x, o.z); return q;
  }
  // Moves an agent along the street graph. choose(options) picks the next segment (default random).
  function advance(a, dist, carOnly, choose) {
    a.t += dist;
    let guard = 0;
    while (a.t > a.sg.L && guard++ < 4) {
      const over = a.t - a.sg.L;
      const ex = a.dir > 0 ? a.sg.x2 : a.sg.x1, ez = a.dir > 0 ? a.sg.z2 : a.sg.z1;
      const opts = nextSegs(ex, ez, a.sg, carOnly).filter(q => !shut(q[0]));
      if (!opts.length) { a.dir = -a.dir; a.t = over; continue; }
      const pick = choose ? choose(opts, ex, ez) : opts[Math.floor(Math.random() * opts.length)];
      a.sg = pick[0]; a.dir = pick[1]; a.t = over;
    }
  }
  W.agentOn = function (x, z, carOnly) { // an agent state on the street nearest (x, z)
    let best = null, bd = 60;
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > bd) continue;
      for (const sg of s.walk) {
        if (carOnly && !sg.car) continue;
        const dx = sg.x2 - sg.x1, dz = sg.z2 - sg.z1;
        let t = ((x - sg.x1) * dx + (z - sg.z1) * dz) / (sg.L * sg.L);
        t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(sg.x1 + t * dx - x, sg.z1 + t * dz - z);
        if (d < bd) { bd = d; best = { sg, dir: 1, t: t * sg.L, off: 0 }; }
      }
    }
    return best;
  };
  W.agentAdvance = advance; W.agentPoint = segPoint;
  // ---- the streets as one net to find your way in (cft-streets.js `net`; toxic round 3, M3). The map data of a sub-tile is
  // enough (it needs no 3D), so the net reaches as far as the tiles do. The game asks for wayStep every frame (cft-game.js "the way").
  let wayNet = null, wayJob = null, wayIdle = 0;
  const WAY_R = 900;
  function* wayAdd(s) {
    const { ox, oz, s: k } = s.tile, conv = p => { const o = new Array(p.length); for (let i = 0; i < p.length; i += 2) { o[i] = ox + p[i] * k; o[i + 1] = oz + p[i + 1] * k; } return o; }, list = [];
    for (const rd of s.rec.r) { list.push({ t: rd.t, w: rd.w, br: rd.br, p: conv(rd.p), be: rd.be ? conv(rd.be) : null }); if (!(list.length & 31)) yield; }
    yield* wayNet.add(list);
    s.way = true;
  }
  // lays the streets around you into the net, nearest first, for at most ms; true = nothing left to do
  W.wayStep = function (ms) {
    const t0 = performance.now(), px = player.pos.x, pz = player.pos.z;
    if (!wayNet) wayNet = CFTStreets.net();
    while (performance.now() - t0 < ms) {
      if (!wayJob) {
        if (t0 < wayIdle) return true;
        let b = null, bd = WAY_R; for (const s of allSubs) if (!s.way) { const d = rectDist(s, px, pz); if (d < bd) { bd = d; b = s; } }
        if (!b) { wayIdle = t0 + 1000; return true; }
        wayJob = wayAdd(b);
      }
      for (let i = 0; i < 4; i++) if (wayJob.next().done) { wayJob = null; break; }
    }
    return false;
  };
  W.wayNet = () => wayNet;
  W.wayHas = (x, z) => allSubs.some(s => s.way && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);
  // metres of house on the straight line between two places (0 = you can see one from the other)
  W.houseBetween = (x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(L); let c = 0; for (let i = 0; i <= n; i++) if (heightAt(x1 + (x2 - x1) * i / (n || 1), z1 + (z2 - z1) * i / (n || 1))) c++; return c; };
  // somebody on wheels: a holder that does the moving, with the rider and the bike in it (drive it with W.animate(rider, v, dt, 'pedal') and W.rollRide)
  W.rider = function (fig, kind, color) {
    const g = new THREE.Group(), wm = W.vehicle(kind, color); fig.position.set(0, (kind === 'bike' ? 0.32 : 0.15) * CHAR_K, 0); if (kind === 'skateboard') fig.rotation.y = Math.PI / 2 * 0.9;
    wm.scale.setScalar(CHAR_K); g.add(fig, wm); g.userData.wheels = wm; return g;
  };
  // Where the next one starts: with few people round you (6 within 45 m) close by, out of sight, and coming your way (2026-12-30: there was
  // on average one person near enough to be heard); else anywhere about.
  // a block with half its colour back or more draws people: W.love (0..1, cft-chaos.js) = how much of it is back here
  const loved = () => ((W.love || 0) >= 0.5 ? TW.loved : 1);
  function nearNew(minD) {
    const px = player.pos.x, pz = player.pos.z; let n = 0;
    for (const q of life.peds) if (Math.hypot(q.obj.position.x - px, q.obj.position.z - pz) < 45) n++;
    if (minD > 20 && newN++ % 2) { const p = aheadSpot(); if (p) { p.come = true; return p; } }
    if (n < TW.pedsNear * loved() && minD > 20) {
      const fx = -Math.sin(W.cam ? W.cam.yaw : 0), fz = -Math.cos(W.cam ? W.cam.yaw : 0);
      const p = randomWalkSpot(px, pz, 22, 60, LEVELS((x, z) => { const d = Math.hypot(x - px, z - pz); return d > 42 || (x - px) * fx + (z - pz) * fz < d * 0.2; }));
      if (p) { p.come = true; return p; }
    }
    return randomWalkSpot(px, pz, minD, 125, LEVELS(() => true));
  }
  // The street round you is thin: whoever is far away (nobody sees them) walks in from round the corner. No new person is built, so it
  // costs nothing; building them alone (2 a second) never kept up with a player who runs (2026-12-31: twice the people set, none more seen)
  const aheadSpot = () => { const px = player.pos.x, pz = player.pos.z, yaw = W.cam ? W.cam.yaw : 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw); return randomWalkSpot(px, pz, 48, 95, LEVELS((x, z) => { const d = Math.hypot(x - px, z - pz); return (x - px) * fx + (z - pz) * fz > d * 0.8 && !W.houseBetween(px, pz, x, z); })); };   // far down the street you look into
  let newN = 0;
  function recyclePed() {
    const px = player.pos.x, pz = player.pos.z, fx = -Math.sin(W.cam ? W.cam.yaw : 0), fz = -Math.cos(W.cam ? W.cam.yaw : 0); let n = 0, m = 0, q = null, fd = 72;
    for (const o of life.peds) { const x = o.obj.position.x - px, z = o.obj.position.z - pz, d = Math.hypot(x, z); const on = x * fx + z * fz; if (d < 45) n++; if (d < 85 && on > d * 0.7 && !W.houseBetween(px, pz, x + px, z + pz)) m++; else if (d > fd && !o.keep && !o.ctl && !o.act && !o.lead && !o.mate && !(o.hold > 0) && (x * fx + z * fz < d * 0.3 || d > 95)) { fd = d; q = o; } }
    const K = loved() * Math.min(1, life.max / TW.peds), ahead = m < TW.pedsAhead * K;   // ahead: the street you look down, which is what "busy" means to a player
    if (!q || (!ahead && n >= TW.pedsNear * K)) return false;
    const s = (ahead && aheadSpot()) || randomWalkSpot(px, pz, 24, 78, LEVELS((x, z) => { const d = Math.hypot(x - px, z - pz); return (x - px) * fx + (z - pz) * fz < d * 0.2 || d > 62 || W.houseBetween(px, pz, x, z) > 3; }));
    const a = s && W.agentOn(s.x, s.z, false); if (!a || shut(a.sg)) return false;
    a.dir = (a.sg.x2 - a.sg.x1) * (px - s.x) + (a.sg.z2 - a.sg.z1) * (pz - s.z) > 0 ? 1 : -1; a.t = a.dir > 0 ? a.t : a.sg.L - a.t;
    const side = Math.random() < 0.5 ? 1 : -1; a.off = a.sg.car ? side * (a.sg.w / 2 + 0.9) : side * 0.4 * Math.random();
    q.a = a; q.pause = 0; q.chatted = 0; q.greeted = 0; const g = segPoint(a); q.obj.position.set(g.x, g.y, g.z); if (!a.sg.br && !a.sg.lv) collideMap(q.obj.position, 0.35); if (q.dog) q.dog.position.copy(q.obj.position);
    return true;
  }
  function spawnPed(minD, o) {   // o: {type, x, z} = this kind of person, here (cft-crowd.js: friends, scenes)
    const p = o ? { x: o.x, z: o.z } : nearNew(minD);
    if (!p) return;
    const a = W.agentOn(p.x, p.z, false);
    if (!a || shut(a.sg)) return;
    a.dir = Math.random() < 0.5 ? 1 : -1;
    if (p.come) a.dir = (a.sg.x2 - a.sg.x1) * (player.pos.x - p.x) + (a.sg.z2 - a.sg.z1) * (player.pos.z - p.z) > 0 ? 1 : -1;
    a.t = a.dir > 0 ? a.t : a.sg.L - a.t;
    const side = Math.random() < 0.5 ? 1 : -1;
    a.off = a.sg.car ? side * (a.sg.w / 2 + 0.9) : side * 0.4 * Math.random();
    const look = W.randomLook(Math.random() * 1e6 | 0);
    // the street's cast: mostly strollers, plus joggers, kids, slow elders, skaters and (on roads) cyclists
    const q = !o ? Math.random() : o.type === 'kid' ? 0.15 : o.type === 'elder' ? 0.22 : 0.9;
    let type = 'walk', speed = 1.1 + Math.random() * 0.7, wheels = null;
    if (q < 0.12) { type = 'jog'; speed = 3 + Math.random() * 1.2; look.hat = look.hat || 0xff6b4a; look.bag = null; look.dress = false; }
    else if (q < 0.2) { type = 'kid'; speed = 1.5 + Math.random() * 0.8; look.h = 0.56 + Math.random() * 0.12; look.bag = null; }
    else if (q < 0.27) { type = 'elder'; speed = 0.65 + Math.random() * 0.2; look.hair = 0xd9d4cc; look.glasses = true; look.h = 0.9; }
    else if (q < 0.33) { type = 'skate'; speed = 4 + Math.random() * 1.5; wheels = 'skateboard'; look.dress = false; }
    else if (q < 0.41) { type = 'bike'; speed = 4.8 + Math.random() * 1.6; wheels = 'bike'; look.dress = false; look.hat = 0xf2b134; }
    W.crowdFor(look, type);   // most passers-by are realistic townspeople (D.CROWD_MODELS)
    if (type !== 'jog' && !wheels) W.outfitFor(look, type, o && o.outfit);   // and some of them are dressed for something (cft-street-outfits.js)
    const fig = W.person(look, true);
    let obj = fig, wm = null;
    if (wheels) { // the figure stands on (or sits over) its wheels inside a holder that does the moving
      obj = new THREE.Group();
      fig.position.y = (wheels === 'bike' ? 0.32 : 0.15) * CHAR_K;
      if (wheels === 'skateboard') fig.rotation.y = Math.PI / 2 * 0.9;
      wm = W.vehicle(wheels, CAR_TINT[Math.random() * CAR_TINT.length | 0]); wm.scale.setScalar(CHAR_K);
      obj.add(fig, wm);
    }
    const ped = { a, obj, fig, wm, speed, pause: 0, look, id: Math.random() * 1e9 | 0, dog: null, chatted: 0, type, sway: 0.3 + Math.random() * 1.9 };
    if (!o && type === 'walk' && Math.random() < 0.14) { ped.dog = W.animal('dog', [0xc8894a, 0x2b2b2b, 0xf0e6d6, 0x8a5a2b, 0xd9b38c][Math.random() * 5 | 0]); scene.add(ped.dog); }
    if (type === 'walk' && Math.random() < 0.15) ped.pause = 3 + Math.random() * 6;
    { const q = segPoint(a); obj.position.set(q.x, q.y, q.z); if (!a.sg.br && !a.sg.lv) collideMap(obj.position, 0.35); }
    scene.add(obj);
    life.peds.push(ped);
    if (!o && CROWD) CROWD.spawned(ped);
    return ped;
  }
  // what they are doing (2026-12-27, cft-crowd.js): habits while walking, errands, meetings, friends, little street scenes
  const CROWD = W.crowd = window.CFTCrowd ? window.CFTCrowd.create({ THREE, W, life, player, scene, MAT, LOW, standAt, heightAt, onStreet, paveAt, roadAt, segPoint, angDiff, tune: opts.tune && opts.tune.crowd,
    mk: () => new Merge(), G: { CYL, SPHERE, CONE, CYL8, CYL6 }, spawn: spawnPed, walkSpot: randomWalkSpot, plant: plantFeet, pin: u => { if (!u.model) { u.hip = { x: u.body.position.x, y: u.body.position.y, z: u.body.position.z }; hipsAt(u); } },
    kindAt: (x, z) => { const s = allSubs.find(q => q.reg && x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1); return s ? detKindAt(s, x, z) : null; } }) : null;
  if (CROWD) { W.poses = CROWD.poses; W.lowPoses = CROWD.low; }
  const TRAFFIC = ['car', 'car', 'car', 'car', 'suv', 'suv', 'sports', 'taxi', 'taxi', 'van', 'van', 'bus', 'truck', 'police'];
  const trafficBox = {};   // kind -> {hl, hw, h}: half length, half width, roof height (W.trafficAt)
  function spawnCar(minD) {
    const p = randomWalkSpot(player.pos.x, player.pos.z, minD, 190, LEVELS((x, z, sg) => sg.car && sg.w >= 7));
    if (!p) return;
    const a = W.agentOn(p.x, p.z, true);
    if (!a || shut(a.sg)) return;
    a.dir = Math.random() < 0.5 ? 1 : -1;
    a.t = a.dir > 0 ? a.t : a.sg.L - a.t;
    a.off = laneOff(a.sg);
    { const q = segPoint(a); for (const o of life.cars) if (Math.hypot(o.obj.position.x - q.x, o.obj.position.z - q.z) < 9 + o.box.hl) return; } // not on top of another car
    const kind = TRAFFIC[Math.random() * TRAFFIC.length | 0];
    const silly = !LOW && kind !== 'bus' && kind !== 'truck' && kind !== 'police' && Math.random() < 0.085 ? W.SILLY_CARS[Math.random() * W.SILLY_CARS.length | 0] : null;
    const obj = W.vehicle(kind, CAR_TINT[Math.random() * CAR_TINT.length | 0], { silly });
    obj.rotation.order = 'YXZ';
    const len = (kind === 'bus' ? 7.6 : kind === 'truck' || kind === 'van' ? 4.8 : 4.1) * CAR_K;
    let box = trafficBox[kind];
    if (!box) {   // measured once per kind, on one without a silly roof load
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj), big = kind === 'bus' || kind === 'truck' || kind === 'van';
      box = silly || b.isEmpty() ? { hl: len / 2, hw: 0.74, h: 1.2 } : { hl: Math.min(len * 0.54, (b.max.z - b.min.z) / 2), hw: Math.min(big ? 1.05 : 0.84, (b.max.x - b.min.x) / 2),   /* capped: the shadow under it is wider */ h: Math.min(big ? 3 : 1.7, b.max.y) };
      if (!silly) trafficBox[kind] = box;
    }
    const q = segPoint(a);
    obj.position.set(q.x, q.y, q.z); obj.rotation.y = Math.atan2(-q.ux, -q.uz);
    scene.add(obj);
    life.cars.push({ a, obj, kind, len, box, speed: 0, max: (kind === 'bus' || kind === 'truck' ? 6 : kind === 'sports' ? 11 : 7.5) + Math.random() * 4, honk: 0 });
  }
  function spawnFlock() {
    const p = randomWalkSpot(player.pos.x, player.pos.z, 25, 110, (x, z, sg) => !sg.car);
    if (!p) return;
    const n = 4 + (Math.random() * 5 | 0), birds = [];
    for (let i = 0; i < n; i++) {
      const b = W.animal(Math.random() < 0.08 ? 'duck' : 'pigeon');
      const bx = p.x + (Math.random() - 0.5) * 4, bz = p.z + (Math.random() - 0.5) * 4;
      b.position.set(bx, groundAt(bx, bz), bz);
      b.rotation.y = Math.random() * 6.28;
      scene.add(b);
      birds.push({ obj: b, vy: 0, vx: 0, vz: 0, fly: 0, t: Math.random() * 5 });
    }
    life.birds.push({ x: p.x, z: p.z, birds, gone: 0 });
  }
  function removeObj(o) {
    scene.remove(o);
    o.traverse(c => { if (c.isMesh && c.geometry && !SHARED.has(c.geometry)) c.geometry.dispose(); if (c.isSkinnedMesh && c.skeleton && c.skeleton.dispose) c.skeleton.dispose(); if (c.userData.bend) c.material.dispose(); });   // bend: a hairdo's own copy of the hair material
    for (const m of (o.userData && o.userData.flashMats) || []) m.dispose();   // the hit-flash copies (W.hitFlash)
  }
  W.removeObj = removeObj;
  W.keepGeo = g => { SHARED.add(g); return g; };   // a geometry many objects share: removeObj leaves it alone

  // Traffic lights in 3D: a pole and a three-lamp head for every road into the corner, plus zebra crossings.
  const SIG_COL = [[0xff3b30, 0x3a1210], [0xffc21f, 0x3a2c0a], [0x35e06a, 0x0d3318]].map(p => p.map(h => new THREE.Color(h)));
  function buildSignal(n) {
    const g = new THREE.Group(), ends = n.ends, cnt = ends.length;
    const poles = new THREE.InstancedMesh(PROP.sigPole, MAT.prop, cnt), lamps = new THREE.InstancedMesh(PROP.sigLamp, MAT.signal, cnt * 3);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    const zebra = new Geo(false, true), white = new THREE.Color(0xf4f1ea);
    zebra.prio = PRIO.zebra;
    zebra.layer = TL.asphalt;  // painted stripes keep the road's grain
    ends.forEach((en, i) => {
      const sg = en.sg, s = en.end === 1 ? -1 : 1;
      const ux = (sg.x2 - sg.x1) / sg.L * s, uz = (sg.z2 - sg.z1) / sg.L * s; // towards the corner
      const back = Math.min(8, sg.L * 0.8), hw = sg.w / 2;
      let x = n.x - ux * back - uz * (hw + 0.7), z = n.z - uz * back + ux * (hw + 0.7);
      if (heightAt(x, z)) { x = n.x - ux * back - uz * (hw - 0.4); z = n.z - uz * back + ux * (hw - 0.4); }
      const yaw = Math.atan2(ux, uz), gy = groundAt(x, z);
      e.set(0, yaw, 0); q.setFromEuler(e); v.set(x, gy, z); m.compose(v, q, one); poles.setMatrixAt(i, m);
      for (let k = 0; k < 3; k++) { // red on top; the head faces the cars coming in
        v.set(x - Math.sin(yaw) * 0.2, gy + 4.7 - k * 0.5, z - Math.cos(yaw) * 0.2); m.compose(v, q, one); lamps.setMatrixAt(i * 3 + k, m);
        lamps.setColorAt(i * 3 + k, SIG_COL[k][1]);
      }
      // zebra crossing in front of the stop line
      const cb = Math.min(5.5, sg.L * 0.5), cx = n.x - ux * cb, cz = n.z - uz * cb, nb = Math.max(3, Math.floor((sg.w - 1) / 1.1));
      for (let b = 0; b < nb; b++) {
        const o = (b - (nb - 1) / 2) * 1.1, ax = cx - uz * o, az = cz + ux * o, hx = -uz * 0.3, hz = ux * 0.3;
        zebra.dquad(ax - hx - ux * 1.3, az - hz - uz * 1.3, ax + hx - ux * 1.3, az + hz - uz * 1.3, ax + hx + ux * 1.3, az + hz + uz * 1.3, ax - hx + ux * 1.3, az - hz + uz * 1.3, groundAt, 0.135, white);
      }
    });
    poles.castShadow = !LOW;
    g.add(poles, lamps);
    if (!zebra.empty) { const zm = new THREE.Mesh(zebra.build(), MAT.drape); zm.receiveShadow = true; zm.renderOrder = 1; g.add(zm); }
    scene.add(g);
    n.sig.obj = g; n.sig.lamps = lamps; n.sig.last = ''; n.sig.stale = false;
  }
  function dropSignal(n) {
    if (!n.sig.obj) return;
    scene.remove(n.sig.obj);
    n.sig.obj.traverse(o => { if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    n.sig.obj = null; n.sig.lamps = null;
  }
  function updateSignals(px, pz, slow) {
    for (const n of sigList) {
      const d = Math.hypot(n.x - px, n.z - pz);
      if (slow) {
        if (n.sig.obj && (d > 330 || n.sig.stale)) dropSignal(n);
        if (!n.sig.obj && d < 280 && (terr.h0 != null || terr.off)) buildSignal(n);
      }
      if (!n.sig.obj) continue;
      const a = sigState(n, 0), b = sigState(n, 1), key = a + '' + b;
      if (key === n.sig.last) continue;
      n.sig.last = key;
      n.ends.forEach((en, i) => { const st = en.grp === 0 ? a : b; for (let k = 0; k < 3; k++) n.sig.lamps.setColorAt(i * 3 + k, SIG_COL[k][(k === 0 && st === 0) || (k === 1 && st === 1) || (k === 2 && st === 2) ? 0 : 1]); });
      n.sig.lamps.instanceColor.needsUpdate = true;
    }
  }

  // Shop signs: every place near you gets a board on its wall (or a post, when there's no wall), an awning and a
  // round blade sign you can read from down the street. The game says what goes on them: W.signInfo(place) -> {e, name, col}.
  const signs = new Map();
  // Nothing stands in front of a sign (2027-01-01, the user: "the signs are obscured by balconies and occasional other artifacts"): what
  // is built on the wall there (a balcony, a bay window, a fire escape...) is not drawn as long as the sign hangs (e.off, updateKit).
  // A balcony that goes takes the stairs up to it along. sg.zone = the sign's wall, half width and heights.
  const ON_WALL = new Set(['balcony', 'escape', 'stair', 'stairx', 'stairpad', 'ac', 'pipe', 'winbox', 'baywin', 'tooth']);
  const kitBox = k => { const g = kitPool && kitPool[k] && kitPool[k].geometry; if (!g) return null; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
  function clearFront(sg, only) {
    const Z = sg.zone; if (!Z) return; if (!kitPool) sg.late = true;
    const hide = e => { if (sg.hid.includes(e)) return; e.off = (e.off || 0) + 1; sg.hid.push(e); poolT = null; };
    for (const s of only ? [only] : allSubs) {
      if (rectDist(s, Z.x, Z.z) > 40) continue;
      if (s.trees) for (let i = 0; i < s.trees.length; i += 2) {   // no tree right in front of a shop either (it stays away for good, like one somebody cut down)
        const tx = s.trees[i], tz = s.trees[i + 1], dx = tx - Z.x, dz = tz - Z.z, out = dx * Z.nx + dz * Z.nz; if (out < 0 || out > 7.5 || Math.abs(dx * Z.ux + dz * Z.uz) > Z.hw + 1.2) continue;
        const key = propKey('tree', tx, tz); if (smashed.has(key) || cleared.has(key)) continue; cleared.add(key);
        const e = (propBuckets.get(bkey(tx, tz)) || []).find(q => q.key === key); if (e) { setInstance(e, im => { im.getMatrixAt(e.i, _sm); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(e.i, _sm); }); hideBlob(e); }
      }
      if (!s.kit) continue;
      for (const e of s.kit) {
        const n = KIT[e[0]][0]; if (!ON_WALL.has(n)) continue;
        const dx = e[1] - Z.x, dz = e[3] - Z.z, out = dx * Z.nx + dz * Z.nz; if (Math.abs(out) > 2.2 || -Math.sin(e[4]) * Z.nx - Math.cos(e[4]) * Z.nz < 0.7) continue;   // on this very wall
        const a = dx * Z.ux + dz * Z.uz, b = kitBox(e[0]), hw = b ? Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) * e[5] : 1.5; if (Math.abs(a) > hw + Z.hw) continue;
        if (b && (e[2] + b.min.y * e[6] > Z.y1 || e[2] + b.max.y * e[6] < Z.y0)) continue;
        hide(e);
        if (n === 'balcony') for (const q of s.kit) if (/^stair/.test(KIT[q[0]][0]) && q[9] === e[9]) hide(q);
      }
    }
  }
  function wallFor(pl) {
    let best = null, bd = 30;
    for (const b of buildingsNear(pl.x, pl.z, 60)) {
      if (Math.hypot(b.cx - pl.x, b.cz - pl.z) > 30 + Math.sqrt(b.area)) continue;
      const own = inRings(b.rings, pl.x, pl.z) ? 0 : 9, p = b.p, n = p.length / 2;
      for (let i = 0, k = n - 1; i < n; k = i++) {
        const x1 = p[2 * k], z1 = p[2 * k + 1], x2 = p[2 * i], z2 = p[2 * i + 1];
        const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz;
        if (L2 < 12) continue;
        let t = ((pl.pin.x - x1) * dx + (pl.pin.z - z1) * dz) / L2;
        t = Math.max(0.22, Math.min(0.78, t));
        const cx = x1 + t * dx, cz = z1 + t * dz, d = Math.hypot(cx - pl.pin.x, cz - pl.pin.z) + own;
        if (d < bd) {
          const L = Math.sqrt(L2);
          let nx = dz / L, nz = -dx / L;
          if (inRings(b.rings, cx + nx * 0.7, cz + nz * 0.7)) { nx = -nx; nz = -nz; }
          bd = d; best = { x: cx, z: cz, nx, nz, w: Math.min(4.4, L * 0.72), h: b.h, base: b.base || 0, ux: dx / L, uz: dz / L, at: t * L, L };
        }
      }
    }
    return best;
  }
  // Two shops on one wall (2026-12-16, the user: "overlapping signs flicker as one is on top then the other, should have a
  // permanent offset if they overlap"): the later board slides along the wall to a free stretch, else goes a row up, else
  // stands out further than the others. Returns {along, up, out} in metres.
  function signRoom(w, bw, top) {
    const near = [];
    for (const s of signs.values()) {
      const o = s.wall;
      if (!o || o.nx * w.nx + o.nz * w.nz < 0.96 || Math.abs((o.x - w.x) * w.nx + (o.z - w.z) * w.nz) > 0.7) continue;
      const a = (o.x - w.x) * w.ux + (o.z - w.z) * w.uz;
      if (Math.abs(a) < 14) near.push({ a, hw: s.bw / 2, y: s.top, out: s.out });
    }
    if (!near.length) return { along: 0, up: 0, out: 0 };
    const hw = bw / 2, row = bw * 0.25 + 0.25, lo = hw + 0.1 - w.at, hi = w.L - hw - 0.1 - w.at;   // how far it can slide and stay on its wall
    const free = (a, y) => near.every(q => Math.abs(q.a - a) > q.hw + hw + 0.75 || Math.abs(q.y - y) > q.hw * 0.25 + hw * 0.25 + 0.2);   // 0.75: the round sign at the board's end
    for (let r = 0; r < 4; r++) {
      const y = top + r * row;
      if (r && y > w.base0 + w.h - 0.6) break;
      for (let d = 0; d < 12; d += 0.5) for (const a of d ? [d, -d] : [0]) if ((a === 0 || (a >= lo && a <= hi)) && free(a, y)) return { along: a, up: r * row, out: 0 };
    }
    return { along: 0, up: 0, out: 0.22 + Math.max(...near.map(q => q.out)) };
  }
  // ---------------------------------------------------------------- metro stations (2026-12-25, toxic round 4: "a rumour of an entrance")
  // The map has a point for every exit (Berri-UQAM has eight, some inside houses). Here one station = ONE place in W.places with ONE
  // entrance: stairs, railing and board are one model (metroModel, built by buildSign) beside the pavement of the nearest street with
  // cars, and pl.pin is the ground at the top of its stairs, so the prompt, the guardian, the arrow and the maps all lead there.
  // pl.st = {name, base, members: [{id, x, z, base}], pl}, pl.spot = {x, z (middle of the stairs), ux, uz (out of the stairs)}.
  const stations = [];
  let stationSubs = -1;
  const PIT = { hw: 0.95, hl: 1.75, mouth: 0.95 };   // half width and length of the stairs, metres from their top step to where you stand
  const metroName = n => String(n || '').split(';')[0].replace(/\(.*?\)/g, '').replace(/^\s*(m[ée]tro|station)\s+/i, '').trim();
  const baseOf = new Map(), metroBase = n => { let b = baseOf.get(n); if (b == null) baseOf.set(n, b = metroName(n).normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')); return b; };
  const sameStation = (a, b) => { const d = Math.hypot(a.x - b.x, a.z - b.z); return d < 320 && (a.base && a.base === b.base || d < (a.base && b.base ? 50 : 90)); };
  function groupStations() {   // every exit on the loaded map tiles, joined into stations; runs only when a tile was added
    const raw = [];
    for (const s of allSubs) { const po = s.rec.po || [], t = s.tile; for (let i = 0; i < po.length; i += 4) if (po[i + 2] === 'metro') raw.push({ id: t.k + ':' + s.idx + ':' + (i / 4), x: t.ox + po[i] * t.s, z: t.oz + po[i + 1] * t.s, name: po[i + 3] || '', base: metroBase(po[i + 3]) }); }
    raw.sort((a, b) => (a.id < b.id ? -1 : 1));
    const left = new Set(raw);
    for (const r of raw) {
      if (!left.delete(r)) continue;
      const m = [r]; for (let i = 0; i < m.length; i++) for (const q of left) if (sameStation(m[i], q)) { left.delete(q); m.push(q); }
      const old = stations.filter(st => st.members.some(q => m.some(e => e.id === q.id)));
      if (old.length) {
        const st = old.find(q => q.pl && q.pl.spot) || old[0]; st.members = m; if (!st.name) nameStation(st);
        for (const o of old) if (o !== st) { if (o.pl) { if (st.pl) dropMetro(o.pl); else { st.pl = o.pl; o.pl.st = st; } } stations.splice(stations.indexOf(o), 1); }
      } else { const st = { members: m, pl: null }; nameStation(st); stations.push(st); }
    }
  }
  function nameStation(st) {   // the name most of its exits carry; its main exit is the plainest one with that name
    const n = {}; for (const q of st.members) if (q.base) n[q.base] = (n[q.base] || 0) + 1;
    st.base = Object.keys(n).sort((a, b) => n[b] - n[a] || a.length - b.length || (a < b ? -1 : 1))[0] || '';
    st.main = st.members.filter(q => q.base === st.base).sort((a, b) => a.name.length - b.name.length || (a.id < b.id ? -1 : 1))[0]; st.name = metroName(st.main.name);
  }
  function dropMetro(pl) { pl.gone = true; const i = W.places.indexOf(pl); if (i >= 0) W.places.splice(i, 1); dropSign(pl.id); }
  function stairsFit(x, z, ux, uz) {   // room for the stairs in the middle of (x, z) and for you at their top: no wall, lane, car, prop, water or steep ground
    const nx = -uz, nz = ux, y = groundAt(x, z);
    for (let a = -PIT.hl - 0.3; a <= PIT.hl + PIT.mouth + 0.8; a += 0.7) for (const c of [-1.25, 0, 1.25]) {
      const px = x + ux * a + nx * c, pz = z + uz * a + nz * c;
      if (heightAt(px, pz) || onStreet(px, pz) || carAt(px, pz, 0.3) || Math.abs(groundAt(px, pz) - y) > 0.35 || inMetro(px, pz, 0.3)) return false;
    }
    const a0 = (PIT.mouth) / 2, cx = x + ux * a0, cz = z + uz * a0, seen = new Set();
    for (const i of [-3, 3]) for (const j of [-3, 3]) { const k = bkey(cx + i, cz + j); if (seen.has(k)) continue; seen.add(k);
      for (const e of propBuckets.get(k) || []) { const dx = e.x - cx, dz = e.z - cz, m = e.k === 'bench' || e.k === 'cafe' || e.k === 'terrace' ? 1.4 : 0.7; if (!smashed.has(e.key) && Math.abs(dx * ux + dz * uz) < PIT.hl + a0 + m && Math.abs(dx * nx + dz * nz) < PIT.hw + m) return false; } }
    for (const s of allSubs) if (rectDist(s, x, z) < 1) for (const w of s.water || []) if (inRings([w.p], x, z)) return false;
    return true;
  }
  function stairsSpot(x, z, R) {   // the nearest place for them beside a street with cars, out of the way of people walking along it
    let best = null, bs = R;
    for (const s of allSubs) {
      if (!s.reg || rectDist(s, x, z) > R) continue;
      for (const sg of s.walk) {
        if (!sg.car || sg.br || sg.t === 'service' || sg.t === 'track' || sg.L < 6) continue;
        const ux = (sg.x2 - sg.x1) / sg.L, uz = (sg.z2 - sg.z1) / sg.L, hw = sg.w / 2;
        for (let k = 2; k < sg.L - 1; k += 2) for (const sd of [1, -1]) for (const [off, pen] of [[2.6, 0], [3.1, 1], [2.2, 3], [3.8, 5], [1.5, 14]]) {
          const px = sg.x1 + ux * k - uz * (hw + off) * sd, pz = sg.z1 + uz * k + ux * (hw + off) * sd, c = Math.hypot(px - x, pz - z) + pen;
          if (c >= bs) continue;
          for (const e of [1, -1]) if (stairsFit(px, pz, ux * e, uz * e)) { bs = c; best = { x: px, z: pz, ux: ux * e, uz: uz * e }; break; }
        }
      }
    }
    return best;
  }
  function settle(st) {
    const pl = st.pl, m = st.main, was = pl.pin, q = stairsSpot(m.x, m.z, 70) || stairsSpot(m.x, m.z, 160);
    if (!q) {   // no room for stairs anywhere near: after a few tries you ride from the pavement itself
      st.wait = life.t + 5; st.tries = (st.tries || 0) + 1; const w = st.tries >= 3 && W.nearestWalk(m.x, m.z, 160);
      if (w) { pl.noStairs = true; pl.pin = { x: w.x, z: w.z, yaw: w.yaw || 0 }; if (W.onMetro) W.onMetro(pl, was); st.wait = 1e12; }
      return;
    }
    pl.spot = q; const r = PIT.hl + PIT.mouth;
    pl.pin = { x: q.x + q.ux * r, z: q.z + q.uz * r, yaw: Math.atan2(-q.ux, -q.uz) };
    dropSign(pl.id); if (W.onMetro) W.onMetro(pl, was);
  }
  function metroTick(px, pz) {
    if (stationSubs !== allSubs.length) { stationSubs = allSubs.length; groupStations(); }
    for (const pl of (W.signList ? W.signList() : W.places)) {
      if (pl.kind !== 'metro' || pl.st) continue;
      if (pl.virtual) { const st = { name: pl.name, base: metroBase(pl.name), pl, members: [{ id: pl.id, x: pl.pin.x, z: pl.pin.z, base: metroBase(pl.name) }] }; st.main = st.members[0]; pl.st = st; stations.push(st); continue; }
      const st = stations.find(q => q.members.some(e => e.id === pl.id)); if (!st) continue;
      if (st.pl && !st.pl.gone) { dropMetro(pl); continue; }
      st.pl = pl; pl.st = st; pl.id = st.main.id; pl.name = st.name;
    }
    for (const st of stations) {
      if (!st.pl || st.pl.spot || life.t < (st.wait || 0) || Math.hypot(st.main.x - px, st.main.z - pz) > 230) continue;
      const near = allSubs.filter(s => rectDist(s, st.main.x, st.main.z) < 75);
      if (near.length && near.every(s => s.reg && !s.regJob && terrainReady(s))) settle(st);
    }
  }
  W.settleMetros = () => metroTick(player.pos.x, player.pos.z);
  W.stations = () => stations;
  // the station a remembered spot {id, name, x, z} belongs to (an exit of an older save counts too), or null while it isn't on the loaded map
  W.stationOf = q => { const b = { x: q.x, z: q.z, base: metroBase(q.name) }; return stations.find(st => st.members.some(e => e.id === q.id)) || stations.find(st => st.members.some(e => sameStation(e, b) || Math.hypot(e.x - q.x, e.z - q.z) < 90)) || null; };
  W.sameMetro = (a, b) => sameStation({ x: a.x, z: a.z, base: metroBase(a.name) }, { x: b.x, z: b.z, base: metroBase(b.name) });
  function inMetro(x, z, r) {   // on the stairs (or within r of them)?
    for (const st of stations) { const q = st.pl && st.pl.spot; if (!q) continue; const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < 16 && Math.abs(dx * q.ux + dz * q.uz) < PIT.hl + r && Math.abs(dz * q.ux - dx * q.uz) < PIT.hw + r) return q; }
    return null;
  }
  // the railing is solid (from the ground to the handrail): pushed out over the nearest side
  W.plats.push({ push(pos, R, footY) {
    const q = inMetro(pos.x, pos.z, R); if (!q) return false;
    if (footY != null) { const y = groundAt(q.x, q.z); if (footY > y + 1.3 || footY < y - 2) return false; }
    const dx = pos.x - q.x, dz = pos.z - q.z, a = dx * q.ux + dz * q.uz, c = dz * q.ux - dx * q.uz, ea = PIT.hl + R - Math.abs(a), ec = PIT.hw + R - Math.abs(c), a1 = ea < ec ? (a < 0 ? -1 : 1) * (PIT.hl + R) : a, c1 = ea < ec ? c : (c < 0 ? -1 : 1) * (PIT.hw + R);
    pos.x = q.x + q.ux * a1 - q.uz * c1; pos.z = q.z + q.uz * a1 + q.ux * c1; return true;
  } });
  // The stairs go down into the pavement without a hole in the ground: the shaft is drawn first, then an invisible lid at street level
  // writes only its depth, so the ground under it is never drawn over the shaft (renderOrder -3 and -2).
  let metroGeos = null;
  function metroModel(g, pl) {
    const q = pl.spot, L = PIT.hl, H = PIT.hw;
    if (!metroGeos) {
      const boxes = (list, lit) => { const P = [], N = [], C = [], col = new THREE.Color(); for (const [x, y, z, w, h, d, c] of list) { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(), a = b.attributes.position.array, n = b.attributes.normal.array; col.setHex(c); for (let i = 0; i < a.length; i += 3) { P.push(a[i] + x, a[i + 1] + y, a[i + 2] + z); N.push(n[i], n[i + 1], n[i + 2]); const k = lit ? (n[i + 1] > 0.5 ? 1 : 0.6) : 1; C.push(col.r * k, col.g * k, col.b * k); } b.dispose(); }
        const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o; };
      const shade = (c, k) => { const o = new THREE.Color(c).multiplyScalar(k); return o.getHex(); }, pit = [], n = 11;
      for (let i = 0; i < n; i++) {   // steps with a yellow edge, darker the deeper they go, between two tiled walls
        const z = L - (i + 0.5) * 2 * L / n, y = -(i + 1) * 0.15, k = Math.max(0.1, 0.8 - i * 0.07), d = 2 * L / n;
        pit.push([0, y - 0.5, z, 2 * H, 1, d, shade(0xb9b3a8, k)], [0, y + 0.012, z - d / 2 + 0.05, 2 * H, 0.03, 0.08, shade(0xffc21f, k)]);
        for (const s of [-1, 1]) pit.push([s * (H - 0.03), -0.55 - 0.12 * i, z, 0.06, 1.3 + 0.24 * i, d, shade(i % 2 ? 0xe9e2d2 : 0x8a72ff, k)]);
      }
      pit.push([0, -1.6, -L + 0.03, 2 * H, 3.4, 0.06, 0x1a1730], [0, -0.75, -L + 0.08, 1.1, 1.5, 0.05, 0xffd98a]);   // a warm light in the doorway at the bottom
      const top = [], R = 0x3b3560, Y = 0xffc21f;   // the kerb round the shaft, the panels, the handrail, two posts that carry the board
      for (const s of [-1, 1]) {
        top.push([s * (H + 0.06), -0.1, 0, 0.2, 0.55, 2 * L + 0.1, 0x8d8a94], [s * (H + 0.06), 0.56, -0.05, 0.05, 0.8, 2 * L - 0.1, R], [s * (H + 0.06), 1.05, 0, 0.11, 0.09, 2 * L + 0.1, Y]);
        for (let i = 0; i < 4; i++) top.push([s * (H + 0.06), 0.5, -L + 0.08 + i * (2 * L - 0.16) / 3, 0.1, 1.05, 0.1, R]);
        top.push([s * (H + 0.06), 1.5, L, 0.13, 3, 0.13, R]);
      }
      top.push([0, -0.1, -L - 0.05, 2 * H + 0.3, 0.55, 0.2, 0x8d8a94], [0, 0.56, -L - 0.05, 2 * H + 0.1, 0.8, 0.05, R], [0, 1.05, -L - 0.05, 2 * H + 0.2, 0.09, 0.11, Y]);
      metroGeos = { pit: boxes(pit, true), top: boxes(top), lid: new THREE.PlaneGeometry(2 * H, 2 * L).rotateX(-Math.PI / 2) };
    }
    let y = -1e9; for (const a of [-L, 0, L]) for (const c of [-H, H]) y = Math.max(y, standAt(q.x + q.ux * a - q.uz * c, q.z + q.uz * a + q.ux * c));
    g.position.set(q.x, y + 0.03, q.z); g.rotation.y = Math.atan2(q.ux, q.uz);
    const pit = new THREE.Mesh(metroGeos.pit.clone(), new THREE.MeshBasicMaterial({ vertexColors: true })), lid = new THREE.Mesh(metroGeos.lid.clone(), new THREE.MeshBasicMaterial({ colorWrite: false })), top = new THREE.Mesh(metroGeos.top.clone(), seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true })));
    pit.renderOrder = -3; lid.renderOrder = -2; lid.position.y = 0.02; top.castShadow = !LOW; top.receiveShadow = true;
    g.add(pit, lid, top); g.userData.metro = pl.id;
    W.usePiece(pit, 'metro_pit'); W.onPiece('metro_top', () => { top.material.dispose(); top.material = MAT.vc; W.usePiece(top, 'metro_top'); });   // tools/models_street.py
    W.onPiece('metro_glass', p => { const gl = new THREE.Mesh(p, metroGlass()); gl.renderOrder = 2; g.add(gl); });
  }
  const metroGlass = () => seeThrough(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.38, shininess: 90, specular: 0x99aabb, depthWrite: false }));
  function buildSign(pl, info) {
    const w = pl.kind === 'metro' ? null : wallFor(pl), g = new THREE.Group();
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const cg = c.getContext('2d');
    // a dark enamel board with a neon tube round it in the shop's colour (2026-12-15); after dark the tube and the letters
    // are brighter than white (updateLamps: signGlow), so they bloom and shine on the wet pavement
    cg.fillStyle = '#15171d'; cg.fillRect(0, 0, 512, 128);
    const gr = cg.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 512, 128);
    cg.strokeStyle = info.col; cg.lineJoin = 'round';
    for (const [w0, a] of [[16, 0.25], [9, 0.5], [4, 1]]) { cg.globalAlpha = a; cg.lineWidth = w0; cg.strokeRect(11, 11, 490, 106); }
    cg.globalAlpha = 1;
    cg.textBaseline = 'middle';
    cg.font = '78px ' + EMOJI_FONT; cg.fillText(info.e, 12, 66);
    cg.fillStyle = '#fff6e4'; cg.font = '800 54px Fredoka, Nunito, system-ui';
    cg.shadowColor = info.col; cg.shadowBlur = 18; cg.fillText(info.name, 118, 66, 368); cg.shadowBlur = 0; cg.fillText(info.name, 118, 66, 368);
    const ec = new THREE.Color(info.col).multiplyScalar(0.55);   // the board's edges take their colour from a strip of the same picture, so a sign is one draw, not two
    cg.fillStyle = '#' + ec.getHexString(); cg.fillRect(0, 0, 512, 4); cg.fillRect(0, 124, 512, 4);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const face = seeThrough(new THREE.MeshBasicMaterial({ map: tex })), edge = seeThrough(new THREE.MeshLambertMaterial({ color: ec }));
    const bw = w ? Math.max(2.4, w.w) : 3.0;
    const deep = w ? 0.5 : 0.14, board = new THREE.Mesh(new THREE.BoxGeometry(bw, bw * 0.25, deep), face);   // on a wall it is a deep light box: its face is in front of every moulding
    board.geometry.clearGroups();
    for (let i = 0, uv = board.geometry.attributes.uv; i < 16; i++) uv.setXY(i, 0.5, 0.012);   // the first 16 corners are the four edges
    const blade = W.emojiSprite(info.e, 1.25, '#ffffff', info.col); seeThrough(blade.material);
    let top0 = 0, out0 = 0, zone = null;
    if (w) {
      const gy = groundAt(w.x + w.nx * 1.2, w.z + w.nz * 1.2);
      let top = Math.max(gy + 2.9, Math.min(gy + 3.6, w.base + w.h - 0.5));
      w.base0 = w.base;
      const room = signRoom(w, bw, top);
      w.x += w.ux * room.along; w.z += w.uz * room.along; top += room.up; top0 = top; out0 = room.out;
      g.position.set(w.x + w.nx * (0.12 + room.out), gy, w.z + w.nz * (0.12 + room.out));
      g.rotation.y = Math.atan2(w.nx, w.nz);
      board.position.set(0, top - gy, 0.17);   // its face 0.5 m in front of the wall
      zone = { x: w.x, z: w.z, nx: w.nx, nz: w.nz, ux: w.ux, uz: w.uz, hw: bw / 2 + 0.9, y0: top - bw * 0.125 - 0.5, y1: top + 1.8 };
      if (w.h > 4.4 && !room.up) { // a striped awning under the board
        const aw = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.07, 1.25), seeThrough(new THREE.MeshLambertMaterial({ map: awningTex(info.col) })));
        aw.position.set(0, top - gy - bw * 0.125 - 0.42, 0.62); aw.rotation.x = 0.36; aw.castShadow = false; g.userData.aw = aw;   // a shadow only near you (updateSigns): 70 far awnings were 70 draws
        g.add(aw);
        W.onPiece('awning', () => { aw.material.dispose(); aw.geometry.dispose(); aw.material = MAT.vc; aw.geometry = W.paintedPiece('awning', info.col, 6); aw.rotation.set(0, Math.PI, 0); aw.scale.x = bw + 0.3; });
      }
      // the round one sticks out from the wall, square to it, on an arm: you read it from both ends of the street (the board is for who stands in front)
      blade.position.set(bw / 2 - 0.25, top - gy + bw * 0.125 + 0.72, 1.02);
      if (blade.material.uniforms && blade.material.uniforms.mode) {
        blade.material.uniforms.mode.value = 2; blade.scale.z = blade.scale.y; blade.rotation.y = Math.PI / 2;   // 2 = stands still (the others turn to you)
        const back = blade.clone(); back.material = blade.material; back.rotation.y = -Math.PI / 2; g.add(back); g.userData.back = back;
      }
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.1), edge); arm.position.set(blade.position.x, blade.position.y + 0.6, 0.47); arm.visible = false; g.userData.br = arm; g.add(arm);
    } else if (pl.kind === 'metro') { // the board hangs over the stairs: one model, and E works at its mouth
      metroModel(g, pl); board.position.set(0, 2.75, 1.7); board.scale.setScalar(0.8); blade.position.set(0, 3.95, 1.7);
    } else { // no wall close by (a park): a sign on two posts by the street
      const gy = groundAt(pl.pin.x, pl.pin.z);
      g.position.set(pl.pin.x, gy, pl.pin.z);
      g.rotation.y = (pl.pin.yaw || 0) + Math.PI;
      board.position.set(0, 2.5, 0);
      const posts = [];
      for (const sx of [-bw / 2 + 0.15, bw / 2 - 0.15]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 0.12), edge); post.position.set(sx, 1.25, 0); g.add(post); posts.push(post); }
      W.onPiece('sign_posts', p => { for (const q of posts) { g.remove(q); q.geometry.dispose(); } const m = new THREE.Mesh(p, MAT.vc); m.scale.x = bw / 3; m.castShadow = !LOW; g.add(m); });
      blade.position.set(0, 3.6, 0);
    }
    g.add(board, blade);
    board.castShadow = blade.castShadow = false;
    scene.add(g);
    const sg = { obj: g, tex, mats: [face, edge], pl, wall: w, bw, top: top0, out: out0, zone, hid: [] }; clearFront(sg);
    return sg;
  }
  const awnings = new Map();
  function awningTex(col) {
    if (awnings.has(col)) return awnings.get(col);
    const c = document.createElement('canvas'); c.width = 64; c.height = 8;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fdf6e8' : col; g.fillRect(i * 8, 0, 8, 8); }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter;
    awnings.set(col, t);
    return t;
  }
  function dropSign(id) {
    const s = signs.get(id);
    if (!s) return;
    scene.remove(s.obj); for (const e of s.hid) e.off--; if (s.hid.length) poolT = null;
    s.obj.traverse(o => { if (o.isMesh) { if (!SHARED.has(o.geometry)) o.geometry.dispose(); if (!Array.isArray(o.material) && o.material !== MAT.vc) o.material.dispose(); } else if (o.isSprite) o.material.dispose(); });
    s.tex.dispose(); s.mats.forEach(m => m.dispose());
    signs.delete(id);
  }
  function updateSigns(px, pz) {
    if (!W.signInfo) return;
    metroTick(px, pz);
    for (const [id, s] of signs) if (Math.hypot(s.pl.pin.x - px, s.pl.pin.z - pz) > 230 || s.pl.gone) dropSign(id);
    for (const s of signs.values()) {
      const d = Math.hypot(s.pl.pin.x - px, s.pl.pin.z - pz), aw = s.obj.userData.aw, br = s.obj.userData.br;
      s.obj.visible = d < PERF.signR; if (br) br.visible = d < 55; if (s.late && kitPool) { s.late = false; clearFront(s); }
      if (aw) { aw.visible = d < PERF.signR * 0.6; if (!LOW) aw.castShadow = d < 45; }
    }
    for (const st of stations) { const pl = st.pl, i = pl && pl.spot && !pl.gone && !signs.has(pl.id) && Math.hypot(pl.pin.x - px, pl.pin.z - pz) < 170 && W.signInfo(pl); if (i) signs.set(pl.id, buildSign(pl, i)); }   // stairs first: they never wait for a hundred shop signs
    if (signs.size >= (LOW ? 40 : 90)) return;
    const list = W.signList ? W.signList() : W.places;
    let made = 0;
    for (const pl of list) {
      if (signs.has(pl.id) || Math.hypot(pl.pin.x - px, pl.pin.z - pz) > 170 || (pl.noSign && life.t < pl.noSign) || (pl.kind === 'metro' && !pl.spot)) continue;
      const info = W.signInfo(pl);
      if (!info) { pl.noSign = life.t + 20; continue; }
      signs.set(pl.id, buildSign(pl, info));
      if (++made >= 4) break;
    }
  }
  W.signs = () => signs;
  W.refreshSign = id => dropSign(id);
  // under a shop's awning? (rain and lightning stay out)
  W.underAwning = (x, z) => { for (const s of signs.values()) { const w = s.wall; if (!w || !s.obj.userData.aw) continue; const dx = x - w.x, dz = z - w.z, b = dx * w.nx + dz * w.nz; if (b > -0.3 && b < 1.7 && Math.abs(dx * w.ux + dz * w.uz) < s.bw / 2 + 0.35) return true; } return false; };
  W.wallOf = pl => { if (pl.kind === 'metro') return null; const s = signs.get(pl.id); return s ? s.wall : wallFor(pl); };   // the wall a shop's sign hangs on: {x, z, nx, nz (outwards), ux, uz, w} or null

  // Traffic keeps its distance (2026-12-31). Every car knows its next street before the corner (c.next), so it can look round it.
  const byKey = (sg, end) => { const k = end > 0 ? 'x2T' : 'x1T'; if (!(sg[k] > life.t)) { sg[k] = life.t + 12; sg[k + 'n'] = nextSegs(end > 0 ? sg.x2 : sg.x1, end > 0 ? sg.z2 : sg.z1, sg, true).length; } return sg[k + 'n']; };   // how many streets go on from this end
  const endOf = a => a.dir > 0 ? [a.sg.x2, a.sg.z2] : [a.sg.x1, a.sg.z1];
  const pickNext = c => opts => opts.find(q => c.next && q[0] === c.next[0]) || opts[Math.random() * opts.length | 0];
  // metres of free road in front of its bumper (up to 20), along its lane and round the corner it will take
  function roomAhead(c, pt, me) {
    let room = 20; const a = c.a, left = a.sg.L - a.t, B = c.box, ry = c.obj.rotation.y, fx = -Math.sin(ry), fz = -Math.cos(ry);
    if (left < 14 && (!c.next || c.nextOf !== a.sg)) { const [x, z] = endOf(a), l = nextSegs(x, z, a.sg, true).filter(q => !shut(q[0])); c.next = l.length ? l[Math.random() * l.length | 0] : null; c.nextOf = a.sg; }
    let turn = null;
    if (left < 14 && c.next && c.nextOf === a.sg) { const t = { sg: c.next[0], dir: c.next[1], t: 0, off: laneOff(c.next[0]) }; turn = []; for (let d = 1.5; d < 9 && d < t.sg.L; d += 2.5) { t.t = d; const q = segPoint(t); turn.push([left + d, carBoxAt(q.x, q.z, q.ux, q.uz, B)]); } }
    const see = (b, still) => {
      const dx = b.x - pt.x, dz = b.z - pt.z; if (dx * dx + dz * dz > 900) return;
      const f = dx * pt.ux + dz * pt.uz, s = Math.abs(-dx * pt.uz + dz * pt.ux), cs = Math.abs(b.ux * pt.ux + b.uz * pt.uz), sn = Math.abs(b.ux * pt.uz - b.uz * pt.ux);
      const g = f - b.hl * cs - b.hw * sn - B.hl;
      if (f > 0 && g > -1.5 && g < left + B.hl && s < B.hw + b.hw * cs + b.hl * sn + 0.12) room = Math.min(room, Math.max(0, g));
      if (fx * pt.ux + fz * pt.uz < 0.97) { const f2 = dx * fx + dz * fz, s2 = Math.abs(-dx * fz + dz * fx), c2 = Math.abs(b.ux * fx + b.uz * fz), n2 = Math.abs(b.ux * fz - b.uz * fx), g2 = f2 - b.hl * c2 - b.hw * n2 - B.hl; if (f2 > 0 && g2 > -0.5 && g2 < 2.5 && s2 < B.hw + b.hw * c2 + b.hl * n2) room = Math.min(room, Math.max(0, g2)); }   // still turning: where the nose points, too
      if (turn) for (const [d, q] of turn) if (d - 2.5 < room && carHit(q, b)) { room = Math.min(room, Math.max(0, d - 2.5)); break; }
    };
    if (me) see(me);
    for (const o of life.cars) if (o !== c && Math.abs(o.obj.position.y - pt.y) < 2.5) see(trafficBoxOf(o));
    // a corner of three streets or more: who is nearer goes first
    if (left > B.hl + 2 && left < 12 && byKey(a.sg, a.dir) >= 2) {
      const [x, z] = endOf(a);
      for (const o of life.cars) {
        if (o === c || o.waiting || o.a.sg === a.sg || o.still > 2.5 || Math.abs(o.obj.position.y - pt.y) > 2.5) continue;
        const e = endOf(o.a), ol = o.a.sg.L - o.a.t; if (Math.hypot(e[0] - x, e[1] - z) > 3 || ol > 10) continue;
        if (ol < left - 0.01) { room = Math.min(room, Math.max(0, left - B.hl - 2.5)); break; }
      }
    }
    return room;
  }
  // would it stand deeper in another car there than it does now? (the last word: whatever the look ahead missed)
  function bumps(c, now, then, me) {
    const y = c.obj.position.y;
    for (let i = me ? -1 : 0; i < life.cars.length; i++) { const o = i < 0 ? null : life.cars[i]; if (o === c || (o && Math.abs(o.obj.position.y - y) > 2)) continue; const b = o ? trafficBoxOf(o) : me, h = carHit(then, b); if (h && h.d > 0.02) { const h0 = carHit(now, b); if (h.d > (h0 ? h0.d : 0) + 0.001) return true; } }
    return false;
  }
  const _look = new THREE.Vector3(), inView = o => { _look.copy(o.position).project(camera); return _look.z < 1 && Math.abs(_look.x) < 1.15 && Math.abs(_look.y) < 1.3; };

  let lifeTimer = 0, lifeSlow = 0;
  function updateLife(dt) {
    const px = player.pos.x, pz = player.pos.z;
    life.t += dt;
    lifeTimer -= dt;
    lifeSlow -= dt;
    updateSignals(px, pz, lifeSlow <= 0);
    if (lifeSlow <= 0) lifeSlow = 0.7;
    if (lifeTimer <= 0) {
      lifeTimer = 0.5;
      updateSigns(px, pz);
      for (let i = life.peds.length - 1; i >= 0; i--) {
        const p = life.peds[i];
        if (Math.hypot(p.obj.position.x - px, p.obj.position.z - pz) > 165 && !p.keep) { removeObj(p.obj); if (p.dog) removeObj(p.dog); life.peds.splice(i, 1); }
      }
      // the street is full but nobody is near you: the one furthest away makes room for somebody round the corner (nearNew)
      if (life.peds.length >= life.max * 0.8) {
        let n = 0, far = -1, fd = 80; life.peds.forEach((q, i) => { const d = Math.hypot(q.obj.position.x - px, q.obj.position.z - pz); if (d < 45) n++; if (d > fd && !q.keep && !q.ctl && !q.act && !q.lead && !q.mate) { fd = d; far = i; } });
        if (n < TW.pedsNear * loved() && far >= 0) { const q = life.peds[far]; removeObj(q.obj); if (q.dog) removeObj(q.dog); life.peds.splice(far, 1); }
      }
      for (let i = life.cars.length - 1; i >= 0; i--) {
        const c = life.cars[i];
        if (Math.hypot(c.obj.position.x - px, c.obj.position.z - pz) > 230) { removeObj(c.obj); life.cars.splice(i, 1); }
      }
      for (let i = life.birds.length - 1; i >= 0; i--) {
        const f = life.birds[i];
        if (f.gone > 4 || Math.hypot(f.x - px, f.z - pz) > 170) { f.birds.forEach(b => removeObj(b.obj)); life.birds.splice(i, 1); }
      }
      // busy by day, quieter late at night (that's when the monsters come out)
      const mul = (W.lifeMul == null ? 1 : W.lifeMul) * (1 - 0.45 * smooth(0.75, 1, W.night));
      // one new person and one car a tick once the street has a few (each is a model build: 3 + 2 at once was a hitch while
      // running, 2026-12-18 stall finder); a near-empty street (just arrived) still fills fast
      // since 2026-12-29 a person one time, a car the next: both in one frame was the stutter you felt while running
      const full = life.peds.length >= 10 && life.cars.length >= 5; life.turn = !life.turn; if (full) lifeTimer = 0.25;
      if (life.peds.length > 14) for (let k = 0; k < 2 && recyclePed(); k++);
      for (let k = 0; k < (life.peds.length < 10 ? 3 : full && life.turn && life.peds.length > 45 && life.cars.length < life.maxCars * PERF.carK * mul ? 0 : 1) && life.peds.length < life.max * mul * Math.min(1.3, loved()); k++) spawnPed(life.peds.length < 10 ? 12 : 38);
      for (let k = 0; k < (life.cars.length < 5 ? 2 : full && !life.turn ? 0 : 1) && life.cars.length < life.maxCars * PERF.carK * mul; k++) spawnCar(life.cars.length < 5 ? 35 : 70);
      if (life.birds.length < life.flocks) spawnFlock();
    }
    if (CROWD) CROWD.tick(dt);
    for (const p of life.peds) {
      const by = Math.abs(p.obj.position.x - px) < 80 && Math.abs(p.obj.position.z - pz) < 80 && !(p.a.sg.br || p.a.sg.lv);
      if (p.ctl) { if (CROWD && p.act) CROWD.drop(p); if (by && p.obj.position.y - standAt(p.obj.position.x, p.obj.position.z) < 1.2) collideMap(p.obj.position, 0.3); continue; } // the game is moving this one (a flash mob, a chase, a date)
      if (p.hold > 0) { p.hold -= dt; const seat = p.act && p.act.st === 'do' && W.lowPoses[p.act.pose]; W.animate(p.fig, 0, dt, seat ? (p.act.up ? 'cSit' : 'cGround') : p.holdPose || (p.type === 'bike' ? 'pedal' : null)); continue; }
      if (CROWD && (!p.a.sg.br || p.act) && CROWD.before(p, dt)) { if (by) collideMap(p.obj.position, 0.26); continue; }
      if (p.pause > 0) { p.pause -= dt; W.animate(p.fig, 0, dt); if (p.dog) W.animate(p.dog, 0, dt); continue; }
      if (p.type === 'walk' && Math.random() < dt * 0.01) p.pause = 2 + Math.random() * 5;
      let pt;
      if (p.a.sg.br || p.a.sg.lv) { advance(p.a, p.speed * dt, false); pt = segPoint(p.a); } else pt = walkOn(p, dt);
      { const y0 = p.obj.position.y, dy = pt.y - y0; p.obj.position.set(pt.x, Math.abs(dy) < 0.6 ? y0 + dy * Math.min(1, dt * 12) : pt.y, pt.z); }   // up a kerb in a glide, not a jump
      p.obj.rotation.y += angDiff(Math.atan2(-pt.ux, -pt.uz), p.obj.rotation.y) * Math.min(1, dt * 6);
      W.animate(p.fig, p.speed, dt, p.type === 'skate' ? 'ride' : p.type === 'bike' ? 'pedal' : null);
      if (p.wm) W.rollRide(p.wm, dt, p.speed, p.fig.userData.phase);
      if (CROWD && !p.a.sg.br) CROWD.after(p, dt);
      if (p.dog) {
        const dx = pt.x - pt.ux * 1.3 + pt.uz * 0.5, dz = pt.z - pt.uz * 1.3 - pt.ux * 0.5;
        p.dog.position.set(dx, p.a.sg.br ? pt.y : standAt(dx, dz), dz);
        p.dog.rotation.y = p.obj.rotation.y;
        W.animate(p.dog, p.speed, dt);
      }
    }
    let jam = null; const mineBox = rideBox(); if (mineBox) mineBox.y = player.pos.y;
    for (const c of life.cars) {
      const pt = segPoint(c.a), me = mineBox && Math.abs(player.pos.y - pt.y) < 2 ? mineBox : null;
      // stop for the player or a car ahead
      let block = false;
      const ah = c.len / 2 + 2, ax = pt.x + pt.ux * ah, az = pt.z + pt.uz * ah;
      if (!mineBox && Math.abs(player.pos.y - pt.y) < 2) { const dx = px - pt.x, dz = pz - pt.z, f = dx * pt.ux + dz * pt.uz; if (f > 0 && f < c.box.hl + 4.5 && Math.abs(-dx * pt.uz + dz * pt.ux) < c.box.hw + 0.9) block = true; }   // you in its lane; on the pavement beside it you are in nobody's way
      if (!block && W.trafficBlock && W.trafficBlock(ax, az, c, dt)) block = true;   // something built on the road (cft-build.js)
      const you = block, room = block ? 0 : roomAhead(c, pt, me);
      if ((you || (me && room < 2)) && c.honk <= 0 && Math.hypot(ax - px, az - pz) < 5) { c.honk = 6; W.say(c.obj, ['Beep beep!', 'Honk!', 'Coming through!', 'Hey, the road!', 'Move it, pal!', 'HOOOONK!'][Math.random() * 6 | 0], 1.6); if (W.onHonk) W.onHonk(c); }
      // traffic lights: stop at the line on red (and on yellow, unless already crossing)
      if (!block) {
        const sg = c.a.sg, node = c.a.dir > 0 ? sg.n2 : sg.n1, left = sg.L - c.a.t;
        if (node && node.sig && left < 16 && left > 6) { const st = sigState(node, c.a.dir > 0 ? sg.g2 : sg.g1); if (st === 0 || (st === 1 && left > 10)) { block = true; c.waiting = true; } }
      }
      if (!block) c.waiting = false;
      const want = block ? 0 : Math.min(c.max, Math.sqrt(12 * Math.max(0, room - 1.1)));
      const v0 = c.speed, y0 = c.ry == null ? c.obj.rotation.y : c.ry;   // c.ry: the lane's direction, without a twist from a bump
      c.speed += Math.max(-14 * dt, Math.min(5 * dt, want - c.speed));
      c.honk -= dt;
      // where a house stands out over the lane the car keeps to the middle; round a corner it glides into the new lane
      if (!c.a.sg.br && !c.a.sg.lv) { const h = c.box.hl; c.k = c.k == null ? 1 : c.k; if (boxInHouse(pt.x + pt.ux * h, pt.z + pt.uz * h, pt.ux, pt.uz, h * 1.6, c.box.hw + 0.15)) c.k = Math.max(0, c.k - dt * 2.5); else if (c.k < 1) c.k = Math.min(1, c.k + dt * 0.4); }
      c.a.off += (laneOff(c.a.sg) * (c.k == null ? 1 : c.k) - c.a.off) * Math.min(1, dt * 5);
      const sg0 = c.a.sg, d0 = c.a.dir, back = { sg: sg0, dir: d0, t: c.a.t }, keep = [c.jx, c.jz, c.ox, c.oz, c.or], from = trafficBoxOf(c); advance(c.a, c.speed * dt, true, pickNext(c));
      c.still = c.waiting || you ? 0 : c.speed < 0.6 ? (c.still || 0) + dt : Math.max(0, (c.still || 0) - dt * 4);
      if (c.still > 7 && !(c.turnT > life.t)) { c.turnT = life.t + 9; c.a.dir = -c.a.dir; c.a.t = Math.max(0, c.a.sg.L - c.a.t); c.next = null; }   // nobody gives way: it turns round
      if (c.still > 14 && (!inView(c.obj) || Math.hypot(pt.x - px, pt.z - pz) > 70)) jam = c;   // and one you can't see makes room for another
      const q = segPoint(c.a);
      if ((c.a.sg !== sg0 || c.a.dir !== d0) && dt < 0.2) { c.jx = (c.jx || 0) + pt.x - q.x + pt.ux * c.speed * dt; c.jz = (c.jz || 0) + pt.z - q.z + pt.uz * c.speed * dt; if (Math.hypot(c.jx, c.jz) > 14) c.jx = c.jz = 0; }
      if (c.jx || c.jz) { const e = Math.exp(-dt * 2.6); c.jx *= e; c.jz *= e; if (Math.abs(c.jx) + Math.abs(c.jz) < 0.02) c.jx = c.jz = 0; q.x += c.jx; q.z += c.jz; }
      c.ry = y0 + angDiff(Math.atan2(-q.ux, -q.uz), y0) * Math.min(1, dt * 5);
      if (c.hv || c.hy || c.vx || c.vz || c.vr || c.or) {   // springs after a bounce or a bump: down and up, pushed aside and back into its lane
        const h = Math.min(dt, 0.04);
        c.hy = c.hy || 0; c.ox = c.ox || 0; c.oz = c.oz || 0; c.or = c.or || 0; c.hv = c.hv || 0; c.vx = c.vx || 0; c.vz = c.vz || 0; c.vr = c.vr || 0;
        c.hv += (-c.hy * 130 - c.hv * 6) * h; c.hy = Math.max(-0.16, Math.min(0.5, c.hy + c.hv * h));
        c.vx += (-c.ox * 7 - c.vx * 3.6) * h; c.vz += (-c.oz * 7 - c.vz * 3.6) * h; c.ox += c.vx * h; c.oz += c.vz * h;
        c.vr += (-c.or * 9 - c.vr * 3.6) * h; c.or = Math.max(-0.8, Math.min(0.8, c.or + c.vr * h));
        const far = Math.hypot(c.ox, c.oz); if (far > 2.2) { c.ox *= 2.2 / far; c.oz *= 2.2 / far; }
        if (Math.abs(c.hy) + Math.abs(c.hv) + far + Math.abs(c.vx) + Math.abs(c.vz) + Math.abs(c.or) + Math.abs(c.vr) < 0.02) c.hy = c.hv = c.ox = c.oz = c.vx = c.vz = c.or = c.vr = 0;
        const ch = c.obj.userData.car && c.obj.userData.car.ch;
        if (ch) { if (c.chY == null) c.chY = ch.position.y; ch.position.y = c.chY + Math.min(0, c.hy); }   // the body sinks on its wheels...
      }
      { const y = c.ry + (c.or || 0), o = c.obj.position;
        if (c.placed && dt > 0 && bumps(c, from, carBoxAt(q.x + (c.ox || 0), q.z + (c.oz || 0), -Math.sin(y), -Math.cos(y), c.box), me)) {   // no room: it stays where it is
          Object.assign(c.a, back); [c.jx, c.jz, c.ox, c.oz, c.or] = keep; c.vx = c.vz = c.vr = 0; c.ry = y0; c.speed = Math.min(c.speed, 0.2); o.y = q.y + Math.max(0, c.hy || 0); if (dt > 0) W.rollCar(c.obj, dt, 0, 0, 0, (0 - v0) / dt * 0.3); continue;
        } }
      c.placed = true;
      c.obj.position.set(q.x + (c.ox || 0), q.y + Math.max(0, c.hy || 0), q.z + (c.oz || 0));   // ...then the whole car hops
      c.obj.rotation.y = c.ry + (c.or || 0);
      if (dt > 0) W.rollCar(c.obj, dt, c.speed, 0, -angDiff(c.ry, y0) / dt * c.speed, (c.speed - v0) / dt);
      if (AIR) wheelDust(q.x, q.y, q.z, c.obj.rotation.y, c.speed, dt, c.obj.userData.car, 0.35);
      if (c.a.sg.lv) c.obj.rotation.x = Math.atan((LV.y(c.a.sg.lv, q.x + q.ux * 1.8, q.z + q.uz * 1.8) - LV.y(c.a.sg.lv, q.x - q.ux * 1.8, q.z - q.uz * 1.8)) / 3.6);
      else c.obj.rotation.x = Math.atan((groundAt(q.x + q.ux * 1.8, q.z + q.uz * 1.8) - groundAt(q.x - q.ux * 1.8, q.z - q.uz * 1.8)) / 3.6);
    }
    if (jam) { removeObj(jam.obj); life.cars.splice(life.cars.indexOf(jam), 1); }
    for (const f of life.birds) {
      const near = Math.hypot(f.x - px, f.z - pz) < 5.5 || f.gone > 0;
      if (near && !f.gone) { f.gone = 0.01; f.birds.forEach(b => { b.fly = 1; b.vx = (Math.random() - 0.5) * 6; b.vz = (Math.random() - 0.5) * 6; b.vy = 4 + Math.random() * 3; }); W.onBirds && W.onBirds(f); }
      if (f.gone) f.gone += dt;
      for (const b of f.birds) {
        if (b.fly) { b.obj.position.x += b.vx * dt; b.obj.position.z += b.vz * dt; b.obj.position.y += b.vy * dt; b.vy += 1.5 * dt; b.obj.rotation.z = Math.sin(performance.now() / 50) * 0.3; }
        else { b.t += dt; b.obj.userData.head.rotation.x = Math.max(0, Math.sin(b.t * 3)) * 0.5; if (Math.random() < dt * 0.4) b.obj.rotation.y += (Math.random() - 0.5) * 2; }
      }
    }
  }
  W.nearestPed = function (x, z, r) {
    let best = null, bd = r;
    for (const p of life.peds) { const d = Math.hypot(p.obj.position.x - x, p.obj.position.z - z); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  W.peds = () => life.peds;
  W.holdPed = function (p, secs, pose) { p.hold = secs; p.holdPose = pose; p.obj.rotation.y = Math.atan2(player.pos.x - p.obj.position.x, player.pos.z - p.obj.position.z) + Math.PI; };

  // ---------------------------------------------------------------- input (movement + camera)
  const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  on(window, 'keydown', e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (KEYS[e.code]) { input[KEYS[e.code]] = 1; if (W.controls.enabled) e.preventDefault(); }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = true;
    if (e.code === 'Space' && W.controls.enabled) { if (!e.repeat) input.jump = true; input.hold = true; e.preventDefault(); }
  });
  on(window, 'keyup', e => {
    if (KEYS[e.code]) input[KEYS[e.code]] = 0;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = false;
    if (e.code === 'Space') input.hold = false;
  });
  on(window, 'blur', () => { input.f = input.b = input.l = input.r = 0; input.sprint = false; input.hold = false; });
  function look(dx, dy, s) { if (W.lookHook && W.lookHook(dx, dy)) return;
    if (ride.mode === 'drive') { // a hand resting on the mouse doesn't take the chase camera away: only a real sweep looks around
      const now = performance.now();
      if (now - (cam.nudgeT || 0) > 250) cam.nudge = 0;
      cam.nudgeT = now; cam.nudge = (cam.nudge || 0) + Math.hypot(dx, dy);
      if (cam.nudge < DRIVE.mouseFree && now - cam.lookT > 700) return;
    }
    cam.yaw -= dx * s; cam.pitch = Math.max(-1.25, Math.min(1.35, cam.pitch + dy * s)); cam.lookT = performance.now(); }   // below -0.2 the camera stays low and tilts up to the sky (updateCamera)
  let drag = null;
  const lockSupported = W.lockSupported = 'requestPointerLock' in canvas && !W.TOUCH;
  W.lock = function () { if (!lockSupported) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } };
  W.unlock = function () { if (document.pointerLockElement === canvas) { W.letGo = true; document.exitPointerLock(); } };   // letGo: the game did it, not Esc (cft-ui.js onLock)
  W.isLocked = () => document.pointerLockElement === canvas;
  // turn to this yaw now and keep facing it for secs even while walking (left-click bonks, 2026-12-18)
  W.faceFor = function (yaw, secs) { player.face = player.holdYaw = yaw; player.holdT = secs || 0.45; };
  on(canvas, 'mousedown', e => {
    if (!W.controls.enabled) return;
    if (lockSupported && document.pointerLockElement !== canvas && W.wantLock !== false) W.lock();
    drag = { x: e.clientX, y: e.clientY };
  });
  on(window, 'mouseup', () => { drag = null; });
  on(window, 'mousemove', e => {
    if (!W.controls.enabled) return;
    if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, 0.0024);
    else if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, 0.005); drag.x = e.clientX; drag.y = e.clientY; }
  });
  on(canvas, 'wheel', e => { e.preventDefault(); if (W.onWheel && W.onWheel(e.deltaY, e)) return; cam.dist = Math.max(2.5 * CHAR_K, Math.min(30, cam.dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12))); }, { passive: false });   // W.onWheel: cft-aim (shooters)
  // Touch: left half = joystick, right half = look. The game supplies the joystick elements.
  const touches = {};
  W.touchUI = { joy: null, knob: null };
  on(canvas, 'touchstart', e => {
    if (!W.controls.enabled) return;
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth * 0.45 && !Object.values(touches).some(v => v.joy)) {
        touches[t.identifier] = { joy: true, ox: t.clientX, oy: t.clientY };
        const j = W.touchUI.joy;
        if (j) { j.style.display = 'block'; j.style.left = t.clientX / W.uiK + 'px'; j.style.top = t.clientY / W.uiK + 'px'; }
      } else touches[t.identifier] = { joy: false, x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  on(canvas, 'touchmove', e => {
    for (const t of e.changedTouches) {
      const s = touches[t.identifier];
      if (!s) continue;
      if (s.joy) {
        let dx = t.clientX - s.ox, dy = t.clientY - s.oy;
        const d = Math.hypot(dx, dy), max = 55 * W.uiK;
        if (d > max) { dx *= max / d; dy *= max / d; }
        input.jx = dx / max; input.jy = -dy / max;
        if (W.touchUI.knob) W.touchUI.knob.style.transform = 'translate(' + dx / W.uiK + 'px,' + dy / W.uiK + 'px)';
      } else { look(t.clientX - s.x, t.clientY - s.y, 0.006); s.x = t.clientX; s.y = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const endTouch = e => {
    for (const t of e.changedTouches) {
      const s = touches[t.identifier];
      if (s && s.joy) { input.jx = input.jy = 0; if (W.touchUI.joy) W.touchUI.joy.style.display = 'none'; if (W.touchUI.knob) W.touchUI.knob.style.transform = ''; }
      delete touches[t.identifier];
    }
  };
  on(canvas, 'touchend', endTouch);
  on(canvas, 'touchcancel', endTouch);

  // ---------------------------------------------------------------- origin, frame, maps
  W.setOrigin = function (lat, lon) {
    gen++;
    for (const s of allSubs) if (s.group) dropSub(s);
    for (const t of tiles.values()) if (t.ph) dropSub({ group: t.ph });   // stand-in ground of failed tiles
    tiles.clear(); allSubs = []; jobs.clear(); inflight = 0; detCells.clear(); detKey = '';
    gsMap = gsA = null; buckets.clear(); upBuckets.clear(); nameBuckets.clear(); hchunks.clear(); rchunks.clear(); pchunks.clear(); lchunks.clear(); cchunks.clear(); stoopB.clear(); segBuckets.clear();
    terr.tiles.clear(); terr.src.clear(); nodes.clear(); terr.inflight = 0; terr.h0 = null; terr.off = false; terr.minY = 0;
    W.places.length = 0; W.placeIds.clear(); stations.length = 0; stationSubs = -1;
    boro.tiles.clear(); boro.pts.length = 0; boro.stale.clear();
    for (const n of sigList) dropSignal(n);
    snodes.clear(); sigList.length = 0; carBuckets.clear(); propBuckets.clear(); wayNet = wayJob = null; wayIdle = 0;
    for (const id of [...signs.keys()]) dropSign(id);
    for (const p of life.peds) { removeObj(p.obj); if (p.dog) removeObj(p.dog); }
    for (const c of life.cars) removeObj(c.obj);
    for (const f of life.birds) f.birds.forEach(b => removeObj(b.obj));
    life.peds = []; life.cars = []; life.birds = []; if (CROWD) CROWD.reset();
    origin = { lat, lon, gx0: TM.lonToX(lon), gy0: TM.latToY(lat), M: 40075016.686 * Math.cos(lat * Math.PI / 180) / (1 << TM.Z) };
    CULL.radius = origin.M / TM.SUB * 0.75 + 60; // a sub-tile's half diagonal, plus room for hills
    W.origin = origin; newWater(); newLevels();
    // hills: the tile under home first (its height is the world's y = 0)
    const [hx, hy] = to15(0, 0);
    terr.hx = hx; terr.hy = hy; terr.homeKey = Math.floor(hx) + '/' + Math.floor(hy);
    requestTerrain(Math.floor(hx), Math.floor(hy));
  };
  W.toXZ = (lat, lon) => ({ x: (TM.lonToX(lon) - origin.gx0) * origin.M, z: (TM.latToY(lat) - origin.gy0) * origin.M });
  W.toLL = (x, z) => ({ lat: TM.yToLat(origin.gy0 + z / origin.M), lon: TM.xToLon(origin.gx0 + x / origin.M) });
  W.pump = (budget) => { if (origin) pumpTiles(player.pos.x, player.pos.z, budget == null ? 6 : budget); };
  W.pumpAt = (x, z, budget) => { if (origin) pumpTiles(x, z, budget); };

  let snapReq = null;
  // Renders now and returns a small JPEG (data URL) of the view
  W.snapshot = (w, h) => new Promise(res => { snapReq = { w: w || 320, h: h || 180, res }; updateCamera(0.016); updateSky(0); draw(); takeSnap(); });
  function takeSnap() {
    if (!snapReq) return;
    const c = document.createElement('canvas'); c.width = snapReq.w; c.height = snapReq.h;
    const g = c.getContext('2d'), sw = canvas.width, sh = canvas.height, ar = c.width / c.height;
    let cw = sw, chh = sw / ar; if (chh > sh) { chh = sh; cw = sh * ar; }
    g.drawImage(canvas, (sw - cw) / 2, (sh - chh) / 2, cw, chh, 0, 0, c.width, c.height);
    const r = snapReq; snapReq = null;
    try { r.res(c.toDataURL('image/jpeg', 0.72)); } catch (e) { r.res(null); }
  }
  // ---------------------------------------------------------------- ground detail: grass tufts + pebbles (2026-11-27)
  // The user: "The floor also looks kind of flat. we need to make sure there is some 3d texture to it, small grass small
  // pebbles". Real geometry near you: tufts of grass blades that sway in the wind on lawns, parks, woods and yards, and
  // pebbles on yards, woods, sand and playgrounds. Never on roads, pavements, plazas, water or inside buildings.
  // The ground is cut into DET_CELL cells; each cell's instances are worked out once (seeded by the cell, so they don't
  // move when you come back) as soon as every sub-tile under it is built, and cached (DET_KEEP cells). Two InstancedMeshes
  // (one draw call each) are refilled from the cells within DET_R whenever you cross into another cell; tufts and pebbles
  // shrink to nothing over the last DET_FADE metres so the edge doesn't pop. Off on low quality. W.groundDetail() = stats.
  let DET_R = 32;
  const DET_CELL = 8, DET_FADE = 8, DET_KEEP = 400, DET_GRASS_MAX = 26000, DET_PEB_MAX = 7000;
  // per kind: [tufts, pebbles] per cell (64 m²), tuft height range, the pebble palette
  const DET_KIND = {
    grass: [420, 6, 0.17, 0.33], park: [420, 6, 0.17, 0.33], cemetery: [360, 10, 0.12, 0.24], pitch: [520, 0, 0.06, 0.1],
    wood: [300, 40, 0.16, 0.34], yard: [240, 14, 0.09, 0.2], sand: [0, 60, 0, 0], playground: [12, 50, 0.08, 0.14],
  };
  const DET_PEB_COL = { sand: [0xcdbb93, 0xb8a37a, 0xe0d2b0, 0x9c8b6a], playground: [0xcdbb93, 0xa89574, 0x8f8a80], wood: [0x6b5a48, 0x7d7468, 0x5a5048, 0x8a7a62], def: [0xb3ada2, 0x9b958b, 0xc4bdb0, 0x8d867c, 0xb8a98f] };
  const DET_GRASS_COL = { wood: [0x668b45, 0x7b9a50, 0x8f9a50], pitch: [0x6cac50, 0x78b65a], yard: [0x9db865, 0xb0bf72, 0xbdc27c, 0x94b05c], def: [0x86bb5c, 0x98c868, 0xa8cc70, 0x7cb052] };
  let detGrass = null, detPeb = null, detMat = null, detSmall = null;
  const DET_SMALL_MAX = 2600;
  // flowers, clover, fallen leaves per cell; their colours (2026-12-24)
  const DET_SMALL = { grass: [16, 40, 6], park: [20, 40, 10], cemetery: [12, 30, 14], wood: [8, 26, 60], yard: [12, 34, 16], playground: [2, 4, 4], pitch: [3, 12, 0] };
  const DET_SMALL_COL = [[0xffffff, 0xffe05a, 0xf6a6d0, 0xb79cf2, 0xffffff, 0xff8f6a, 0xfff3b8], [0x5f9a48, 0x6faa50, 0x4f8a40], [0xc9803a, 0xa8602e, 0xd9a545, 0x9a4a30, 0x8a9a48, 0xb5653a]];
  const detCells = new Map(), detUniforms = { uTime: { value: 0 }, uPush: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4(0, 0, 1, 0)) } };
  let detKey = '', detT = 0, detPending = 0;
  function detailMeshes() {
    if (detGrass) return;
    // a clump (2026-12-24, was 9 stiff spikes): 6 thin blades that bend outwards, half of them jointed, a little darker at the
    // root; normals mostly up, tipped outwards for a soft roundness. Vertex colours are light, the instance colour gives the green.
    const pos = [], col = [], nrm = [], dark = new THREE.Color(0xb7bf9c), tip = new THREE.Color(0xfffdea), mid = dark.clone().lerp(tip, 0.6);
    for (let b = 0; b < 6; b++) {
      const a = b * 2.39996, r = 0.02 + (b / 6) * 0.12, lean = 0.10 + (b % 3) * 0.09, w = 0.017, h = 0.55 + ((b * 5) % 7) * 0.075, ca = Math.cos(a), sa = Math.sin(a), cx = ca * r, cz = sa * r, px = -sa * w, pz = ca * w;
      const mx = cx + ca * lean * 0.35, mz = cz + sa * lean * 0.35, my = h * 0.55, tx = cx + ca * lean * 1.5, tz = cz + sa * lean * 1.5;
      const A = [cx - px, 0, cz - pz], B = [cx + px, 0, cz + pz], C = [mx + px * 0.8, my, mz + pz * 0.8], D = [mx - px * 0.8, my, mz - pz * 0.8], T = [tx, h, tz];
      for (const [v, c] of b % 2 ? [[A, dark], [B, dark], [T, tip]] : [[A, dark], [B, dark], [C, mid], [A, dark], [C, mid], [D, mid], [D, mid], [C, mid], [T, tip]]) { pos.push(...v); col.push(c.r, c.g, c.b); nrm.push(ca * 0.3, 0.95, sa * 0.3); }
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    gg.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    detMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    detMat.onBeforeCompile = sh => {   // wind: the tips sway, each tuft a little out of step with its neighbours
      sh.uniforms.uTime = detUniforms.uTime; sh.uniforms.cftGale = TREEU.cftGale; sh.uniforms.uPush = detUniforms.uPush;
      sh.vertexShader = 'uniform float uTime; uniform vec4 uPush[5];\n' + GUST + INST + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float detH = clamp(position.y, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec4 detP = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 detP = vec4(0.0);
        #endif
        float detPh = detP.x * 0.37 + detP.z * 0.23;
        transformed.x += sin(uTime * 1.7 + detPh) * 0.12 * detH * detH;
        transformed.z += cos(uTime * 1.3 + detPh * 1.3) * 0.09 * detH * detH;
        #ifdef USE_INSTANCING
        {   // the gust lays it over; feet and wheels part it (uPush: x, z, how wide, how hard)
          float detT = length(instanceMatrix[1].xyz) * detH, gu = cftGust(detP.xz); vec3 w = vec3(cftGale.x, 0.0, cftGale.y) * gu * detT * (0.55 + 0.15 * sin(uTime * 5.0 + detPh * 3.0)); w.y -= gu * detT * 0.18;
          for (int i = 0; i < 5; i++) { vec2 dv = detP.xz - uPush[i].xy; float l = length(dv), q = (1.0 - smoothstep(uPush[i].z * 0.25, uPush[i].z, l)) * uPush[i].w; w.xz += dv / max(l, 0.05) * q * detT * 0.95; w.y -= q * detT * 0.62; }
          transformed += cftIn(w, instanceMatrix);
        }
        #endif`);
      // double-sided, but both sides lit from above: three would turn the back face's normal down (black blades)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
    };
    detMat.customProgramCacheKey = () => 'cft-grass';
    greyify(detMat, 'b');   // grey like the trees until the block's nature comes back (colour blocks)
    detGrass = new THREE.InstancedMesh(gg, detMat, DET_GRASS_MAX);
    const pg = new THREE.IcosahedronGeometry(1, 0), pa = pg.attributes.position;   // small rounded stones (they were black boulders)
    for (let i = 0; i < pa.count; i++) { const q = 1 + (hash(Math.round(pa.getX(i) * 50) * 31 + Math.round(pa.getY(i) * 50) * 17 + Math.round(pa.getZ(i) * 50)) - 0.5) * 0.22; pa.setXYZ(i, pa.getX(i) * q, pa.getY(i) * q, pa.getZ(i) * q); }
    for (let i = 0; i < pa.count; i++) { const l = Math.hypot(pa.getX(i), pa.getY(i), pa.getZ(i)); pg.attributes.normal.setXYZ(i, pa.getX(i) / l, pa.getY(i) / l * 0.6 + 1.1, pa.getZ(i) / l); }
    const pm = greyify(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'b');   // nature, like the grass
    detPeb = new THREE.InstancedMesh(pg, pm, DET_PEB_MAX);
    // small things in the grass: [flower heads, clover, fallen leaves], flat little shapes that take the instance colour
    const flat = (f, y0) => { const P = [], C = [], N = []; f((x1, y1, z1, x2, y2, z2, x3, y3, z3, c) => { P.push(x1, y1, z1, x2, y2, z2, x3, y3, z3); for (let k = 0; k < 3; k++) { C.push(c, c, c); N.push(0, 1, 0); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
    const SHAPES = [
      flat(t => { for (let k = 0; k < 6; k++) { const a = k * 1.047, c = k % 2 ? 1 : 0.9; t(0, 1, 0, Math.cos(a - 0.42) * 0.3, 1.09, Math.sin(a - 0.42) * 0.3, Math.cos(a + 0.42) * 0.3, 1.09, Math.sin(a + 0.42) * 0.3, c); } t(-0.09, 1.07, -0.06, 0.09, 1.07, -0.06, 0, 1.07, 0.1, 0.55); t(-0.02, 0, 0, 0.02, 0, 0, 0, 1, 0, 0.42); }),
      flat(t => { for (let q = 0; q < 4; q++) { const ox = Math.cos(q * 2.2) * 0.75 * (q ? 1 : 0), oz = Math.sin(q * 2.2) * 0.75 * (q ? 1 : 0), y = 0.55 + (q % 2) * 0.3; for (let k = 0; k < 3; k++) { const a = k * 2.094 + q, c = 0.88 + (k % 2) * 0.12, u = (r, d) => [ox + Math.cos(a + d) * r, y + r * 0.18, oz + Math.sin(a + d) * r]; t(ox, y, oz, ...u(0.42, -0.6), ...u(0.5, 0), c); t(ox, y, oz, ...u(0.5, 0), ...u(0.42, 0.6), c * 0.9); } } }),
      flat(t => { t(-1, 0.1, 0, 0, 0.35, -0.55, 0, 0.1, 0, 1); t(0, 0.35, -0.55, 1, 0.3, 0, 0, 0.1, 0, 0.92); t(-1, 0.1, 0, 0, 0.1, 0, 0, 0.3, 0.55, 0.84); t(0, 0.1, 0, 1, 0.3, 0, 0, 0.3, 0.55, 0.78); }),
    ];
    detSmall = SHAPES.map(g => new THREE.InstancedMesh(g, detMat, DET_SMALL_MAX));
    for (const m of detSmall) m.setColorAt(0, _c.set(0xffffff));
    for (const m of [detGrass, detPeb, ...detSmall]) { m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    detGrass.setColorAt(0, _c.set(0xffffff)); detPeb.setColorAt(0, _c.set(0xffffff));   // creates instanceColor
    detGrass.instanceColor.setUsage(THREE.DynamicDrawUsage); detPeb.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  // What the ground is at (x, z) in sub-tile s: 'water' / 'plaza' / an AREA kind / 'yard' (bare terrain) / null (built on)
  const DET_PRI = { water: 9, plaza: 8, sand: 7, playground: 7, pitch: 6, cemetery: 5, park: 4, grass: 4, wood: 3 };
  function detKindAt(s, x, z) {
    let best = null, bp = -1;
    for (const a of s.water.length ? s.water.concat(s.areas) : s.areas) {
      if (!a.bb) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < a.p.length; i += 2) { x0 = Math.min(x0, a.p[i]); x1 = Math.max(x1, a.p[i]); z0 = Math.min(z0, a.p[i + 1]); z1 = Math.max(z1, a.p[i + 1]); } a.bb = [x0, x1, z0, z1]; a.rings = a.hs ? [a.p].concat(a.hs) : [a.p]; }
      if (x < a.bb[0] || x > a.bb[1] || z < a.bb[2] || z > a.bb[3]) continue;
      const pr = DET_PRI[a.k] || 1;
      if (pr > bp && inRings(a.rings, x, z)) { best = a.k; bp = pr; }
    }
    return best || 'yard';
  }
  const detHash = (i, j) => { let h = Math.imul(i * 73856093 ^ j * 19349663, 0x9e3779b1); return () => { h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
  function detCell(ci, cj) {   // { g: [x, y, z, yaw, s, colour, ...], p: [...] } or null while the sub-tiles under it aren't built
    const x0 = ci * DET_CELL, z0 = cj * DET_CELL, x1 = x0 + DET_CELL, z1 = z0 + DET_CELL;
    const subs = allSubs.filter(s => s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1);
    if (!subs.length || subs.some(s => !s.group || !s.reg)) return null;
    const rnd = detHash(ci, cj), g = [], p = [];
    const kindOf = (x, z) => { const s = subs.find(q => x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1); return s ? detKindAt(s, x, z) : null; };
    const clear = (x, z) => !heightAt(x, z) && !roadAt(x, z) && !paveAt(x, z);
    // a few probes say what is in the cell: an empty city block costs almost nothing
    const probe = new Set();
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) { const x = x0 + u * DET_CELL, z = z0 + v * DET_CELL; if (clear(x, z)) probe.add(kindOf(x, z)); }
    const maxG = Math.max(0, ...[...probe].map(k => (DET_KIND[k] || [0, 0])[0])), maxP = Math.max(0, ...[...probe].map(k => (DET_KIND[k] || [0, 0])[1]));
    for (let n = 0; n < maxG + maxP; n++) {
      const x = x0 + rnd() * DET_CELL, z = z0 + rnd() * DET_CELL, r1 = rnd(), r2 = rnd(), r3 = rnd();
      if (!clear(x, z)) continue;
      const k = kindOf(x, z), d = DET_KIND[k];
      if (!d) continue;
      const lift = Math.max(AREA[k] ? AREA[k][1] + 0.03 : 0, roadLift(x, z)), y = groundAt(x, z) + lift;
      if (n < maxG) {
        if (r1 * maxG > d[0]) continue;   // this kind has fewer tufts than the cell's densest kind
        const pal = DET_GRASS_COL[k] || DET_GRASS_COL.def;
        g.push(x, y - 0.01, z, r2 * 6.283, d[2] + (d[3] - d[2]) * r3, pal[Math.floor(r2 * pal.length) % pal.length]);
      } else {
        if (r1 * maxP > d[1]) continue;
        const pal = DET_PEB_COL[k] || DET_PEB_COL.def;
        p.push(x, y, z, r2 * 6.283, 0.012 + r3 * r3 * r3 * 0.042, pal[Math.floor(r3 * 97) % pal.length]);
      }
    }
    // drifts: flowers and clover grow in patches (one centre per cell and kind), leaves lie anywhere
    const q = [[], [], []], sd = [...probe].map(k => DET_SMALL[k]).filter(Boolean);
    if (sd.length) for (let t = 0; t < 3; t++) {
      const cnt = Math.max(...sd.map(e => e[t])), ccx2 = x0 + rnd() * DET_CELL, ccz2 = z0 + rnd() * DET_CELL, tone = Math.floor(rnd() * 97);
      for (let n = 0; n < cnt; n++) {
        const w = t < 2 && n % 4 ? 1.7 : 0, a = rnd() * 6.283, r = Math.sqrt(rnd()) * w, x = w ? ccx2 + Math.cos(a) * r : x0 + rnd() * DET_CELL, z = w ? ccz2 + Math.sin(a) * r : z0 + rnd() * DET_CELL, h = rnd();
        if (!clear(x, z)) continue;
        const k = kindOf(x, z);
        if (!DET_SMALL[k] || n > DET_SMALL[k][t]) continue;
        const pal = DET_SMALL_COL[t];
        q[t].push(x, groundAt(x, z) + (AREA[k] ? AREA[k][1] + 0.03 : 0) + 0.004, z, a, t === 0 ? 0.11 + h * 0.09 : t === 1 ? 0.055 + h * 0.035 : 0.045 + h * 0.03, pal[(t === 0 && n % 4 ? tone : Math.floor(h * 97)) % pal.length]);
      }
    }
    // the foot of a wall: longer grass and a few flowers the mower never reaches (2026-12-27)
    for (const b of new Set([].concat(...[[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(c => buckets.get(bkey(c[0], c[1])) || [])))) {
      if (b.gone || b.x0 > x1 || b.x1 < x0 || b.z0 > z1 || b.z1 < z0) continue;
      const P = b.p, m = P.length / 2;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, ax = P[2 * i], az = P[2 * i + 1], dx = P[2 * j] - ax, dz = P[2 * j + 1] - az, L = Math.hypot(dx, dz); if (L < 1) continue;
        const ux = dx / L, uz = dz / L, cnt = Math.ceil(L * 5);
        for (let t = 0; t < cnt; t++) {   // a hash of the wall, so neighbouring cells agree
          const r1 = hash(t * 7 + Math.round(ax * 3) + i), r2 = hash(t * 11 + Math.round(az * 5) + 3), a = (t + r1) / cnt * L, d = 0.1 + r2 * r2 * 0.42, x = ax + ux * a - uz * d, z = az + uz * a + ux * d;
          if (x < x0 || x >= x1 || z < z0 || z >= z1 || hash(Math.floor(a / 1.7) + Math.round(ax) + i * 5) < 0.28 || !clear(x, z) || stoopB.size && stoopAt(x, z) > -1e9) continue;
          const k = kindOf(x, z); if (!DET_KIND[k] || !DET_KIND[k][0]) continue;
          const y = groundAt(x, z) + Math.max(AREA[k] ? AREA[k][1] + 0.03 : 0, roadLift(x, z)), pal = DET_GRASS_COL[k] || DET_GRASS_COL.def;
          g.push(x, y - 0.01, z, r1 * 6.283, 0.2 + r1 * 0.24, pal[Math.floor(r2 * 97) % pal.length]);
          if (t % 9 === 4) q[0].push(x, y, z, r1 * 6.283, 0.2 + r2 * 0.16, DET_SMALL_COL[0][Math.floor(hash(Math.round(ax + az)) * 97 + (r1 > 0.7 ? 1 : 0)) % DET_SMALL_COL[0].length]);
        }
      }
    }
    return { g, p, q };
  }
  const _dq = new THREE.Quaternion(), _dy = new THREE.Vector3(0, 1, 0), _dv = new THREE.Vector3(), _ds = new THREE.Vector3(), _dm = new THREE.Matrix4(), _de = new THREE.Euler();
  function detFill(px, pz) {
    const ci0 = Math.floor((px - DET_R) / DET_CELL), ci1 = Math.floor((px + DET_R) / DET_CELL), cj0 = Math.floor((pz - DET_R) / DET_CELL), cj1 = Math.floor((pz + DET_R) / DET_CELL);
    let ng = 0, np = 0, made = 0; const ns = [0, 0, 0];
    detPending = 0;
    const put = (mesh, arr, i, max, cnt, peb) => {
      for (let k = 0; k < arr.length && cnt < max; k += 6) {
        const x = arr[k], z = arr[k + 2], d = Math.hypot(x - px, z - pz);
        if (d > DET_R) continue;
        const f = Math.min(1, (DET_R - d) / DET_FADE), sc = arr[k + 4] * (f * f * (3 - 2 * f));
        if (sc < 0.004) continue;
        if (peb) { _de.set(arr[k + 3], arr[k + 3] * 1.7, arr[k + 3] * 0.6); _dq.setFromEuler(_de); _ds.set(sc, sc * (0.45 + (arr[k + 3] % 1) * 0.35), sc * (0.8 + (arr[k + 3] % 0.5))); }
        else { _dq.setFromAxisAngle(_dy, arr[k + 3]); _ds.set(sc * 1.1, sc, sc * 1.1); }
        _dm.compose(_dv.set(x, arr[k + 1], z), _dq, _ds);
        mesh.setMatrixAt(cnt, _dm);
        mesh.setColorAt(cnt, _c.set(arr[k + 5]));
        cnt++;
      }
      return cnt;
    };
    for (let cj = cj0; cj <= cj1; cj++) for (let ci = ci0; ci <= ci1; ci++) {
      const cx = (ci + 0.5) * DET_CELL, cz = (cj + 0.5) * DET_CELL;
      if (Math.hypot(Math.max(Math.abs(cx - px) - DET_CELL / 2, 0), Math.max(Math.abs(cz - pz) - DET_CELL / 2, 0)) > DET_R) continue;
      const key = ci + ',' + cj;
      let c = detCells.get(key);
      if (!c) {
        if (made >= 40) { detPending++; continue; }   // at most 40 new cells per fill: the rest next time
        c = detCell(ci, cj); made++;
        if (!c) { detPending++; continue; }
        detCells.set(key, c);
        if (detCells.size > DET_KEEP) detCells.delete(detCells.keys().next().value);
      }
      ng = put(detGrass, c.g, 0, DET_GRASS_MAX, ng, false);
      np = put(detPeb, c.p, 0, DET_PEB_MAX, np, true);
      detSmall.forEach((m, t) => { ns[t] = put(m, c.q[t], 0, DET_SMALL_MAX, ns[t], false); });
    }
    detSmall.forEach((m, t) => { m.count = ns[t]; m.visible = ns[t] > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    detGrass.count = ng; detPeb.count = np;
    detGrass.instanceMatrix.needsUpdate = detPeb.instanceMatrix.needsUpdate = true;
    if (detGrass.instanceColor) detGrass.instanceColor.needsUpdate = true;
    if (detPeb.instanceColor) detPeb.instanceColor.needsUpdate = true;
  }
  // who bends the grass: you (or your car) and the four nearest people, figments or animals
  const near5 = [];
  function pushGrass(dt) {
    const L = detUniforms.uPush.value, p = player.pos, low = player.grounded || ride.mode === 'drive' ? 1 : 0, you = L[0];
    you.x = p.x; you.y = p.z; you.z = ride.mode === 'drive' ? 2.1 : 0.62 * Math.max(1, W.bigK || 1); you.w += (low - you.w) * Math.min(1, dt * 12);
    near5.length = 0;
    const add = (x, z, r) => { const d = Math.hypot(x - p.x, z - p.z); if (d < DET_R) near5.push([d, x, z, r]); };
    for (const q of life.peds) add(q.obj.position.x, q.obj.position.z, 0.5);
    if (W.foes) for (const m of W.foes()) if (!m.dead && !(m.alt > 0.6)) add(m.x, m.z, Math.min(3, 0.4 + (m.r || 0.5)));
    near5.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < 5; i++) { const q = near5[i - 1], v = L[i]; if (q) v.set(q[1], q[2], q[3], 1); else v.w = 0; }
  }
  function updateDetail(dt) {
    if (DET_R !== PERF.detailR) { DET_R = PERF.detailR; detKey = ''; }
    if (LOW || W.detailOff || DET_R <= 0) { if (detGrass) { detGrass.count = detPeb.count = 0; for (const m of detSmall) m.count = 0; } return; }
    detUniforms.uTime.value += dt; pushGrass(dt);
    detailMeshes();
    const px = player.pos.x, pz = player.pos.z, key = Math.floor(px / 4) + ',' + Math.floor(pz / 4);
    detT -= dt;
    if (key !== detKey || (detPending && detT <= 0)) { detKey = key; detT = 0.5; detFill(px, pz); }
  }
  W.groundDetail = () => ({ grass: detGrass ? detGrass.count : 0, pebbles: detPeb ? detPeb.count : 0, cells: detCells.size, pending: detPending });
  // tools/live/perfrun.js sets W.__perfMark: then every step of the frame is timed (stall hunting); otherwise free
  const PM = (k, f) => { if (!W.__perfMark) return f(); const t = performance.now(); f(); W.__perfMark(k, performance.now() - t); };
  W.frame = function (dt, opts) {
    if (!origin) return;
    opts = opts || {};
    if (opts.simulate !== false) PM('player', () => updatePlayer(dt));
    PM('tiles', () => pumpTiles(player.pos.x, player.pos.z, opts.budget || 6));
    const you = dt; if (opts.still) dt = 1e-5;   // time stands still for everybody but you (cft-focus.js)
    if (opts.life !== false) PM('life', () => updateLife(dt));
    if (W.afterLife) W.afterLife(dt);   // cft-wacky.js: moves you, people and cars about once everyone has been placed
    updateFollowers(dt);
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.t -= dt; if (b.t <= 0 || (b.hush && !(W.hushGate || W.sayGate)(b.obj))) { b.obj.remove(b.sp); b.sp.material.dispose(); bubbles.splice(i, 1); } }
    updateFx(dt);
    updateArcs(dt);
    updateSmash(dt);
    { const G = TREEU.cftGale.value, a = 0.65 + 0.5 * Math.sin(TREEU.uWind.value * 0.013); TREEU.uWind.value += dt; G.x = Math.cos(a); G.y = Math.sin(a); G.z = TREEU.uWind.value; G.w = STILL || !FXO.gust ? 0 : 0.6 + 0.5 * Math.max(W.rain || 0, rainNow); }
    PM('lod', () => updateLod(dt));
    PM('detail', () => updateDetail(dt));
    updateCamera(you);
    if (W.afterCamera) W.afterCamera(dt);   // the mission arrow (cft-game.js): placed once you and the camera stand where they will be drawn
    PM('sky', () => updateSky(dt));
    PM('air', () => updateAir(dt));
    if (opts.render === false) return;
    PM('blobs', () => updateBlobs());
    PM('draw', () => draw(true));
  };
  // every frame goes through here: post-processing on high quality, else straight to the screen
  let lastSync = 0, capeT = 0;
  // ---------------------------------------------------------------- the quality governor (2026-11-27)
  // Frame times are averaged; ~2 s of frames under 45 fps steps one level down, ~8 s over 57 fps one level up (never sooner
  // than 6 s after a change, so it doesn't flicker). Per level: render resolution (pixel ratio cap), how often the shadow
  // map is redrawn, how far shadows reach, ambient occlusion (post level), grass radius, how far realistic people are
  // drawn and cast shadows, and how many people walk around. Settings > Quality "low" still means LOW (no shadows at all).
  // W.perf() = the state; W.setPerf(n) pins a level (tests, the play-test panel); W.setPerf(null) lets it adapt again.
  // 2026-12-24: six levels behind four names in the graphics panel (cft-ui.js U.gfxPanel, W.setGfx). k scales every distance
  // at which a model swaps for a lighter one or goes (updatePools); extraR = balconies and fire escapes; treeR / treeN =
  // the trees with every leaf; msaa = edge smoothing samples; bloom off below Smooth; fxq is read by the light effects:
  // 3 all, 2 no god rays, 1 only the cheap ones, 0 none. Shadows off = nothing receives them (no shader is rebuilt).
  // Big screens (2026-12-24): px alone drew 8 million pixels on a 4K screen at every level down to 'smooth', so stepping down took
  // the shadows and the trees away and hardly any work. mp = the most million pixels a level draws (1080p and 1440p stay
  // under it at 100% scaling). Auto on 4K starts at 5.6 (about 85% sharp) and goes to every pixel after 8 s at full speed
  // (gov.full); Gorgeous picked by hand and the Sharpness switch have no limit.
  const PERF_LEVELS = [
    { px: 1.25, mp: 5.6, fxq: 3, msaa: 4, post: 2, shadows: true, shadowEvery: 3, shadowR: 105, shadowPx: 4096, k: 1, extraR: 110, nameR: 130, signR: 235, viewR: 900, detailR: 28, treeR: 44, treeN: 36, carR: 34, carN: 24, modelR: 110, modelShadowR: 45, modelLoR: 16, pedK: 0.9, carK: 1 },
    { px: 1.1, mp: 4.4, fxq: 3, msaa: 4, post: 2, shadows: true, shadowEvery: 3, shadowR: 95, shadowPx: 4096, k: 0.88, extraR: 95, nameR: 115, signR: 200, viewR: 900, detailR: 24, treeR: 34, treeN: 24, carR: 26, carN: 12, modelR: 95, modelShadowR: 38, modelLoR: 13, pedK: 0.85, carK: 1 },
    { px: 1.0, mp: 3.4, fxq: 2, msaa: 2, post: 2, shadows: true, shadowEvery: 3, shadowR: 85, shadowPx: 2048, k: 0.75, extraR: 80, nameR: 100, signR: 165, viewR: 620, detailR: 18, treeR: 24, treeN: 14, carR: 20, carN: 8, modelR: 80, modelShadowR: 30, modelLoR: 10, pedK: 0.75, carK: 0.9 },
    { px: 0.85, mp: 2.4, fxq: 1, msaa: 0, post: 1, shadows: true, shadowEvery: 5, shadowR: 60, shadowPx: 2048, k: 0.55, extraR: 50, nameR: 70, signR: 115, viewR: 430, detailR: 10, treeR: 12, treeN: 6, carR: 12, carN: 4, modelR: 60, modelShadowR: 20, modelLoR: 6, pedK: 0.55, carK: 0.75 },
    { px: 0.72, mp: 1.7, fxq: 1, msaa: 0, post: 1, shadows: true, shadowEvery: 6, shadowR: 45, shadowPx: 1024, k: 0.42, extraR: 32, nameR: 50, signR: 80, viewR: 330, detailR: 0, treeR: 0, treeN: 0, carR: 0, carN: 0, modelR: 50, modelShadowR: 14, modelLoR: 0, pedK: 0.45, carK: 0.6 },
    { px: 0.6, mp: 1.2, fxq: 0, msaa: 0, post: 1, bloom: false, shadows: true, shadowEvery: 8, shadowR: 40, shadowPx: 1024, k: 0.32, extraR: 18, nameR: 35, signR: 55, viewR: 250, detailR: 0, treeR: 0, treeN: 0, carR: 0, carN: 0, modelR: 40, modelShadowR: 10, modelLoR: 0, pedK: 0.35, carK: 0.5 },
  ];
  for (const L of PERF_LEVELS) Object.assign(L, { edge: 1, ss: 1 });   // edge smoothing (cft-post P.setAA): msaa = samples, edge = the pass over the picture, ss = how much bigger the scene is drawn
  const GFX_PRESETS = { gorgeous: 0, pretty: 2, smooth: 3, potato: 5 };
  // the switches in the panel: each overrides one part of the level; null / missing = as the preset
  const GFX_SWITCH = {
    res: { low: { px: 0.6 }, mid: { px: 0.85 }, high: { px: 1 }, max: { px: 1.5 } },
    shadows: { off: { shadows: false }, on: L => (L.shadows ? {} : { shadows: true, shadowEvery: 6, shadowR: 45, shadowPx: 1024 }) },
    aa: { off: { msaa: 0, edge: 0, ss: 1 }, light: L => ({ msaa: Math.min(2, L.msaa), edge: 1, ss: 1 }), strong: { msaa: 4, edge: 1, ss: 1 }, ultra: { msaa: 4, edge: 1, ss: 1.5 } },
    glow: { off: { fxq: 0, bloom: false, post: 1 }, on: { fxq: 3, bloom: true, post: 2 } },
    crowd: { few: { pedK: 0.3, carK: 0.4 }, some: { pedK: 0.6, carK: 0.75 }, busy: { pedK: 1, carK: 1.1 } },
    detail: { near: { k: 0.35, extraR: 22, viewR: 280, detailR: 0, treeR: 0, treeN: 0 }, mid: { k: 0.7, extraR: 70, viewR: 520, detailR: 14, treeR: 18, treeN: 10 }, far: { k: 1.1, extraR: 125, viewR: 900, detailR: 28, treeR: 44, treeN: 36 } },
  };
  const glName = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { return ''; } })();
  // a graphics chip inside the processor: Intel (not the Arc A / B cards), AMD "Radeon(TM) Graphics" / Vega 3-11 / 600M-800M.
  // `gpu` = ?igpu=1 pretends to be one (tests)
  const integrated = n => /[?&]igpu=1/.test(location.search) || (/Intel/i.test(n) && !/Arc(\(TM\))? ?[AB]\d/i.test(n)) || /Radeon(\(TM\))? (R\d )?(Graphics|Vega \d+ Graphics|[678]\d0M)/i.test(n) || /Mali|Adreno|PowerVR/i.test(n);
  const IGPU = integrated(glName);
  const gfxSel = { preset: 'auto', sw: {}, def: false };   // def: nobody chose yet, so it is the default (everything on)
  const gov = { ema: 1 / 60, slow: 0, fast: 0, since: 0, pinned: null, frames: 0, last: 0, played: 0, drops: 0, ups: 0, full: false, off: /[?&]noperf=1/.test(location.search), rk: 1 };
  let recvOn = true, shadowPx = 0;
  // the pixel ratio a level draws at in this window: its px, held under its million pixels
  // (the default is Gorgeous too, but it keeps the limit, and its sharpness alone follows the frame rate: gov.rk)
  const pxCap = L => (gfxSel.sw.res || (gfxSel.preset === 'gorgeous' && !gfxSel.def) || (gov.full && PERF.level === 0) ? L.px : Math.min(L.px, Math.sqrt(L.mp * 1e6 / (cssW * cssH)))) * (gfxSel.def && !gfxSel.sw.res ? gov.rk : 1);
  const pxNow = () => Math.min(window.devicePixelRatio || 1, PERF.px);
  function refit() {   // the window changed (or moved to another screen): the same level, its limit for this size
    const L = PERF_LEVELS[PERF.level], sw = GFX_SWITCH.res[gfxSel.sw.res]; if (!L) return;
    PERF.px = pxCap(Object.assign({}, L, sw)); if (LOW) PERF.px = Math.min(1, PERF.px);
    if (Math.abs(renderer.getPixelRatio() - pxNow()) > 0.01) { renderer.setPixelRatio(pxNow()); resize(); }
  }
  on(window, 'resize', refit);
  // Shadows off: every mesh stops receiving (one uniform per draw, the shaders stay). Meshes made later: lodT looks again.
  function setReceive(on) {
    recvOn = on;
    scene.traverse(o => { if (!o.isMesh) return; if (!on && o.receiveShadow) { o.receiveShadow = false; o.userData.recv = true; } else if (on && o.userData.recv) { o.receiveShadow = true; o.userData.recv = false; } });
  }
  function applyPerf(n) {
    n = Math.max(0, Math.min(PERF_LEVELS.length - 1, n));
    const L = Object.assign({}, PERF_LEVELS[n]);
    for (const k in gfxSel.sw) { const v = GFX_SWITCH[k] && GFX_SWITCH[k][gfxSel.sw[k]]; if (v) Object.assign(L, typeof v === 'function' ? v(L) : v); }
    if (LOW) Object.assign(L, { shadows: false, treeR: 0, treeN: 0, detailR: 0, px: Math.min(1, L.px), carR: 0, carN: 0 });
    L.bloom = L.bloom !== false; fxOf(L, gfxSel.sw); L.bloom = FXO.bloom; L.fx = Object.assign({}, FXO);
    const was = PERF.shadows;
    if (n) gov.full = false;
    Object.assign(PERF, L, { level: n });
    refit();
    if (POST) { POST.level = L.post; POST.bloomOn = L.bloom !== false; if (POST.setAA) POST.setAA({ samples: L.msaa, fx: L.edge, ss: L.ss }); if (GFX && GFX.a2c) GFX.a2c.value = L.msaa ? 1 : 0; }   // the governor replaces cft-post's one-way watchdog (POST.adapt is no longer called)
    life.max = Math.round((LOW ? TW.pedsLow : TW.peds) * L.pedK);
    while (life.cars.length > Math.max(3, life.maxCars * L.carK + 2)) { const far = life.cars.reduce((a, c, i) => { const q = c.obj ? c.obj.position : c, d = Math.hypot(q.x - player.pos.x, q.z - player.pos.z); return d > a[0] ? [d, i] : a; }, [70, -1]); if (far[1] < 0) break; const c = life.cars.splice(far[1], 1)[0]; removeObj(c.obj); }
    if (!LOW) {
      if (L.shadowPx !== shadowPx && L.shadows) { shadowPx = L.shadowPx; const z = Math.min(SHADOW, shadowPx); if (sun.shadow.mapSize.x !== z) { sun.shadow.mapSize.set(z, z); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.needsUpdate = true; } }
      if (L.shadows !== was || L.shadows !== recvOn) setReceive(L.shadows);
      if (L.shadows && !was) renderer.shadowMap.needsUpdate = true;
    }
    for (const s of allSubs) s.cast = undefined;   // lodSub re-decides shadows with the new reach
    lodT = 0; poolT = null;
    gov.since = 0;
    if (W.onPerf) W.onPerf(n);
  }
  // The default keeps every effect on: when frames are slow it only draws fewer pixels (down to 60%), and says once where the
  // switches are if that is still not enough. It sharpens again when there is time to spare.
  function restTick(dt) {
    if (gov.since < 2) return;
    if (gov.ema > 1 / 45) { gov.slow += dt; gov.fast = 0; } else if (gov.ema < 1 / 57) { gov.fast += dt; gov.slow = 0; } else gov.slow = gov.fast = 0;
    if (gov.slow > 1.2) {
      gov.slow = 0; gov.since = 0;
      if (gov.rk > 0.61) { gov.rk = Math.max(0.6, gov.rk * (gov.ema > 1 / 28 ? 0.72 : 0.86)); refit(); }
      else if (gov.ema > 1 / 32) { gov.drops++; if (W.onSlow) W.onSlow(PERF.level, gov.drops); }
    } else if (gov.fast > 8 * (1 + gov.ups) && gov.rk < 1) { gov.fast = 0; gov.since = 0; gov.ups++; gov.rk = Math.min(1, gov.rk * 1.16); refit(); }
  }
  function perfTick(dt) {
    if (!(dt > 0) || dt > 0.5) return;   // pauses, tab switches
    gov.ema += (dt - gov.ema) * 0.08;
    if (gov.off || (window.CFT_TEST && !window.CFT_TEST.perf)) return;   // the test harness (?noperf=1) renders in software: frame times mean nothing there
    gov.since += dt; gov.played += dt;
    if (gfxSel.def && gov.pinned != null && !gfxSel.sw.res) { restTick(dt); return; }
    if (gov.pinned != null || gov.since < (gov.drops && gov.played < 25 ? 1.5 : 3)) return;
    if (gov.ema > 1 / 50) { gov.slow += dt; gov.fast = 0; } else if (gov.ema < 1 / 57) { gov.fast += dt; gov.slow = 0; } else { gov.slow = Math.max(0, gov.slow - dt); gov.fast = Math.max(0, gov.fast - dt); }
    if (gov.slow > 0.8 && gov.full) { gov.slow = 0; gov.full = false; gov.ups++; gov.since = 0; refit(); }   // every pixel was too much: back to the limit, nothing else goes
    else if (gov.slow > (gov.played < 25 ? 0.8 : 1.2) && PERF.level < PERF_LEVELS.length - 1) {
      gov.slow = 0; gov.drops++;
      // far too slow: two steps at once, so a weak laptop gets there in a few seconds
      applyPerf(PERF.level + (gov.ema > 1 / 28 && PERF.level < PERF_LEVELS.length - 2 ? 2 : 1));
      if (W.onSlow) W.onSlow(PERF.level, gov.drops);
    } else if (gov.fast > 8 * (1 + gov.ups) && PERF.level > 0) { gov.fast = 0; gov.ups++; applyPerf(PERF.level - 1); }   // each climb waits longer than the last: no see-saw
    else if (gov.fast > 8 * (1 + gov.ups) && !PERF.level && !gov.full) { gov.fast = 0; gov.full = true; gov.since = 0; refit(); }
  }
  if (POST && POST.rings) POST.rings(GU.gStep);   // one list of rings for the water and for its mirror picture
  W.groundU = GU;   // the ground shader's values (tests)
  W.fxList = FX_LIST; W.fxOn = k => !!GFX && FXO[k] !== false; W.decal = addMark;
  W.decals = () => ({ marks: marks.length, stickers: stickers.length, drawn: POST ? POST.decals.length : 0 });
  W.perf = () => Object.assign({ fps: Math.round(1 / gov.ema), pixelRatio: renderer.getPixelRatio(), post: POST ? POST.level : -1, pinned: gov.pinned, peds: life.max, preset: gfxSel.preset, def: gfxSel.def, rk: gov.rk, sw: Object.assign({}, gfxSel.sw), igpu: IGPU, gpu: glName, low: LOW }, PERF);
  W.setPerf = n => { gov.pinned = n; if (n != null) applyPerf(n); };
  W.isIntegrated = integrated;
  W.perfTest = (dt, n) => { const o = gov.off, t = window.CFT_TEST; gov.off = false; window.CFT_TEST = Object.assign({}, t, { perf: true }); for (let i = 0; i < n; i++) perfTick(dt); gov.off = o; window.CFT_TEST = t; };   // tests: n frames that took dt
  // The graphics panel's choice, applied at once: {preset: 'auto' | 'gorgeous' | 'pretty' | 'smooth' | 'potato', sw: {res, shadows,
  // glow, crowd, detail}}. auto starts at the top (an integrated chip: at Smooth) and follows the frame rate.
  W.setGfx = o => {
    o = o || {};
    if (o.sw) gfxSel.sw = Object.assign({}, o.sw);
    const pre = o.preset || gfxSel.preset, moved = pre !== gfxSel.preset || !gfxSel.set;
    if (!!o.def !== gfxSel.def) gov.rk = 1;
    gfxSel.def = !!o.def;
    gfxSel.preset = GFX_PRESETS[pre] != null ? pre : 'auto'; gfxSel.set = true;
    if (gfxSel.preset === 'auto') { gov.pinned = null; if (moved) Object.assign(gov, { full: false, slow: 0, fast: 0, drops: 0, ups: 0, played: 0 }); applyPerf(moved ? (IGPU ? 3 : 0) : PERF.level); }
    else { gov.pinned = GFX_PRESETS[gfxSel.preset]; applyPerf(gov.pinned); }
    return W.perf();
  };
  if (!LOW) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; }
  applyPerf(0);
  function draw(live) {
    updatePools();
    if (!LOW && PERF.shadows) { gov.frames++; if (gov.frames % PERF.shadowEvery === 0 || !live) renderer.shadowMap.needsUpdate = true; }
    if (near) {   // renderer.shadowMap.needsUpdate asks for the wide map; the near one has its own beat
      if (renderer.shadowMap.needsUpdate) sun.shadow.needsUpdate = true;
      if (nearOn() && (!PERF.level || !live || gov.frames % 2 === 0)) { near.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }
    }
    if (live) { const now = performance.now(); if (gov.last) perfTick((now - gov.last) / 1000); gov.last = now; }
    if (modelPeople.size) { const now = performance.now(); syncModels(Math.min(0.1, lastSync ? (now - lastSync) / 1000 : 0)); lastSync = now; }
    if (body && body.userData.hair && !body.userData.model) {   // your own built figure's hair sways too (one figure: free)
      const now = performance.now(), u = body.userData; u.hst = u.hst || {};
      hairBend(u.hair, Math.min(0.1, u.hst.t ? (now - u.hst.t) / 1000 : 0.016)); u.hst.t = now;
    }
    { const now = performance.now(); capeDraw(Math.min(0.05, capeT ? (now - capeT) / 1000 : 0.016)); capeT = now; }   // after the models' bones are set
    if (!POST) { renderer.render(scene, camera); return; }
    { // the last pass (cft-post FIN_FS): what goes by blurs, you and what you ride stay sharp; in a conversation the street behind goes soft
      const F = POST.fin, c = W.cine, now = performance.now(); F.dt = Math.min(0.1, Math.max(0.002, (now - (F.t || now - 16)) / 1000)); F.t = now;
      F.keep = Math.hypot(camera.position.x - player.pos.x, camera.position.y - player.pos.y - 1, camera.position.z - player.pos.z) + (ride.mode === 'drive' ? 3.4 : 1.3);
      if (c) F.focus = Math.max(1, Math.hypot(c.pos.x - c.look.x, c.pos.y - c.look.y, c.pos.z - c.look.z));
      F.dof += ((c && F.focus < 9 ? 1 : 0) - F.dof) * (c ? 0.12 : 0.3); if (F.dof < 0.01) F.dof = 0;
      const v = ride.mode === 'drive' ? Math.abs(player.speed) : Math.hypot(player.vel.x, player.vel.y || 0, player.vel.z, player.grounded ? 0 : player.vy); F.k = c ? 0 : Math.min(1, Math.max(0, (v - 8) / 14)); }
    POST.render(scene, camera);
  }

  // Head shots (2026-12-25, "Cousin Max has two heads"): W.headShot(figure) -> Promise of a small canvas with that very person's
  // face (null: not now). The figure steps out of the street for one tiny extra draw between two frames: 900 m up nothing
  // shades it, layer 9 leaves everything else out, and the lights stand where a photographer puts them (the same lights and
  // the same kind of target, so no shader is built). The picture comes back through a buffer the GPU fills when it has time:
  // nothing waits for it. Who needs a face and when: cft-game.js G.faces.
  let studio = null;
  const FRINGE = new Set(['w3', 'w5', 'w6', 'w9', 'w12', 'w13', 'ava']);   // a fringe over one eye: photographed from the other side
  W.headShot = function (g) {
    const u = g && g.userData, gl = renderer.getContext(), S = 176;
    if (destroyed || !u || u.kind !== 'person' || !u.head || (u.modelId && !u.model && castSrc[u.modelId] !== 'fail') || !gl.fenceSync || !g.parent) return Promise.resolve(null);
    if (!studio) {
      studio = { rt: new THREE.WebGLRenderTarget(S, S, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 }), cam: new THREE.PerspectiveCamera(20, 1, 0.3, 2.4), p: new THREE.Vector3(), q: new THREE.Quaternion(), f: new THREE.Vector3(), busy: false };
      studio.cam.layers.set(9); scene.traverse(o => { if (o.isLight) o.layers.enable(9); });   // every light, the far ones too: another number of lights would mean new shaders
    }
    if (studio.busy) return Promise.resolve(null);
    const st = studio, cam = st.cam, on = [], y0 = g.position.y, L = lightAt(11), was = { bg: scene.background, up: renderer.shadowMap.needsUpdate, au: renderer.shadowMap.autoUpdate, off: CGU.cftOff.value, a: renderer.getClearAlpha(), info: renderer.info.autoReset };
    renderer.getClearColor(_c); const cc = _c.getHex(), lights = [hemi, sun, fill, nightLight].map(l => [l, l.intensity, l.color.getHex(), l.position.clone()]), gnd = hemi.groundColor.getHex(), s4 = GFX ? Array.from(GFX.sun4) : null, head0 = u.head.rotation.clone(), tag = [];
    st.busy = true;
    try {
      g.position.y = y0 + 900;
      u.head.rotation.set(0, 0, 0);
      g.updateWorldMatrix(true, true);
      if (u.model) { syncModels(0, g); g.updateMatrixWorld(true); }
      g.traverse(o => { if (o.isMesh) { on.push(o); o.layers.enable(9); if (o.frustumCulled) { o.frustumCulled = false; tag.push(o); } } });
      const eye = u.model && u.model.bones.Head ? u.model.bones.Head : u.head; eye.getWorldPosition(st.p); g.getWorldQuaternion(st.q);
      const k = g.getWorldScale(st.f).y * (u.kid ? 0.9 : 1); st.p.y += 0.12 * k;
      const lr = FRINGE.has(u.modelId) ? -1 : 1;
      st.f.set(0.3 * lr, 0.06, -1).normalize().applyQuaternion(st.q);   // people look down -z; a little from the side
      cam.position.copy(st.p).addScaledVector(st.f, 1.34 * k); cam.lookAt(st.p); cam.updateMatrixWorld(true);
      const key = st.f.clone().set(-0.55 * lr, 0.75, -1).normalize().applyQuaternion(st.q);
      sun.position.copy(sun.target.position).addScaledVector(key, 60); sun.updateMatrixWorld(true); fill.position.copy(fill.target.position).addScaledVector(st.f.set(0.9 * lr, 0.3, -0.5).normalize().applyQuaternion(st.q), 60); fill.updateMatrixWorld(true);
      sun.color.setHex(0xfff2e2); sun.intensity = L.sunI * 0.92; hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd); hemi.intensity = L.skyI; nightLight.intensity = 0;
      if (s4) { GFX.sun4[0] = key.x; GFX.sun4[1] = key.y; GFX.sun4[2] = key.z; }
      CGU.cftOff.value = 1; scene.background = null; renderer.shadowMap.needsUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false; renderer.info.reset();   // a new frame number: skeletons are worked out again
      renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(st.rt); renderer.clear(); renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(null); renderer.setClearColor(cc, was.a); renderer.info.autoReset = was.info; renderer.shadowMap.needsUpdate = was.up; renderer.shadowMap.autoUpdate = was.au; CGU.cftOff.value = was.off; scene.background = was.bg;
      for (const [l, i, c, p] of lights) { l.intensity = i; l.color.setHex(c); l.position.copy(p); l.updateMatrixWorld(true); } hemi.groundColor.setHex(gnd); if (s4) for (let i = 0; i < 4; i++) GFX.sun4[i] = s4[i];
      for (const o of on) o.layers.disable(9); for (const o of tag) o.frustumCulled = true;
      u.head.rotation.copy(head0); g.position.y = y0; g.updateMatrixWorld(true);
    }
    const fb = renderer.properties.get(st.rt).__webglFramebuffer, buf = gl.createBuffer();
    renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, S * S * 4, gl.STREAM_READ); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    return new Promise(res => {
      const end = v => { gl.deleteSync(sync); gl.deleteBuffer(buf); st.busy = false; res(v); };
      const look = n => {
        if (destroyed) return end(null);
        const s = gl.clientWaitSync(sync, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED && n < 200) { setTimeout(look, 12, n + 1); return; }
        if (s === gl.WAIT_FAILED || s === gl.TIMEOUT_EXPIRED) return end(null);
        const px = new Uint8Array(S * S * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        let sum = 0, n1 = 0; for (let y = S * 0.35 | 0; y < S * 0.62; y++) for (let x = S * 0.4 | 0; x < S * 0.6; x++) { const i = (y * S + x) * 4; if (px[i + 3] > 200) { sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; n1++; } }
        if (n1 < 200) return end(null);   // nobody in the picture
        const gain = Math.min(1.7, Math.max(0.8, 1 + (138 / Math.max(20, sum / n1) - 1) * 0.55));   // dark faces stay dark, but never lost in the dark
        const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S), out = im.data;
        for (let y = 0; y < S; y++) for (let x = 0, a = (S - 1 - y) * S * 4, b = y * S * 4; x < S; x++, a += 4, b += 4) { const al = px[a + 3], q = al ? 255 / al * gain : 0; out[b] = px[a] * q; out[b + 1] = px[a + 1] * q; out[b + 2] = px[a + 2] * q; out[b + 3] = al; }
        c.putImageData(im, 0, 0);
        end(cv);
      };
      setTimeout(look, 12, 0);
    });
  };
  // gets a figure's pictures onto the GPU one at a time, a few frames apart, before it is drawn for the first time
  W.preUpload = async g => { const seen = new Set(); g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) if (m[k] && m[k].isTexture && m[k].image && !renderer.properties.get(m[k]).__webglInit) seen.add(m[k]); }); for (const t of seen) { if (destroyed) return; const t0 = performance.now(); renderer.initTexture(t); (W.upMs = W.upMs || []).push(Math.round(performance.now() - t0)); await new Promise(r => setTimeout(r, 40)); } };
  W.myBody = () => body;
  // Inside a building (cft-inside.js): one figure's bones and face, wherever it is, and the city's own light tricks off while a room is drawn
  W.syncOne = (g, dt) => { const u = g.userData; if (u.model) { if (g.parent) g.updateWorldMatrix(true, false); syncModels(dt, g); g.updateMatrixWorld(true); } else if (u.hair) hairBend(u.hair, dt); };
  let outLight = null;
  W.insideLights = on => {
    if (on === !!outLight) return;
    if (on) {
      outLight = { off: CGU.cftOff.value, up: renderer.shadowMap.needsUpdate, a: GFX ? [GFX.sun4, GFX.sunC, GFX.fx4, GFX.env4, GFX.lampC].map(q => q && [q, Array.from(q)]) : [] };
      CGU.cftOff.value = 1; renderer.shadowMap.needsUpdate = false;
      if (GFX) { GFX.sun4[3] = 0; GFX.sunC[3] = 0; GFX.fx4[0] = GFX.fx4[1] = 0; for (const q of [GFX.env4, GFX.lampC]) if (q) q.fill(0); }
    } else {
      CGU.cftOff.value = outLight.off; renderer.shadowMap.needsUpdate = outLight.up;
      for (const q of outLight.a) if (q) for (let i = 0; i < q[1].length; i++) q[0][i] = q[1][i];
      outLight = null;
    }
  };

  // ---------------------------------------------------------------- little effects: bursts of emoji, comic words
  const fx = [];
  // W.burst(x, y, z, '⭐', 8, {spread, up, size, life, grav}): emoji fly out and fade
  W.burst = function (x, y, z, emoji, n, o) {
    o = o || {};
    n = LOW ? Math.ceil(n / 2) : n;
    for (let i = 0; i < n && fx.length < 160; i++) {
      const fly = BITS ? BITS.fly(emoji) : null, sp = fly ? { position: new THREE.Vector3() } : W.emojiSprite(emoji, o.size || 0.55), a = Math.random() * 6.283, r = (o.spread == null ? 3 : o.spread) * (0.4 + Math.random() * 0.6);
      sp.position.set(x, y, z);
      if (!fly) scene.add(sp);
      fx.push({ sp, fly, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: (o.up == null ? 4.5 : o.up) * (0.6 + Math.random() * 0.7), g: o.grav == null ? 9 : o.grav, t: 0, life: (o.life || 0.9) * (0.75 + Math.random() * 0.5), s: o.size || 0.55 });
    }
  };
  // W.pop(x, y, z, 'BONK!', '#ffc21f'): a comic word that rises and fades
  W.pop = function (x, y, z, text, color, size) {
    if (fx.length >= 170) return;
    const dir = W.popGate ? W.popGate(fx.filter(f => f.word), x, y, z, String(text)) : null;   // the director (cft-ui.js): how many, no repeats
    if (W.popGate && !dir) return;
    const sp = W.label(text, { bg: 'rgba(31,26,61,.0)', fg: color || '#ffc21f', stroke: '#1f1a3d', size: 64, height: size || 1.0, depthTest: false, sign: true });
    sp.position.set(x, y, z);
    scene.add(sp);
    const f = { sp, vx: 0, vz: 0, vy: 1.6, g: 0, t: 0, life: 1.0, s: 0, word: true, w: sp.scale.x, h: sp.scale.y, dir, x, y, z };
    fx.push(f); return f;   // f.t = f.life takes it back
  };
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { if (!f.fly) { scene.remove(f.sp); f.sp.material.dispose(); } fx.splice(i, 1); continue; }
      f.vy -= f.g * dt;
      if (f.dir) { f.y += f.vy * dt; f.sp.position.set(f.x, f.y, f.z); }   // placed below, from where it really is
      else { f.sp.position.x += f.vx * dt; f.sp.position.y += f.vy * dt; f.sp.position.z += f.vz * dt; }
      if (f.fly) continue;
      f.sp.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      if (f.word) { const s = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15) * 0.5); f.sp.scale.set(f.w * s, f.h * s, 1); }
    }
    if (W.placeWords) { const ws = fx.filter(f => f.dir); if (ws.length) W.placeWords(ws); }
    if (BITS) BITS.tick(dt, { night: W.night || 0, sun: sunDir, sunC: W.light ? W.light.sun : null, fog: scene.fog }, fx);
  }
  W.shake = a => { cam.shake = Math.max(cam.shake || 0, a); };
  // a shake that comes from a place (2026-12-26, the user: "the monster is far away but i get camera shakes as if i am under attack"):
  // full strength within r / 3 metres of you, nothing from r on
  W.shakeAt = (x, z, a, r) => { r = r || 14; const d = Math.hypot(x - player.pos.x, z - player.pos.z), k = Math.max(0, Math.min(1, (r - d) / (r * 0.667))); if (k > 0) W.shake(a * k); };
  // world point -> interface pixels {x, y, behind, w, h} for things drawn over the city: the page's pixels divided by the
  // interface scale (W.uiK, set by cft-ui.js U.fit), so they go straight into a transform or left / top inside .cft
  W.uiK = 1;
  const _pj = new THREE.Vector3();
  W.project = function (x, y, z) {
    _pj.set(x, y, z).project(camera);
    const behind = _pj.z > 1;
    return { x: (_pj.x * (behind ? -1 : 1) + 1) / 2 * cssW / W.uiK, y: (1 - _pj.y * (behind ? -1 : 1)) / 2 * cssH / W.uiK, behind, w: cssW / W.uiK, h: cssH / W.uiK };
  };
  W.testCamera = updateCamera;   // tools/live/camwalk.js times it
  W.render = blind => { updateCamera(0.016); updateSky(0); if (!blind) draw(); };   // blind: behind the loading screen (cft-game), where a draw would build every shader the slow way
  // Shader warm-up (2026-12-18, the user: "occasional 0 fps"). The stall finder (tools/live/perfrun.js) showed 2-5 s frames
  // the first time a kind of thing was drawn: the GPU driver (ANGLE on Windows) builds a shader, and the variant for the
  // shadow pass, only when something first needs it, e.g. the first realistic person within shadow range. So while the
  // loading screen is still up, one of everything (a realistic adult and kid, every figment model, a car of each kind,
  // an emoji and a label, plus whatever the game adds: extra) is drawn in front of the camera, shadows included, and
  // taken away again. Resolves when done (at most `max` ms of waiting for the models to download).
  W.warmUp = function (extra, max) {
    max = max || 9000;
    const t0 = performance.now(), objs = [];
    try { W.frame(0.016, { simulate: false, life: false, render: false }); } catch (e) { /* the near trees and the grass are then made in the first frame */ }
    const queue = () => { updatePools(); if (modelPeople.size) syncModels(0.016); renderer.compile(scene, camera); };   // what draw() puts in the scene first, then every shader in it
    try { queue(); } catch (e) { /* again below */ }   // the city itself: its shaders build on the driver's own threads while the models download
    const people = [], add = o => { if (o) objs.push(o); return o; };
    if (!LOW && W.modelsOn() && Object.keys(W.crowdModels()).length) {
      for (const [seed, h] of [[7, 1], [11, 0.55]]) { try { people.push(add(W.realPerson(Object.assign(W.randomLook(seed), { h }), h < 1 ? 'kid' : null))); } catch (e) { /* no models */ } }
      try { for (const far of [false, true]) { const g = add(W.person(Object.assign(W.randomLook(5), { model: 'marcus' }))); g.userData.warmFar = far; people.push(g); }
        for (const l of [{ model: 'marcus' }, null]) { const g = add(l ? W.person(Object.assign(W.randomLook(5), l)) : W.realPerson(Object.assign(W.randomLook(7), { h: 1 }))); g.userData.mood = 'joy'; g.userData.moodT = 9; people.push(g); } }   // and with a face that moves: another kind of mesh for the driver (2026-12-29)
      catch (e) { /* no models */ }   // a mission giver's body has shaders of its own, near and (the lighter one) far
    }
    const monNames = [...new Set(Object.keys(MON_MODELS).filter(k => !MON_LAZY.has(k)).flatMap(k => MON_MODELS[k]))];
    const ready = () => people.every(g => g.userData.model || !g.userData.modelId) && monNames.every(n => monSrc[n] || monFailed.has(n)) && (!body || body.userData.model || !body.userData.modelId);
    return new Promise(resolve => {
      const info = W.warmInfo = { wait: 0, compile: 0, draw: 0, programs: 0, part: 0 };   // part = how far, for the loading bar: shaders built, and the clock for the few big ones at the end
      const twins = [], done = () => { STRIKE.warm(false); for (const t of twins) { if (t.parent) t.parent.remove(t); t.geometry.dispose(); } for (const o of objs) scene.remove(o); resolve(performance.now() - t0); };
      const go = () => {
        info.wait = Math.round(performance.now() - t0);
        try {
          for (const k of Object.keys(MON_MODELS).filter(k => !MON_LAZY.has(k))) { try { add(W.monster(k)); } catch (e) { /* that one stays built */ } }
          for (const k of ['slime', 'rat', 'bin']) { try { W.tintFoe(add(W.monster(k)), 'warm', new THREE.Color(0xff3b1f), 0.8); } catch (e) { /* fine */ } }   // the coloured ones' shaders
          for (const k of ['car', 'suv', 'sports', 'taxi', 'van', 'bus', 'truck', 'police']) { try { add(W.vehicle(k, 0x4477aa)); } catch (e) { /* not a vehicle kind */ } }
          try { add(W.emojiSprite('⭐', 0.5)); add(W.label('warm', { size: 30, height: 0.3 })); W.burst(player.pos.x - Math.sin(cam.yaw) * 5, player.pos.y + 1, player.pos.z - Math.cos(cam.yaw) * 5, '⭐', 1, { life: 9, up: 0, spread: 0, grav: 0 }); if (BITS) BITS.tick(0.01, null, fx.map(f => Object.assign(f, { t: Math.max(f.t, 0.5) }))); } catch (e) { /* fine */ }
          add(heldMesh('straw'));   // what you hold has its own material
          { const pane = new Merge().box(0.3, 0.3, 0.02, 0xbfe0ee).mesh(metroGlass()), tex = W.emojiTex('⭐');   // a metro entrance's glass, a shop sign and its awning
            for (const m of [new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshLambertMaterial({ map: tex }), new THREE.MeshLambertMaterial({ color: 0x888888 })]) add(new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), seeThrough(m)));
            add(pane); }
          // what only some blocks have (2027-01-01, measured): the first hedge you met built its leaves' shader in 0.4-0.7 s, the first club its four in 0.2 s
          if (!LOW) for (const [g, m] of [[BUSH[2], MAT.hedge], [BUSH[0], MAT.bush]]) { const im = new THREE.InstancedMesh(cullGeo(g), m, 1); im.setMatrixAt(0, new THREE.Matrix4()); im.setColorAt(0, new THREE.Color(0x5a8a4a)); add(im); }
          { const tex = W.emojiTex('⭐'), box = new Merge().box(0.2, 0.2, 0.2, 0x888888).mesh(MAT.prop).geometry, flat = new THREE.PlaneGeometry(0.2, 0.2);
            for (const [g, m] of [[box, new THREE.MeshLambertMaterial({ vertexColors: true })], [box, new THREE.MeshBasicMaterial({ vertexColors: true })], [flat, new THREE.MeshBasicMaterial({ map: tex })], [flat, new THREE.MeshLambertMaterial({ color: 0x888888 })]]) add(new THREE.Mesh(g, seeThrough(greyify(m, 'r'))));
            add(new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: tex }))); }
          if (!LOW) {   // your first drive (2027-01-01, Kyle: "big freezes when you first take a car"): the stunt ramps' boards and signs, and a tree you knock over (0.2-0.6 s each)
            const tex = W.emojiTex('⭐'), flat = new THREE.PlaneGeometry(0.2, 0.2), T = (TREE_HI || TREE)[0];
            for (const side of [THREE.FrontSide, THREE.DoubleSide]) for (const m of [new THREE.MeshStandardMaterial({ map: tex, side }), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side })]) add(new THREE.Mesh(flat, m));
            add(new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: 0x888888 })));
            add(new THREE.Mesh(T.trunk, MAT.trunk)); add(new THREE.Mesh(T.crown, crownLoose(0x5e8f43)));
          }
          for (const o of extra || []) add(o);
          // some people's vertex colours have an alpha, some don't: two shaders, 0.3-0.5 s each, and who walks past first is luck. So both (2027-01-01)
          try { const kin = []; for (const g of people) g.traverse(o => { if (!kin.length && o.isSkinnedMesh && o.geometry.attributes.color && /soft0.35s/.test(o.material.customProgramCacheKey())) kin.push(o); });
            for (const o of kin) { const c = o.geometry.attributes.color, n = c.count, size = c.itemSize === 4 ? 3 : 4, arr = new Float32Array(n * size).fill(1), g = o.geometry.clone(), twin = o.clone(); g.setAttribute('color', new THREE.BufferAttribute(arr, size)); twin.geometry = g; o.parent.add(twin); twins.push(twin); }
          } catch (e) { console.warn('[cft] warm-up twin', e); }
          const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), sx = -fz, sz = fx;
          objs.forEach((o, i) => {
            const row = o.userData.warmFar ? (PERF.modelLoR + 1) / 2.5 : Math.floor(i / 6), col = i % 6 - 2.5, x = player.pos.x + fx * (5 + row * 2.5) + sx * col * 1.4, z = player.pos.z + fz * (5 + row * 2.5) + sz * col * 1.4;
            o.position.set(x, groundAt(x, z), z);
            o.traverse(c => { if (c.isMesh) { c.castShadow = !LOW; c.frustumCulled = false; } });
            if (!o.parent) scene.add(o);
          });
          if (GFX) { const f = GFX.flame(); f.position.set(player.pos.x + fx * 6, groundAt(player.pos.x + fx * 6, player.pos.z + fz * 6), player.pos.z + fz * 6); scene.add(f); objs.push(f); }
          STRIKE.warm(true); queue();   // only queues the shaders: nothing waits for them yet
        } catch (e) { console.warn('[cft] warm-up', e); done(); return; }
        // KHR_parallel_shader_compile: the driver builds them on its own threads; we ask "finished?" (which never blocks)
        // between short sleeps, so the loading screen keeps moving, and draw only when all are built
        const gl = renderer.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'), c0 = performance.now();
        const progs = () => (renderer.info.programs || []).map(p => p.program).filter(Boolean);
        info.programs = progs().length;
        const drawAll = async () => {
          info.compile = Math.round(performance.now() - c0);
          const d0 = performance.now();
          try {
            // every post pass once too, also the ones switched off, so a switch never builds a shader mid-play
            const PS = POST && { level: POST.level, ao: POST.params.ao, refl: POST.params.refl };
            if (PS) { PS.on = Object.assign({}, POST.on); POST.level = 3; POST.warm = true; for (const k in POST.on) POST.on[k] = true; POST.params.ao = Math.max(0.2, PS.ao || 0); }
            try { for (let i = 0; i < 3; i++) { if (!LOW) renderer.shadowMap.needsUpdate = true; draw(); } }
            finally { if (PS) { POST.warm = false; Object.assign(POST.on, PS.on); POST.level = PS.level; POST.params.ao = PS.ao; POST.params.refl = PS.refl; } }
            // the photo studio's own target, for every kind of person: the first portrait of a mission giver froze the game for 0.2 s
            for (const g of [body, ...people]) { if (g && !(g.userData.warmFar)) await Promise.race([W.headShot(g), new Promise(r => setTimeout(r, 1200))]); if (destroyed) return done(); }
            gl.finish();   // wait for the driver to really build everything (the shadow and post shaders made by these draws)
          } catch (e) { console.warn('[cft] warm-up', e); }
          info.draw = Math.round(performance.now() - d0);
          done();
        };
        if (!ext) { drawAll(); return; }
        let rounds = 0;
        const poll = () => {
          if (destroyed) return done();
          { const L = progs(), n = L.filter(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)).length; info.part = Math.max(info.part, 0.65 * n / Math.max(1, L.length) * (1 - Math.exp(-(performance.now() - c0) / 2500)) + 0.3 * (1 - Math.exp(-(performance.now() - c0) / 12000))); }
          if (performance.now() - c0 > 90000 || progs().every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) {
            const n = progs().length;   // the city went on being built meanwhile: queue what came in, until nothing new does
            if (rounds++ < 6 && performance.now() - c0 < 60000) { try { queue(); } catch (e) { /* drawn below */ } }
            if (progs().length > n) setTimeout(poll, 30); else drawAll();
          }
          else setTimeout(poll, 30);
        };
        poll();
      };
      const wait = () => { if (destroyed) return resolve(0); if (ready() || performance.now() - t0 > max) go(); else setTimeout(wait, 100); };
      wait();
    });
  };
  // no graphics card (SwiftShader, the tests' headless Chrome): building every shader up front takes minutes there
  W.softwareGL = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); } catch (e) { return false; } })();
  W.renderInfo = () => POST && POST.info ? Object.assign({}, POST.info) : ({ triangles: renderer.info.render.triangles, calls: renderer.info.render.calls });
  W.shopWin = shopWin;   // which window display a kind of shop gets (tests)
  W.gfx = GFX;     // null on low quality (tests flip GFX.U.uDbg to see the facade shader's inputs)
  W.post = POST;   // null on low quality / WebGL1; tests and the play-test panel read POST.level / POST.params  // the last frame (tests, tuning)
  W.resize = resize;

  // the way to your goal on a map (o.way = {pts, color, rest: {x, z}}): a coloured line with a white edge over the streets, dashed
  // for the part beyond the loaded city. at(x, z) = its place on the canvas, w = the line's width
  function drawWay(g, way, at, w) {
    if (!way || way.pts.length < 2) return;
    g.save(); g.lineJoin = g.lineCap = 'round'; g.beginPath();
    way.pts.forEach((p, i) => { const q = at(p.x, p.z); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
    g.lineWidth = w * 1.7; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke();
    g.lineWidth = w; g.strokeStyle = way.color; g.stroke();
    if (way.rest) { const e = way.pts[way.pts.length - 1], a = at(e.x, e.z), b = at(way.rest.x, way.rest.z); g.beginPath(); g.setLineDash([w * 1.6, w * 2]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.globalAlpha = 0.8; g.stroke(); }
    g.restore();
  }
  // Rotating minimap. opts: {radius, way, markers:[{x,z,color,emoji,r,ring,edge}], rects:[{x0,z0,x1,z1,fill,stroke}], heading}
  // metro lines: a white casing with the line in it, like a metro plan; to a station that is still shut: dashes. l: {x1, z1, x2, z2, open}
  function drawLines(g, list, k, dpr, px, pz, reach) {
    if (!list || !list.length) return; g.save(); g.lineCap = 'round';
    for (const pass of [0, 1]) for (const l of list) {
      if (reach != null && Math.min(Math.hypot(l.x1 - px, l.z1 - pz), Math.hypot(l.x2 - px, l.z2 - pz)) > reach && Math.abs((l.x2 - l.x1) * (l.z1 - pz) - (l.x1 - px) * (l.z2 - l.z1)) / (Math.hypot(l.x2 - l.x1, l.z2 - l.z1) || 1) > reach) continue;
      g.lineWidth = (pass ? 3.6 : 6.4) * dpr / k; g.strokeStyle = pass ? (l.open ? '#1971c2' : '#5b7fa6') : '#ffffff'; g.setLineDash(pass && !l.open ? [7 * dpr / k, 6.5 * dpr / k] : []); g.beginPath(); g.moveTo(l.x1, l.z1); g.lineTo(l.x2, l.z2); g.stroke();
    }
    g.restore();
  }
  W.drawMinimap = function (mm, o) {
    const g = mm.getContext('2d'), S = mm.width, R = S / 2;
    const k = R / o.radius, px = player.pos.x, pz = player.pos.z, yaw = cam.yaw;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#e6e2d9'; g.fillRect(0, 0, S, S);
    g.save();
    g.translate(R, R); g.rotate(yaw); g.scale(k, k); g.translate(-px, -pz);
    const reach = o.radius * 1.5;
    for (const s of allSubs) if (s.canvas && rectDist(s, px, pz) < reach) g.drawImage(s.canvas, s.x0 - MM_MARGIN, s.z0 - MM_MARGIN, s.canvas.width, s.canvas.height);
    for (const r of o.rects || []) {
      if (Math.hypot(Math.max(r.x0 - px, 0, px - r.x1), Math.max(r.z0 - pz, 0, pz - r.z1)) > reach) continue;
      g.fillStyle = r.fill; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
      if (r.stroke) { g.strokeStyle = r.stroke; g.lineWidth = 2 / k; g.strokeRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }
    }
    drawLines(g, o.lines, k, S / 210, px, pz, reach);
    g.restore();
    const sy = Math.sin(yaw), cy = Math.cos(yaw), dpr = S / 210;
    const toScreen = (x, z) => { const dx = x - px, dz = z - pz; return [(dx * cy - dz * sy) * k, (dx * sy + dz * cy) * k]; };
    drawWay(g, o.way, (x, z) => { const q = toScreen(x, z); return [R + q[0], R + q[1]]; }, 4.5 * dpr);
    if (!o.way) for (const mk of o.markers || []) if (mk.line) { // no way over the streets: the general direction to a map marker you're heading to
      let [sx, sz] = toScreen(mk.x, mk.z); const d = Math.hypot(sx, sz), lim = R - 10 * dpr;
      if (d > lim) { sx *= lim / d; sz *= lim / d; }
      g.save(); g.setLineDash([5 * dpr, 5 * dpr]); g.lineWidth = 3 * dpr; g.strokeStyle = mk.color; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(R, R); g.lineTo(R + sx, R + sz); g.stroke(); g.restore();
    }
    for (const mk of o.markers || []) {
      if (mk.hide) continue;   // your own numbers: badges over the map (cft-ui.js drawMinimap)
      let [sx, sz] = toScreen(mk.x, mk.z);
      const d = Math.hypot(sx, sz), lim = R - 10 * dpr, edge = d > lim;
      if (edge && !mk.edge) continue;
      if (edge) { sx *= lim / d; sz *= lim / d; }
      if (mk.paint) { mk.paint(g, R + sx, R + sz, mk.r * dpr * (edge ? 0.8 : 1)); continue; }   // a place with a picture of its own (cft-cinema.js)
      const x = R + sx, y = R + sz, r = (mk.r || 5) * dpr * (edge ? (mk.letter ? 0.8 : 0.62) : 1);   // far shops and events: small on the rim, the mission letters (cft-ui placeBadges) sit over them
      if (edge && mk.letter) { // off the map: a little arrow points the way (GTA-style)
        const a = Math.atan2(sz, sx);
        g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(r + 6 * dpr, 0); g.lineTo(r - 1, -4.5 * dpr); g.lineTo(r - 1, 4.5 * dpr); g.closePath();
        g.fillStyle = mk.color || '#ffc400'; g.fill(); g.lineWidth = 1.2 * dpr; g.strokeStyle = '#1f1a3d'; g.stroke(); g.restore();
      }
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = mk.color || '#ffc400'; g.fill();
      g.lineWidth = 1.5 * dpr; g.strokeStyle = mk.ring || 'rgba(0,0,0,.55)'; g.stroke();
      if (mk.letter) { g.font = '900 ' + Math.round(r * 1.35) + 'px Fredoka, Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.5 * dpr; g.strokeStyle = '#1f1a3d'; g.strokeText(mk.letter, x, y + 1 * dpr); g.fillStyle = '#fff'; g.fillText(mk.letter, x, y + 1 * dpr); }
      else if (mk.emoji && r > 5 * dpr) { g.font = Math.round(r * 1.25) + 'px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mk.emoji, x, y + 0.5 * dpr); }
    }
    g.save(); g.translate(R, R);
    g.rotate(yaw - player.face);
    g.beginPath(); g.moveTo(0, -9 * dpr); g.lineTo(6.5 * dpr, 7 * dpr); g.lineTo(0, 3.5 * dpr); g.lineTo(-6.5 * dpr, 7 * dpr); g.closePath();
    g.fillStyle = '#6b4eff'; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.stroke();
    g.restore();
    const [nx, ny] = toScreen(px, pz - 1e6), nd = Math.hypot(nx, ny) || 1, nr = R - 12 * dpr;
    g.font = '800 ' + (12 * dpr) + 'px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#1f1a3d'; g.beginPath(); g.arc(R + nx / nd * nr, R + ny / nd * nr, 8 * dpr, 0, 6.29); g.fill();
    g.fillStyle = '#fff'; g.fillText('N', R + nx / nd * nr, R + ny / nd * nr + 0.5);
  };
  // North-up big map. o: {cx, cz, scale (px per m), markers, rects}
  W.drawMap = function (cv, o) {
    const g = cv.getContext('2d'), Wd = cv.width, H = cv.height, k = o.scale;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#e6e2d9'; g.fillRect(0, 0, Wd, H);
    g.save();
    g.translate(Wd / 2, H / 2); g.scale(k, k); g.translate(-o.cx, -o.cz);
    const hw = Wd / 2 / k, hh = H / 2 / k;
    for (const s of allSubs) {
      if (!s.reg || s.x1 < o.cx - hw - 50 || s.x0 > o.cx + hw + 50 || s.z1 < o.cz - hh - 50 || s.z0 > o.cz + hh + 50) continue;
      if (!s.canvas) s.canvas = drawSubMap(s);
      g.drawImage(s.canvas, s.x0 - MM_MARGIN, s.z0 - MM_MARGIN, s.canvas.width, s.canvas.height);
    }
    for (const r of o.rects || []) { g.fillStyle = r.fill; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); if (r.stroke) { g.strokeStyle = r.stroke; g.lineWidth = 2 / k; g.strokeRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); } if (r.label && k > 0.25) { g.font = '700 ' + (12 / k) + 'px Nunito, system-ui'; g.fillStyle = 'rgba(31,26,61,.75)'; g.textAlign = 'center'; g.fillText(r.label, (r.x0 + r.x1) / 2, r.z0 + 16 / k); } }
    drawLines(g, o.lines, k, Math.max(1, Wd / 600));
    g.restore();
    const dpr = Math.max(1, Wd / 600);
    drawWay(g, o.way, (x, z) => [Wd / 2 + (x - o.cx) * k, H / 2 + (z - o.cz) * k], 4 * dpr);
    for (const mk of (o.markers || [])) {
      const x = Wd / 2 + (mk.x - o.cx) * k, y = H / 2 + (mk.z - o.cz) * k;
      if (x < -20 || y < -20 || x > Wd + 20 || y > H + 20) continue;
      const r = (mk.r || 6) * dpr;
      if (mk.paint) { mk.paint(g, x, y, r, k > 0.5 && mk.name); continue; }
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = mk.color || '#ffc400'; g.fill();
      g.lineWidth = 1.5 * dpr; g.strokeStyle = mk.ring || 'rgba(0,0,0,.55)'; g.stroke();
      if (mk.letter) { g.font = '900 ' + Math.round(r * 1.35) + 'px Fredoka, Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 2.5 * dpr; g.strokeStyle = '#1f1a3d'; g.strokeText(mk.letter, x, y + 1); g.fillStyle = '#fff'; g.fillText(mk.letter, x, y + 1); }
      else if (mk.emoji) { g.font = Math.round(r * 1.25) + 'px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mk.emoji, x, y + 0.5); }
    }
    // borough names: a pill in the borough's colour at its centre point
    if (o.boroughs !== false) for (const p of boro.pts) {
      if (p.c === 'city') continue;
      const bx = Wd / 2 + (p.x - o.cx) * k, by = H / 2 + (p.z - o.cz) * k;
      if (bx < -200 || by < -30 || bx > Wd + 200 || by > H + 30) continue;
      const lk = LOOKS[p.li];
      g.font = '700 ' + Math.round(12 * dpr) + 'px Fredoka, Nunito, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(p.n).width + 14 * dpr, th = 20 * dpr;
      g.fillStyle = lk.css; g.strokeStyle = '#1f1a3d'; g.lineWidth = 2 * dpr;
      g.beginPath(); if (g.roundRect) g.roundRect(bx - tw / 2, by - th / 2, tw, th, th / 2); else g.rect(bx - tw / 2, by - th / 2, tw, th); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.fillText(p.n, bx, by + 0.5);
    }
    const x = Wd / 2 + (player.pos.x - o.cx) * k, y = H / 2 + (player.pos.z - o.cz) * k;
    g.save(); g.translate(x, y); g.rotate(-player.face);
    g.beginPath(); g.moveTo(0, -10 * dpr); g.lineTo(7 * dpr, 8 * dpr); g.lineTo(0, 4 * dpr); g.lineTo(-7 * dpr, 8 * dpr); g.closePath();
    g.fillStyle = '#6b4eff'; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  };

  W.destroy = function () {
    for (const [el, ev, fn, o] of listeners) el.removeEventListener(ev, fn, o);
    W.unlock();
    if (POST) POST.dispose();
    if (CAPE) CAPE.dispose();
    if (FACES) for (const g of modelPeople) FACES.drop(g.userData);
    STRIKE.dispose(); if (BITS) BITS.dispose();
    if (GFX) GFX.dispose();   // also gives three.js its own light shaders back (a low-quality world may follow)
    try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* ignore */ }
    gen++;
    destroyed = true;
    if (archTimer) { clearTimeout(archTimer); archTimer = null; flushArchive(); } // hand over the last batch
  };
  W.setClock(10);
  resize();
  return W;
}

window.CFTWorld = { create };
})();
