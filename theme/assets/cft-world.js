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
          vec2 uv = d.xz / (h + 0.16) * 1.25 + vec2(k.z * 0.011, k.z * 0.006);
          vec2 to = cftSun.xz / (max(cftSun.y, 0.0) + 0.35); to *= 0.17 / max(length(to), 0.6);
          float a = cl(uv), dens = smoothstep(1.0 - k.w, 1.26 - k.w, a), lit = clamp(0.52 + (a - cl(uv + to)) * 3.4, 0.0, 1.0);
          vec3 cc = mix(cShade, cLit, lit) + sunC * (s8 * 0.5 + 0.08) * (1.0 - dens) * dens * 3.0 * k.x;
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
    { k: 'mirror', n: 'Mirror water and puddles', min: 3 }, { k: 'relief', n: 'Deep ground', min: 3 }, { k: 'fire', n: 'Living fire', min: 1 },
    { k: 'sealight', n: 'Glowing water at night', min: 1 }, { k: 'through', n: 'Light through cloth and leaves', min: 1 }, { k: 'decals', n: 'Paint, scorch marks, stickers', min: 2 },
    { k: 'caustics', n: 'Sunlight nets on water', min: 1 }, { k: 'bloom', n: 'Glow round lights', min: 1 }, { k: 'rays', n: 'Sun rays', min: 3 }, { k: 'ao', n: 'Soft shade in corners', min: 2 },
    { k: 'mist', n: 'Mist and haze', min: 1 }, { k: 'rim', n: 'Bright edges in the sun', min: 1 }, { k: 'wear', n: 'Peeling paint and moss', min: 1 }, { k: 'rooms', n: 'Rooms behind windows', min: 0 }, { k: 'grade', n: 'Colours of the hour', min: 1 },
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
    GFX.haze4[0] = FXO.mist ? Math.min(0.7, 0.2 + 0.3 * (W.haze || 0) + 0.24 * low + 0.1 * W.night) : 0; GFX.haze4[1] = auraY;
    GFX.hazeC[3] = FXO.mist ? k * (day ? 0.55 + 0.35 * low : 0.55) : 0;
    GFX.U.uTime.value = skyT % 1000; GFX.U.uFx.value = FXO.wear ? 1 : 0; GFX.U.uRoom.value = FXO.rooms ? 1 : 0; GFX.fx4[0] = FXO.through ? 1 : 0;
    GFX.U.uIvy.value = FXO.ivy ? 1 : 0; GFX.fx4[1] = FXO.shade && day ? 0.24 * up * (1 - Math.min(1, wet * 1.5)) : 0; GFX.fx4[2] = skyT * 0.022; GFX.fx4[3] = skyT * 0.012;   // the shadows drift the way the clouds do
    GU.gDisp.value = FXO.relief ? 1 : 0; GU.gCau.value = FXO.caustics ? 1 : 0; GU.gBio.value = FXO.sealight ? 1 : 0;
    const mir = FXO.mirror ? 1 : 0; if (GU.gMir.value !== mir || !fxSeen) { fxSeen = true; GU.gMir.value = mir; TEX.forEach((t, i) => { GU.gPudK.value[i] = mir * (t.pud || 0); }); }
    { const p = player.pos, F = GU.gFoot.value, v = dt > 0 ? Math.hypot(p.x - F.x, p.z - F.y) / dt : 0; F.x = p.x; F.y = p.z; F.z += ((v > 60 ? 0 : Math.min(1, 0.25 + v / 7)) - F.z) * Math.min(1, dt * 3); }
    if (AIR) AIR.state.mist = FXO.mist;
    if (POST) {
      Object.assign(POST.on, { ao: FXO.ao, rays: FXO.rays, mirror: FXO.mirror, decals: FXO.decals, grade: FXO.grade }); POST.decalAmb = 1 - 0.68 * W.night; decalTick(dt);
      POST.fxq = q; POST.sun.dir.copy(sunPos); POST.sun.k = day ? up * (0.4 + 0.6 * low) * (1 - 0.85 * wet) : 0;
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

  // ---------------------------------------------------------------- ground textures (2026-11-17)
  // Photo textures on every floor surface: Poly Haven CC0 photos (theme/assets/ground-*.jpg, 1024 px, AO baked in; the
  // sources are listed in the guide). They sit in one texture array (WebGL2), so a sub-tile's whole drape mesh stays one
  // draw call. Each drape/terrain vertex carries `glayer` (TEX index, -1 = plain colour, e.g. water) and `guv`, ground
  // coordinates in metres (world x/z, or along the street for pavement slabs). The vertex colour stays the surface's
  // colour: the shader divides the photo by its average colour, so it adds detail and keeps the palette, then mixes in
  // `real` of the photo's own hues. m = metres one photo covers (their real size), k = how strong the detail is.
  // Without WebGL2, or until the photos load, the ground looks as it did before (plain colours).
  const TEX = [
    { f: 'asphalt', m: 4.2, k: 0.95, real: 0.25, nk: 0.8, anti: 1, pud: 1, dep: 0.014 },  // 0 car roads, service lanes, cycleways, road paint
    { f: 'sidewalk', m: 6.0, k: 1.0, real: 0.5, nk: 1.0, pud: 0.86, dep: 0.03 },  // 1 pavements and footways: cast concrete slabs 1.5 x 2 m, laid along the street (modelled in Blender)
    { f: 'grass', m: 2.4, k: 0.95, real: 0.4, anti: 1, pud: 0.2, dep: 0.07 },     // 2 grass, parks, pitches, cemeteries
    { f: 'forest', m: 3.0, k: 0.9, real: 0.45, anti: 1, pud: 0.1, dep: 0.08 },    // 3 woods
    { f: 'bricks', m: 2.4, k: 0.9, real: 0.5, pud: 0.8, dep: 0.045 },     // 4 plazas, pedestrian streets, steps
    { f: 'sand', m: 1.8, k: 0.9, real: 0.35, anti: 1, pud: 0.15, dep: 0.035 },      // 5 sand, playgrounds
    { f: 'ground', m: 2.6, k: 0.85, real: 0.3, anti: 1, pud: 0.75, dep: 0.06 },    // 6 the terrain between everything (yards, lots)
    { f: 'path', m: 2.0, k: 0.9, real: 0.2, nk: 0.7, anti: 1, pud: 0.6, dep: 0.012 },       // 7 kerb stones, steps' edges (plain concrete, no slab joints)
  ];
  // Normal maps (2026-11-27): the photo layers' ground-<f>-n.jpg are rendered in Blender from the really displaced
  // Poly Haven surface (tools/ground_render.py); red = u, green = v). They sit
  // in a second texture array and tilt the lit normal, so grass blades, brick joints and pebbles catch the game's sun.
  // nk = strength (default 1).
  const TL = { asphalt: 0, sidewalk: 1, grass: 2, forest: 3, bricks: 4, sand: 5, ground: 6, path: 7, none: -1 };
  const NT = TEX.length, TERRAIN_COL = new THREE.Color(0x8f9282);  // a touch greener than the far floor: yards
  const blankArr = new THREE.DataArrayTexture(new Uint8Array(4 * NT).fill(255), 1, 1, NT);
  blankArr.needsUpdate = true;
  const GU = {
    groundTex: { value: blankArr }, gOn: { value: 0 },
    gMean: { value: TEX.map(() => new THREE.Vector3(1, 1, 1)) },
    gScale: { value: TEX.map(t => 1 / t.m) }, gK: { value: TEX.map(t => t.k) }, gReal: { value: TEX.map(t => t.real) },
    groundNrm: { value: blankArr }, gNOn: { value: 0 }, gNK: { value: TEX.map(t => t.nk == null ? 1 : t.nk) },
    gAnti: { value: TEX.map(t => t.anti || 0) }, groundMsk: { value: blankArr }, gMOn: { value: 0 }, gPudK: { value: TEX.map(t => t.pud || 0) },   // mirror puddles: 0 while the Mirror switch is off (fxTick)
    // 2026-12-25: gDep = how deep each photo's surface really is (metres), gDisp / gCau / gBio / gMir = the panel's switches,
    // gEye = how high the camera is over the ground, metres; gFoot = [x, z, how much you stir the water, -]
    gDep: { value: TEX.map(t => t.dep) }, gDisp: { value: 1 }, gCau: { value: 1 }, gBio: { value: 1 }, gMir: { value: 1 }, gEye: { value: 2 }, gFoot: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
  // Draw priority (2026-12-15, the user: "the road often has layer on top of layer overlay creating weird clipping"):
  // parks, roads, markings, kerbs and pavements overlap in one mesh a few centimetres apart, and far away (or on a slope,
  // where two triangulations of the same hill disagree by a few cm) the depth buffer can't tell them apart, so they
  // flickered through each other. Every drape vertex now carries \`gprio\` (Geo.prio, the PRIO table below) and is pulled
  // towards the camera by gprio x DEPTH_STEP in clip space: a constant number of depth-buffer steps, so the higher layer
  // wins at every distance. Decals that sit on top (names, light pools, contact shadows) use the same scale (biasMat).
  const DEPTH_STEP = 1.2e-6;
  const PRIO = { verge: 0.5, plaza: 1, grass: 2, cemetery: 2, park: 3, wood: 4, pitch: 5, playground: 5, sand: 5, water: 6,
    footway: 7, steps: 7.4, cycleway: 7.8, rail: 8, pedestrian: 8.2, creep: 8.95, service: 9, car: 10, gutter: 11.6, marking: 12, zebra: 13,
    pave: 14, kerb: 15.5, blob: 17, name: 18, pool: 19 };
  // a material drawn at priority level k on top of the drapes (Meshes, InstancedMeshes, any built-in material)
  function biasMat(mat, k, key) {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position.z -= ' + (k * DEPTH_STEP).toExponential(3) + ' * gl_Position.w;');
    };
    const pk = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
    mat.customProgramCacheKey = () => (pk ? pk() : '') + '|bias' + k + (key || '');
    return mat;
  }
  // ---- the wet ground (2026-12-15, high quality; the user's reference: dark wet asphalt and slabs, puddles that mirror
  // lamps and shop windows). Everything is worked out in world space per pixel, so it needs no extra meshes:
  //  - damp: the whole surface darkens and gets smoother with cftEnv.y (W.wetness), the low parts of the photo first
  //  - puddles: soft noise (big dips + small ones) + the layer's height map + a push towards the gutters; gPudK = how much
  //    water a layer holds. Flat (no photo normals), dark, near mirror-smooth, with ripples and, in rain, drop rings
  //  - leaves: a few fallen leaves on paved layers, one per 0.45 m cell where the noise says so
  //  - gRefl goes out in the pixel's alpha (1 - strength): cft-post.js traces the mirror image there (screen-space reflections)
  const WATER = window.CFTWater;   // ponds and lakes: their shape and their look (cft-water.js)
  const WET_PARS = `uniform highp sampler2DArray groundMsk; uniform float gMOn; uniform float gPudK[${NT}]; uniform float gDep[${NT}]; uniform float gDisp, gCau, gBio, gMir; uniform vec4 gFoot;
float gWat = 0.0, gNight = 0.0;
varying vec3 vGW; varying vec3 vGN;
float gRgh = 0.85, gPud = 0.0, gShore = 0.0, gDamp = 0.0, gLeaf = 0.0, gSpk = 0.0; vec3 gRip = vec3(0.0);
vec2 gRings(vec2 p, float t) {   // expanding drop rings, one per cell
	vec2 c = floor(p), f = fract(p) - 0.5; float h = gvh(c + 3.1), ph = fract(t * (0.7 + 0.5 * h) + h * 9.0);
	vec2 d = f - (vec2(gvh(c + 7.7), gvh(c + 1.9)) - 0.5) * 0.5; float r = length(d);
	return d / max(r, 1e-3) * sin((r - ph * 0.45) * 60.0) * (1.0 - smoothstep(0.0, 0.07, abs(r - ph * 0.45))) * (1.0 - ph);
}
${WATER ? WATER.WAVES : ''}`;
  const WET_COLOR = `
	{
		int WL = int(vGL + 0.5); float has = step(-0.5, vGL), wet = cftEnv.y, hgt = 0.5;
		vec2 wp = vGW.xz;
		if (has > 0.5 && gMOn > 0.5) { vec2 mk = texture(groundMsk, vec3(gUV * gScale[WL], float(WL))).rg; hgt = mk.r; gRgh = mix(0.75, 1.0, mk.g); }
		float paved = (WL == 0 || WL == 1 || WL == 4 || WL == 7) ? has : 0.0;
		float lod = length(fwidth(wp));
		// fallen leaves
		if (paved > 0.5 && lod < 0.06) {
			vec2 lc = floor(wp / 0.45), lf = fract(wp / 0.45) - 0.5; float lh = gvh(lc);
			float many = smoothstep(0.5, 0.8, gvn(wp * 0.13 + 4.4));
			if (lh < 0.05 + 0.34 * many) {
				float a = lh * 190.0; vec2 q = lf - (vec2(gvh(lc + 5.3), gvh(lc + 8.8)) - 0.5) * 0.6;
				q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q / (0.055 + 0.05 * gvh(lc + 2.2));
				float w = 0.62 * (1.0 - q.x * q.x) * (1.0 - 0.45 * q.x);
				float in_ = step(abs(q.x), 1.0) * smoothstep(w, w - 0.12, abs(q.y));
				float lk = gvh(lc + 6.6);
				vec3 lcol = lk < 0.4 ? vec3(0.50, 0.31, 0.13) : lk < 0.7 ? vec3(0.60, 0.42, 0.15) : vec3(0.38, 0.20, 0.11);
				lcol *= 1.1 + 0.4 * smoothstep(0.0, 0.1, abs(q.y));
				gLeaf = in_ * (1.0 - smoothstep(0.03, 0.06, lod));
				diffuseColor.rgb = mix(diffuseColor.rgb, lcol, gLeaf);
			}
		}
		float lev = smoothstep(0.965, 0.995, normalize(vGN).y);
		float dip = gvn(wp * 0.17 + 11.3) * 0.5 + gvn(wp * 0.43 + 2.9) * 0.32 + gvn(wp * 1.7 + 6.1) * 0.18;
		// the gutter strip (drawn at its own priority) darkens towards the kerb: use that as "how close to the kerb"
		float gut = (vGP > 11.5 && vGP < 11.98) ? 1.0 - smoothstep(0.19, 0.31, dot(vColor.rgb, vec3(0.3333))) : 0.0;
		float pk = has > 0.5 ? gPudK[WL] : 0.0;
		float lvl = dip + (0.5 - hgt) * 0.16 + gut * 0.24 - (1.0 - pk) * 0.42;
		float T = mix(0.86, 0.49, wet);
		gPud = smoothstep(T, T + 0.05, lvl) * lev * step(0.02, wet) * has * (1.0 - gLeaf * 0.75);
		gShore = smoothstep(T - 0.05, T + 0.004, lvl) * lev * step(0.02, wet) * has * (1.0 - gLeaf * 0.75);
		float seep = smoothstep(T - 0.26, T, lvl);
		gDamp = clamp(wet * (0.62 + 0.5 * seep + 0.25 * (0.5 - hgt)), 0.0, 1.0) * has;
		float lum0 = dot(diffuseColor.rgb, vec3(0.3333));
		diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.74 - 0.12 * smoothstep(0.35, 0.7, lum0)), gDamp);
		diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, gPud);
		gRgh = mix(gRgh, 0.34 + 0.3 * hgt, gDamp * (paved > 0.5 ? 0.9 : 0.45));
		gRgh = mix(gRgh, max(gRgh, 0.5), gShore * (1.0 - gPud));
		gRgh = mix(gRgh, 0.07, smoothstep(0.02, 0.35, gPud));   // smooth right up to the shore (a half-rough rim drew a gold line round every puddle)
		gRgh = clamp(gRgh + smoothstep(0.03, 0.25, lod) * 0.1, 0.05, 1.0);
		if (gPud > 0.01) {
			float t = cftEnv.x;
			vec2 r = vec2(gvn(wp * 2.3 + t * 0.35) - 0.5, gvn(wp * 2.3 + 9.0 - t * 0.31) - 0.5) * 0.03;
			if (cftEnv.w > 0.01 && lod < 0.05) r += (gRings(wp * 3.1, t) + gRings(wp * 4.7 + 5.0, t * 1.2)) * 0.10 * cftEnv.w;
			gRip = vec3(r.x, 0.0, r.y);
		}
${WATER ? WATER.COLOR : ''}
	}`;
  // Real depth in the ground (2026-12-25, displacement): within 26 m of the eye the view ray is walked down through the photo's
  // height map until it meets the surface, so slabs stand out of their joints, grass and gravel hide what is behind them, and
  // a short second walk towards the sun gives the bumps their own shadows. The triangles stay flat: no extra geometry.
  const RELIEF = `
	{
		vec2 wx = dFdx(vGW.xz), wy = dFdy(vGW.xz), ux = dFdx(vGUV), uy = dFdy(vGUV);
		float det = wx.x * wy.y - wy.x * wx.y, eye = length(cameraPosition - vGW);
		if (gDisp > 0.5 && gMOn > 0.5 && vGL > -0.5 && eye < 26.0 && abs(det) > 1e-14) {
			int DL = int(vGL + 0.5); float s = gScale[DL], fade = 1.0 - smoothstep(13.0, 26.0, eye), dep = gDep[DL] * fade;
			vec3 vd = (cameraPosition - vGW) / eye; vec2 sh = -vd.xz / max(vd.y, 0.22) * dep;
			vec2 duv = (ux * (sh.x * wy.y - sh.y * wy.x) + uy * (sh.y * wx.x - sh.x * wx.y)) / det * s;
			vec2 u0 = vGUV * s, gx = ux * s, gy = uy * s; mat2 R = mat2(1.0); vec2 ofs = vec2(0.0);
			if (gAnti[DL] > 0.5 && gvn(vGUV * 0.09 + float(DL) * 7.1) * 0.65 + gvn(vGUV * 0.31 + 3.7) * 0.35 > 0.5) { R = mat2(0.42, -0.91, 0.91, 0.42) * 0.83; ofs = vec2(0.53); }   // the same photo the colour uses here
			#define GH(p) textureGrad(groundMsk, vec3(R * (p) + ofs, float(DL)), R * gx, R * gy).r
			float N = mix(18.0, 8.0, clamp(vd.y, 0.0, 1.0)), k = 0.0, pk = 0.0, ph = 0.0, h = 1.0 - GH(u0);
			for (int i = 0; i < 18; i++) { if (k >= h || float(i) >= N) break; pk = k; ph = h; k += 1.0 / N; h = 1.0 - GH(u0 + duv * k); }
			float g1 = ph - pk, g2 = k - h; if (k > 0.0) k = mix(pk, k, clamp(g1 / max(g1 + g2, 1e-4), 0.0, 1.0));
			gUV = vGUV + duv * k / s;
			if (eye < 14.0 && cftSun.w > 0.05 && cftSun.y > 0.06) {
				vec2 ss = cftSun.xz / max(cftSun.y, 0.25) * dep; vec2 su = (ux * (ss.x * wy.y - ss.y * wy.x) + uy * (ss.y * wx.x - ss.x * wx.y)) / det * s;
				float o = 0.0; vec2 p0 = u0 + duv * k;
				for (int i = 1; i <= 5; i++) { float q = float(i) / 5.0 * k; o = max(o, (k - q) - (1.0 - GH(p0 + su * q)) - 0.04); }
				diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.0, 0.22, o) * cftSun.w * (1.0 - smoothstep(9.0, 14.0, eye));
			}
			diffuseColor.rgb *= 1.0 - 0.22 * k * fade;   // less sky reaches the bottom of a joint
		}
	}`;
  function wetify(sh) {
    sh.vertexShader = 'varying vec3 vGW; varying vec3 vGN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = objectNormal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + WET_PARS)
      .replace('#include <roughnessmap_fragment>', WET_COLOR + '\n#include <roughnessmap_fragment>\n\troughnessFactor = gRgh;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	// the water lies flat before it turns to a mirror: rough stones under a thin glossy film sparkled white all along the shore
	if (gShore > 0.01) normal = normalize(mix(normal, mat3(viewMatrix) * normalize(normalize(vGN) + gRip), gShore));
	totalEmissiveRadiance += gSpk * cftSunC.rgb * 1.6 + gNight * mix(vec3(0.03, 0.55, 0.85), vec3(0.2, 1.35, 1.15), min(gNight, 1.0));`)
      .replace('#include <premultiplied_alpha_fragment>', `{
		float nv = clamp(dot(normalize(vGN), normalize(cameraPosition - vGW)), 0.0, 1.0);
		float fr = mix(0.05 + 0.95 * pow(1.0 - nv, 3.6), 0.02 + 0.98 * pow(1.0 - nv, 4.6), step(0.001, gWat));   // water: 2% straight down, a mirror far off
		float rs = gMir * fr * max(max(gPud, gWat), gDamp * 0.42 * (1.0 - smoothstep(0.3, 0.75, gRgh)));
		#ifdef USE_FOG
		rs *= 1.0 - fogFactor;
		#endif
		// in steps of 1/64, half a step more on water: that is how the mirror pass knows which waves to bend its picture with
		gl_FragColor.a = 1.0 - clamp((floor(rs * 64.0) + (gWat > 0.5 ? 0.5 : 0.0)) / 64.0, 0.0, 0.96);
	}`);
  }
  function groundify(mat) {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, GU);
      sh.vertexShader = 'attribute float glayer;\nattribute vec2 guv;\nattribute float gprio;\nuniform float gEye;\nattribute float gedge;\nvarying float vGL;\nvarying float vGE;\nvarying float vGP;\nvarying vec2 vGUV;\n' +
        sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tvGL = glayer; vGUV = guv; vGE = gedge; vGP = gprio;')
          .replace('#include <project_vertex>', '#include <project_vertex>\n\tgl_Position.z -= gprio * ' + DEPTH_STEP.toExponential(3) + ' * gl_Position.w;' +
            // Two triangulations of the same hill disagree by a few centimetres, so what lies lower also counts as deeper: the bare
            // terrain 32 cm, a lawn 20, a footpath 6, its grassy edge 0 (depth only, nothing moves on the screen). 2026-12-28 (the user:
            // "fighting for Z space, so the path appears and disappears"): this used to push every vertex away from the eye, which
            // threw away the gprio line above and bent across big triangles, so a path sank into the lawn and came back as you moved.
            // Scaling a flat ground about the eye by sink / eye height lowers it by exactly `sink`, and in clip space that is one
            // constant added to z: the same for every triangle, however big, near or half behind you.
            '\n\tif (gprio < 8.94) { float sink = gprio < 0.01 ? 0.32 : max(0.26 - 0.029 * gprio, 0.0); gl_Position.z -= sink / gEye * projectionMatrix[3][2]; }');
      sh.fragmentShader = `uniform highp sampler2DArray groundTex; uniform highp sampler2DArray groundNrm;
uniform float gOn; uniform vec3 gMean[${NT}]; uniform float gScale[${NT}]; uniform float gK[${NT}]; uniform float gReal[${NT}];
uniform float gNOn; uniform float gNK[${NT}]; uniform float gAnti[${NT}];
varying float vGL; varying float vGE; varying float vGP; varying vec2 vGUV;
vec2 gUV, gDN = vec2(0.0); float gDirt = 0.0;
float gvh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float gvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(gvh(i), gvh(i + vec2(1.0, 0.0)), f.x), mix(gvh(i + vec2(0.0, 1.0)), gvh(i + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
	// a growing edge (Geo.strip): grass and earth reach over a path in tufts and crumbs instead of stopping on a ruled line
	float gLip = 0.0;
	if (vGE > 0.5) {
		float fe = length(fwidth(vGUV)), far = smoothstep(0.03, 0.2, fe);
		float th = mix(gvn(vGUV * 2.3) * 0.42 + gvn(vGUV * 7.0 + 3.0) * 0.3 + gvn(vGUV * 26.0 + 8.0) * 0.28, 0.5, far), d = vGE - 1.0 - (0.04 + 0.9 * th);
		if (d < 0.0) discard;
		gLip = (1.0 - smoothstep(0.0, 0.16, d)) * (1.0 - far) * step(vGE, 1.97);
	}
	gUV = vGUV;${GFX ? RELIEF : ''}
	if (gOn > 0.5 && vGL > -0.5) {
		int L = int(vGL + 0.5);
		vec2 uv = gUV * gScale[L];
		vec3 m = gMean[L];
		vec3 t = texture(groundTex, vec3(uv, float(L))).rgb;
		// anti-tiling (2026-12-15): organic layers read the photo twice, the second time turned and scaled, and a soft
		// noise picks between them in patches a few photos wide, so the repeat never lines up into a grid
		if (gAnti[L] > 0.5) {
			vec3 t2 = texture(groundTex, vec3(mat2(0.42, -0.91, 0.91, 0.42) * uv * 0.83 + 0.53, float(L))).rgb;
			float pick = gvn(vGUV * 0.09 + float(L) * 7.1) * 0.65 + gvn(vGUV * 0.31 + 3.7) * 0.35;
			t = mix(t, t2, smoothstep(0.38, 0.62, pick));
		}
		// big soft patches (the same photo, ~14x larger and turned) so wide lawns and long roads don't repeat
		vec3 big = texture(groundTex, vec3(mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.071 + 0.37, float(L))).rgb / m;
		float patchy = mix(1.0, dot(big, vec3(0.3333)), 0.55);
		// micro-variation: a few per cent of light and shade at 1-2 m and 8-10 m (wear, damp, sun-bleached spots)
		patchy *= 0.95 + 0.07 * gvn(vGUV * 0.55 + 1.3) + 0.05 * gvn(vGUV * 0.11 + 9.1) - 0.025;
		vec3 base = diffuseColor.rgb;
		// bare yards and lots (layer 6): weedy grass and darker dirt grow in, in soft multi-scale patches, instead of one
		// photo repeated edge to edge
		if (L == 6) {
			float w = gvn(vGUV * 0.07 + 2.3) * 0.55 + gvn(vGUV * 0.23 + 5.1) * 0.3 + gvn(vGUV * 0.9 + 8.7) * 0.15;
			float weeds = smoothstep(0.46, 0.68, w), dirt = (1.0 - smoothstep(0.24, 0.42, w));
			vec3 gt = texture(groundTex, vec3(vGUV * gScale[2], 2.0)).rgb / gMean[2];
			vec3 dt = texture(groundTex, vec3(vGUV * gScale[5] * 0.8, 5.0)).rgb / gMean[5];
			t = mix(t, gMean[6] * gt, weeds * 0.85);
			t = mix(t, gMean[6] * dt * 0.92, dirt * 0.7);
			base *= mix(vec3(1.0), vec3(0.9, 1.07, 0.82), weeds * 0.8) * mix(1.0, 0.86, dirt);
		}
		float gfw = length(fwidth(vGUV)), near_ = 1.0 - smoothstep(0.02, 0.09, gfw);
		if (L == 1) {   // every slab has its own age: some newer and paler, some stained; chewing gum, and weeds in the joints
			vec2 sc = vGUV / vec2(1.5, 2.0), si = floor(sc), sf = (fract(sc) - 0.5) * vec2(1.5, 2.0); float h1 = gvh(si + 3.7), h2 = gvh(si + 51.3);
			patchy *= 0.9 + 0.2 * h1; if (h2 > 0.93) base *= vec3(1.13, 1.12, 1.08); else if (h2 < 0.08) base *= vec3(0.86, 0.83, 0.8);
			float jd = min(0.75 - abs(sf.x), 1.0 - abs(sf.y)), wd = smoothstep(0.6, 0.8, gvn(vGUV * 0.7 + 4.0)) * (1.0 - smoothstep(0.012, 0.05, jd + 0.04 * gvn(vGUV * 31.0)));
			base = mix(base, vec3(0.3, 0.4, 0.17), wd * 0.8 * near_);
			vec2 gc = floor(vGUV / 0.6), gf = fract(vGUV / 0.6) - 0.5; float gh = gvh(gc + 17.0);
			if (gh > 0.86) base *= 1.0 - 0.42 * near_ * (1.0 - smoothstep(0.02, 0.035, length((gf - (vec2(gvh(gc + 2.0), gvh(gc + 6.0)) - 0.5) * 0.7) * 0.6)));
		} else if (L == 0) {   // old asphalt: square repairs in a newer, darker mix with a tar seam, and oil under where cars stop
			vec2 pc = floor(vGUV / 7.0), pf = (fract(vGUV / 7.0) - 0.5) * 7.0; float ph1 = gvh(pc + 23.0);
			if (ph1 > 0.8) { float a = ph1 * 90.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * pf; vec2 hs = vec2(0.5 + 1.1 * gvh(pc + 4.0), 0.4 + 0.8 * gvh(pc + 9.0)); float e = max(abs(q.x) - hs.x, abs(q.y) - hs.y);
				base *= 1.0 - 0.17 * (1.0 - smoothstep(-0.01, 0.01, e)) - 0.4 * near_ * (1.0 - smoothstep(0.015, 0.04, abs(e))); }
			float oil = smoothstep(0.76, 0.9, gvn(vGUV * 0.8 + 31.0)) * smoothstep(0.4, 0.7, gvn(vGUV * 5.0 + 2.0)); base *= 1.0 - 0.28 * oil;
		} else if (L == 2) {   // lawns: straw-dry and lush patches, clover, a mown sheen
			float dr = gvn(vGUV * 0.16 + 7.0) * 0.6 + gvn(vGUV * 0.61 + 1.0) * 0.4; base *= mix(vec3(0.86, 1.0, 0.8), vec3(1.0), smoothstep(0.25, 0.45, dr)); base = mix(base, base * vec3(1.28, 1.1, 0.78), smoothstep(0.62, 0.82, dr) * 0.75);
			base *= 1.0 - 0.16 * smoothstep(0.62, 0.7, gvn(vGUV * 1.9 + 5.0)) * near_;
		} else if (L == 7 && vGP < 9.7) {
			// Dirt paths and tracks, all worked out here, no two metres alike (2026-12-28): ochre earth in soft patches, dark damp hollows,
			// a crust that cracks where it dried out, straw, and pebbles of three sizes that stick out and throw a little shade.
			gDirt = 1.0; float lo = gvn(vGUV * 0.19 + 3.0), mi = gvn(vGUV * 0.83 + 11.0), sm = gvn(vGUV * 3.9 + 5.0), fi = gvn(vGUV * 23.0 + 2.0), lum = dot(base, vec3(0.3333)) / 0.62;
			float damp = smoothstep(0.52, 0.78, lo * 0.62 + mi * 0.38), dry = 1.0 - smoothstep(0.3, 0.52, lo * 0.62 + mi * 0.38);
			vec3 e = mix(vec3(0.47, 0.34, 0.215), vec3(0.67, 0.535, 0.37), smoothstep(0.22, 0.78, mi * 0.45 + sm * 0.4 + lo * 0.15));
			e = mix(e, vec3(0.335, 0.235, 0.155), damp * 0.72); e = mix(e, vec3(0.75, 0.64, 0.48), dry * 0.45);
			e *= 0.84 + 0.2 * mix(0.5, fi, near_) + 0.12 * sm;
			t = texture(groundTex, vec3(vGUV * gScale[6] * 1.3, 6.0)).rgb / gMean[6] * m; patchy = 1.0;
			if (near_ > 0.01) {
				gDN = vec2(gvn(vGUV * 6.0 + 1.0) - gvn(vGUV * 6.0 + vec2(1.35, 1.0)), gvn(vGUV * 6.0 + 1.0) - gvn(vGUV * 6.0 + vec2(1.0, 1.35))) * 1.1 * near_;
				if (dry > 0.05) {   // cracks: the seam between the two nearest cells
					vec2 cp = vGUV * 5.2 + (vec2(gvn(vGUV * 3.0), gvn(vGUV * 3.0 + 9.0)) - 0.5) * 0.9, ci = floor(cp), cf = fract(cp); float d1 = 9.0, d2 = 9.0;
					for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), r = o + vec2(gvh(ci + o), gvh(ci + o + 37.0)) - cf; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
					e *= 1.0 - 0.5 * (1.0 - smoothstep(0.01, 0.075, sqrt(d2) - sqrt(d1))) * dry * near_;
				}
				for (int s = 0; s < 3; s++) {
					float cs = s == 0 ? 0.31 : s == 1 ? 0.12 : 0.045; vec2 g = vGUV / cs + float(s) * 17.3, id = floor(g), f = fract(g) - 0.5; float h = gvh(id + 5.0), h2 = gvh(id + 71.0);
					if (h < (s == 0 ? 0.13 : s == 1 ? 0.27 : 0.4) * (0.45 + 1.1 * gvn(vGUV * 0.6 + float(s) * 9.0))) {
						float a = h2 * 40.0; vec2 q = f - (vec2(h2, gvh(id + 23.0)) - 0.5) * 0.42; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y *= 1.15 + 0.6 * h2; float R = 0.13 + 0.15 * gvh(id + 47.0), l = length(q) * (1.0 + 0.22 * (gvn(q * 9.0 + id) - 0.5)) / R;
						e *= 1.0 - 0.4 * (1.0 - smoothstep(0.85, 1.45, l)) * step(1.0, l) * near_;
						if (l < 1.0) { vec3 st = mix(mix(vec3(0.44, 0.415, 0.39), vec3(0.72, 0.68, 0.61), h2), vec3(0.52, 0.37, 0.27), step(0.8, gvh(id + 91.0))); e = mix(e, st * (0.72 + 0.4 * (1.0 - l * l)) * (0.92 + 0.16 * fi), near_); vec2 w = f * 0.0 + (f - (vec2(h2, gvh(id + 23.0)) - 0.5) * 0.42) / R; gDN = mix(gDN, w * (0.35 + 0.9 * l), near_); }
					}
				}
				vec2 sc = vGUV / 0.24, si = floor(sc), sf = fract(sc) - 0.5; float sh = gvh(si + 131.0);   // bits of straw and twigs
				if (sh > 0.8) { float a = sh * 400.0; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * sf; e = mix(e, sh > 0.93 ? vec3(0.27, 0.19, 0.12) : vec3(0.8, 0.68, 0.42), (1.0 - smoothstep(0.012, 0.03, abs(q.y + 0.05 * q.x * q.x))) * step(abs(q.x), 0.22 + 0.18 * gvh(si + 7.0)) * near_ * 0.85); }
			}
			base = mix(vec3(dot(e, vec3(0.3333))), e, 0.86) * 1.22 * clamp(lum, 0.6, 1.25);
		}
		base *= 1.0 - 0.5 * gLip;
		vec3 detail = mix(vec3(1.0), t / m, gK[L]) * patchy;
		if (gDirt > 0.5) detail = mix(vec3(1.0), t / m, 0.42);
		vec3 photo = t * (dot(base, vec3(0.3333)) / max(dot(m, vec3(0.3333)), 0.02)) * patchy;
		diffuseColor.rgb = mix(base * detail, photo, gReal[L] * (1.0 - gDirt));
	}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
	if (gNOn > 0.5 && vGL > -0.5) {
		int NL = gDirt > 0.5 ? 6 : int(vGL + 0.5);
		vec3 tn = texture(groundNrm, vec3(gUV * gScale[NL], float(NL))).xyz * 2.0 - 1.0;
		// tangent x = ground u (world x), y = ground v (world z); fade the detail out far away (it only shimmers there)
		float nf = gNK[NL] * (1.0 - smoothstep(0.02, 0.08, length(fwidth(vGUV * gScale[NL]))));
		normal = normalize(normal + mat3(viewMatrix) * vec3(tn.x, 0.0, tn.y) * nf + mat3(viewMatrix) * vec3(gDN.x, 0.0, gDN.y));
	}`);
      if (GFX) wetify(sh);
    };
    mat.customProgramCacheKey = () => 'cft-ground' + (GFX ? '-wet' : '');
  }
  groundify(MAT.terrain); groundify(MAT.drape);
  { // the glow round a lamp head: bright in the middle, nothing at the edge (it was an even disc)
    MAT.halo.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vHa;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	{ vec3 hn = normalize(position - vec3(0.0, 5.12, -1.35));
	#ifdef USE_INSTANCING
	hn = mat3(instanceMatrix) * hn;
	#endif
	vHa = dot(normalize(mat3(modelViewMatrix) * hn), normalize(-mvPosition.xyz)); }`);
      sh.fragmentShader = 'varying float vHa;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= pow(clamp(vHa, 0.0, 1.0), 5.0) * 2.4;');
    };
    MAT.halo.customProgramCacheKey = () => 'cft-halo';
  }
  if (GFX) { // the cone of lit mist under a lamp: soft at its sides, bright at the top, gone at the ground and when you stand in it
    MAT.cone = new THREE.MeshBasicMaterial({ color: 0xffcf86, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    MAT.cone.onBeforeCompile = sh => {
      sh.vertexShader = 'varying float vCe; varying float vCy; varying float vCd;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
	{ vec3 cn = vec3(position.x, 0.0, position.z + 1.35); cn = normalize(cn);
	#ifdef USE_INSTANCING
	cn = mat3(instanceMatrix) * cn;
	#endif
	vCe = dot(normalize((modelViewMatrix * vec4(cn, 0.0)).xyz), normalize(-mvPosition.xyz)); vCy = clamp((position.y - 0.17) / 4.9, 0.0, 1.0); vCd = length(mvPosition.xyz); }`);
      sh.fragmentShader = 'varying float vCe; varying float vCy; varying float vCd;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.a *= pow(abs(vCe), 2.2) * vCy * vCy * smoothstep(2.0, 7.0, vCd);');
    };
    MAT.cone.customProgramCacheKey = () => 'cft-cone';
  }
  { // the light pools of far lamps: soft round light (the near ones really light the street, so their disc fades out)
    const mat = MAT.pool;
    mat.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec2 vPl; varying vec3 vPw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPl = vec2(position.x, position.z + 1.35) / 5.5;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n\tvPw = mvPosition.xyz;');
      sh.fragmentShader = 'varying vec2 vPl; varying vec3 vPw;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\t{ float r = clamp(1.0 - length(vPl), 0.0, 1.0); diffuseColor.a *= r * r' + (GFX ? ' * smoothstep(48.0, 72.0, length(vPw))' : ' * 1.6') + '; }');
    };
    mat.customProgramCacheKey = () => 'cft-pool';
    biasMat(mat, PRIO.pool);
  }
  // Loads the photos into the texture array (512 px on low quality) and measures each photo's average colour.
  function loadGround() {
    if (!renderer.capabilities.isWebGL2) return;
    const S = LOW ? 512 : 1024;
    const load = t => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '_/theme/ground-' + t.f + '.jpg?v=3'; });
    Promise.all(TEX.map(load)).then(ims => {
      if (destroyed || ims.some(im => !im)) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * NT);
      ims.forEach((im, i) => {
        g.drawImage(im, 0, 0, S, S);
        const px = g.getImageData(0, 0, S, S).data;
        data.set(px, i * S * S * 4);
        let r = 0, gg = 0, b = 0, n = 0;
        for (let k = 0; k < px.length; k += 4 * 7) { r += px[k]; gg += px[k + 1]; b += px[k + 2]; n++; }
        GU.gMean.value[i].set(r / n / 255, gg / n / 255, b / n / 255);
      });
      const tex = new THREE.DataArrayTexture(data, S, S, NT);
      tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      tex.anisotropy = Math.min(LOW ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      GU.groundTex.value = tex; GU.gOn.value = 1;
      W.groundTextures = true;
      loadGroundMaps('-n', true);
      if (GFX) loadGroundMaps('-m', false);   // height + roughness: where water collects
    });
  }
  function loadGroundMaps(suffix, normals) {
    const S = LOW ? 256 : 512;
    const load = t => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = '_/theme/ground-' + t.f + suffix + '.jpg?v=3'; });
    Promise.all(TEX.map(load)).then(ims => {
      if (destroyed || ims.some(im => !im)) return;
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(S * S * 4 * NT);
      ims.forEach((im, i) => {
        g.clearRect(0, 0, S, S); g.drawImage(im, 0, 0, S, S);
        const px = g.getImageData(0, 0, S, S).data;
        if (normals) for (let k = 1; k < px.length; k += 4) px[k] = 255 - px[k];   // Blender's green = image up = -v here
        data.set(px, i * S * S * 4);
      });
      const tex = new THREE.DataArrayTexture(data, S, S, NT);
      tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
      tex.needsUpdate = true;
      if (normals) { GU.groundNrm.value = tex; GU.gNOn.value = 1; W.groundNormals = true; }
      else { GU.groundMsk.value = tex; GU.gMOn.value = 1; W.groundMasks = true; }
    });
  }
  const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'track']);
  const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary']);
  const ROAD_STYLE = {
    car: { col: new THREE.Color(0x50525a), y: 0.08, l: TL.asphalt }, service: { col: new THREE.Color(0x5a5e6c), y: 0.075, l: TL.asphalt },
    // footpaths are gravelly stone dust without slab joints, laid in world coordinates, so where two cross they are one
    // surface (2026-12-27: concrete slabs lying across each other on the grass looked like they floated)
    pedestrian: { col: new THREE.Color(0xc4baa6), y: 0.05, l: TL.bricks }, footway: { col: new THREE.Color(0xb3a68c), y: 0.04, l: TL.path },
    steps: { col: new THREE.Color(0xa69d8f), y: 0.045, l: TL.bricks }, cycleway: { col: new THREE.Color(0x6e7c74), y: 0.045, l: TL.asphalt },
    dirt: { col: new THREE.Color(0xa88c66), y: 0.07, l: TL.path },   // farm and forest tracks
    rail: { col: new THREE.Color(0x857d74), y: 0.05, l: TL.path },   // railways: a bed of stones, sleepers and two rails (railsOn)
  };
  const roadStyle = t => t === 'track' ? ROAD_STYLE.dirt : t === 'service' ? ROAD_STYLE.service : CAR.has(t) ? ROAD_STYLE.car : (ROAD_STYLE[t] || ROAD_STYLE.footway);
  // [3D colour, lift, minimap colour, ground photo]
  const AREA = {
    plaza: [0xb9b2a4, 0.012, '#d9d3c6', TL.bricks], grass: [0x76a457, 0.018, '#bfe0a6', TL.grass], cemetery: [0x7f9f6a, 0.018, '#c4dcb4', TL.grass],
    park: [0x6c9a4e, 0.024, '#b4d89b', TL.grass], wood: [0x4f7f3a, 0.03, '#9cc988', TL.forest], pitch: [0x5f9e48, 0.036, '#a9d68f', TL.grass],
    playground: [0xc4a679, 0.036, '#e5d4b3', TL.sand], sand: [0xd8c9a0, 0.036, '#efe4c4', TL.sand], water: [0x4f8fbf, 0.045, '#9fcff0', TL.none],
  };

  // Merges coloured primitives into one vertex-coloured geometry (people, cars, props).
  const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  // Surface classes (2026-11-19, read by cft-gfx.js pbr materials): 0 matte, 1 car paint, 2 glass, 3 metal, 4 skin, 5 wet /
  // eyes, 6 cloth, 7 hair, 8 leaves, 9 plastic, 10 wood, 11 bark. m.as(k) sets the class for what follows (null = look it
  // up); m.kOf = {hexColour: class} (or the builder-wide KOF while W.person runs) picks it by colour. Without either,
  // PROP_K does (2026-11-27): bench slats are wood, the dark street-furniture greys metal, so they get those detail textures.
  let KOF = null;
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
    kFor(hex) { if (this.k != null) return this.k; const t = this.kOf || KOF; return t ? t[hex] || 0 : PROP_K[hex] || 0; }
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
      const t = this.kOf || KOF, k = this.k != null ? this.k : (t && t.raw) || 0;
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
  const LOD_R = 140, TREE_LO = LOW ? null : GROWN.LO;
  // The leaf cards' texture and the few shader lines every tree material shares: the cut-out (kept full in small mip levels, or
  // far crowns would thin out), brightness x tint, brown twigs, light on both sides of a card, a little wind; near = fold away
  // the instances the pool draws in detail (TREEU.uNear: x, z, radius). Nothing shows until the photo has loaded.
  const TREEU = { uNear: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: 0 } };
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
      sh.vertexShader = 'uniform vec4 uNear; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	#ifdef USE_INSTANCING
	{ vec2 tw = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
	${o.sway ? `float bend = max(0.0, position.y - 1.0) * 0.012;
	transformed.xz += bend * vec2(sin(uWind * 0.9 + tw.x * 0.31), cos(uWind * 0.7 + tw.y * 0.27));
	${o.cards ? 'transformed += normal * 0.018 * sin(uWind * 2.6 + position.x * 5.0 + position.z * 4.0 + tw.x);' : ''}` : ''}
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
    return mat;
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
  // the everyday street (2026-12-15, the user: "richer and denser"): modelled in Blender (tools/prop_models.py, d_* in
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
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.addRaw(g);
    for (let i = 0; i < 7; i++) { const t = h(i + 600) * 6.28, r = 0.3 + 0.26 * h(i + 610), x = Math.cos(t) * r, z = Math.sin(t) * r, y = 0.17 + 0.05 * h(i + 620); b.add(CYL6, 0x5f9c3c, x, y / 2 + 0.03, z, 0, 0, 0, 0.01, y, 0.01); b.add(CYL8, i % 3 ? 0xf7f4ea : 0xf2b8d0, x, y + 0.03, z, 0.2, 0, 0.1, 0.07, 0.012, 0.07); b.add(CYL6, 0xf2b134, x, y + 0.038, z, 0.2, 0, 0.1, 0.026, 0.014, 0.026); }
    for (let i = 0; i < 6; i++) { const t = h(i + 700) * 6.28, r = 0.25 + 0.3 * h(i + 710), s = 0.05 + 0.05 * h(i + 720); b.add(SPHERE, 0x8f8b84, Math.cos(t) * r, 0.075, Math.sin(t) * r, 0, t, 0, s * 1.4, s * 0.7, s); }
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
  MAT.hole = GFX ? biasMat(GFX.pbr(), PRIO.name, 'h') : null;   // manhole covers: in the road, over its markings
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
  const CGU = { cftSat: { value: cgTex }, cftGrid: { value: new THREE.Vector4(2000, CG_N, 0, 0) }, cftWave: { value: new THREE.Vector4(0, 0, 0, 0) }, cftOff: { value: 0 },
    // the colour you carry (2026-12-24): x, z, radius, strength; T = time, how bright its edge is (fxTick)
    cftAura: { value: new THREE.Vector4(0, 0, 20, 1) }, cftAuraT: { value: new THREE.Vector2() },
    // the city dances (cft-wacky.js): lean x and z per metre of height, the height it starts at, stretch per metre. All 0 = still
    cftSway: { value: new THREE.Vector4(0, 0, 0, 0) } };
  CGW.sway = CGU.cftSway.value;
  CGW.fxq = q => { if (q !== undefined) PERF.fxq = q; return PERF.fxq == null ? 3 : PERF.fxq; };   // effects quality 0-3 (tests, the perf levels)
  CGW.setAura = k => { auraK = k; CGU.cftAura.value.w = k; };
  const CG_FRAG = `uniform sampler2D cftSat; uniform vec4 cftGrid; uniform vec4 cftWave; uniform float cftOff; uniform vec4 cftAura; uniform vec2 cftAuraT; varying vec2 vCftW;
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
	cs = clamp(max(cs, cftOff), 0.0, 1.0);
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
		float vk = vt.a * (1.0 - held) * (1.0 - clamp(cftWave.w * smoothstep(cftWave.z - 26.0, cftWave.z - 3.0, wd) * (1.0 - smoothstep(cftWave.z, cftWave.z + 3.0, wd)), 0.0, 1.0));
		float vl = pow(max(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001), 0.88);
		gl_FragColor.rgb = mix(gl_FragColor.rgb, vl * vt.rgb * 2.0, vk);
	}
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
  for (const [k, ch] of [['walls', 'r'], ['plain', 'r'], ['terrain', 'ground'], ['drape', 'ground'], ['trunk', 'b'], ['crown', 'b'], ['trunkN', 'b'], ['crownN', 'b'], ['bush', 'b'], ['hedge', 'b'], ['prop', 'g'], ['kit', 'r'], ['tint', 'g'], ['car', 'g'], ['wreck', 'g'], ['decor', 'g'], ['dglow', 'g'], ['hole', 'g']]) greyify(MAT[k], ch);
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
	vec2 u = d.xz / L, q = o.xz - cameraPosition.xz, ax = normalize(cm[2].xz + vec2(1e-5, 0.0)); float al = abs(dot(ax, u)), ac = abs(ax.x * u.y - ax.y * u.x), s = dot(q, u), k = clamp(s / L, 0.0, 1.0);
	float side = length(q - u * clamp(s, 0.0, L)) - (2.4 * ac + al), up = max(0.0, cameraPosition.y + d.y * k - o.y - 2.0);
	return (1.0 - smoothstep(0.1, 0.8, max(side, 0.0) + up * 1.5)) * (1.0 - smoothstep(L - 1.3, L - 0.5, s - 2.4 * al - ac)) * cftSeeP.w;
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
        const gone = b[6] && smashed.get(b[6]) === true;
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
    im.getMatrixAt(at[1], _sm); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(at[1], _sm); im.instanceMatrix.needsUpdate = true; poolT = null;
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
      if (b.tall) {   // somebody real: a second, long one away from the sun. Most streets lie in a building's shade, where the sun's own shadow of you is swallowed (2026-12-28, "I still see no shadows"); low quality has no other
        const hl = Math.hypot(sunDir.x, sunDir.z) || 1, len = Math.min(1.7, b.tall * hl / Math.max(0.35, sunDir.y)) * sc, w = b.r * 1.7 * sc, m = len * 0.5 + 0.1 + up * 0.5, x = _csw.x - sunDir.x / hl * m, z = _csw.z - sunDir.z / hl * m;
        if (nr < DYN_MAX - 1) { blobMatrix(x, LV && LV.any() ? surfaceAt(x, z, _csw.y + 0.6) : standAt(x, z), z, Math.atan2(sunDir.x, sunDir.z), w, len + w, true); dynRound.setMatrixAt(nr, _csm); dynRound.setColorAt(nr++, _csc.setScalar(0.85 * fade)); }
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
  W.boroughsReady = () => boro.pts.length > 0 || (boro.tiles.size > 0 && [...boro.tiles.values()].every(v => v === 'error'));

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
  const newLevels = () => { LV = window.CFTLevels.create({ ground: groundAt, known, cap: capNode, GS, blocked: (x, z) => heightAt(x, z) > 0 || heightAt(x + 1, z) > 0 || heightAt(x - 1, z) > 0 }); W.levels = LV; };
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
    if (f.e < 2.5) { const t = f.e / 2.5; return h - Math.max(-0.5, Math.min(0.5, h - g)) * (1 - t * t * (3 - 2 * t)); }   // no doorstep where a deck or a ramp meets the street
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
  W.subDebug = (x, z, r) => allSubs.filter(s => rectDist(s, x, z) < r).map(s => ({ k: s.tile.k + '#' + s.idx, d: Math.round(rectDist(s, x, z)), reg: !!s.reg, regJob: !!s.regJob, job: !!s.job, group: !!s.group, terrain: terrainReady(s, true), fallback: !!s.fallback }));

  // ---------------------------------------------------------------- grids
  const ckey = (i, j) => Math.floor(i / CH) * 1e6 + Math.floor(j / CH);
  function gridSet(map, Type, i, j, v) {
    const k = ckey(i, j);
    let a = map.get(k);
    if (!a) map.set(k, a = new Type(CH * CH));
    const idx = (j - Math.floor(j / CH) * CH) * CH + (i - Math.floor(i / CH) * CH);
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
  // lchunks (a 0.5 m grid) keeps the drawn lift in centimetres, pavements use the same fine grid; road quads are split so
  // the surface follows the hill across.
  const LCELL = 0.5;   // the road-surface grid (lchunks) is finer than CELL so feet don't float or sink at road edges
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
  function streetPlan(s, surfaces) { return run(streetPlanSteps(s, surfaces)); }
  function* streetPlanSteps(s, surfaces) {
    const box = roadBox(s), list = [];
    if (s.rec.r.length) for (const q of allSubs) {
      if (!q.rec.r.length || apart(roadBox(q), box, 30)) continue;
      regRoads(q);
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
    s.props = layProps(s);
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
  // What is in a shop's window: the display in cft-gfx's SHOP_WIN by kind of place; an unknown kind gets one of the ordinary
  // shops by its own number, so it is always the same one.
  const WIN_OF = { clothes: 0, grocery: 1, pet: 1, cafe: 2, bakery: 2, icecream: 2, hearton: 2, tech: 3, jewelry: 4, books: 5, library: 5, flowers: 6, salon: 7, pharmacy: 7, toys: 8, gift: 8, joke: 8, restaurant: 9, fastfood: 9, lounge: 9, hotel: 10,
    furniture: 10, laundry: 10, hardware: 11, bike: 11, garage: 11, gym: 11, stadium: 11, music: 12, bank: 13, post: 13, clinic: 13, school: 13, museum: 13, community: 13, cinema: 13, landmark: 13, metro: 13, park: 6, fortune: 4 };
  const WIN_ANY = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 2, 9, 1];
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
  const propBuckets = new Map(), smashed = new Map(), WRECK_COL = 0x2b2a2e, ZERO3 = new THREE.Vector3(0, 0, 0);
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
            const pc = { x, z, yaw, ux, uz, van, tint, sp };
            const list = van ? P.van : P['car' + sp];
            pc.prop = indexProp(s, van ? 'van' : 'car', list.length / 4, x, z, van ? { car: pc, tint } : { car: pc, tint, sp });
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
          put(k, x, z, Math.atan2(-uz * sd, ux * sd) + (k === 'gnome' || k === 'flamingo' ? (rnd() - 0.5) * 1.5 : 0), k === 'gnome' ? 0.9 + rnd() * 0.5 : stat ? 0.5 : 1);   // small ones on the pavement, so you can pass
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
  function carAt(x, z, R) {
    const list = carBuckets.get(bkey(x, z));
    if (!list) return null;
    for (const c of list) {
      if (c.gone) continue;  // borrowed (or a loose car that drove off)
      const dx = x - c.x, dz = z - c.z, along = dx * c.ux + dz * c.uz, across = -dx * c.uz + dz * c.ux, b = carBox2(c);
      if (Math.abs(along) < b.hl + R && Math.abs(across) < b.hw + R) return c;
    }
    return null;
  }
  W.carAt = carAt;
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
      if (st === true || st === 'gone' || (st === 'wreck')) continue;
      if (e.car && !(opts && opts.cars)) continue;
      if (opts && opts.kind && e.k !== opts.kind) continue;
      const d = Math.hypot(e.x - x, e.z - z) - (e.car ? 1.2 : e.k === 'tree' ? 0.3 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  };
  // the nearest thing to smash / parked car to borrow within R (the mission arrow; 2026-12-16)
  // the nearest open water within R, a point a little inside it (tests, pictures)
  W.nearestWater = (x, z, R) => { let b = null, bd = R; for (const s of allSubs) for (const w of s.water || []) { const q = w.p; let cx = 0, cz = 0; for (let i = 0; i < q.length; i += 2) { cx += q[i]; cz += q[i + 1]; } cx /= q.length / 2; cz /= q.length / 2; for (let i = 0; i < q.length; i += 2) { const d = Math.hypot(q[i] - x, q[i + 1] - z); if (d < bd) { bd = d; b = { x: q[i] + (cx - q[i]) * 0.3, z: q[i + 1] + (cz - q[i + 1]) * 0.3 }; } } } return b; };
  const nearestIn = (B, x, z, R, ok) => { let b = null, bd = R; for (let gx = x - R; gx <= x + R; gx += BUCKET) for (let gz = z - R; gz <= z + R; gz += BUCKET) for (const e of B.get(bkey(gx, gz)) || []) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd && ok(e)) { bd = d; b = e; } } return b; };
  W.nearestSmash = (x, z, R) => nearestIn(propBuckets, x, z, R, e => !e.car && !smashed.has(e.key));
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
    smashed.set(e.key, car ? 'wreck' : true);
    if (car) {
      if (e.loose) { e.loose.traverse(o => { if (o.isMesh && o.material && o.material.vertexColors) { o.material = MAT.wreck; } }); e.loose.rotation.z = 0.12; e.loose.position.y -= 0.18; }
      else setInstance(e, im => { im.getMatrixAt(e.i, _sm); _sm.decompose(_sp, _sq, _ss); _sq.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12))); _sp.y -= 0.18; _sm.compose(_sp, _sq, _ss); im.setMatrixAt(e.i, _sm); im.setColorAt(e.i, _c.setHex(WRECK_COL)); });
      fires.push({ x: e.x, z: e.z, t: 0, life: 9 });
      if (W.onWreckFire) W.onWreckFire(e.x, e.z);  // the campaign's real fire (it spreads; put it out)
      debris(e.x, y + 1.2, e.z, e.k, 14, dir);
    } else {
      setInstance(e, im => { im.getMatrixAt(e.i, _sm); _sm.decompose(_sp, _sq, _ss); _sm.compose(_sp, _sq, ZERO3); im.setMatrixAt(e.i, _sm); });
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
    smashed.clear(); propHp.clear();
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
  // Where a building stands: its walls start at the lowest ground under it (so no gap on a slope) and its floors
  // count from a little above that.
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
    return { lo, base: lo + Math.min(hi - lo, 6) * 0.5 };
  }
  // Draws a street plan: road joints and rounded corners, the paving, a stone kerb along every edge that meets a road, and
  // the low back wall with its verge where the paving meets the yards.
  function layPavements(flat, s, plan) {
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
        // a storm-drain grate in the gutter about every 31 m (each side its own rhythm): small street detail
        const off = g.run + (k.sd > 0 ? 0 : 15.5), n1 = Math.floor((off + k.t1) / 31), t = n1 * 31 - off;
        if (n1 > Math.floor((off + k.t0) / 31) && t > k.t0 + 0.5 && t < k.t1 - 0.5) {
          const cx = ax + g.ux * (t - k.t0), cz = az + g.uz * (t - k.t0);
          const bar = (a, b, o1, o2, up, col) => flat.dquad(cx + g.ux * a - nax * o1, cz + g.uz * a - naz * o1, cx + g.ux * b - nax * o1, cz + g.uz * b - naz * o1, cx + g.ux * b - nax * o2, cz + g.uz * b - naz * o2, cx + g.ux * a - nax * o2, cz + g.uz * a - naz * o2, groundAt, up, col);
          flat.layer = -1; flat.prio = PRIO.marking;
          bar(-0.45, 0.45, 0.08, 0.5, lift + 0.02, drainCol);
          for (let i = -2; i <= 2; i++) bar(i * 0.16 - 0.025, i * 0.16 + 0.025, 0.14, 0.44, lift + 0.022, drainBar);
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
    const g = new Geo(false), dark = new Geo(false), { SLAB, HEAD, ROOF } = window.CFTLevels, col = new THREE.Color();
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
      for (const ring of b.rings) addWalls(walls, ring, y0, top, wc, b.base, gf, b.shops && b.shops.length > 1 ? b.shops : null, ring === b.p ? doors : null);
      const kitHere = KITON && b.m <= 0.5, ornate = kitHere && (fst <= 1 || fst === 5) && !b.g && b.h >= 5 && b.h < 30 && hash(idx * 19 + 5) < 0.55;
      let xg = null, x0 = 0;
      if (kitHere) facadeKit(kit, b, idx, fst, top, walls.wv[2], wc, ornate, doors);   // modelled pieces (KIT): no merged chunks
      if (doors) for (const d of doors) stoop(kit, b, d, idx);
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
        const plH = walls.wv[2] > 0 ? 0.34 : homely ? 0.66 : 0.45 + hv * 0.25, pc = plinthC.copy(wc).lerp(stoneGrey, 0.45).multiplyScalar(0.92);
        if (b.m <= 0.5 && fst !== 6) baseCourse(walls, roofs, b, plH, fst, pc, doors);
        const floors = Math.floor((b.h + 0.4) / FLOOR_H), sc = hash(idx * 3 + 29);
        if (b.m <= 0.5 && (fst <= 2 || fst === 5) && floors >= 2 && floors <= 7 && sc < 0.62) {
          for (let f = gf ? 2 : 1; f < floors; f++) if (sc < 0.25 || f === (gf ? 2 : 1)) cornice(roofs, b.p, b.base + f * FLOOR_H + 0.06, lc, 0.06, 0.13);
        }
      }
      b.fac.rc = rc.getHex();
      if (b.g) { gable(roofs, b.p, top, b.g, rc, wc); if (kitHere) gableKit(kit, b, top, idx, wc); }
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
        const k = s.treeK[i] || 0, j = fill[k]++, m = treeMatrix(s, i, ccx, ccy, ccz), c = treeTint(s, i);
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
        const x = list[i * stride], z = list[i * stride + 1], yaw = list[i * stride + 2], st = smashed.get(propKey(kind, x, z));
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
      hi.setColorAt(0, white); hi.count = 0; hi.castShadow = true; hi.receiveShadow = false; hi.userData.near = true; hi.raycast = () => {};
      culled(hi); im.userData.hi = hi; im.userData.on = []; (sCars = sCars || []).push(im);
    };
    // small street furniture only near you (LOD_R; performance pass 2026-11-27): lamps stay, you see them from far at night
    for (const kind of ['lamp', 'bench', 'hydrant', 'bin', 'box']) if (pr[kind]) { const im = inst(kind, PROP[kind], MAT.prop, pr[kind], 3, true); if (im && !LOW) im.userData.lod = kind === 'lamp' ? undefined : 'hi'; }
    if (pr.hole && !LOW) { const im = inst('hole', PROP.hole, MAT.hole, pr.hole, 3, false); if (im) { im.userData.lod = 'hi'; im.receiveShadow = true; } }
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
        const x = list[i * 5], z = list[i * 5 + 1], sc = list[i * 5 + 4], st = DECOR_HP[kind] && smashed.get(propKey(kind, x, z));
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
    s.group = group; s.kit = kit; poolT = null;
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
  function treeMatrix(s, i, ox, oy, oz) {
    const sx = s.trees[2 * i], sz = s.trees[2 * i + 1], hh = Math.round(sx * 7 + sz * 13), size = (0.75 + hash(hh) * 0.6) * ((s.treeQ && s.treeQ.get(i)) || 1);
    _tq.setFromAxisAngle(_up, hash(hh + 1) * 6.28); _ts.set(size, size * (0.9 + hash(hh + 2) * 0.3), size);
    if (smashed.has(propKey('tree', sx, sz))) _ts.set(0, 0, 0);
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
    W.nearTrees = list.length;
  }
  // ---------------------------------------------------------------- the architecture kit (2026-12-24)
  // The user: "use Blender... the goal is to impress". Balconies, fire escapes, outdoor stairs, bay windows, shopfronts, cornices
  // and everything on the roofs are modelled pieces (tools/city_models.py). buildSub only notes where they go (s.kit, by
  // facadeKit / roofKit); one pool per piece for the whole city draws the nearest ones (like updateNearTrees), so a street
  // costs a draw call per kind however many buildings it has.
  // [piece, ring: 0 street level, 1 roofs and silhouettes (further), most at once, casts a shadow]
  const KIT = [['balcony', 0, 120, 1], ['escape', 0, 70, 1], ['stair', 0, 24], ['ac', 0, 50], ['pipe', 0, 50], ['front', 0, 110], ['cornice', 0, 140], ['winbox', 0, 45], ['baywin', 0, 70, 1],
    ['dormer', 1, 60], ['tank', 1, 26, 1], ['sky', 1, 50], ['plant', 1, 45], ['chimney', 1, 70], ['parapet', 1, 900], ['terrace', 1, 20], ['tooth', 0, 6]];
  const STEPS = 7;   // front steps (stepGeos): the most a door can be above the street
  for (let n = 1; n <= STEPS; n++) for (const L of 'FLR') KIT.push(['step' + L + n, 0, 20]);
  KIT.push(['doorway', 0, 60], ['porch', 0, 60]);
  const KIT_I = {}; KIT.forEach((k, i) => { KIT_I[k[0]] = i; });
  let kitPool = null;
  W.kitName = i => KIT[i][0];   // (cft-roofs.js: what else stands on a roof)
  W.kitStats = () => kitPool ? KIT.map((k, i) => [k[0], kitPool[i].count]).filter(k => k[1]) : null;
  W.kitNear = (name, x, z) => { let best = null, bd = 1e9; const i = KIT_I[name]; for (const s of allSubs) for (const e of (s.kit || [])) if (e[0] === i) { const d = Math.hypot(e[1] - x, e[3] - z); if (d < bd) { bd = d; best = { x: e[1], y: e[2], z: e[3], yaw: e[4], d }; } } return best; };
  // Called by updatePools whenever it refills (you moved or turned): only pieces in the picture, or near enough to throw a shadow
  // into it. Distances follow PERF.extraR; Smooth and Potato draw no kit at all.
  function updateKit(seen) {
    if (!kitPool) return;
    const px = camera.position.x, pz = camera.position.z, E = PERF.extraR >= 60 ? PERF.extraR : 0, RR = [E * 0.72, E * 1.15], lists = KIT.map(() => []);
    if (E) for (const s of allSubs) {
      if (!s.group || !s.group.visible || !s.kit || rectDist(s, px, pz) > RR[1]) continue;
      for (const e of s.kit) { const K = KIT[e[0]], d = Math.hypot(e[1] - px, e[3] - pz); if (d < RR[K[1]] && !s.buildings[e[9]].gone && (d < (K[3] && PERF.shadows ? 30 : 7) || seen(e[1], e[2], e[3], K[0] === 'parapet' ? e[5] / 2 + 1 : 4))) lists[e[0]].push([d, e]); }
    }
    const oy = player.pos.y;
    lists.forEach((L, k) => {
      const im = kitPool[k], cap = KIT[k][2];
      if (L.length > cap) { L.sort((a, b) => a[0] - b[0]); L.length = cap; }
      im.count = L.length; im.visible = L.length > 0; im.castShadow = !!KIT[k][3] && PERF.shadows !== false;
      if (!L.length) return;
      L.forEach(([, e], j) => { _tq.setFromAxisAngle(_up, e[4]); im.setMatrixAt(j, _tm.compose(_tv.set(e[1] - px, e[2] - oy, e[3] - pz), _tq, _ts.set(e[5], e[6], e[7]))); im.setColorAt(j, _tc.setHex(e[8])); });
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
    if (s.cars) carsNear(s, d);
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
      const sd = rectDist(s, cp.x, cp.z);
      for (const im of s.pool) {
        const u = im.userData, g0 = (cullSrc.get(im.geometry) || im.geometry).attributes.position;
        if (!u.bands || u.bandsAt !== g0 || u.bandsLow !== k < 0.6) { u.bands = poolBands(im); u.bandsAt = g0; u.bandsLow = k < 0.6; }
        const B = u.bands, last = B[B.length - 1][2] * k;
        if (sd > last || !im.count) continue;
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
  function carsNear(s, d) {
    for (const im of s.cars) {
      const u = im.userData, A = im.instanceMatrix.array, hi = u.hi, on = [], px = player.pos.x - im.position.x, pz = player.pos.z - im.position.z;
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
        if (!L || rectDist(s, p.x, p.z) > 45) continue;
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
        const wv = geo.wv, bays = shops && L >= 2.5 ? Math.round((u1 - u0) * 4) : 1;
        for (let q = 0; q < bays;) {
          let e = bays;
          if (shops) {
            const near = k => { const t = (k + 0.5) / bays; let bd = 1e9, w = 0; for (const s of shops) { const d = Math.hypot(s[0] - x1 - dx * t, s[1] - z1 - dz * t); if (d < bd) { bd = d; w = s[2]; } } return w; }, w = near(q);
            for (e = q + 1; e < bays && near(e) === w;) e++;
            geo.wv = [wv[0], wv[1], w];
          }
          const a = q / bays, c = e / bays, ax = x1 + dx * a, az = z1 + dz * a, cx = e === bays ? x2 : x1 + dx * c, cz = e === bays ? z2 : z1 + dz * c, ua = u0 + (u1 - u0) * a, uc = e === bays ? u1 : u0 + (u1 - u0) * c;
          geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, v0); geo.vert(cx, y0, cz, nx, 0, nz, aoC, uc, v0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs);
          geo.vert(ax, y0, az, nx, 0, nz, aoC, ua, v0); geo.vert(cx, ys, cz, nx, 0, nz, gcol, uc, vs); geo.vert(ax, ys, az, nx, 0, nz, gcol, ua, vs);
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
  function baseCourse(geo, roofs, b, h, fst, col, doors) {
    const p = b.p, n = p.length / 2, y0 = Math.min(b.lo - 0.4, b.base - 0.3), y1 = b.base + h, v0 = (y0 - b.base) / FLOOR_H / 4, v1 = h / FLOOR_H / 4, wv = geo.wv, lo = bcA.copy(col).multiplyScalar(0.78), cap = bcB.copy(col).lerp(WHITE1, 0.25);
    geo.wv = [7 + fst, wv[1], h];
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x1 = p[2 * i], z1 = p[2 * i + 1], x2 = p[2 * j], z2 = p[2 * j + 1], dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
      if (L < 0.3) continue;
      let u0, u1; if (L < 2.5) { u0 = u; u1 = u + L / WIN_W; u = u1; } else { u0 = i % 4; u1 = u0 + Math.max(1, Math.round(L / WIN_W)); u = 0; }
      const nx = -dz / L, nz = dx / L, ux = dx / L, uz = dz / L, door = doors && doors.find(d => d.i === i), per = (u1 - u0) / L;
      // left of the door, right of it: the course stops at the steps' landing
      for (const [a, c] of door ? [[-DB, door.a - 0.56], [door.a + 0.56, L + DB]] : [[-DB, L + DB]]) {
        const ax = x1 + ux * a + nx * DB, az = z1 + uz * a + nz * DB, bx = x1 + ux * c + nx * DB, bz = z1 + uz * c + nz * DB, ua = (u0 + a * per) / 4, uc = (u0 + c * per) / 4;
        geo.vert(ax, y0, az, nx, 0, nz, lo, ua, v0); geo.vert(bx, y0, bz, nx, 0, nz, lo, uc, v0); geo.vert(bx, y1, bz, nx, 0, nz, col, uc, v1);
        geo.vert(ax, y0, az, nx, 0, nz, lo, ua, v0); geo.vert(bx, y1, bz, nx, 0, nz, col, uc, v1); geo.vert(ax, y1, az, nx, 0, nz, col, ua, v1);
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
        const q = (first + t) % bays, a = (q + 0.5) * cw, g = Math.min(groundAt(...pt(a - 0.5, 0.9)), groundAt(...pt(a + 0.5, 0.9))), rise = b.base + DOOR_Y - g - (paveAt(...pt(a, 0.6)) ? KERB_Y : 0);
        if (rise < 0.12 || rise > STEPS * 0.2) continue;
        const steps = Math.max(1, Math.min(STEPS, Math.round(rise / 0.185))), run = steps * 0.27, land = 0.75;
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
  function stoop(K, b, d, idx) {
    const h = hash(idx * 53 + d.i), yaw = Math.atan2(-d.nx, -d.nz), top = b.base + DOOR_Y;
    kitPut(K, idx, 'step' + (d.side ? d.side > 0 ? 'L' : 'R' : 'F') + d.steps, d.x, top, d.z, yaw, 1, d.rise / (d.steps * 0.185), 1, STOOPC[Math.floor(h * 4)]);
    kitPut(K, idx, h > 0.45 && b.h > 3.4 + DOOR_Y ? 'porch' : 'doorway', d.x, top, d.z, yaw, 1, 1, 1, TRIM[Math.floor(hash(idx * 13 + 7) * TRIM.length)]);
    d.top = top;
    b.stoops = (b.stoops || []).filter(q => q.i !== d.i); b.stoops.push(d);
    if (!b.stoopIx) { b.stoopIx = true; addToBuckets(stoopB, b.x0 - 4, b.z0 - 4, b.x1 + 4, b.z1 + 4, b); }
  }
  // the pieces: origin = the door's sill at the wall, looking along -z (so out of the wall = -z, along it = -x)
  function stepGeos(out) {
    const ST = 0x8b857b, LIP = 0xa39d92, IR = 0x24262b, dy = 0.185, land = 0.75, put = (n, fn) => { const m = new Merge(); fn(m); out[n] = shared(m.build()); };
    for (let n = 1; n <= STEPS; n++) for (const [L, side] of [['F', 0], ['L', 1], ['R', -1]]) put('step' + L + n, m => {
      const at = (a, a2, y, d0, d1) => { const h = n * dy + y + 0.45; m.box(a2 - a, h - 0.045, d1 - d0, ST, -(a + a2) / 2, y - 0.045 - (h - 0.045) / 2, -(d0 + d1) / 2); m.box(a2 - a + 0.04, 0.045, d1 - d0 + 0.03, LIP, -(a + a2) / 2, y - 0.0225, -(d0 + d1) / 2 - 0.012); };
      at(-0.62, 0.62, 0, 0, land);
      for (let k = 1; k < n; k++) { const e = (k - 1) * 0.27; if (side) { const u = 0.62 + e; at(side > 0 ? u : -u - 0.27, side > 0 ? u + 0.27 : -u, -dy * k, 0, land); } else at(-0.62, 0.62, -dy * k, land + e, land + e + 0.27); }
      const end = (n - 1) * 0.27, yb = -dy * (n - 1), H = 0.82, bar = (a, d, y, a2, d2, y2) => seg(m, STICK, IR, -a, y + H, -d, -a2, y2 + H, -d2, 0.02), post = (a, d, y) => m.box(0.026, H, 0.026, IR, -a, y + H / 2, -d);
      if (side) {
        const a0 = -side * 0.59, a1 = side * 0.6, a2 = side * (0.6 + end), z = land - 0.05;
        bar(a0, 0.04, 0, a0, z, 0); bar(a0, z, 0, a1, z, 0); if (n > 1) bar(a1, z, 0, a2, z, yb);
        for (let q = 0; q <= 6; q++) post(a0 + (a1 - a0) * q / 6, z, 0); post(a0, 0.25, 0); post(a0, 0.48, 0); for (let k = 1; k < n; k++) post(side * (0.62 + (k - 0.5) * 0.27), z, -dy * k);
      } else for (const a of [-0.59, 0.59]) { bar(a, 0.04, 0, a, land, 0); if (n > 1) bar(a, land, 0, a, land + end, yb); for (const d of [0.2, 0.45, 0.7]) post(a, d, 0); for (let k = 1; k < n; k++) post(a, land + (k - 0.5) * 0.27, -dy * k); }
    });
    for (const porch of [0, 1]) put(porch ? 'porch' : 'doorway', m => {   // a frame round the wall's own painted door, a mat, on some houses a little roof
      for (const x of [-0.6, 0.6]) m.box(0.14, 2.14, 0.1, 0xffffff, x, 1.07, -0.05); m.box(1.46, 0.17, 0.14, 0xffffff, 0, 2.16, -0.07); m.box(0.74, 0.018, 0.42, 0x6a5a48, 0, 0.012, -0.36);
      if (porch) { m.box(1.72, 0.08, 0.72, 0xffffff, 0, 2.36, -0.36); m.box(1.8, 0.035, 0.77, 0xb9b4a8, 0, 2.42, -0.38); for (const x of [-0.72, 0.72]) { m.box(0.06, 0.34, 0.06, 0xffffff, x, 2.17, -0.04); m.box(0.05, 0.05, 0.62, 0xffffff, x, 2.18, -0.32, 0.5); } }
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
  const FRONT_COLS = [0x1f3d30, 0x4a1a1c, 0x1c2742, 0x191a1c, 0xb9ae96, 0x5a4632].map(h => new THREE.Color(h)), PIPE_COL = new THREE.Color(0x3a3d42), BRASS = new THREE.Color(0x8a7138);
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
        for (let f = 1; f < floors; f++) {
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
        for (let f = 1; f < floors; f++) {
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
        for (let q = 0; q < nb; q++) at('front', (q + 0.5) * cw, y00, cw / 3.6, (3.2 + b.base - y00) / 3.2, 1, kcA);
        if (sign && floors >= 2) { sign = false; at('tooth', 0.5, b.base + 4.3, 1, 1, 1); }
      }
      if (pipe) { pipe = false; const a = hash(idx * 43) < 0.5 ? 0.28 : L - 0.28, h = top - 0.35 - y00, m = Math.max(1, Math.round(h / 3)); for (let q = 0; q < m; q++) at('pipe', a, y00 + q * h / m, 1, h / m, 1, PIPE_COL); }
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
          if (!stairDone && a + 1.5 * sc + 4.4 < L && !(doors && doors.some(d => d.i === i && d.a > a - 1 && d.a < a + 1.5 * sc + 6.5))) { stairDone = true; const y = foot(a + 1.5 * sc + 4) + 0.03; at('stair', a + 1.5 * sc, y, 1, (b.base + FLOOR_H - y) / 3.3, 1, iron); }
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
  function gable(geo, p, y, rh, rc, wc) {
    const P = i => [p[2 * (i % 4)], p[2 * (i % 4) + 1]];
    const s = Math.hypot(p[2] - p[0], p[3] - p[1]) >= Math.hypot(p[4] - p[2], p[5] - p[3]) ? 0 : 1;
    const A = P(s), B = P(s + 1), C = P(s + 2), D = P(s + 3);
    const top = y + rh;
    const m1 = [(D[0] + A[0]) / 2, top, (D[1] + A[1]) / 2], m2 = [(B[0] + C[0]) / 2, top, (B[1] + C[1]) / 2];
    const v = q => [q[0], y, q[1]];
    geo.tri(v(A), v(B), m2, rc, 0, 1, 0); geo.tri(v(A), m2, m1, rc, 0, 1, 0);
    geo.tri(v(C), v(D), m1, rc, 0, 1, 0); geo.tri(v(C), m1, m2, rc, 0, 1, 0);
    const out = (a, b) => [-(b[1] - a[1]), 0, b[0] - a[0]];
    const o1 = out(B, C), o2 = out(D, A);
    geo.tri(v(B), v(C), m2, wc, o1[0], 0, o1[2]);
    geo.tri(v(D), v(A), m1, wc, o2[0], 0, o2[2]);
  }
  const dashCol = new THREE.Color(0xe9e2c4);
  // 2026-11-17 graphics pass: road edge lines, pavements and their kerb strip (KERB_Y = height above the ground: just above
  // the road surface, so people's feet don't sink into it)
  const edgeCol = new THREE.Color(0xeeeee6), paveCol = new THREE.Color(0x9c9890), kerbCol = new THREE.Color(0xaaa69e), kerbSide = new THREE.Color(0x8d8a83);
  const kerbBevel = new THREE.Color(0xbcb8b0), gutterCol = new THREE.Color(0x2f3036), vergeCol = new THREE.Color(0x6b6352), drainCol = new THREE.Color(0x17191e), drainBar = new THREE.Color(0x585b63);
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
  const STROKE = new THREE.CapsuleGeometry(0.5, 1, 1, 6).toNonIndexed(), FINGER = new THREE.CapsuleGeometry(0.5, 1, 2, 7).toNonIndexed();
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
	if (vHG > 0.25) diffuseColor.rgb = min(diffuseColor.rgb * (0.22 + 1.68 * hc.r), vec3(0.86)) * (gl_FrontFacing ? 1.0 : 0.55); }`)   // the underside of a lock is in its own shade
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
  if (HAIR) { MAT.hair = hairify(GFX ? GFX.pbr({ hair: true }) : new THREE.MeshLambertMaterial({ vertexColors: true })); if (GFX) GFX.rim(MAT.hair); }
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
    else { const prev = KOF; KOF = personKOF(look); try { g = buildPerson(look, npc); } finally { KOF = prev; } }
    if (look.model && modelEntry(look.model)) wearModel(g, look.model, look.mk, look);   // a cast member or a townsperson (see "the cast as real people")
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
    const skinK = KOF && KOF[_c.set(skin).getHex()];
    hm.as(skinK || 0); hm.addRaw(headGeo(skin, f, npc ? (LOW ? 12 : 20) : (LOW ? 20 : 40))); hm.k = null;   // skull, jaw, cheeks, chin: one sculpted surface
    for (const sx of [-1, 1]) {   // ears: rim, the hollow inside, the lobe
      hm.add(P_SM, shade(skin, 0.95), sx * 0.095, 0.112, 0.012, 0, sx * 0.25, 0, 0.022, 0.056, 0.036);
      hm.add(P_SM, shade(skin, 0.74), sx * 0.104, 0.114, 0.01, 0, sx * 0.25, 0, 0.008, 0.034, 0.02);
      if (hi) hm.add(P_SM, shade(skin, 0.97), sx * 0.099, 0.082, 0.014, 0, 0, 0, 0.014, 0.017, 0.015);
    }
    // nose: bridge, tip, wings and nostrils
    hm.add(P_SM, skin, 0, 0.114, fz(0, 0.114) + 0.004, -0.22, 0, 0, 0.018, 0.046, 0.02);
    hm.add(P_SM, skin, 0, 0.098, fz(0, 0.098) + 0.001, -0.35, 0, 0, 0.024, 0.036, 0.024);
    hm.add(P_SM, skin, 0, 0.0885, fz(0, 0.0885) - 0.003, 0, 0, 0, 0.024, 0.022, 0.021);
    for (const sx of [-1, 1]) {
      hm.add(P_SM, shade(skin, 0.97), sx * 0.0125, 0.0835, fz(0.0125, 0.0835) + 0.0005, 0, 0, sx * 0.2, 0.014, 0.0125, 0.013);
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
      // upper lid with the lash line along its edge; lower lid
      hm.add(P_SM, lid, ex, angry ? 0.14 : 0.1462, ez - 0.0005, angry ? 0 : -0.25, 0, angry ? sx * 0.3 : 0, 0.041, 0.012, 0.029);
      const ly = angry ? 0.1365 : 0.1405, lz = ez - 0.0125;
      const stroke = (x, y, z, len, th, rz) => hm.add(STROKE, dark, x, y, z, 0, 0, Math.PI / 2 + rz, th, len / 2, th * 0.8);
      stroke(ex - sx * 0.011, ly - 0.0015, lz + 0.001, 0.02, 0.0034, sx * (angry ? 0.45 : 0.24));
      stroke(ex + sx * 0.005, ly + 0.0004, lz, 0.018, 0.0036, angry ? sx * 0.3 : 0);
      stroke(ex + sx * 0.018, ly - 0.0022, lz + 0.002, 0.014, 0.0032, angry ? 0 : -sx * 0.32);
      if (lashes) stroke(ex + sx * 0.026, ly + 0.0012, lz + 0.004, 0.012, 0.0026, sx * 0.75);   // a flick at the outer corner
      hm.add(P_SM, shade(skin, 0.97), ex, ey - 0.0165, ez - 0.004, 0.2, 0, 0, 0.04, 0.009, 0.026);
      if (old) hm.box(0.016, 0.0025, 0.003, shade(skin, 0.8), ex + sx * 0.03, ey - 0.006, fz(ex + sx * 0.03, ey - 0.006) - 0.0005, 0, sx * 0.6, sx * 0.4);   // crow's feet
      // brows: three tapered pieces along an arch (angry: low and slanted in)
      const bc = shade(hair, 0.78), bt = look.beard || (!look.long && f < 0.4) ? 1.25 : 1;
      const brow = angry ? [[0.02, 0.146, 0.45], [0.04, 0.153, 0.3], [0.058, 0.157, 0.1]] : [[0.021, 0.156, -0.05], [0.04, 0.1615, -0.12], [0.058, 0.158, -0.42]];
      brow.forEach((b, k) => { const bx = sx * b[0]; hm.add(STROKE, bc, bx, b[1], fz(bx, b[1]) - 0.0025, 0, sx * k * 0.3, Math.PI / 2 + sx * b[2], (0.0105 - k * 0.0018) * bt, 0.0148, 0.006); });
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
      for (const sx of [-1, 1]) hm.add(P_SM, lip, sx * 0.0105, 0.0625, mz, 0, 0, sx * 0.18, 0.027, 0.0115, 0.013);
      hm.add(P_SM, shade(lip, 1.08), 0, 0.0505, mz + 0.0015, 0, 0, 0, 0.036, 0.0145, 0.012);
      hm.box(0.038, 0.0022, 0.004, shade(lip, 0.45), 0, 0.0568, mz - 0.0045);
      if (!angry && !look.beard) for (const sx of [-1, 1]) hm.box(0.011, 0.0045, 0.006, shade(lip, 0.62), sx * 0.022, 0.0588, mz - 0.0015, 0, sx * 0.4, sx * 0.55);
      if (angry) for (const sx of [-1, 1]) hm.box(0.01, 0.004, 0.006, shade(lip, 0.6), sx * 0.021, 0.054, mz - 0.0015, 0, sx * 0.4, -sx * 0.5);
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
  const _st = [0, 0, 0, 0, 0];
  function skatePose(u, speed, dt) {
    const move = Math.min(1, speed / 1.2), run = Math.min(1, Math.max(0, (speed - 3) / 10)), amp = move * (0.5 + 0.5 * run);
    u.phase += dt * (3 + Math.min(speed, 17) * 0.24);   // about 2 s a stride at a stroll, 1 s flat out
    const ph = u.phase, s = Math.sin(ph), B = u.body, H = u.head.rotation;
    const AL = u.armL.rotation, AR = u.armR.rotation, EL = u.elbowL.rotation, ER = u.elbowR.rotation;
    // the trunk: over the gliding leg, low and leaning forward the faster you go, banking into bends (u.bank)
    const lean = 0.05 * move + 0.3 * run, sway = s * amp, bank = u.bank || 0;
    B.rotation.set(-lean, -s * amp * 0.16, sway * 0.09 + bank);
    u.hip = u.hip || { x: 0, y: 0, z: 0 };
    u.hip.x = -sway * 0.07 - bank * 0.5; u.hip.y = -0.022 - 0.035 * move - 0.085 * run - 0.02 * Math.cos(ph * 2) * amp; u.hip.z = 0.03 * run;
    u.ft = u.ft || [{}, {}];
    for (let i = 0; i < 2; i++) {
      const f = u.ft[i], sd = i ? 1 : -1, q = strideAt(ph / 6.283185 + (i ? 0.5 : 0), _st);
      f.x = sd * (0.1 - 0.02 * move + q[0] * amp); f.z = (i ? 0.035 : -0.035) * (1 - move) + q[1] * amp; f.y = q[2] * amp; f.pitch = -q[3] * amp; f.yaw = -sd * (0.14 * (1 - move) + q[4] * amp);
    }
    // the arms swing against the legs, a little out for balance, and the head looks where you're going
    AL.x = -s * amp * 0.85 + 0.12 * move; AR.x = s * amp * 0.85 + 0.12 * move;
    AL.z = -ARM_Z - 0.16 * amp - Math.max(0, s) * 0.12 * amp; AR.z = ARM_Z + 0.16 * amp + Math.max(0, -s) * 0.12 * amp;
    EL.x = 0.14 + amp * (0.35 + run * 0.6); ER.x = EL.x;
    H.x = lean * 0.75; H.y = s * amp * 0.12; H.z = -(sway * 0.06 + bank * 0.6);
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
    dt = Math.min(dt, 0.1);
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
      if (u.hip) { hipsAt(u); skateLegs(u); }
    } else { u.lean = 0; u.leanV = 0; }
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
      const cbs = castWait[id] || []; delete castWait[id];
      if (destroyed) return;
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        o.frustumCulled = false; o.castShadow = !LOW;   // skinned + quantized: the bind-pose bounds are wrong, never cull
        const m = o.material;
        if (m.map) { m.map.encoding = THREE.LinearEncoding; m.map.anisotropy = 4; m.map.needsUpdate = true; }   // this game draws in display colours
        if (m.envMapIntensity != null) m.envMapIntensity = 0.5;
        m.metalness = 0;
        if (GFX) GFX.rim(m);
        if (e.crowd) { m.alphaTest = 0.35; m.transparent = false; }   // one atlas material: hair cards and brows cut out
      });
      gl.scene.traverse(o => { if (o.isSkinnedMesh) { const lo = loSkin(o.geometry); if (lo) { const pair = [o.geometry, lo]; loGeoOf.set(o.geometry, pair); loGeoOf.set(lo, pair); } } });
      castSrc[id] = { scene: gl.scene };
      cbs.forEach(f => f(castSrc[id]));
    }, undefined, () => { castSrc[id] = 'fail'; delete castWait[id]; });
  }
  // A person further than PERF.modelLoR: the same figure with corners closer than ~1/60 of its height welded together, per bone
  // and per patch of its texture (15,000 triangles -> about 3,000). Same skeleton, so only the geometry is swapped.
  function loSkin(g) {
    const P = g.attributes.position, S = g.attributes.skinIndex, Wt = g.attributes.skinWeight, U = g.attributes.uv, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count;
    if (!S || !N || n < 3 * 2500) return null;
    g.computeBoundingBox();
    const sz = g.boundingBox.getSize(new THREE.Vector3()), cell = Math.max(sz.x, sz.y, sz.z) / 62, map = new Map(), at = new Uint32Array(P.count), o = { p: [], n: [], u: [], s: [], w: [], q: [] };
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0;
      const key = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell) + ',' + S.getX(i) + ',' + Math.floor(u * 14) + ',' + Math.floor(v * 14);
      let k = map.get(key);
      if (k == null) { map.set(key, k = o.q.length); o.p.push(0, 0, 0); o.n.push(0, 0, 0); o.u.push(0, 0); o.q.push(0); o.s.push(S.getX(i), S.getY(i), S.getZ(i), S.getW(i)); o.w.push(Wt.getX(i), Wt.getY(i), Wt.getZ(i), Wt.getW(i)); }
      o.p[k * 3] += x; o.p[k * 3 + 1] += y; o.p[k * 3 + 2] += z; o.n[k * 3] += nx; o.n[k * 3 + 1] += ny; o.n[k * 3 + 2] += nz; o.u[k * 2] += u; o.u[k * 2 + 1] += v; o.q[k]++; at[i] = k;
    }
    for (let k = 0; k < o.q.length; k++) { const l = Math.hypot(o.n[k * 3], o.n[k * 3 + 1], o.n[k * 3 + 2]) || 1; for (let e = 0; e < 3; e++) { o.p[k * 3 + e] /= o.q[k]; o.n[k * 3 + e] /= l; } o.u[k * 2] /= o.q[k]; o.u[k * 2 + 1] /= o.q[k]; }
    const ix = [];
    for (let t = 0; t < n; t += 3) { const a = at[I ? I.getX(t) : t], b = at[I ? I.getX(t + 1) : t + 1], c = at[I ? I.getX(t + 2) : t + 2]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
    if (ix.length > n * 0.6) return null;
    const lo = new THREE.BufferGeometry(), F = (k, a, m) => lo.setAttribute(k, new THREE.Float32BufferAttribute(a, m));
    F('position', o.p, 3); F('normal', o.n, 3); if (U) F('uv', o.u, 2); F('skinWeight', o.w, 4); lo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.s, 4)); lo.setIndex(ix);
    lo.boundingSphere = g.boundingSphere;
    return shared(lo);
  }
  W.preloadCast = id => castModel(id, () => {});
  W.castReady = id => !!castSrc[id] && castSrc[id] !== 'fail';
  // Puts a hairdo on a head: parent = the head joint or the model's Head bone, fit = {y, z, sx, sy, sz} where the middle of the
  // skull is there and how much bigger than cft-hair's (headFit), k = metres to the bone's units, light = always the light one
  function wearHair(g, look, parent, fit, k, own, light) {
    const p = HAIR && !opts.plainhair && HAIR.pick(look, own);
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
  function headFit(obj, bone, k, hat) {
    const v = new THREE.Vector3(), inv = new THREE.Matrix4(), j4 = new THREE.Vector4(), w4 = new THREE.Vector4(), pts = [];
    obj.updateMatrixWorld(true); inv.copy(bone.matrixWorld).invert();
    obj.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const at = o.skeleton.bones.indexOf(bone), J = o.geometry.attributes.skinIndex, S = o.geometry.attributes.skinWeight, P = o.geometry.attributes.position;
      if (at < 0) return;
      o.skeleton.update();
      for (let i = 0; i < P.count; i++) {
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
    return { y, nose, face, z: c((f + b) / 2 - 0.004, -0.02, 0.02), sx: c((hw + 0.003) / 0.0905, 0.8, 1.3), sy: c((top - y + 0.004) / 0.1145, 0.8, 1.45), sz: c(((b - f) / 2 + 0.003) / 0.111, 0.8, 1.25) };
  }
  // Your own colours on a townsperson's body (2026-12-25: "my character isn't mine"). A townsperson is one mesh with one picture
  // (build_crowd.py: skin bottom left, clothes and hair in cells of their own), so you get your own copy of that picture:
  // every triangle is sorted once per model by the bones it hangs on (skin, shirt, hair; at the hips the colour decides shirt
  // or trousers), then each part keeps its light and shade and takes the colour you chose. look.me = this is the player.
  const SKIN_BAKE = 0.57;   // how bright a hand is in those pictures, next to the swatch that looks the same in the game
  const meTex = new Map();   // 'model|skin|shirt|hair' -> picture; the last few are kept, so the look editor doesn't pile them up
  function mePaint(src) {   // -> {w, h, px (the original), part: 0 leave, 1 skin, 2 shirt, 3 hair, mean: [, hands, shirt, hair]} or null
    if (src.paint !== undefined) return src.paint;
    src.paint = null;
    let o = null; src.scene.traverse(q => { if (q.isSkinnedMesh && !o) o = q; });
    const im = o && o.material.map && o.material.map.image, uv = o && o.geometry.attributes.uv;
    if (!im || !uv) return null;
    const w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    let px; try { px = cx.getImageData(0, 0, w, h).data; } catch (e) { return null; }
    const g = o.geometry, J = g.attributes.skinIndex, S = g.attributes.skinWeight, I = g.index, n = uv.count, names = o.skeleton.bones.map(b => /Head|Neck|Lid|Lip/.test(b.name) ? 0 : /Chest|Spine|Arm/.test(b.name) ? 1 : /Hips/.test(b.name) ? 2 : /Hand/.test(b.name) ? 3 : 4);
    const grp = new Uint8Array(n), sum = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) { sum.fill(0); for (const [a, b] of [[J.getX(i), S.getX(i)], [J.getY(i), S.getY(i)], [J.getZ(i), S.getZ(i)], [J.getW(i), S.getW(i)]]) sum[names[a]] += b; grp[i] = sum.indexOf(Math.max(...sum)); if (grp[i] === 4 && sum[1] + sum[2] > 0.12 * (sum[0] + sum[1] + sum[2] + sum[3] + sum[4])) grp[i] = 2; }   // a shirt's hem can hang on the leg bones
    const T = I ? I.count / 3 : n / 3, at = I ? k => I.getX(k) : k => k, cell = i => (uv.getX(i) > 0.5 ? 1 : 0) + (uv.getY(i) > 0.5 ? 2 : 0), heads = [0, 0, 0, 0], legs = [0, 0, 0, 0], hands = [0, 0, 0, 0];   // the picture's four quarters
    for (let t = 0; t < T; t++) { const a = at(t * 3), c = cell(a); if (grp[a] === 0) heads[c]++; else if (grp[a] === 4) legs[c]++; else if (grp[a] === 3) hands[c]++; }
    const skinCell = hands.indexOf(Math.max(...hands)), hairTri = [], hairCell = c => c !== skinCell && heads[c] > 60 && !legs[c], raw = new Uint8Array(w * h);   // 1 skin, 2 shirt, 3 hair, 4 trousers, 5 shirt or trousers, 6 a hand (the skin to measure)
    for (let t = 0; t < T; t++) {
      const a = at(t * 3), b = at(t * 3 + 1), c = at(t * 3 + 2), q = cell(a), k = [grp[a], grp[b], grp[c]].sort()[1];
      const v = q === skinCell ? (k === 3 ? 6 : 1) : hairCell(q) ? 3 : k === 1 ? 2 : k === 2 ? 5 : k === 4 ? 4 : 0;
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
    const part = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) { const v = raw[i]; part[i] = v === 6 ? 1 : v === 5 ? (far(i, M[2]) < far(i, M[4]) ? 2 : 0) : v === 4 ? 0 : v; }
    let nn = 0; for (let i = 0; i < part.length; i++) if (part[i]) nn++;
    const idx = new Uint32Array(nn); nn = 0; for (let i = 0; i < part.length; i++) if (part[i]) idx[nn++] = i;
    return (src.paint = { w, h, px, part, idx, hairTri, mean: [null, M[6][3] ? M[6] : M[1], M[2], M[3]] });
  }
  // the hair a townsperson came with, above the brows: gone under the hairdo you picked (its fringe hung out of a "Short"). Once per model.
  const ME_TRIM = new Set(['m1', 'm12']);   // the others have a painted scalp and tied-back hair: nothing hangs out
  function meTrim(obj, src, bone, k) {
    const P = mePaint(src); let o = null; obj.traverse(q => { if (q.isSkinnedMesh && !o) o = q; });
    if (!P || !o || !o.geometry.index) return;
    if (!src.trim) {
      const g = o.geometry, I = g.index, v = new THREE.Vector3(), inv = new THREE.Matrix4(), hi = new Map(), drop = new Set();
      obj.updateMatrixWorld(true); inv.copy(bone.matrixWorld).invert(); o.skeleton.update();
      const up = i => { let h = hi.get(i); if (h == null) { o.boneTransform(i, v.fromBufferAttribute(g.attributes.position, i)).applyMatrix4(o.matrixWorld).applyMatrix4(inv); hi.set(i, h = v.y / k > src.fit.y + 0.032); } return h; };
      for (const t of P.hairTri) if (up(I.getX(t * 3)) && up(I.getX(t * 3 + 1)) && up(I.getX(t * 3 + 2))) drop.add(t);
      const out = []; for (let t = 0; t < I.count / 3; t++) if (!drop.has(t)) out.push(I.getX(t * 3), I.getX(t * 3 + 1), I.getX(t * 3 + 2));
      const n = src.trim = new THREE.BufferGeometry(); for (const a in g.attributes) n.setAttribute(a, g.attributes[a]);
      n.morphAttributes = g.morphAttributes; n.morphTargetsRelative = g.morphTargetsRelative; n.setIndex(out); n.boundingSphere = g.boundingSphere; SHARED.add(n);
    }
    o.geometry = src.trim;
  }
  function meColours(obj, src, id, look) {
    const P = mePaint(src);
    if (!P) return;
    const want = [0, look.skin, look.shirt, look.hair], key = id + want.join('|');
    let tex = meTex.get(key), map0 = null;
    obj.traverse(o => { if (o.isSkinnedMesh && !map0) map0 = o.material.map; });
    if (!tex) {
      const out = new Uint8Array(P.px), lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], T = want.map(c => c == null ? null : [c >> 16 & 255, c >> 8 & 255, c & 255]), E = modelEntry(id), rgb = c => [c >> 16 & 255, c >> 8 & 255, c & 255], L = P.mean.map(m => m ? Math.max(6, lum(m)) : 1);
      if (E.tc != null) L[2] = Math.max(12, L[2] * 0.6 + lum(rgb(E.tc)) * 0.4);   // the baked picture is a little darker than the cloth's own colour: keep some of that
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
    obj.traverse(o => { if (o.isSkinnedMesh) { const m = o.material.clone(); m.map = tex; o.material = GFX ? GFX.rim(m) : m; } });
  }
  W.meTest = () => { const u = body && body.userData; let m = null; if (u && u.model) u.model.obj.traverse(o => { if (o.isSkinnedMesh) m = o; }); return { id: u && u.modelId, ready: !!(u && u.model), hair: u && u.hair, map: m && m.material.map, paint: u && castSrc[u.modelId] && castSrc[u.modelId].paint }; };   // tests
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
      else if (look && look.paint != null) meColours(obj, src, id, { shirt: look.paint });   // two people with one body: another shirt
      g.add(obj);
      u.model = { obj, bones, hip: bones.Hips.position.clone(), k: 1 / ((holder.scale.y || 1) * (mk || 1)), blinkT: 1 + Math.random() * 4, blink: 0, miss: 0 };
      wearSkates(u, src, obj, bones, g);
      if (bones.Head) {
        if (src.top == null) {   // the crown of the head above the Head bone, in metres (rest pose), measured once per model
          obj.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(obj), hp = bones.Head.getWorldPosition(new THREE.Vector3());
          src.top = Math.min(0.32, Math.max(0.12, (box.max.y - hp.y) / Math.max(1e-6, g.scale.y * (mk || 1)) * 0.94));
        }
        const me = modelEntry(id), hatted = id === 'otis' || id === 'm5';   // these two have a hat in the model
        if (src.fit === undefined) src.fit = headFit(obj, bones.Head, u.model.k, hatted) || { y: src.top - 0.075, z: 0, sx: 1.12, sy: 1.17, sz: 1.08 };
        if (!look || !look.me || me.crowd || look.wild >= 0) u.hair = wearHair(g, hatted ? Object.assign({}, look, { hatted }) : look, bones.Head, src.fit, u.model.k, look && look.me && me.crowd ? look.hair : me.hc != null ? me.hc : CAST_HAIR[id] != null ? CAST_HAIR[id] : (look && look.hair));   // you as one of the characters: their own hair, like the portrait you picked
        if (u.hair && look && look.me && ME_TRIM.has(id) && !HAIR.pick(look).cover) meTrim(obj, src, bones.Head, u.model.k);
        if (look && (look.me || look.named && me.crowd) && src.fit.nose) for (const x of [look.glasses && !me.gl && meGlasses(src.fit), look.beard && !(look.named && me.fb) && HAIR && meBeard(src.fit, look.named ? me.hc : me.crowd || CAST_HAIR[id] == null ? look.hair : CAST_HAIR[id], id)]) if (x) { x.scale.setScalar(u.model.k); bones.Head.add(x); }   // what you ticked shows on every body
        const t = u.silly && u.silly !== 'balloon' ? sillyTopper(u.silly, src.top) : null;
        if (t) { t.scale.setScalar(u.model.k); bones.Head.add(t); }
      }
      modelPeople.add(g);
    });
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
    const match = !!(how && how.match), me = !!look.me, mine = !me && !match && body ? body.userData.modelId : null, grey = look.hair === 0xd9d4cc || look.hair === 0xc8c4be;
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
  function loOf(o) { return loGeoOf.get(o.userData.faceOf || o.geometry) || null; }
  // faces that feel something (cft-faces.js): W.mood(figure or null = you, mood, seconds) and W.moodRest(figure or null, mood) = how
  // they look in between. Only you and the people somebody asks a mood of (quest givers); passers-by keep their plain face.
  const FACES = !LOW && window.CFTFaces ? window.CFTFaces.create(THREE) : null;
  W.faces = FACES;
  W.mood = (g, mood, secs) => { const u = g ? g.userData : body && body.userData; if (FACES && u) FACES.set(u, mood, secs); };
  W.moodRest = (g, mood) => { const u = g ? g.userData : body && body.userData; if (FACES && u) FACES.rest(u, mood); };
  const _hp = new THREE.Vector3();
  function anySeen(o) {   // does anything under this joint get drawn?
    if (!o.visible) return false;
    if (o.isMesh || o.isSprite || o.isPoints || o.isLine) return true;
    for (const c of o.children) if (anySeen(c)) return true;
    return false;
  }
  const _twq = new THREE.Quaternion(), _twi = new THREE.Quaternion(), _twe = new THREE.Euler();
  function syncModels(dt, only) {   // only = just this figure, wherever it is (W.headShot)
    camera.updateMatrixWorld();
    _frus.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = camera.position.x, cz = camera.position.z;
    for (const g of only ? [only] : modelPeople) {
      const u = g.userData, m = u.model;
      if (!g.parent) { if (++m.miss > 240) { modelPeople.delete(g); if (FACES) FACES.drop(u); } continue; }
      m.miss = 0;
      g.getWorldPosition(_gp);
      const d = Math.hypot(_gp.x - cx, _gp.z - cz);
      _sph.center.set(_gp.x, _gp.y + 0.9, _gp.z);
      const show = g === body || !!only || (d < PERF.modelR && _frus.intersectsSphere(_sph));
      if (m.obj.visible !== show) m.obj.visible = show;
      if (!m.lazy) { m.lazy = true; m.obj.updateMatrixWorld = function (f) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; }   // out of sight: 60 bones that nobody needs
      // the built figure under a model is all hidden: its 30 joints need no matrices, unless something visible hangs on it (a prop, a balloon)
      if (g !== body && u.lift) {
        if (!m.liftOwn) { m.liftOwn = true; m.liftT = Math.random() * 30 | 0; u.lift.updateMatrixWorld = function (f) { if (!m.still) THREE.Object3D.prototype.updateMatrixWorld.call(this, f); }; }
        if (--m.liftT <= 0) { m.liftT = 30; m.bare = !anySeen(u.lift); }
        m.still = m.bare && (d > 14 || !show);
      }
      if (!show) continue;   // hidden: no bones to copy (the built figure keeps animating; it is hidden too)
      const lo = g !== body && !only && d > PERF.modelLoR + (m.lo ? 0 : 2);
      if (u.hair) u.hair.userData.lod(lo && d > 5);
      if (m.lo !== lo) { m.lo = lo; if (!m.skins) { m.skins = []; m.obj.traverse(o => { if (o.isSkinnedMesh && loOf(o)) m.skins.push(o); }); } for (const o of m.skins) o.geometry = lo ? loOf(o)[1] : o.userData.faceGeo || loOf(o)[0]; }
      const sh = !LOW && PERF.shadows && d < PERF.modelShadowR;
      if (m.sh !== sh) { m.sh = sh; m.obj.traverse(o => { if (o.isMesh) o.castShadow = sh; }); }
      const B = m.bones;
      m.obj.position.y = u.lift.position.y;
      if (m.skates) { const on = !u.skOff && d < 60; if (m.skOn !== on) { m.skOn = on; for (const sk of m.skates) sk.visible = on; } }
      for (const [j, b] of MODEL_JOINTS) if (B[b] && u[j]) B[b].quaternion.copy(u[j].quaternion);
      if (u.tw && (u.tw.x || u.tw.y) && B.Spine && B.Chest) {   // a blow turns and bends through the spine: the hips give back a share, spine and chest take it (cft-strike.js)
        _twq.setFromEuler(_twe.set(u.tw.x, u.tw.y, 0)); B.Hips.quaternion.multiply(_twi.copy(_twq).invert());
        for (const l of ['LeftUpperLeg', 'RightUpperLeg']) if (B[l]) B[l].quaternion.premultiply(_twq);
        _twe.set(u.tw.x / 2, u.tw.y / 2, 0); B.Spine.quaternion.setFromEuler(_twe); B.Chest.quaternion.copy(B.Spine.quaternion); m.twisted = true;
      } else if (m.twisted) { m.twisted = false; B.Spine.quaternion.identity(); B.Chest.quaternion.identity(); }
      if (u.fist || m.fisted) { const f = u.fist || 0; m.fisted = f > 0; for (const h of ['RightHand', 'LeftHand']) if (B[h]) B[h].scale.set(1 + f * 0.25, 1 - f * 0.42, 1 + f * 0.25); }   // no finger bones: the open hand draws up into a fist
      const bp = u.body.position;
      const bk = m.k * (m.leg || 1);
      B.Hips.position.set(m.hip.x + bp.x * bk, m.hip.y + bp.y * bk, m.hip.z + bp.z * bk);
      if (u.hair) {   // yours, and everybody's close by, really bends; further off it leans as a whole
        const bend = g === body || (!LOW && d < (m.hb ? 15 : 12));
        if (m.hb !== bend) { m.hb = bend; if (bend) u.hair.rotation.set(0, 0, 0); if (u.hair.userData.bend) { if (bend) u.hair.userData.bend.pa = null; else hairRest(u.hair); } }
        if (bend) hairBend(u.hair, dt); else hairSpring(u, m, _gp, dt);
      }
      const fc = FACES && FACES.tick(u, m, dt, !lo && (g === body || !!only || d < 14));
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
    const mm = monModel(kind);   // a rigged, animated figment model once it has loaded (2026-11-19), else the built one
    if (mm) {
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
  const MON_MODELS = { slime: ['greenblob', 'pinkblob', 'spikyblob'], blob: ['spikyblob'], sock: ['ghost'], wisp: ['ghostskull'], pigeon: ['fatpigeon'],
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
  const monSrc = {};
  W.monModels = monSrc;
  // Street furniture from Blender (tools/prop_models.py -> theme/assets/props.glb, 2026-12-15): bevelled, turned and with
  // baked occlusion. The shapes are swapped inside the shared geometries, so everything already standing changes with them.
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
    new THREE.GLTFLoader().load('_/theme/props.glb?v=4', gl => {
      if (destroyed) return;
      const to = { lamp: PROP.lamp, bench: PROP.bench, hydrant: PROP.hydrant, bin: PROP.bin, box: PROP.box, manhole: PROP.hole, planter_a: DECOR.planter.a, planter_b: DECOR.planter.b, da_boxplanter: DECOR.boxplanter.a };
      for (const k of ['bags', 'bikes', 'news', 'aframe', 'meter', 'bollards', 'barrier', 'boxplanter', 'crates', 'cabinet']) to['d_' + k] = DECOR[k].b;
      gl.scene.traverse(o => { if (o.isMesh && to[o.name]) swapGeo(to[o.name], unpackGeo(o)); });   // packed since 2026-12-24 (glb_pack.py)
      W.propModels = true;
      if (renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
    }, undefined, e => console.warn('Street furniture models did not load; the simple shapes stay.', e && e.message));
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
      const lv = { hi: TREE_HI, mid: TREE, lo: TREE_LO };
      gl.scene.traverse(o => {
        if (!o.isMesh) return;
        const m = /^([tc])(\d)_(hi|mid|lo)$/.exec(o.name), b = /^b(\d)$/.exec(o.name);
        if (m) swapGeo(lv[m[3]][+m[2]][m[1] === 't' ? 'trunk' : 'crown'], unpackGeo(o)); else if (b) swapGeo(BUSH[+b[1]], unpackGeo(o));
      });
      W.treeModels = true;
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
      stepGeos(geos);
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
    monLoader.load('_/theme/mon-' + name + '.glb?v=3', gl => {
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
        clips: { idle: any('Idle', 'Flying_Idle'), walk: any('Walk', 'Flying_Idle'), run: any('Run', 'Fast_Flying', 'Walk'), atk: any('Punch', 'Bite_Front', 'Headbutt', 'Weapon'), hit: any('HitReact', 'HitRecieve') } };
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
  const PIECE = {}, pieceWait = new Map(), piecePaint = new Map();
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
    W.onPiece(n, g => { const was = mesh.geometry; mesh.geometry = paint == null ? g : W.paintedPiece(n, paint); if (was && !SHARED.has(was)) was.dispose(); }); return mesh;
  };
  function loadPacks() {
    if (LOW || !THREE.GLTFLoader || opts.nomodels || /[?&]nomodels=1/.test(location.search)) return;
    for (const p of Object.keys(PACKS)) new THREE.GLTFLoader().load('_/theme/mod-' + p + '.glb?v=' + PACKS[p], gl => {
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
  W.packsReady = () => LOW || Object.keys(PACKS).every(p => W.packs && W.packs.has(p));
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
    for (const c in src.clips) if (src.clips[c]) { acts[c] = mixer.clipAction(src.clips[c]); if (c === 'atk' || c === 'hit') { acts[c].setLoop(THREE.LoopOnce, 1); acts[c].clampWhenFinished = true; } }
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
      const want = u.hurt > 0 && A.hit ? 'hit' : u.act === 'wind' && A.atk ? 'atk' : speed > 4.2 ? 'run' : speed > 0.25 ? 'walk' : 'idle';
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
  W.decorStats = () => { const o = {}; for (const s of allSubs) if (s.decor) for (const k of DECOR_KINDS) o[k] = (o[k] || 0) + (s.decor[k] || []).length / 5; return o; };
  W.decorNear = (k, x, z) => { let best = null, bd = 1e9; for (const s of allSubs) { const l = (s.decor || {})[k] || []; for (let i = 0; i < l.length; i += 5) { const q = Math.hypot(l[i] - x, l[i + 1] - z); if (q < bd) { bd = q; best = [l[i], l[i + 1]]; } } } return best; };   // tests, debug: the nearest decor piece of a kind
  W.decorCount = () => { let n = 0; for (const s of allSubs) if (s.decor) for (const k of DECOR_KINDS) n += (s.decor[k] || []).length / 5; return n; };
  // Off-hand shields (loot slot "hand", 2026-11-17): facing -z, centred on the forearm. col = the rarity colour.
  // The umbrella is a group: rolled up on your arm, open only while you block with it (umbrellaPose).
  W.shieldMesh = function (kind, col) {
    if (kind === 'umbrella') {
      const h = [16, 8, 0].map(b => (col || 0) >> b & 255); if (Math.max(...h) - Math.min(...h) < 40) col = 0x7b52c7;   // a common one is grey: violet, like its picture
      const g = new THREE.Group(), furled = heldMesh('furled', col), open = heldMesh('open', col);
      open.visible = false; g.add(furled, open); g.userData = { umbrella: true, furled, open, u0: 0 }; return g;
    }
    const m = new Merge(), c = col || 0x9aa3ad, dark = 0x33373f, name = 'h_s_' + (['pizza', 'pan', 'deck', 'tray'].includes(kind) ? kind : 'lid');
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
    const old = bubbles.find(b => b.obj === obj);
    if (old) { obj.remove(old.sp); bubbles.splice(bubbles.indexOf(old), 1); }
    const sp = W.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#1f1a3d', size: 34, height: 0.55, border: '#1f1a3d', wrap: LB.wrap });
    // above the head of a person at any size (CHAR_K, kids): the bubble keeps its readable size and a 0.7 m gap
    const fig = obj.userData && obj.userData.kind === 'person' ? obj : obj.children.find(c => c.userData && c.userData.kind === 'person');
    if (fig === obj) { const k = obj.scale.y || 1; sp.position.set(0, 1.75 + 0.7 / k, 0); sp.scale.multiplyScalar(1 / k); }
    else if (fig) sp.position.set(0, fig.position.y + 1.75 * (fig.scale.y || 1) + 0.7, 0);
    else sp.position.set(0, 2.45, 0);
    obj.add(sp);
    const bub = { obj, sp, t: secs || 3, hush: !answer && !!W.sayGate }; bubbles.push(bub);
    if (W.onSay) W.onSay(obj, String(text), bub, !!answer, raw);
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
  W.punchSide = () => { const i = STRIKE.info(); return i && /hook/.test(i.name) ? -1 : 1; };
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
    reachLine.material.blending = THREE.AdditiveBlending;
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
      const [r0, r1] = GFX ? (edge === 'o' ? [Math.max(0.2, r - 0.34), r + 0.22] : edge ? [Math.max(0.2, r - 0.035), r + 0.015] : [0.55, r - 0.04])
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
    const show = !!i && !i.ranged && i.near !== false && ride.mode === 'foot' && !W.aiming && !W.cine && !W.showOff && avatar.visible && !player.climb && !W.tether;
    reachFill.visible = reachEdge.visible = reachLine.visible = show;
    if (!show) return;
    const key = i.r.toFixed(2) + ':' + Math.round(i.arc);
    if (key !== reachKey) { reachKey = key; reachU.rr.value = i.r; reachU.ra.value = Math.min(Math.PI, i.arc * Math.PI / 360); reachFill.geometry = reachGeo(i.r, i.arc, null); reachEdge.geometry = reachGeo(i.r, i.arc, 'e'); reachLine.geometry = reachGeo(i.r, i.arc, 'o'); }
    const fx = -Math.sin(player.face), fz = -Math.cos(player.face), px = player.pos.x, pz = player.pos.z;   // higher than the road and whatever rises ahead (2026-11-21)
    const y = Math.max(player.pos.y, standNear(px + fx * i.r * 0.5, pz + fz * i.r * 0.5), standNear(px + fx * i.r, pz + fz * i.r)) + 0.3, rot = player.face + Math.PI / 2;
    reachFill.position.set(player.pos.x, y, player.pos.z); reachLine.position.set(player.pos.x, y + 0.004, player.pos.z); reachEdge.position.set(player.pos.x, y + 0.008, player.pos.z);
    reachFill.rotation.y = reachEdge.rotation.y = reachLine.rotation.y = rot;
    reachEdge.material.opacity = i.hot ? 0.55 : 0.3;
    reachFill.material.opacity = (i.hot ? 0.08 : 0.04) * (GFX ? 0.6 : 1);
    if (GFX) { reachLine.material.color.setHex(0xffffff); reachLine.material.opacity = i.hot ? 0.28 : 0.14; }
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
    body.position.set(0, (k === 'skateboard' || k === 'kickscooter' ? 0.15 : k === 'moped' ? 0.1 : k === 'bike' ? 0.32 : 0) * CHAR_K, k === 'moped' ? 0.15 * CHAR_K : 0);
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
      f.obj.visible = !inCar;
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
      W.animate(f.obj, f.speed, dt);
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
      if (!player.loop && collide(player.pos, ride.radius, player.pos.y)) carWall(player.pos.x - wx, player.pos.z - wz, dt);
      const lowAir = !player.loop && (!air || player.pos.y - surfaceAt(player.pos.x, player.pos.z, player.pos.y + 0.6) < 1.4);
      // driving into street furniture, trees and parked cars smashes them (the game decides what that's worth: W.onDriveHit)
      if (lowAir && Math.abs(player.speed) > 4.5 && W.onDriveHit) {
        const hx2 = -Math.sin(player.heading) * Math.sign(player.speed), hz2 = -Math.cos(player.heading) * Math.sign(player.speed);
        const e = W.propNear(player.pos.x + hx2 * ride.radius, player.pos.z + hz2 * ride.radius, ride.radius + 0.5, { cars: Math.abs(player.speed) > 9 });
        if (e) { W.onDriveHit(e, Math.abs(player.speed), { x: hx2, z: hz2 }); player.speed *= e.car ? 0.8 : e.k === 'tree' || e.k === 'lamp' ? 0.86 : 0.97; player.nitro = Math.min(1, (player.nitro || 0) + (e.car ? 0.12 : 0.05)); }   // smashing is fun, not a full stop (it was 0.45 / 0.7 / 0.88)
      }
      const pc = !air && !player.loop ? carAt(player.pos.x, player.pos.z, ride.radius * 0.5) : null;
      if (pc && pc.prop && smashed.get(pc.prop.key) === 'wreck') player.speed *= Math.exp(-0.5 * dt);   // over a wreck you already flattened: bump, bump
      else if (pc) { // squeeze past parked cars; one standing across your way is a wall (it used to hold you there at full speed)
        const dx = player.pos.x - pc.x, dz = player.pos.z - pc.z, across = -dx * pc.uz + dz * pc.ux, sd = across >= 0 ? 1 : -1, push = (carBox2(pc).hw + 0.03 + ride.radius * 0.5 - Math.abs(across)) * sd, px = -pc.uz * push, pz = pc.ux * push;
        player.pos.x += px; player.pos.z += pz; player.speed *= Math.exp(-0.7 * dt);
        if (px * player.vel.x + pz * player.vel.z < -0.6 * Math.abs(push) * Math.abs(player.speed)) carWall(px, pz, dt);
      }
      const tc = !air && !player.loop ? W.trafficAt(player.pos.x, player.pos.z, ride.radius * 0.7, player.pos.y) : null;
      if (tc && player.pos.y < tc.top - 0.2) { // bumper cars: it gets shoved and twisted, you lose speed, both drive on
        const v = player.speed, vx = player.vel.x - tc.ux * tc.c.speed, vz = player.vel.z - tc.uz * tc.c.speed, hit = Math.hypot(vx, vz);
        const side = outOfTraffic(tc, player.pos, ride.radius * 0.7), now = performance.now();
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
      const k = 1 - Math.exp(-(player.grounded ? (ride.mode === 'ride' ? 5.5 : 15) : player.webAir > 0 ? 0.35 : player.noGrab > 0 ? 0.6 : 3.5) * dt);   // just jumped off a wall, or let go of the web: momentum first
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
      if (teth) {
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
      const wallHit = collide(player.pos, ride.radius, player.pos.y);
      // everything is jumpable (campaign update): a wall you run into in the air can be kicked off (wall jump), and a roof
      // edge within reach pulls you up (mantle). Roofs are walkable (roofAt below).
      let wnx = player.pos.x - preX, wnz = player.pos.z - preZ;
      const wnl = Math.hypot(wnx, wnz);
      if (wnl > 1e-4) { wnx /= wnl; wnz /= wnl; }
      const into = wnl > 1e-4 ? -(dirX * wnx + dirZ * wnz) : 0;   // how hard you push into the wall (1 = straight at it)
      if (player.noGrab > 0) player.noGrab -= dt;   // just jumped off a wall: don't stick straight back onto it
      const stam = W.stam;
      if (teth && W.tether === teth && (tethD < 1.6 || (wallHit && wnl > 1e-4 && tethD < 5.5) || teth.t > (teth.life || 3.2))) {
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
      const pc = giant ? null : carAt(player.pos.x, player.pos.z, 0.3);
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
      if (wasAir && player.grounded && W.feet && ride.mode === 'foot' && (player.fell || 0) > 0.18) W.feet('land', Math.min(1, (player.fell || 0) / 1.2));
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
      if (player.stepAcc > stride) { player.stepAcc = 0; W.feet(player.running ? 'run' : 'step'); }
    } else if (!player.grounded) player.stepAcc = 0.6;
    flyTick(dt);
    // pose
    if (body) {
      const k = ride.kind;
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
        body.rotation.y = 0; W.animate(body, Math.abs(player.speed) / (W.bigK > 1 ? 1 + (W.bigK - 1) * 0.45 : 1), dt, W.pose || null);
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
    avatar.rotation.y = player.face;
    avatar.rotation.x = player.pitch;
    avatar.rotation.z = 0;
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
    if (body) sprayHold();
    if (body && ride.mode === 'foot') STRIKE.trailTick(body.userData, weaponMesh);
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
  function updateCamera(dt) {
    if (W.cine) { cineCamera(dt); return; }
    if (cineStand) standUp(false);
    const target = _v.set(player.pos.x, player.pos.y + (ride.mode === 'drive' ? 1.4 : 1.6 * CHAR_K * (W.bigK || 1)), player.pos.z);   // W.bigK: how many times your own size you are (cft-wacky.js)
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
      camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake * 0.7; camera.position.z += (Math.random() - 0.5) * cam.shake;
      cam.shake *= Math.exp(-9 * dt);
    }
    if (cam.op > 0.01) { target.x -= Math.sin(yaw) * cam.op * 0.5; target.z -= Math.cos(yaw) * cam.op * 0.5; }   // raised over you: it looks a little ahead
    camera.lookAt(target);
    if (tilt > 0.001) { // up to the sky: the same direction, raised by the extra pitch (flying figments, balloons, the whale)
      const ddx = target.x - camera.position.x, ddz = target.z - camera.position.z, hd = Math.hypot(ddx, ddz) || 1e-6;
      const el = Math.min(1.45, Math.atan2(target.y - camera.position.y, hd) + tilt * 1.15);
      camera.lookAt(camera.position.x + ddx / hd * Math.cos(el) * 10, camera.position.y + Math.sin(el) * 10, camera.position.z + ddz / hd * Math.cos(el) * 10);
    }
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
    const PW = 128, PH = 72, t0 = performance.now();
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
    W.shotMs2 = performance.now() - t0;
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
    avatar.visible = true;
    if (c.face != null && !ride.kind) { avatar.rotation.y = c.face; avatar.rotation.x = 0; }
    if (body && (still || !ride.kind)) W.animate(body, 0, dt, c.pose || null);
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
      if (!s.props || !s.props.lamp || rectDist(s, cx, cz) > 70) continue;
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
  const _lr = new THREE.Vector3(), _lu = new THREE.Vector3(), _lp = new THREE.Vector3(), UP3 = new THREE.Vector3(0, 1, 0);
  function followLight() {
    // it moves in whole texels, along the light's own axes: edges stay still while you walk
    const snap = fitShadow(); _lr.crossVectors(UP3, sunDir).normalize(); _lu.crossVectors(sunDir, _lr); _lp.set(player.pos.x, player.pos.y, player.pos.z);
    const a = _lp.dot(_lr), b = _lp.dot(_lu); _lp.addScaledVector(_lr, Math.round(a / snap) * snap - a).addScaledVector(_lu, Math.round(b / snap) * snap - b);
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
    skyCol0(skyCol);   // since 2026-12-24 the sky keeps its colours over a grey block (a touch paler until the block is freed)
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
    hemi.intensity = L.skyI * (GFX ? 0.5 + 0.9 * W.night + 0.75 * lowSun : 1) * (1 - (GFX ? 0.24 : 0.15) * day);   // high quality: the sky's environment map does much of the fill
    hemi.color.setHex(L.sky); hemi.groundColor.setHex(L.gnd);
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
    const hz = AIR ? AIR.haze(h, rainNow, W.dayNo || 0) : 0; W.haze = hz;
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
    skyCol0(skyTop);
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
      if (POST) {   // split tone of the hour: cool shadows, warm lights; stronger in the golden hour, blue at night
        const w = [day * (1 - Math.min(1, lowSun)), Math.min(1, lowSun), W.night * (1 - Math.min(1, lowSun))], mixT = (a, b, c) => a.map((v, j) => v * w[0] + b[j] * w[1] + c[j] * w[2]);
        POST.shT = mixT([-0.006, 0.0, 0.02], [0.006, 0.0, 0.024], [-0.008, 0.004, 0.03]); POST.hiT = mixT([0.014, 0.006, -0.012], [0.045, 0.01, -0.035], [0.03, 0.012, -0.012]);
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
  const TW = (opts.tune && opts.tune.world) || { peds: 44, pedsLow: 22, cars: 20, carsLow: 9 };  // D.TUNE.world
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
  // Moves an agent along the street graph. choose(options) picks the next segment (default random).
  function advance(a, dist, carOnly, choose) {
    a.t += dist;
    let guard = 0;
    while (a.t > a.sg.L && guard++ < 4) {
      const over = a.t - a.sg.L;
      const ex = a.dir > 0 ? a.sg.x2 : a.sg.x1, ez = a.dir > 0 ? a.sg.z2 : a.sg.z1;
      let opts = nextSegs(ex, ez, a.sg, carOnly);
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
  function spawnPed(minD, o) {   // o: {type, x, z} = this kind of person, here (cft-crowd.js: friends, scenes)
    const p = o ? { x: o.x, z: o.z } : randomWalkSpot(player.pos.x, player.pos.z, minD, 125, LEVELS(() => true));
    if (!p) return;
    const a = W.agentOn(p.x, p.z, false);
    if (!a) return;
    a.dir = Math.random() < 0.5 ? 1 : -1;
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
    if (!a) return;
    a.dir = Math.random() < 0.5 ? 1 : -1;
    a.t = a.dir > 0 ? a.t : a.sg.L - a.t;
    a.off = laneOff(a.sg);
    for (const o of life.cars) if (Math.hypot(o.obj.position.x - p.x, o.obj.position.z - p.z) < 9) return; // not on top of another car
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
  let signTex = 0;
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
    if (!q) { st.wait = life.t + 5; return; }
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
    W.onPiece('metro_glass', p => { const gl = new THREE.Mesh(p, seeThrough(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: 0.38, shininess: 90, specular: 0x99aabb, depthWrite: false }))); gl.renderOrder = 2; g.add(gl); });
  }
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
    const board = new THREE.Mesh(new THREE.BoxGeometry(bw, bw * 0.25, 0.14), face);
    board.geometry.clearGroups();
    for (let i = 0, uv = board.geometry.attributes.uv; i < 16; i++) uv.setXY(i, 0.5, 0.012);   // the first 16 corners are the four edges
    const blade = W.emojiSprite(info.e, 1.25, '#ffffff', info.col); seeThrough(blade.material);
    let top0 = 0, out0 = 0;
    if (w) {
      const gy = groundAt(w.x + w.nx * 1.2, w.z + w.nz * 1.2);
      let top = Math.max(gy + 2.9, Math.min(gy + 3.6, w.base + w.h - 0.5));
      w.base0 = w.base;
      const room = signRoom(w, bw, top);
      w.x += w.ux * room.along; w.z += w.uz * room.along; top += room.up; top0 = top; out0 = room.out;
      g.position.set(w.x + w.nx * (0.12 + room.out), gy, w.z + w.nz * (0.12 + room.out));
      g.rotation.y = Math.atan2(w.nx, w.nz);
      board.position.set(0, top - gy, 0.08);
      if (w.h > 4.4 && !room.up) { // a striped awning under the board
        const aw = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, 0.07, 1.25), seeThrough(new THREE.MeshLambertMaterial({ map: awningTex(info.col) })));
        aw.position.set(0, top - gy - bw * 0.125 - 0.42, 0.62); aw.rotation.x = 0.36; aw.castShadow = false; g.userData.aw = aw;   // a shadow only near you (updateSigns): 70 far awnings were 70 draws
        g.add(aw);
        W.onPiece('awning', () => { aw.material.dispose(); aw.geometry.dispose(); aw.material = MAT.vc; aw.geometry = W.paintedPiece('awning', info.col, 6); aw.rotation.set(0, Math.PI, 0); aw.scale.x = bw + 0.3; });
      }
      blade.position.set(bw / 2 + 0.1, top - gy + 0.95, 0.85);
      W.onPiece('sign_bracket', p => { const br = new THREE.Mesh(p, MAT.vc); br.position.set(blade.position.x, blade.position.y, 0); br.rotation.y = Math.PI; br.visible = false; g.userData.br = br; g.add(br); });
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
    signTex++;
    return { obj: g, tex, mats: [face, edge], pl, wall: w, bw, top: top0, out: out0 };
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
    scene.remove(s.obj);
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
      s.obj.visible = d < PERF.signR; if (br) br.visible = d < 55;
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
      for (let k = 0; k < (life.peds.length < 10 ? 3 : 1) && life.peds.length < life.max * mul; k++) spawnPed(life.peds.length < 10 ? 12 : 38);
      for (let k = 0; k < (life.cars.length < 5 ? 2 : 1) && life.cars.length < life.maxCars * PERF.carK * mul; k++) spawnCar(life.cars.length < 5 ? 35 : 70);
      if (life.birds.length < life.flocks) spawnFlock();
    }
    if (CROWD) CROWD.tick(dt);
    for (const p of life.peds) {
      if (p.ctl) { if (CROWD && p.act) CROWD.drop(p); continue; } // the game is moving this one (a flash mob, a chase, a date)
      if (p.hold > 0) { p.hold -= dt; const seat = p.act && p.act.st === 'do' && W.lowPoses[p.act.pose]; W.animate(p.fig, 0, dt, seat ? (p.act.up ? 'cSit' : 'cGround') : p.holdPose || (p.type === 'bike' ? 'pedal' : null)); continue; }
      if (CROWD && (!p.a.sg.br || p.act) && CROWD.before(p, dt)) continue;
      if (p.pause > 0) { p.pause -= dt; W.animate(p.fig, 0, dt); if (p.dog) W.animate(p.dog, 0, dt); continue; }
      if (p.type === 'walk' && Math.random() < dt * 0.01) p.pause = 2 + Math.random() * 5;
      advance(p.a, p.speed * dt, false);
      const pt = segPoint(p.a);
      // keep peds out of walls: pull toward the street centre if the sidewalk spot is inside a building
      if (!p.a.sg.br && heightAt(pt.x, pt.z)) { p.a.off *= 0.9; }
      p.obj.position.set(pt.x, pt.y, pt.z);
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
    for (const c of life.cars) {
      const pt = segPoint(c.a);
      // stop for the player or a car ahead
      let block = false;
      const ah = c.len / 2 + 2, ax = pt.x + pt.ux * ah, az = pt.z + pt.uz * ah;
      if (Math.hypot(ax - px, az - pz) < 4.2 && Math.abs(player.pos.y - pt.y) < 2) block = true;
      if (!block && W.trafficBlock && W.trafficBlock(ax, az, c, dt)) block = true;   // something built on the road (cft-build.js)
      if (!block) for (const o of life.cars) { if (o !== c && Math.abs(o.obj.position.y - pt.y) < 2.5 && Math.hypot(o.obj.position.x - ax, o.obj.position.z - az) < 1.5 + o.len / 2) { block = true; break; } }
      if (block && c.honk <= 0 && Math.hypot(ax - px, az - pz) < 4.2) { c.honk = 6; W.say(c.obj, ['Beep beep!', 'Honk!', 'Coming through!', 'Hey, the road!', 'Move it, pal!', 'HOOOONK!'][Math.random() * 6 | 0], 1.6); if (W.onHonk) W.onHonk(c); }
      // traffic lights: stop at the line on red (and on yellow, unless already crossing)
      if (!block) {
        const sg = c.a.sg, node = c.a.dir > 0 ? sg.n2 : sg.n1, left = sg.L - c.a.t;
        if (node && node.sig && left < 16 && left > 6) { const st = sigState(node, c.a.dir > 0 ? sg.g2 : sg.g1); if (st === 0 || (st === 1 && left > 10)) { block = true; c.waiting = true; } }
      }
      if (!block) c.waiting = false;
      const want = block ? 0 : c.max;
      const v0 = c.speed, y0 = c.ry == null ? c.obj.rotation.y : c.ry;   // c.ry: the lane's direction, without a twist from a bump
      c.speed += Math.max(-14 * dt, Math.min(5 * dt, want - c.speed));
      c.honk -= dt;
      c.a.off += (laneOff(c.a.sg) - c.a.off) * Math.min(1, dt * 5);
      advance(c.a, c.speed * dt, true);
      const q = segPoint(c.a);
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
      c.obj.position.set(q.x + (c.ox || 0), q.y + Math.max(0, c.hy || 0), q.z + (c.oz || 0));   // ...then the whole car hops
      c.obj.rotation.y = c.ry + (c.or || 0);
      if (dt > 0) W.rollCar(c.obj, dt, c.speed, 0, -angDiff(c.ry, y0) / dt * c.speed, (c.speed - v0) / dt);
      if (AIR) wheelDust(q.x, q.y, q.z, c.obj.rotation.y, c.speed, dt, c.obj.userData.car, 0.35);
      if (c.a.sg.lv) c.obj.rotation.x = Math.atan((LV.y(c.a.sg.lv, q.x + q.ux * 1.8, q.z + q.uz * 1.8) - LV.y(c.a.sg.lv, q.x - q.ux * 1.8, q.z - q.uz * 1.8)) / 3.6);
      else c.obj.rotation.x = Math.atan((groundAt(q.x + q.ux * 1.8, q.z + q.uz * 1.8) - groundAt(q.x - q.ux * 1.8, q.z - q.uz * 1.8)) / 3.6);
    }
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
  W.unlock = function () { if (document.pointerLockElement === canvas) document.exitPointerLock(); };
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
    buckets.clear(); upBuckets.clear(); nameBuckets.clear(); hchunks.clear(); rchunks.clear(); pchunks.clear(); lchunks.clear(); cchunks.clear(); stoopB.clear(); segBuckets.clear();
    terr.tiles.clear(); terr.src.clear(); nodes.clear(); terr.inflight = 0; terr.h0 = null; terr.off = false; terr.minY = 0;
    W.places.length = 0; W.placeIds.clear(); stations.length = 0; stationSubs = -1;
    boro.tiles.clear(); boro.pts.length = 0; boro.stale.clear();
    for (const n of sigList) dropSignal(n);
    snodes.clear(); sigList.length = 0; carBuckets.clear(); wayNet = wayJob = null; wayIdle = 0;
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
  const detCells = new Map(), detUniforms = { uTime: { value: 0 } };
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
      sh.uniforms.uTime = detUniforms.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float detH = clamp(position.y, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec4 detP = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 detP = vec4(0.0);
        #endif
        float detPh = detP.x * 0.37 + detP.z * 0.23;
        transformed.x += sin(uTime * 1.7 + detPh) * 0.12 * detH * detH;
        transformed.z += cos(uTime * 1.3 + detPh * 1.3) * 0.09 * detH * detH;`);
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
  function updateDetail(dt) {
    if (DET_R !== PERF.detailR) { DET_R = PERF.detailR; detKey = ''; }
    if (LOW || W.detailOff || DET_R <= 0) { if (detGrass) { detGrass.count = detPeb.count = 0; for (const m of detSmall) m.count = 0; } return; }
    detUniforms.uTime.value += dt;
    detailMeshes();
    const px = player.pos.x, pz = player.pos.z, key = Math.floor(px / 4) + ',' + Math.floor(pz / 4);
    detT -= dt;
    if (key !== detKey || (detPending && detT <= 0)) { detKey = key; detT = 0.5; detFill(px, pz); }
  }
  W.groundDetail = () => ({ grass: detGrass ? detGrass.count : 0, pebbles: detPeb ? detPeb.count : 0, cells: detCells.size, pending: detPending });
  W.refreshDetail = () => { detCells.clear(); detKey = ''; };
  // tools/live/perfrun.js sets W.__perfMark: then every step of the frame is timed (stall hunting); otherwise free
  const PM = (k, f) => { if (!W.__perfMark) return f(); const t = performance.now(); f(); W.__perfMark(k, performance.now() - t); };
  W.frame = function (dt, opts) {
    if (!origin) return;
    opts = opts || {};
    if (opts.simulate !== false) PM('player', () => updatePlayer(dt));
    PM('tiles', () => pumpTiles(player.pos.x, player.pos.z, opts.budget || 6));
    if (opts.life !== false) PM('life', () => updateLife(dt));
    if (W.afterLife) W.afterLife(dt);   // cft-wacky.js: moves you, people and cars about once everyone has been placed
    updateFollowers(dt);
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i]; b.t -= dt; if (b.t <= 0 || (b.hush && !W.sayGate(b.obj))) { b.obj.remove(b.sp); b.sp.material.dispose(); bubbles.splice(i, 1); } }
    updateFx(dt);
    updateArcs(dt);
    updateSmash(dt);
    TREEU.uWind.value += dt;
    PM('lod', () => updateLod(dt));
    PM('detail', () => updateDetail(dt));
    updateCamera(dt);
    if (W.afterCamera) W.afterCamera(dt);   // the mission arrow (cft-game.js): placed once you and the camera stand where they will be drawn
    PM('sky', () => updateSky(dt));
    PM('air', () => updateAir(dt));
    if (opts.render === false) return;
    PM('blobs', () => updateBlobs());
    PM('draw', () => draw(true));
  };
  // every frame goes through here: post-processing on high quality, else straight to the screen
  let lastDraw = 0;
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
  const GFX_PRESETS = { gorgeous: 0, pretty: 2, smooth: 3, potato: 5 };
  // the switches in the panel: each overrides one part of the level; null / missing = as the preset
  const GFX_SWITCH = {
    res: { low: { px: 0.6 }, mid: { px: 0.85 }, high: { px: 1 }, max: { px: 1.5 } },
    shadows: { off: { shadows: false }, on: L => (L.shadows ? {} : { shadows: true, shadowEvery: 6, shadowR: 45, shadowPx: 1024 }) },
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
    if (POST) { POST.level = L.post; POST.bloomOn = L.bloom !== false; if (POST.setSamples) POST.setSamples(L.msaa); }   // the governor replaces cft-post's one-way watchdog (POST.adapt is no longer called)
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
    if (live) { const now = performance.now(); if (gov.last) perfTick((now - gov.last) / 1000); gov.last = now; }
    if (modelPeople.size) { const now = performance.now(); syncModels(Math.min(0.1, lastSync ? (now - lastSync) / 1000 : 0)); lastSync = now; }
    if (body && body.userData.hair && !body.userData.model) {   // your own built figure's hair sways too (one figure: free)
      const now = performance.now(), u = body.userData; u.hst = u.hst || {};
      hairBend(u.hair, Math.min(0.1, u.hst.t ? (now - u.hst.t) / 1000 : 0.016)); u.hst.t = now;
    }
    { const now = performance.now(); capeDraw(Math.min(0.05, capeT ? (now - capeT) / 1000 : 0.016)); capeT = now; }   // after the models' bones are set
    if (!POST) { renderer.render(scene, camera); return; }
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
    const st = studio, cam = st.cam, t0 = performance.now(), on = [], y0 = g.position.y, L = lightAt(11), was = { bg: scene.background, up: renderer.shadowMap.needsUpdate, au: renderer.shadowMap.autoUpdate, off: CGU.cftOff.value, a: renderer.getClearAlpha(), info: renderer.info.autoReset };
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
    W.shotMs = performance.now() - t0;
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
  W.render = () => { updateCamera(0.016); updateSky(0); draw(); };
  // Shader warm-up (2026-12-18, the user: "occasional 0 fps"). The stall finder (tools/live/perfrun.js) showed 2-5 s frames
  // the first time a kind of thing was drawn: the GPU driver (ANGLE on Windows) builds a shader, and the variant for the
  // shadow pass, only when something first needs it, e.g. the first realistic person within shadow range. So while the
  // loading screen is still up, one of everything (a realistic adult and kid, every figment model, a car of each kind,
  // an emoji and a label, plus whatever the game adds: extra) is drawn in front of the camera, shadows included, and
  // taken away again. Resolves when done (at most `max` ms of waiting for the models to download).
  W.warmUp = function (extra, max) {
    max = max || 9000;
    const t0 = performance.now(), objs = [];
    const people = [], add = o => { if (o) objs.push(o); return o; };
    if (!LOW && W.modelsOn() && Object.keys(W.crowdModels()).length) {
      for (const [seed, h] of [[7, 1], [11, 0.55]]) { try { people.push(add(W.realPerson(Object.assign(W.randomLook(seed), { h }), h < 1 ? 'kid' : null))); } catch (e) { /* no models */ } }
    }
    const monNames = [...new Set(Object.keys(MON_MODELS).filter(k => !MON_LAZY.has(k)).flatMap(k => MON_MODELS[k]))];
    const ready = () => people.every(g => g.userData.model || !g.userData.modelId) && monNames.every(n => monSrc[n] || monFailed.has(n)) && (!body || body.userData.model || !body.userData.modelId);
    return new Promise(resolve => {
      const info = W.warmInfo = { wait: 0, compile: 0, draw: 0, programs: 0 };
      const done = () => { STRIKE.warm(false); for (const o of objs) scene.remove(o); resolve(performance.now() - t0); };
      const go = () => {
        info.wait = Math.round(performance.now() - t0);
        try {
          for (const k of Object.keys(MON_MODELS).filter(k => !MON_LAZY.has(k))) { try { add(W.monster(k)); } catch (e) { /* that one stays built */ } }
          for (const k of ['slime', 'rat', 'bin']) { try { W.tintFoe(add(W.monster(k)), 'warm', new THREE.Color(0xff3b1f), 0.8); } catch (e) { /* fine */ } }   // the coloured ones' shaders
          for (const k of ['car', 'suv', 'sports', 'taxi', 'van', 'bus', 'truck', 'police']) { try { add(W.vehicle(k, 0x4477aa)); } catch (e) { /* not a vehicle kind */ } }
          try { add(W.emojiSprite('⭐', 0.5)); add(W.label('warm', { size: 30, height: 0.3 })); W.burst(player.pos.x - Math.sin(cam.yaw) * 5, player.pos.y + 1, player.pos.z - Math.cos(cam.yaw) * 5, '⭐', 1, { life: 9, up: 0, spread: 0, grav: 0 }); if (BITS) BITS.tick(0.01, null, fx.map(f => Object.assign(f, { t: Math.max(f.t, 0.5) }))); } catch (e) { /* fine */ }
          add(heldMesh('straw'));   // what you hold has its own material
          for (const o of extra || []) add(o);
          const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), sx = -fz, sz = fx;
          objs.forEach((o, i) => {
            const row = Math.floor(i / 6), col = i % 6 - 2.5, x = player.pos.x + fx * (5 + row * 2.5) + sx * col * 1.4, z = player.pos.z + fz * (5 + row * 2.5) + sz * col * 1.4;
            o.position.set(x, groundAt(x, z), z);
            o.traverse(c => { if (c.isMesh) { c.castShadow = !LOW; c.frustumCulled = false; } });
            if (!o.parent) scene.add(o);
          });
          if (GFX) { const f = GFX.flame(); f.position.set(player.pos.x + fx * 6, groundAt(player.pos.x + fx * 6, player.pos.z + fz * 6), player.pos.z + fz * 6); scene.add(f); objs.push(f); }
          STRIKE.warm(true); renderer.compile(scene, camera);   // only queues the shaders: nothing waits for them yet
        } catch (e) { console.warn('[cft] warm-up', e); done(); return; }
        // KHR_parallel_shader_compile: the driver builds them on its own threads; we ask "finished?" (which never blocks)
        // between short sleeps, so the loading screen keeps moving, and draw only when all are built
        const gl = renderer.getContext(), ext = gl.getExtension('KHR_parallel_shader_compile'), c0 = performance.now();
        const progs = () => (renderer.info.programs || []).map(p => p.program).filter(Boolean);
        info.programs = progs().length;
        const drawAll = () => {
          info.compile = Math.round(performance.now() - c0);
          const d0 = performance.now();
          try {
            // every post pass once too, also the ones switched off, so a switch never builds a shader mid-play
            const PS = POST && { level: POST.level, ao: POST.params.ao, refl: POST.params.refl };
            if (PS) { PS.on = Object.assign({}, POST.on); POST.level = 3; POST.warm = true; for (const k in POST.on) POST.on[k] = true; POST.params.ao = Math.max(0.2, PS.ao || 0); }
            try { for (let i = 0; i < 3; i++) { if (!LOW) renderer.shadowMap.needsUpdate = true; draw(); } }
            finally { if (PS) { POST.warm = false; Object.assign(POST.on, PS.on); POST.level = PS.level; POST.params.ao = PS.ao; POST.params.refl = PS.refl; } }
            W.headShot(body);   // the photo studio's own target, so the first face costs nothing later
            gl.finish();   // wait for the driver to really build everything (the shadow and post shaders made by these draws)
          } catch (e) { console.warn('[cft] warm-up', e); }
          info.draw = Math.round(performance.now() - d0);
          done();
        };
        if (!ext) { drawAll(); return; }
        const poll = () => {
          if (destroyed) return done();
          if (performance.now() - c0 > 20000 || progs().every(p => gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) drawAll();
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
      let [sx, sz] = toScreen(mk.x, mk.z);
      const d = Math.hypot(sx, sz), lim = R - 10 * dpr, edge = d > lim;
      if (edge && !mk.edge) continue;
      if (edge) { sx *= lim / d; sz *= lim / d; }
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
    g.restore();
    const dpr = Math.max(1, Wd / 600);
    drawWay(g, o.way, (x, z) => [Wd / 2 + (x - o.cx) * k, H / 2 + (z - o.cz) * k], 4 * dpr);
    for (const mk of (o.markers || [])) {
      const x = Wd / 2 + (mk.x - o.cx) * k, y = H / 2 + (mk.z - o.cz) * k;
      if (x < -20 || y < -20 || x > Wd + 20 || y > H + 20) continue;
      const r = (mk.r || 6) * dpr;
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
